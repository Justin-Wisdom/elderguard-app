from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np


LEGACY_FEATURE_NAMES = [
    "body_angle",
    "angle_change",
    "center_drop_velocity",
    "hip_drop_velocity",
    "height_ratio",
    "sway",
    "foot_span_ratio",
]


class LegacyLinearRiskModel:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.available = False
        self.labels: list[int] = []
        self.mean: np.ndarray | None = None
        self.std: np.ndarray | None = None
        self.weights: np.ndarray | None = None
        self.bias: np.ndarray | None = None
        if self.path.exists():
            self._load()

    def predict_score(self, metrics: dict[str, float]) -> float | None:
        if not self.available:
            return None
        x = np.array([metrics.get(name, 0.0) for name in LEGACY_FEATURE_NAMES], dtype=float)
        assert self.mean is not None and self.std is not None
        assert self.weights is not None and self.bias is not None
        z = (x - self.mean) / self.std
        logits = z @ self.weights + self.bias
        probs = softmax_1d(logits)
        severity = np.array(self.labels, dtype=float) / 4.0
        return float(probs @ severity)

    def _load(self) -> None:
        data: dict[str, Any] = json.loads(self.path.read_text(encoding="utf-8"))
        self.labels = [int(x) for x in data["labels"]]
        self.mean = np.array(data["mean"], dtype=float)
        self.std = np.array(data["std"], dtype=float)
        self.weights = np.array(data["weights"], dtype=float)
        self.bias = np.array(data["bias"], dtype=float)
        self.available = True


class TorchRiskModel:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.available = False
        self.feature_names: list[str] = []
        self.labels: list[int] = []
        self.mean: np.ndarray | None = None
        self.std: np.ndarray | None = None
        self.model = None
        self.torch = None
        if self.path.exists():
            self._load()

    def _load(self) -> None:
        try:
            import torch
            from torch import nn
        except Exception:
            return

        checkpoint = torch.load(self.path, map_location="cpu")
        self.feature_names = [str(name) for name in checkpoint["feature_names"]]
        self.labels = [int(v) for v in checkpoint["labels"]]
        self.mean = checkpoint["mean"].detach().cpu().numpy().astype(float)
        self.std = checkpoint["std"].detach().cpu().numpy().astype(float)
        input_dim = int(checkpoint["input_dim"])
        num_classes = int(checkpoint["num_classes"])
        hidden_1 = max(32, min(128, input_dim * 2))
        hidden_2 = max(16, hidden_1 // 2)
        model = nn.Sequential(
            nn.Linear(input_dim, hidden_1),
            nn.ReLU(),
            nn.Dropout(0.15),
            nn.Linear(hidden_1, hidden_2),
            nn.ReLU(),
            nn.Dropout(0.10),
            nn.Linear(hidden_2, num_classes),
        )
        state_dict = checkpoint["state_dict"]
        if any(str(key).startswith("net.") for key in state_dict.keys()):
            state_dict = {str(key).replace("net.", "", 1): value for key, value in state_dict.items()}
        model.load_state_dict(state_dict)
        model.eval()
        self.model = model
        self.torch = torch
        self.available = True

    def predict(self, metrics: dict[str, float]) -> dict[str, Any] | None:
        if not self.available or self.model is None or self.torch is None:
            return None
        assert self.mean is not None and self.std is not None
        x = np.array([float(metrics.get(name, 0.0)) for name in self.feature_names], dtype=float)
        z = (x - self.mean) / self.std
        tensor = self.torch.tensor(z[None, :], dtype=self.torch.float32)
        with self.torch.no_grad():
            logits = self.model(tensor).cpu().numpy()[0]
        probs = softmax_1d(logits)
        pred_index = int(np.argmax(probs))
        pred_label = int(self.labels[pred_index])
        min_label = min(self.labels)
        max_label = max(self.labels)
        if max_label == min_label:
            severity_values = np.ones(len(self.labels), dtype=float)
        else:
            severity_values = (np.array(self.labels, dtype=float) - min_label) / (max_label - min_label)
        score = float(probs @ severity_values)
        return {
            "score": score,
            "predicted_label": pred_label,
            "probabilities": {str(label): float(probs[index]) for index, label in enumerate(self.labels)},
        }


class RuntimeRiskModel:
    def __init__(self, path: Path):
        self.path = Path(path)
        self.legacy = None
        self.torch_model = None
        if self.path.suffix.lower() == ".pt":
            self.torch_model = TorchRiskModel(self.path)
        else:
            self.legacy = LegacyLinearRiskModel(self.path)

    @property
    def available(self) -> bool:
        if self.torch_model is not None:
            return self.torch_model.available
        if self.legacy is not None:
            return self.legacy.available
        return False

    def predict_score(self, metrics: dict[str, float]) -> float | None:
        if self.torch_model is not None:
            result = self.torch_model.predict(metrics)
            return None if result is None else float(result["score"])
        if self.legacy is not None:
            return self.legacy.predict_score(metrics)
        return None

    def predict_details(self, metrics: dict[str, float]) -> dict[str, Any] | None:
        if self.torch_model is not None:
            return self.torch_model.predict(metrics)
        score = self.predict_score(metrics)
        if score is None:
            return None
        return {"score": score}


def softmax_1d(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exp = np.exp(shifted)
    return exp / np.sum(exp)
