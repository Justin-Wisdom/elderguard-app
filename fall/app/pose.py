from __future__ import annotations

import logging
import math

import cv2
import numpy as np

from app.config import PoseConfig
from app.models import PoseResult

LOGGER = logging.getLogger(__name__)

COCO_EDGES = [
    (5, 6), (5, 7), (7, 9), (6, 8), (8, 10),
    (5, 11), (6, 12), (11, 12), (11, 13), (13, 15),
    (12, 14), (14, 16), (0, 5), (0, 6),
]


class PoseEstimator:
    def __init__(self, config: PoseConfig, synthetic: bool = False):
        self.config = config
        self.synthetic = synthetic
        self.model = None
        if not synthetic and config.provider == "yolo":
            self._load_yolo()

    def _load_yolo(self) -> None:
        try:
            from ultralytics import YOLO

            self.model = YOLO(self.config.model_path)
        except Exception as exc:
            LOGGER.warning("YOLO pose model unavailable, using synthetic keypoints: %s", exc)
            self.synthetic = True

    def infer(self, frame: np.ndarray, frame_index: int = 0) -> PoseResult:
        if self.synthetic or self.model is None:
            return self._synthetic_pose(frame, frame_index)

        results = self.model.predict(
            frame,
            conf=self.config.confidence,
            imgsz=self.config.image_size,
            device=None if self.config.device == "auto" else self.config.device,
            verbose=False,
        )
        if not results:
            return PoseResult(keypoints=np.empty((0, 3)), confidence=0)

        result = results[0]
        if result.keypoints is None or result.keypoints.xy is None:
            return PoseResult(keypoints=np.empty((0, 3)), confidence=0)

        keypoints_xy = result.keypoints.xy.cpu().numpy()
        keypoints_conf = result.keypoints.conf.cpu().numpy()
        if len(keypoints_xy) == 0:
            return PoseResult(keypoints=np.empty((0, 3)), confidence=0)

        person_index = int(np.nanargmax(keypoints_conf.mean(axis=1)))
        xy = keypoints_xy[person_index]
        conf = keypoints_conf[person_index]
        keypoints = np.concatenate([xy, conf[:, None]], axis=1)
        bbox = None
        if result.boxes is not None and len(result.boxes.xyxy) > person_index:
            x1, y1, x2, y2 = result.boxes.xyxy[person_index].cpu().numpy().astype(int).tolist()
            bbox = (x1, y1, x2, y2)
        return PoseResult(keypoints=keypoints, confidence=float(conf.mean()), bbox=bbox)

    def _synthetic_pose(self, frame: np.ndarray, frame_index: int) -> PoseResult:
        height, width = frame.shape[:2]
        cycle = (frame_index % 260) / 260
        x = 220 + 440 * cycle
        y = 300 + 12 * math.sin(frame_index / 9)
        if 0.58 < cycle < 0.76:
            fall_phase = (cycle - 0.58) / 0.18
            y += fall_phase * 230
            lean = fall_phase * 360
        else:
            lean = 20 * math.sin(frame_index / 13)

        pts = np.zeros((17, 3), dtype=float)
        pts[:, 2] = 0.9
        pts[0, :2] = [x + lean, y - 145]
        pts[5, :2] = [x - 28 + lean / 2, y - 108]
        pts[6, :2] = [x + 30 + lean / 2, y - 106]
        pts[11, :2] = [x - 26, y - 48]
        pts[12, :2] = [x + 28, y - 46]
        pts[13, :2] = [x - 36, y + 4]
        pts[14, :2] = [x + 38, y + 2]
        pts[15, :2] = [x - 38, y + 45]
        pts[16, :2] = [x + 42, y + 45]
        pts[7, :2] = [x - 62 + lean / 2, y - 76]
        pts[8, :2] = [x + 66 + lean / 2, y - 76]
        pts[9, :2] = [x - 74 + lean / 2, y - 42]
        pts[10, :2] = [x + 78 + lean / 2, y - 44]
        pts[:, 0] = np.clip(pts[:, 0], 0, width - 1)
        pts[:, 1] = np.clip(pts[:, 1], 0, height - 1)
        return PoseResult(keypoints=pts, confidence=0.9)


def draw_pose(frame: np.ndarray, pose: PoseResult, risk_label: str = "") -> np.ndarray:
    output = frame.copy()
    if pose.valid:
        for i, j in COCO_EDGES:
            if pose.keypoints[i, 2] > 0.2 and pose.keypoints[j, 2] > 0.2:
                p1 = tuple(pose.keypoints[i, :2].astype(int))
                p2 = tuple(pose.keypoints[j, :2].astype(int))
                cv2.line(output, p1, p2, (20, 180, 120), 2, cv2.LINE_AA)
        for x, y, conf in pose.keypoints:
            if conf > 0.2:
                cv2.circle(output, (int(x), int(y)), 3, (25, 105, 240), -1, cv2.LINE_AA)
        if pose.bbox:
            cv2.rectangle(output, pose.bbox[:2], pose.bbox[2:], (20, 180, 120), 2)

    if risk_label:
        cv2.rectangle(output, (16, 16), (360, 70), (20, 28, 38), -1)
        cv2.putText(output, risk_label, (28, 52), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (245, 250, 255), 2)
    return output
