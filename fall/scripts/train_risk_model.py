from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path

import numpy as np

FEATURES = [
    "body_angle",
    "angle_change",
    "center_drop_velocity",
    "hip_drop_velocity",
    "height_ratio",
    "sway",
    "foot_span_ratio",
]


def load_csv(path: Path) -> tuple[np.ndarray, np.ndarray]:
    xs: list[list[float]] = []
    ys: list[int] = []
    with path.open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            xs.append([float(row[name]) for name in FEATURES])
            ys.append(int(row["label"]))
    return np.array(xs, dtype=float), np.array(ys, dtype=int)


def one_hot(y_index: np.ndarray, classes: int) -> np.ndarray:
    out = np.zeros((len(y_index), classes), dtype=float)
    out[np.arange(len(y_index)), y_index] = 1.0
    return out


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - logits.max(axis=1, keepdims=True)
    exp = np.exp(shifted)
    return exp / exp.sum(axis=1, keepdims=True)


def train(x: np.ndarray, y: np.ndarray, epochs: int, lr: float) -> dict[str, np.ndarray | list[int]]:
    labels = sorted(int(v) for v in set(y.tolist()))
    label_to_index = {label: idx for idx, label in enumerate(labels)}
    y_index = np.array([label_to_index[int(v)] for v in y], dtype=int)
    y_onehot = one_hot(y_index, len(labels))

    mean = x.mean(axis=0)
    std = x.std(axis=0) + 1e-6
    z = (x - mean) / std

    rng = np.random.default_rng(202617)
    weights = rng.normal(0, 0.03, size=(z.shape[1], len(labels)))
    bias = np.zeros(len(labels), dtype=float)

    for _ in range(epochs):
        probs = softmax(z @ weights + bias)
        error = probs - y_onehot
        weights -= lr * (z.T @ error / len(z))
        bias -= lr * error.mean(axis=0)

    return {"labels": labels, "mean": mean, "std": std, "weights": weights, "bias": bias}


def evaluate(model: dict[str, np.ndarray | list[int]], x: np.ndarray, y: np.ndarray) -> dict[str, float | list[list[int]]]:
    labels = [int(v) for v in model["labels"]]  # type: ignore[index]
    mean = model["mean"]  # type: ignore[assignment]
    std = model["std"]  # type: ignore[assignment]
    weights = model["weights"]  # type: ignore[assignment]
    bias = model["bias"]  # type: ignore[assignment]
    z = (x - mean) / std
    probs = softmax(z @ weights + bias)
    pred = np.array([labels[i] for i in probs.argmax(axis=1)], dtype=int)

    accuracy = float((pred == y).mean())
    recalls: list[float] = []
    matrix: list[list[int]] = []
    for label in labels:
        mask = y == label
        recalls.append(float((pred[mask] == label).mean()) if mask.any() else 0.0)
        matrix.append([int(((y == label) & (pred == other)).sum()) for other in labels])
    return {
        "accuracy": accuracy,
        "macro_recall": float(np.mean(recalls)),
        "labels": labels,
        "confusion_matrix": matrix,
    }


def serializable(model: dict[str, np.ndarray | list[int]]) -> dict[str, object]:
    return {
        "feature_names": FEATURES,
        "labels": model["labels"],
        "mean": np.asarray(model["mean"]).tolist(),
        "std": np.asarray(model["std"]).tolist(),
        "weights": np.asarray(model["weights"]).tolist(),
        "bias": np.asarray(model["bias"]).tolist(),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data/training/fall_risk_features.csv")
    parser.add_argument("--model", default="models/risk_linear_model.json")
    parser.add_argument("--report", default="reports/training_report.json")
    parser.add_argument("--epochs", type=int, default=600)
    parser.add_argument("--lr", type=float, default=0.08)
    args = parser.parse_args()

    x, y = load_csv(Path(args.data))
    order = np.random.default_rng(202617).permutation(len(x))
    split = int(len(x) * 0.8)
    train_idx, test_idx = order[:split], order[split:]
    model = train(x[train_idx], y[train_idx], args.epochs, args.lr)
    report = {
        "train": evaluate(model, x[train_idx], y[train_idx]),
        "test": evaluate(model, x[test_idx], y[test_idx]),
        "samples": int(len(x)),
        "train_samples": int(len(train_idx)),
        "test_samples": int(len(test_idx)),
    }

    model_path = Path(args.model)
    report_path = Path(args.report)
    model_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    model_path.write_text(json.dumps(serializable(model), ensure_ascii=False, indent=2), encoding="utf-8")
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
