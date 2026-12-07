from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path

FEATURES = [
    "body_angle",
    "angle_change",
    "center_drop_velocity",
    "hip_drop_velocity",
    "height_ratio",
    "sway",
    "foot_span_ratio",
]


def clipped(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def sample_row(label: int) -> dict[str, float | int]:
    if label == 0:
        row = {
            "body_angle": random.gauss(7, 3),
            "angle_change": random.gauss(7, 3),
            "center_drop_velocity": random.gauss(0, 12),
            "hip_drop_velocity": random.gauss(0, 12),
            "height_ratio": random.gauss(1.0, 0.04),
            "sway": random.gauss(2, 1),
            "foot_span_ratio": random.gauss(1.0, 0.12),
        }
    elif label == 1:
        row = {
            "body_angle": random.gauss(18, 6),
            "angle_change": random.gauss(18, 6),
            "center_drop_velocity": random.gauss(25, 20),
            "hip_drop_velocity": random.gauss(28, 20),
            "height_ratio": random.gauss(0.92, 0.08),
            "sway": random.gauss(7, 3),
            "foot_span_ratio": random.gauss(1.15, 0.18),
        }
    elif label == 2:
        row = {
            "body_angle": random.gauss(38, 9),
            "angle_change": random.gauss(36, 10),
            "center_drop_velocity": random.gauss(65, 30),
            "hip_drop_velocity": random.gauss(70, 30),
            "height_ratio": random.gauss(0.78, 0.12),
            "sway": random.gauss(13, 5),
            "foot_span_ratio": random.gauss(1.35, 0.25),
        }
    else:
        row = {
            "body_angle": random.gauss(68, 10),
            "angle_change": random.gauss(58, 12),
            "center_drop_velocity": random.gauss(150, 55),
            "hip_drop_velocity": random.gauss(165, 55),
            "height_ratio": random.gauss(0.52, 0.12),
            "sway": random.gauss(22, 7),
            "foot_span_ratio": random.gauss(1.55, 0.35),
        }
    row["body_angle"] = clipped(row["body_angle"], 0, 90)
    row["angle_change"] = clipped(row["angle_change"], 0, 90)
    row["height_ratio"] = clipped(row["height_ratio"], 0.25, 1.15)
    row["foot_span_ratio"] = clipped(row["foot_span_ratio"], 0.5, 2.8)
    row["label"] = label
    return row


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="data/training/fall_risk_features.csv")
    parser.add_argument("--samples-per-class", type=int, default=80)
    parser.add_argument("--seed", type=int, default=202617)
    args = parser.parse_args()

    random.seed(args.seed)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    labels = [0, 1, 2, 4]
    rows = [sample_row(label) for label in labels for _ in range(args.samples_per_class)]
    random.shuffle(rows)

    with output.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=FEATURES + ["label"])
        writer.writeheader()
        writer.writerows(rows)
    print(f"wrote {len(rows)} rows to {output}")


if __name__ == "__main__":
    main()
