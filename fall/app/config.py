from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, Field

ROOT_DIR = Path(__file__).resolve().parents[1]


class ServerConfig(BaseModel):
    host: str = "0.0.0.0"
    port: int = 8000


class CameraConfig(BaseModel):
    source_type: Literal["ezviz", "rtsp", "file", "webcam", "synthetic"] = "synthetic"
    url: str = ""
    rtsp_transport: Literal["tcp", "udp"] = "tcp"
    reconnect_seconds: float = 3
    input_fps: int = 15
    infer_fps: int = 10
    frame_width: int = 960
    preview_width: int = 640
    preview_fps: int = 8


class PoseConfig(BaseModel):
    provider: Literal["yolo", "synthetic"] = "yolo"
    model_path: str = "yolo11n-pose.pt"
    confidence: float = 0.35
    device: str = "auto"
    max_people: int = 1
    image_size: int = 640


class EzvizConfig(BaseModel):
    app_key: str = ""
    app_secret: str = ""
    access_token: str = ""
    device_serial: str = ""
    validate_code: str = ""
    channel_no: int = 1
    protocol: int = 2
    quality: int = 2
    expire_seconds: int = 604800
    auto_configure_h264: bool = True


class RiskConfig(BaseModel):
    window_seconds: float = 3
    model_path: Path = ROOT_DIR.parent / "model" / "artifacts" / "k3da_all_risk_classifier.pt"
    model_blend: float = 0.45
    low_threshold: float = 0.22
    medium_threshold: float = 0.35
    high_threshold: float = 0.60
    fall_threshold: float = 0.82
    fall_confirm_seconds: float = 1.5


class EventConfig(BaseModel):
    data_dir: Path = Field(default_factory=lambda: ROOT_DIR / "data" / "events")
    snapshot_quality: int = 90
    cooldown_seconds: float = 10
    clip_seconds_before: float = 3
    clip_seconds_after: float = 2
    clip_fps: int = 8
    clip_codec: str = "mp4v"


class LargeModelConfig(BaseModel):
    enabled: bool = False
    base_url: str = "http://127.0.0.1:9000/v1"
    api_key: str = ""
    model: str = "Qwen2.5-VL-7B-Instruct"
    timeout_seconds: float = 20


class PrivacyConfig(BaseModel):
    save_raw_snapshot: bool = False
    draw_skeleton_snapshot: bool = True
    allow_management_live_preview: bool = False


class EncryptedEvidenceConfig(BaseModel):
    """Opt-in evidence retention. No recipient key means no raw evidence is retained."""

    enabled: bool = False
    elder_id: str = ""
    backend_url: str = ""
    edge_token: str = ""
    minimum_level: int = 3
    recipient_refresh_seconds: int = 300
    jpeg_quality: int = 78
    retention_hours: int = 168
    # Debug-only fixed recipient. Leave both fields empty in production.
    debug_recipient_id: str = ""
    debug_public_key_pem: str = ""


class AppConfig(BaseModel):
    server: ServerConfig = Field(default_factory=ServerConfig)
    camera: CameraConfig = Field(default_factory=CameraConfig)
    ezviz: EzvizConfig = Field(default_factory=EzvizConfig)
    pose: PoseConfig = Field(default_factory=PoseConfig)
    risk: RiskConfig = Field(default_factory=RiskConfig)
    events: EventConfig = Field(default_factory=EventConfig)
    large_model: LargeModelConfig = Field(default_factory=LargeModelConfig)
    privacy: PrivacyConfig = Field(default_factory=PrivacyConfig)
    encrypted_evidence: EncryptedEvidenceConfig = Field(default_factory=EncryptedEvidenceConfig)


def load_config(path: str | None = None) -> AppConfig:
    load_dotenv(ROOT_DIR / ".env")
    config_path = Path(path or os.getenv("CONFIG_PATH", "config.example.yaml"))
    if not config_path.is_absolute():
        config_path = ROOT_DIR / config_path
    if not config_path.exists():
        return AppConfig()

    with config_path.open("r", encoding="utf-8") as f:
        data = yaml.safe_load(f) or {}
    data = expand_env(data)
    config = AppConfig.model_validate(data)
    base_dir = config_path.parent
    if not config.risk.model_path.is_absolute():
        config.risk.model_path = (base_dir / config.risk.model_path).resolve()
    if not config.events.data_dir.is_absolute():
        config.events.data_dir = (base_dir / config.events.data_dir).resolve()
    pose_path = Path(config.pose.model_path)
    if not pose_path.is_absolute():
        config.pose.model_path = str((base_dir / pose_path).resolve())
    return config


def load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def expand_env(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: expand_env(v) for k, v in value.items()}
    if isinstance(value, list):
        return [expand_env(v) for v in value]
    if isinstance(value, str):
        return os.path.expandvars(value)
    return value
