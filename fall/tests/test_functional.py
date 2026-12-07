from __future__ import annotations

import unittest

from app.config import load_config
from app.camera import CameraSource
from app.pose import PoseEstimator
from app.risk import FallRiskAnalyzer


class FunctionalSmokeTest(unittest.TestCase):
    def test_config_loads(self) -> None:
        cfg = load_config("config.example.yaml")
        self.assertGreater(cfg.camera.infer_fps, 0)
        self.assertGreater(cfg.risk.medium_threshold, cfg.risk.low_threshold)

    def test_synthetic_pipeline_produces_risk(self) -> None:
        cfg = load_config("config.example.yaml")
        cfg.camera.source_type = "synthetic"
        pose = PoseEstimator(cfg.pose, synthetic=True)
        risk = FallRiskAnalyzer(cfg.risk, cfg.camera.infer_fps)
        max_score = 0.0
        for i, packet in zip(range(260), CameraSource(cfg.camera).frames()):
            result = risk.update(pose.infer(packet.frame, packet.index), packet.timestamp)
            max_score = max(max_score, result.score)
            if i > 190 and max_score > cfg.risk.low_threshold:
                break
        self.assertGreater(max_score, cfg.risk.low_threshold)


if __name__ == "__main__":
    unittest.main()
