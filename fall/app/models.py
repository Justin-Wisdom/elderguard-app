from __future__ import annotations

from dataclasses import dataclass, field
from enum import IntEnum
from time import time
from typing import Any

import numpy as np


class RiskLevel(IntEnum):
    NORMAL = 0
    LOW = 1
    MEDIUM = 2
    HIGH = 3
    FALL = 4


RISK_LABELS = {
    RiskLevel.NORMAL: "正常",
    RiskLevel.LOW: "低风险",
    RiskLevel.MEDIUM: "中风险",
    RiskLevel.HIGH: "高风险",
    RiskLevel.FALL: "跌倒确认",
}


@dataclass
class PoseResult:
    keypoints: np.ndarray
    confidence: float
    bbox: tuple[int, int, int, int] | None = None
    track_id: int | None = None

    @property
    def valid(self) -> bool:
        return self.keypoints.size > 0 and self.confidence > 0


@dataclass
class FramePacket:
    frame: np.ndarray
    timestamp: float = field(default_factory=time)
    index: int = 0


@dataclass
class RiskResult:
    score: float
    level: RiskLevel
    label: str
    reasons: list[str]
    metrics: dict[str, float]
    timestamp: float = field(default_factory=time)

    def to_dict(self) -> dict[str, Any]:
        return {
            "score": round(self.score, 4),
            "level": int(self.level),
            "label": self.label,
            "reasons": self.reasons,
            "metrics": {k: round(v, 4) for k, v in self.metrics.items()},
            "timestamp": self.timestamp,
        }
