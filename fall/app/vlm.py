from __future__ import annotations

import base64
import json
import logging
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from app.config import LargeModelConfig
from app.models import RiskResult

LOGGER = logging.getLogger(__name__)


class VLMReviewer:
    def __init__(self, config: LargeModelConfig, event_dir: Path):
        self.config = config
        self.event_dir = event_dir

    def review_snapshot(self, snapshot_url: str, risk: RiskResult) -> dict[str, Any] | None:
        if not self.config.enabled:
            return None

        image_path = self.event_dir / Path(snapshot_url).name
        if not image_path.exists():
            return {"ok": False, "summary": "事件快照不存在，无法复核。"}

        try:
            image_b64 = base64.b64encode(image_path.read_bytes()).decode("ascii")
            payload = self._payload(image_b64, risk)
            request = urllib.request.Request(
                url=f"{self.config.base_url.rstrip('/')}/chat/completions",
                data=json.dumps(payload).encode("utf-8"),
                headers=self._headers(),
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=self.config.timeout_seconds) as response:
                data = json.loads(response.read().decode("utf-8"))
            content = data["choices"][0]["message"]["content"]
            return {"ok": True, "summary": content}
        except (urllib.error.URLError, KeyError, json.JSONDecodeError, TimeoutError) as exc:
            LOGGER.warning("VLM review failed: %s", exc)
            return {"ok": False, "summary": f"视觉大模型复核失败：{exc}"}

    def _headers(self) -> dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        return headers

    def _payload(self, image_b64: str, risk: RiskResult) -> dict[str, Any]:
        reasons = "、".join(risk.reasons) or "姿态风险升高"
        prompt = (
            "你是居家养老安全监测系统的事件复核助手。"
            "请基于画面和算法结果判断该事件更像跌倒前风险、正常坐下/弯腰、还是已跌倒。"
            "输出 JSON，字段包含 category、confidence、explanation、action。"
            f"算法风险等级：{risk.label}，分数：{risk.score:.2f}，原因：{reasons}。"
        )
        return {
            "model": self.config.model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"},
                        },
                    ],
                }
            ],
            "temperature": 0.1,
            "max_tokens": 512,
        }
