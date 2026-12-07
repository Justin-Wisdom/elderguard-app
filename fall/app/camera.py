from __future__ import annotations

import math
import logging
import os
import threading
import time
from collections.abc import Iterator

import cv2
import numpy as np

from app.config import CameraConfig, EzvizConfig
from app.ezviz import EzvizClient
from app.models import FramePacket


LOGGER = logging.getLogger(__name__)


class CameraSource:
    def __init__(self, config: CameraConfig, ezviz_config: EzvizConfig | None = None):
        self.config = config
        self.ezviz_config = ezviz_config
        self._index = 0
        self._latest_packet: FramePacket | None = None
        self._latest_lock = threading.Lock()
        self._latest_ready = threading.Event()
        self._capture_stop = threading.Event()
        self._capture_thread: threading.Thread | None = None
        self._error: str | None = None
        self._error_lock = threading.Lock()

    def start_latest(self) -> None:
        if self._capture_thread and self._capture_thread.is_alive():
            return
        self._capture_stop.clear()
        self._latest_ready.clear()
        self._set_error(None)
        self._capture_thread = threading.Thread(
            target=self._capture_latest_loop,
            name="camera-capture",
            daemon=True,
        )
        self._capture_thread.start()

    def stop_latest(self) -> None:
        self._capture_stop.set()
        self._latest_ready.set()
        if self._capture_thread and self._capture_thread.is_alive():
            self._capture_thread.join(timeout=2)
        self._capture_thread = None

    def latest(self, last_index: int = -1, timeout: float = 0.5) -> FramePacket | None:
        deadline = time.monotonic() + timeout
        while not self._capture_stop.is_set():
            with self._latest_lock:
                packet = self._latest_packet
            if packet is not None and packet.index != last_index:
                return packet
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                return None
            self._latest_ready.clear()
            self._latest_ready.wait(min(remaining, 0.1))
        return None

    def error(self) -> str | None:
        with self._error_lock:
            return self._error

    def _set_error(self, message: str | None) -> None:
        with self._error_lock:
            self._error = message

    def _capture_latest_loop(self) -> None:
        try:
            while not self._capture_stop.is_set():
                try:
                    for packet in self.frames():
                        if self._capture_stop.is_set():
                            break
                        # The inference loop always consumes the newest frame. Dropping
                        # stale frames prevents camera buffering from becoming latency.
                        with self._latest_lock:
                            self._latest_packet = packet
                        self._set_error(None)
                        self._latest_ready.set()
                    if self.config.source_type == "file":
                        break
                except Exception as exc:
                    message = str(exc)
                    LOGGER.warning("Camera capture will retry: %s", message)
                    self._set_error(message)
                    self._latest_ready.set()

                if not self._capture_stop.is_set():
                    time.sleep(self.config.reconnect_seconds)
        finally:
            self._latest_ready.set()

    def frames(self) -> Iterator[FramePacket]:
        if self.config.source_type == "synthetic":
            yield from self._synthetic_frames()
            return

        source: str | int
        if self.config.source_type == "webcam":
            source = int(self.config.url or 0)
        elif self.config.source_type == "ezviz":
            if self.ezviz_config is None:
                raise RuntimeError("EZVIZ camera source selected without ezviz config.")
            client = EzvizClient(self.ezviz_config)
            if self.ezviz_config.auto_configure_h264:
                self._ensure_ezviz_h264(client)
            source = client.live_address().url
        else:
            source = self.config.url

        if self.config.source_type == "rtsp":
            os.environ["OPENCV_FFMPEG_CAPTURE_OPTIONS"] = (
                f"rtsp_transport;{self.config.rtsp_transport}"
            )

        while True:
            cap = cv2.VideoCapture(source, cv2.CAP_FFMPEG)
            if not cap.isOpened():
                time.sleep(self.config.reconnect_seconds)
                continue
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            live_frame_interval = 1.0 / max(1, self.config.input_fps)
            last_emit_at = 0.0

            while cap.isOpened():
                if self._capture_stop.is_set():
                    break
                ok, frame = cap.read()
                if not ok:
                    break
                if self.config.source_type in {"ezviz", "rtsp", "webcam"}:
                    now = time.time()
                    wait_seconds = live_frame_interval - (now - last_emit_at)
                    if wait_seconds > 0:
                        time.sleep(wait_seconds)
                    last_emit_at = time.time()
                yield self._packet(frame)

            cap.release()
            if self._capture_stop.is_set():
                break
            if self.config.source_type == "file":
                break
            time.sleep(self.config.reconnect_seconds)

    def _ensure_ezviz_h264(self, client: EzvizClient) -> None:
        """Keep both camera streams on the decoder-compatible H.264 codec."""
        # The EZVIZ API represents H.264 as encodeType "1" and H.265 as "2".
        for stream_type in (1, 2):
            try:
                current = client.video_encode(stream_type=stream_type)
                if str(current.get("encodeType", "")) == "1":
                    continue
                client.switch_video_encode("H264", stream_type=stream_type)
                LOGGER.info("Switched EZVIZ stream %s to H.264", stream_type)
            except Exception as exc:
                # Do not make a temporary platform configuration failure stop an
                # otherwise usable live stream; capture reports its own error.
                LOGGER.warning("Unable to verify EZVIZ stream %s codec: %s", stream_type, exc)

    def _packet(self, frame: np.ndarray) -> FramePacket:
        if self.config.frame_width > 0 and frame.shape[1] > self.config.frame_width:
            scale = self.config.frame_width / frame.shape[1]
            frame = cv2.resize(frame, (self.config.frame_width, int(frame.shape[0] * scale)))
        self._index += 1
        return FramePacket(frame=frame, index=self._index)

    def _synthetic_frames(self) -> Iterator[FramePacket]:
        fps = max(1, self.config.input_fps)
        width, height = 960, 540
        frame_delay = 1 / fps
        t = 0
        while True:
            frame = np.full((height, width, 3), (245, 247, 250), dtype=np.uint8)
            cv2.rectangle(frame, (0, height - 80), (width, height), (220, 226, 235), -1)
            cv2.putText(
                frame,
                "Synthetic C6C stream - replace config.camera.url with Ezviz RTSP",
                (24, 36),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                (50, 70, 90),
                2,
                cv2.LINE_AA,
            )

            cycle = (t % 260) / 260
            x = int(220 + 440 * cycle)
            y = int(300 + 12 * math.sin(t / 9))
            if 0.58 < cycle < 0.76:
                fall_phase = (cycle - 0.58) / 0.18
                y += int(fall_phase * 230)
                lean = int(fall_phase * 360)
            else:
                lean = int(20 * math.sin(t / 13))

            self._draw_person(frame, x, min(y, 430), lean)
            self._index += 1
            yield FramePacket(frame=frame, timestamp=time.time(), index=self._index)
            t += 1
            time.sleep(frame_delay)

    @staticmethod
    def _draw_person(frame: np.ndarray, x: int, y: int, lean: int) -> None:
        head = (x + lean, y - 145)
        neck = (x + lean // 2, y - 105)
        hip = (x, y - 45)
        left_foot = (x - 36, y + 45)
        right_foot = (x + 42, y + 45)
        color = (45, 95, 180)
        cv2.circle(frame, head, 18, color, -1)
        cv2.line(frame, neck, hip, color, 8)
        cv2.line(frame, neck, (x - 52 + lean // 2, y - 58), color, 6)
        cv2.line(frame, neck, (x + 58 + lean // 2, y - 62), color, 6)
        cv2.line(frame, hip, left_foot, color, 7)
        cv2.line(frame, hip, right_foot, color, 7)
