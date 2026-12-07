from __future__ import annotations

import math
from collections import deque
from dataclasses import dataclass

import numpy as np

from app.config import RiskConfig
from app.models import PoseResult, RiskLevel, RiskResult, RISK_LABELS
from app.risk_model import RuntimeRiskModel


def joint_angle(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> float:
    ba = a - b
    bc = c - b
    denom = np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-6
    cosine = float(np.clip(np.dot(ba, bc) / denom, -1.0, 1.0))
    return float(np.degrees(np.arccos(cosine)))


@dataclass
class PoseSample:
    timestamp: float
    center_x: float
    center_y: float
    hip_x: float
    hip_y: float
    head_x: float
    head_y: float
    body_angle: float
    body_height: float
    foot_span: float
    shoulder_width: float
    hip_width: float
    knee_flexion: float
    sway: float
    shoulder_yaw: float
    valid: bool


class FallRiskAnalyzer:
    def __init__(self, config: RiskConfig, infer_fps: int):
        self.config = config
        self.model = RuntimeRiskModel(config.model_path)
        maxlen = max(8, int(config.window_seconds * max(1, infer_fps)))
        self.samples: deque[PoseSample] = deque(maxlen=maxlen)
        self.fall_started_at: float | None = None

    def update(self, pose: PoseResult, timestamp: float) -> RiskResult:
        sample = self._sample_from_pose(pose, timestamp)
        self.samples.append(sample)
        if not sample.valid or len([s for s in self.samples if s.valid]) < 3:
            return RiskResult(0, RiskLevel.NORMAL, RISK_LABELS[RiskLevel.NORMAL], [], {})

        legacy_metrics = self._legacy_metrics()
        k3da_metrics = self._k3da_metrics()
        score, reasons = self._rule_score(legacy_metrics)

        details = self.model.predict_details(k3da_metrics)
        if details is not None:
            pt_score = float(details["score"])
            k3da_metrics["model_score"] = pt_score
            blend = min(1.0, max(0.0, self.config.model_blend))
            score = (1 - blend) * score + blend * pt_score

            predicted_label = int(details.get("predicted_label", 0) or 0)
            if predicted_label >= 3 and "训练模型提示高风险动作模式" not in reasons:
                reasons.append("训练模型提示高风险动作模式")
            elif predicted_label == 2 and "训练模型提示动作稳定性下降" not in reasons:
                reasons.append("训练模型提示动作稳定性下降")

        level = self._level(score, legacy_metrics, timestamp)
        merged_metrics = {**legacy_metrics, **k3da_metrics}
        return RiskResult(score, level, RISK_LABELS[level], reasons, merged_metrics, timestamp)

    def _sample_from_pose(self, pose: PoseResult, timestamp: float) -> PoseSample:
        if not pose.valid or pose.keypoints.shape[0] < 17:
            return PoseSample(timestamp, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, False)

        kp = pose.keypoints

        def avg(indices: list[int]) -> np.ndarray | None:
            visible = [kp[i, :2] for i in indices if kp[i, 2] > 0.25]
            if not visible:
                return None
            return np.mean(np.array(visible, dtype=float), axis=0)

        shoulder = avg([5, 6])
        hip = avg([11, 12])
        head = avg([0])
        left_knee = avg([13])
        right_knee = avg([14])
        left_ankle = avg([15])
        right_ankle = avg([16])
        left_shoulder = avg([5])
        right_shoulder = avg([6])
        left_hip = avg([11])
        right_hip = avg([12])
        left_foot = avg([15])
        right_foot = avg([16])
        if (
            shoulder is None
            or hip is None
            or head is None
            or left_knee is None
            or right_knee is None
            or left_ankle is None
            or right_ankle is None
            or left_shoulder is None
            or right_shoulder is None
            or left_hip is None
            or right_hip is None
        ):
            return PoseSample(timestamp, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, False)

        dx = hip[0] - shoulder[0]
        dy = hip[1] - shoulder[1]
        body_angle = abs(math.degrees(math.atan2(dx, max(1.0, dy))))
        body_height = max(1.0, ((left_ankle[1] + right_ankle[1]) / 2.0) - head[1])
        if left_foot is not None and right_foot is not None:
            foot_span = abs(left_foot[0] - right_foot[0])
        else:
            foot_span = abs(left_ankle[0] - right_ankle[0])
        shoulder_width = float(np.linalg.norm(right_shoulder - left_shoulder))
        hip_width = float(np.linalg.norm(right_hip - left_hip))
        left_knee_angle = 180.0 - joint_angle(left_hip, left_knee, left_ankle)
        right_knee_angle = 180.0 - joint_angle(right_hip, right_knee, right_ankle)
        knee_flexion = float((left_knee_angle + right_knee_angle) / 2.0)
        sway = float((head[0] - hip[0]) / body_height)
        shoulder_vec = right_shoulder - left_shoulder
        shoulder_yaw = float(np.degrees(np.arctan2(shoulder_vec[1], shoulder_vec[0])))
        center_x = float((shoulder[0] + hip[0]) / 2.0)
        center_y = float((shoulder[1] + hip[1]) / 2.0)
        return PoseSample(
            timestamp=timestamp,
            center_x=center_x,
            center_y=center_y,
            hip_x=float(hip[0]),
            hip_y=float(hip[1]),
            head_x=float(head[0]),
            head_y=float(head[1]),
            body_angle=float(body_angle),
            body_height=float(body_height),
            foot_span=float(foot_span),
            shoulder_width=shoulder_width,
            hip_width=hip_width,
            knee_flexion=knee_flexion,
            sway=sway,
            shoulder_yaw=shoulder_yaw,
            valid=True,
        )

    def _valid_samples(self) -> list[PoseSample]:
        return [sample for sample in self.samples if sample.valid]

    def _legacy_metrics(self) -> dict[str, float]:
        valid = self._valid_samples()
        first, last = valid[0], valid[-1]
        dt = max(0.001, last.timestamp - first.timestamp)
        center_drop_velocity = (last.center_y - first.center_y) / dt
        hip_drop_velocity = (last.hip_y - first.hip_y) / dt
        angle_values = np.array([s.body_angle for s in valid], dtype=float)
        height_values = np.array([s.body_height for s in valid], dtype=float)
        foot_values = np.array([s.foot_span for s in valid], dtype=float)
        return {
            "body_angle": float(last.body_angle),
            "angle_change": float(angle_values.max() - angle_values.min()),
            "center_drop_velocity": float(center_drop_velocity),
            "hip_drop_velocity": float(hip_drop_velocity),
            "height_ratio": float(last.body_height / max(1.0, np.percentile(height_values, 90))),
            "sway": float(angle_values.std()),
            "foot_span_ratio": float(last.foot_span / max(1.0, np.percentile(foot_values, 75))),
        }

    @staticmethod
    def _summary(values: np.ndarray, prefix: str) -> dict[str, float]:
        return {
            f"{prefix}_mean": float(np.mean(values)),
            f"{prefix}_std": float(np.std(values)),
            f"{prefix}_max": float(np.max(values)),
            f"{prefix}_range": float(np.max(values) - np.min(values)),
        }

    def _k3da_metrics(self) -> dict[str, float]:
        valid = self._valid_samples()
        base_height = max(1.0, float(np.percentile([s.body_height for s in valid], 90)))
        center_xy = np.array([[s.center_x / base_height, s.center_y / base_height] for s in valid], dtype=float)
        head_y = np.array([s.head_y / base_height for s in valid], dtype=float)
        center_y = np.array([s.center_y / base_height for s in valid], dtype=float)
        body_angle = np.array([s.body_angle for s in valid], dtype=float)
        body_height = np.array([s.body_height / base_height for s in valid], dtype=float)
        sway = np.array([s.sway for s in valid], dtype=float)
        foot_span = np.array([s.foot_span / base_height for s in valid], dtype=float)
        shoulder_width = np.array([s.shoulder_width / base_height for s in valid], dtype=float)
        hip_width = np.array([s.hip_width / base_height for s in valid], dtype=float)
        knee_flexion = np.array([s.knee_flexion for s in valid], dtype=float)
        shoulder_yaw = np.unwrap(np.radians([s.shoulder_yaw for s in valid]))
        shoulder_yaw_deg = np.degrees(shoulder_yaw)

        center_step = np.linalg.norm(np.diff(center_xy, axis=0), axis=1) if len(center_xy) > 1 else np.array([0.0])
        vertical_step = np.abs(np.diff(center_y)) if len(center_y) > 1 else np.array([0.0])
        torso_angle_change = np.abs(np.diff(body_angle)) if len(body_angle) > 1 else np.array([0.0])
        foot_span_change = np.abs(np.diff(foot_span)) if len(foot_span) > 1 else np.array([0.0])
        path_length = float(np.sum(center_step))
        displacement = float(np.linalg.norm(center_xy[-1] - center_xy[0]))

        metrics: dict[str, float] = {
            "frame_count": float(len(valid)),
            "duration_frames": float(len(valid)),
            "path_length": path_length,
            "displacement": displacement,
            "path_efficiency": float(displacement / (path_length + 1e-6)),
            "spine_vertical_range": float(np.max(center_y) - np.min(center_y)),
            "head_vertical_range": float(np.max(head_y) - np.min(head_y)),
            "forward_range": float(np.max(center_xy[:, 0]) - np.min(center_xy[:, 0])),
            "lateral_range": float(np.max(sway) - np.min(sway)),
            "shoulder_yaw_range": float(np.max(shoulder_yaw_deg) - np.min(shoulder_yaw_deg)),
        }
        metrics.update(self._summary(body_angle, "torso_angle"))
        metrics.update(self._summary(body_height, "body_height"))
        metrics.update(self._summary(sway, "sway"))
        metrics.update(self._summary(foot_span, "foot_span"))
        metrics.update(self._summary(shoulder_width, "shoulder_width"))
        metrics.update(self._summary(hip_width, "hip_width"))
        metrics.update(self._summary(knee_flexion, "knee_flexion"))
        metrics.update(self._summary(center_step, "center_step"))
        metrics.update(self._summary(vertical_step, "vertical_step"))
        metrics.update(self._summary(torso_angle_change, "torso_angle_change"))
        metrics.update(self._summary(foot_span_change, "foot_span_change"))
        return metrics

    def _rule_score(self, metrics: dict[str, float]) -> tuple[float, list[str]]:
        components: list[float] = []
        reasons: list[str] = []

        angle_score = min(1.0, max(0.0, (metrics["body_angle"] - 12) / 55))
        components.append(angle_score * 0.28)
        if metrics["body_angle"] > 28:
            reasons.append("躯干倾斜角异常增大")

        drop_score = min(1.0, max(0.0, (metrics["hip_drop_velocity"] - 45) / 260))
        components.append(drop_score * 0.28)
        if metrics["hip_drop_velocity"] > 90:
            reasons.append("髋部快速下沉")

        height_score = min(1.0, max(0.0, (0.82 - metrics["height_ratio"]) / 0.42))
        components.append(height_score * 0.18)
        if metrics["height_ratio"] < 0.7:
            reasons.append("人体高度明显降低")

        sway_score = min(1.0, max(0.0, (metrics["sway"] - 4) / 22))
        components.append(sway_score * 0.16)
        if metrics["sway"] > 10:
            reasons.append("短时晃动幅度偏大")

        foot_score = min(1.0, max(0.0, (metrics["foot_span_ratio"] - 1.25) / 1.2))
        components.append(foot_score * 0.10)
        if metrics["foot_span_ratio"] > 1.5:
            reasons.append("支撑步态异常")

        score = min(1.0, sum(components))
        if not reasons and score > self.config.low_threshold:
            reasons.append("综合姿态风险升高")
        return score, reasons

    def _level(self, score: float, metrics: dict[str, float], timestamp: float) -> RiskLevel:
        fall_like = (
            score >= self.config.fall_threshold
            or (metrics["body_angle"] > 62 and metrics["height_ratio"] < 0.58)
        )
        if fall_like:
            if self.fall_started_at is None:
                self.fall_started_at = timestamp
            if timestamp - self.fall_started_at >= self.config.fall_confirm_seconds:
                return RiskLevel.FALL
            return RiskLevel.HIGH

        self.fall_started_at = None
        if score >= self.config.high_threshold:
            return RiskLevel.HIGH
        if score >= self.config.medium_threshold:
            return RiskLevel.MEDIUM
        if score >= self.config.low_threshold:
            return RiskLevel.LOW
        return RiskLevel.NORMAL
