from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import torch
from torch import nn


PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_BINARY_MODEL = PROJECT_ROOT / "model" / "artifacts" / "tug_imu_temporal_cnn_binary.pt"
DEFAULT_THREE_CLASS_MODEL = PROJECT_ROOT / "model" / "artifacts" / "tug_imu_temporal_cnn_3class.pt"


class ImuTemporalCNN(nn.Module):
    def __init__(self, in_channels: int, num_classes: int) -> None:
        super().__init__()
        self.backbone = nn.Sequential(
            nn.Conv1d(in_channels, 64, kernel_size=7, padding=3),
            nn.BatchNorm1d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool1d(kernel_size=2),
            nn.Conv1d(64, 128, kernel_size=5, padding=2),
            nn.BatchNorm1d(128),
            nn.ReLU(inplace=True),
            nn.MaxPool1d(kernel_size=2),
            nn.Conv1d(128, 192, kernel_size=3, padding=1),
            nn.BatchNorm1d(192),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool1d(1),
        )
        self.head = nn.Sequential(nn.Flatten(), nn.Dropout(0.2), nn.Linear(192, num_classes))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.head(self.backbone(x))


class LoadedImuModel:
    def __init__(self, path: Path) -> None:
        checkpoint = torch.load(path, map_location="cpu", weights_only=False)
        self.labels = [int(item) for item in checkpoint["labels"]]
        self.model = ImuTemporalCNN(
            in_channels=int(checkpoint.get("input_channels", 6)),
            num_classes=len(self.labels),
        )
        self.model.load_state_dict(checkpoint["state_dict"])
        self.model.eval()
        self.mean = np.asarray(checkpoint.get("channel_mean", [0.0] * 6), dtype=np.float32).reshape(-1, 1)
        self.std = np.asarray(checkpoint.get("channel_std", [1.0] * 6), dtype=np.float32).reshape(-1, 1)
        self.std = np.where(self.std <= 1e-6, 1.0, self.std)

    def predict(self, channels: np.ndarray) -> dict[str, Any]:
        normalized = (channels - self.mean) / self.std
        with torch.no_grad():
            logits = self.model(torch.from_numpy(normalized[None, :, :]).float())
            probabilities = torch.softmax(logits, dim=1).cpu().numpy()[0]
        best_index = int(np.argmax(probabilities))
        return {
            "prediction": self.labels[best_index],
            "confidence": float(probabilities[best_index]),
            "probabilities": {str(label): float(probabilities[index]) for index, label in enumerate(self.labels)},
        }


class RuntimeImuPredictor:
    def __init__(self) -> None:
        self.binary: LoadedImuModel | None = None
        self.three_class: LoadedImuModel | None = None
        self.error: str | None = None

    def load(self) -> None:
        try:
            self.binary = LoadedImuModel(DEFAULT_BINARY_MODEL)
            self.three_class = LoadedImuModel(DEFAULT_THREE_CLASS_MODEL)
            self.error = None
        except Exception as error:  # Keep the fall stream available if IMU artifacts are absent.
            self.binary = None
            self.three_class = None
            self.error = str(error)

    def predict(self, samples: list[dict[str, Any]], window_size: int = 120) -> dict[str, Any]:
        if self.binary is None or self.three_class is None:
            return {"available": False, "error": self.error or "TUG IMU model is not loaded"}
        if not samples:
            return {"available": False, "error": "samples is required"}

        rows: list[list[float]] = []
        for sample in samples:
            acceleration = sample.get("acceleration") or {}
            angular_velocity = sample.get("angularVelocity") or {}
            rows.append(
                [
                    float(acceleration.get("x", 0.0)),
                    float(acceleration.get("y", 0.0)),
                    float(acceleration.get("z", 0.0)),
                    float(angular_velocity.get("x", 0.0)),
                    float(angular_velocity.get("y", 0.0)),
                    float(angular_velocity.get("z", 0.0)),
                ]
            )
        channels = np.asarray(rows, dtype=np.float32).T
        if channels.shape[1] < window_size:
            channels = np.concatenate(
                [channels, np.repeat(channels[:, -1:], window_size - channels.shape[1], axis=1)], axis=1
            )
        elif channels.shape[1] > window_size:
            channels = channels[:, -window_size:]

        binary = self.binary.predict(channels)
        three_class = self.three_class.predict(channels)
        binary_risk = float(binary["probabilities"].get("1", 0.0))
        high_stage = float(three_class["probabilities"].get("2", 0.0))
        walk_stage = float(three_class["probabilities"].get("1", 0.0))
        score = int(max(0, min(100, round(20 + binary_risk * 45 + high_stage * 25 + walk_stage * 10))))
        level = "L4" if score >= 85 else "L3" if score >= 65 else "L2" if score >= 40 else "L1"
        return {
            "available": True,
            "modelType": "TUG_IMU_TEMPORAL_CNN",
            "windowSize": int(window_size),
            "inputShape": list(channels.shape),
            "binary": binary,
            "threeClass": three_class,
            "score": score,
            "level": level,
        }
