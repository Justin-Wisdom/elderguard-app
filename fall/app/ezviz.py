from __future__ import annotations

import json
import logging
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any

from app.config import EzvizConfig

LOGGER = logging.getLogger(__name__)


class EzvizError(RuntimeError):
    pass


@dataclass
class EzvizLiveAddress:
    url: str
    expire_time: str | None = None
    raw: dict[str, Any] | None = None


class EzvizClient:
    BASE_URL = "https://open.ys7.com"

    def __init__(self, config: EzvizConfig):
        self.config = config

    def get_access_token(self) -> str:
        if self.config.access_token:
            return self.config.access_token
        if not self.config.app_key or not self.config.app_secret:
            raise EzvizError("Missing EZVIZ access token or app credentials.")

        data = self._post(
            "/api/lapp/token/get",
            {
                "appKey": self.config.app_key,
                "appSecret": self.config.app_secret,
            },
        )
        token = data.get("accessToken")
        if not token:
            raise EzvizError("EZVIZ token response does not contain accessToken.")
        return str(token)

    def device_info(self) -> dict[str, Any]:
        return self._post(
            "/api/lapp/device/info",
            {
                "accessToken": self.get_access_token(),
                "deviceSerial": self.config.device_serial,
            },
        )

    def live_address(self) -> EzvizLiveAddress:
        if not self.config.device_serial:
            raise EzvizError("Missing EZVIZ device serial.")

        payload: dict[str, Any] = {
            "accessToken": self.get_access_token(),
            "deviceSerial": self.config.device_serial,
            "channelNo": self.config.channel_no,
            "protocol": self.config.protocol,
            "quality": self.config.quality,
            "expireTime": self.config.expire_seconds,
        }
        if self.config.validate_code:
            payload["code"] = self.config.validate_code

        data = self._post("/api/lapp/v2/live/address/get", payload)
        url = data.get("url")
        if not url:
            raise EzvizError("EZVIZ live address response does not contain url.")
        return EzvizLiveAddress(url=str(url), expire_time=data.get("expireTime"), raw=data)

    def video_encode(self, stream_type: int = 1, channel_no: int | None = None) -> dict[str, Any]:
        return self._get(
            "/api/v3/device/video/encode/get",
            {
                "accessToken": self.get_access_token(),
                "channelNo": channel_no or self.config.channel_no,
                "streamType": stream_type,
            },
            headers={"deviceSerial": self.config.device_serial},
        )

    def switch_video_encode(
        self,
        encode_type: str,
        stream_type: int = 1,
        channel_no: int | None = None,
    ) -> dict[str, Any]:
        target = encode_type.upper().strip()
        if target not in {"H264", "H265"}:
            raise EzvizError(f"Unsupported encode type: {encode_type}")
        return self._put(
            "/api/v3/device/video/encodeType",
            {
                "accessToken": self.get_access_token(),
                "channelNo": channel_no or self.config.channel_no,
                "streamType": stream_type,
                "encodeType": target,
            },
            headers={"deviceSerial": self.config.device_serial},
        )

    def disable_device_encrypt(self, validate_code: str | None = None) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "accessToken": self.get_access_token(),
            "deviceSerial": self.config.device_serial,
        }
        code = (validate_code or self.config.validate_code).strip()
        if code:
            payload["validateCode"] = code
        return self._post("/api/lapp/device/encrypt/off", payload)

    def _post(
        self,
        path: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        return self._request("POST", path, payload, headers=headers)

    def _put(
        self,
        path: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        return self._request("PUT", path, payload, headers=headers)

    def _get(
        self,
        path: str,
        params: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        query = urllib.parse.urlencode(params)
        request = urllib.request.Request(
            f"{self.BASE_URL}{path}?{query}",
            headers=headers or {},
            method="GET",
        )
        with urllib.request.urlopen(request, timeout=15) as response:
            body = response.read().decode("utf-8")
        return self._parse_response(body)

    def _request(
        self,
        method: str,
        path: str,
        payload: dict[str, Any],
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        encoded = urllib.parse.urlencode(payload).encode("utf-8")
        request_headers = {"Content-Type": "application/x-www-form-urlencoded"}
        if headers:
            request_headers.update(headers)
        request = urllib.request.Request(
            f"{self.BASE_URL}{path}",
            data=encoded,
            headers=request_headers,
            method=method,
        )
        with urllib.request.urlopen(request, timeout=15) as response:
            body = response.read().decode("utf-8")
        return self._parse_response(body)

    @staticmethod
    def _parse_response(body: str) -> dict[str, Any]:
        result = json.loads(body)
        meta = result.get("meta")
        if isinstance(meta, dict):
            code = str(meta.get("code", ""))
            if code != "200":
                msg = meta.get("message") or meta.get("msg") or "Unknown EZVIZ error"
                raise EzvizError(f"EZVIZ API error {code}: {msg}")
            data = result.get("data")
        else:
            code = str(result.get("code", ""))
            if code != "200":
                msg = result.get("msg") or result.get("message") or "Unknown EZVIZ error"
                raise EzvizError(f"EZVIZ API error {code}: {msg}")
            data = result.get("data")
        if isinstance(data, dict):
            return data
        raise EzvizError("EZVIZ API response data is not an object.")
