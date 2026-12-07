from __future__ import annotations

import asyncio
import logging
import threading
import time
from dataclasses import dataclass, field
from typing import Any

import cv2
import numpy as np

from app.camera import CameraSource
from app.config import AppConfig
from app.event_store import EventStore
from app.models import PoseResult, RiskLevel, RiskResult, RISK_LABELS
from app.pose import PoseEstimator, draw_pose
from app.risk import FallRiskAnalyzer
from app.vlm import VLMReviewer

LOGGER = logging.getLogger(__name__)


@dataclass
class PipelineState:
    running: bool = False
    started_at: float | None = None
    frames_seen: int = 0
    frames_inferred: int = 0
    frames_dropped: int = 0
    last_inference_ms: float = 0.0
    last_preview_encode_ms: float = 0.0
    latest_risk: dict[str, Any] = field(default_factory=dict)
    latest_event: dict[str, Any] | None = None
    error: str | None = None


class FallMonitorPipeline:
    def __init__(self, config: AppConfig):
        self.config = config
        synthetic_pose = config.camera.source_type == "synthetic" or config.pose.provider == "synthetic"
        self.camera = CameraSource(config.camera, config.ezviz)
        self.pose = PoseEstimator(config.pose, synthetic=synthetic_pose)
        self.risk = FallRiskAnalyzer(config.risk, config.camera.infer_fps)
        self.events = EventStore(config.events, config.encrypted_evidence)
        self.vlm = VLMReviewer(config.large_model, self.events.data_dir)
        self.state = PipelineState()
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._latest_jpeg: bytes | None = None
        self._latest_jpeg_seq = 0
        self._lock = threading.Lock()

    def start(self) -> None:
        if self.state.running:
            return
        self._stop_event.clear()
        self.state = PipelineState(running=True, started_at=time.time())
        self.camera.start_latest()
        self._thread = threading.Thread(target=self._run, name="fall-monitor", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        self.camera.stop_latest()
        self.state.running = False
        if self._thread and self._thread.is_alive():
            self._thread.join(timeout=2)

    def close(self) -> None:
        self.stop()
        self.events.close()

    def status(self) -> dict[str, Any]:
        with self._lock:
            return {
                "running": self.state.running,
                "started_at": self.state.started_at,
                "frames_seen": self.state.frames_seen,
                "frames_inferred": self.state.frames_inferred,
                "frames_dropped": self.state.frames_dropped,
                "last_inference_ms": self.state.last_inference_ms,
                "last_preview_encode_ms": self.state.last_preview_encode_ms,
                "latest_risk": self.state.latest_risk,
                "latest_event": self.state.latest_event,
                "error": self.state.error,
            }

    def latest_jpeg(self) -> bytes | None:
        with self._lock:
            return self._latest_jpeg

    async def mjpeg_stream(self):
        last_seq = -1
        while True:
            with self._lock:
                seq = self._latest_jpeg_seq
                jpeg = self._latest_jpeg
            if jpeg and seq != last_seq:
                last_seq = seq
                yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n"
            await asyncio.sleep(0.02)

    def _run(self) -> None:
        infer_interval = 1 / max(1, self.config.camera.infer_fps)
        preview_interval = 1 / max(1, self.config.camera.preview_fps)
        last_infer_at = 0.0
        last_preview_at = 0.0
        last_packet_index = -1
        latest_risk = RiskResult(0, RiskLevel.NORMAL, RISK_LABELS[RiskLevel.NORMAL], [], {})
        latest_pose = PoseResult(keypoints=np.empty((0, 3)), confidence=0.0)

        try:
            while not self._stop_event.is_set():
                packet = self.camera.latest(last_packet_index, timeout=0.5)
                if packet is None:
                    camera_error = self.camera.error()
                    if camera_error:
                        with self._lock:
                            self.state.error = camera_error
                    continue
                previous_packet_index = last_packet_index
                last_packet_index = packet.index
                if previous_packet_index >= 0:
                    self.state.frames_dropped += max(0, packet.index - previous_packet_index - 1)
                self.state.frames_seen = packet.index
                now = time.time()
                if now - last_infer_at >= infer_interval:
                    inference_started_at = time.perf_counter()
                    pose = self.pose.infer(packet.frame, packet.index)
                    self.state.last_inference_ms = round((time.perf_counter() - inference_started_at) * 1000, 1)
                    latest_pose = pose
                    if pose.valid:
                        latest_risk = self.risk.update(pose, packet.timestamp)
                    else:
                        latest_risk = RiskResult(
                            0,
                            RiskLevel.NORMAL,
                            "未检测到人体",
                            ["当前画面未检测到可分析人体"],
                            {},
                            packet.timestamp,
                        )
                    annotated = self._annotate_frame(packet.frame, latest_pose, latest_risk)
                    evidence = self._event_evidence_frame(packet.frame, latest_pose, latest_risk)
                    self.events.push_frame(evidence, packet.timestamp, packet.frame)
                    self.state.frames_inferred += 1
                    last_infer_at = now

                    if pose.valid:
                        event = self.events.maybe_save(evidence, latest_risk, packet.timestamp, packet.frame)
                        if event:
                            review = self.vlm.review_snapshot(event["snapshot"], latest_risk)
                            if review:
                                event = self.events.update(event["id"], {"large_model_review": review}) or event
                            self.state.latest_event = event
                if now - last_preview_at >= preview_interval:
                    annotated = self._annotate_frame(packet.frame, latest_pose, latest_risk)
                    self.events.push_frame(
                        self._event_evidence_frame(packet.frame, latest_pose, latest_risk), packet.timestamp, packet.frame
                    )
                    preview_source = (
                        annotated
                        if self.config.privacy.allow_management_live_preview
                        else self._event_evidence_frame(packet.frame, latest_pose, latest_risk)
                    )
                    preview = self._preview_frame(preview_source)
                    preview_started_at = time.perf_counter()
                    ok, jpeg = cv2.imencode(".jpg", preview, [int(cv2.IMWRITE_JPEG_QUALITY), 68])
                    self.state.last_preview_encode_ms = round((time.perf_counter() - preview_started_at) * 1000, 1)
                    if ok:
                        with self._lock:
                            self._latest_jpeg = jpeg.tobytes()
                            self._latest_jpeg_seq += 1
                            self.state.latest_risk = latest_risk.to_dict()
                            self.state.error = None
                    last_preview_at = now

        except Exception as exc:
            LOGGER.exception("Fall monitor pipeline failed")
            with self._lock:
                self.state.error = str(exc)
        finally:
            self.camera.stop_latest()
            self.state.running = False

    def _preview_frame(self, frame: np.ndarray) -> np.ndarray:
        width = self.config.camera.preview_width
        if width <= 0 or frame.shape[1] <= width:
            return frame
        scale = width / frame.shape[1]
        return cv2.resize(frame, (width, int(frame.shape[0] * scale)), interpolation=cv2.INTER_AREA)

    def _annotate_frame(self, frame: np.ndarray, pose: PoseResult, risk: RiskResult) -> np.ndarray:
        text = self._overlay_text(risk, pose.valid)
        if pose.valid:
            return draw_pose(frame, pose, text)
        return self._draw_status(frame, text)

    def _event_evidence_frame(self, frame: np.ndarray, pose: PoseResult, risk: RiskResult) -> np.ndarray:
        """Create the frame retained in event clips, separately from live preview."""
        if self.config.privacy.save_raw_snapshot:
            return self._annotate_frame(frame, pose, risk)

        private_frame = np.zeros_like(frame)
        text = self._overlay_text(risk, pose.valid)
        if self.config.privacy.draw_skeleton_snapshot and pose.valid:
            return draw_pose(private_frame, pose, text)
        return self._draw_status(private_frame, text)

    @staticmethod
    def _overlay_text(risk: RiskResult, has_person: bool) -> str:
        if not has_person or risk.label == "未检测到人体":
            return "NO PERSON"
        level_text = {
            RiskLevel.NORMAL: "NORMAL",
            RiskLevel.LOW: "LOW RISK",
            RiskLevel.MEDIUM: "MEDIUM RISK",
            RiskLevel.HIGH: "HIGH RISK",
            RiskLevel.FALL: "FALL",
        }.get(risk.level, "RISK")
        return f"{level_text} {risk.score:.2f}"

    @staticmethod
    def _draw_status(frame: np.ndarray, text: str) -> np.ndarray:
        output = frame.copy()
        cv2.rectangle(output, (16, 16), (360, 68), (20, 28, 38), -1)
        cv2.putText(output, text, (26, 48), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (245, 250, 255), 2)
        return output
