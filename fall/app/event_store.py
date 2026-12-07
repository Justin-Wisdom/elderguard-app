from __future__ import annotations

import json
import time
import uuid
from collections import deque
from dataclasses import dataclass
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

import cv2
import numpy as np

from app.config import EncryptedEvidenceConfig, EventConfig
from app.evidence_crypto import EncryptedEvidenceWriter
from app.models import RiskResult


@dataclass
class PendingClip:
    event_id: str
    clip_path: Path
    deadline: float
    fps: int
    frames: list[np.ndarray]


@dataclass
class PendingEncryptedEvidence:
    event_id: str
    deadline: float
    fps: int
    frames: list[np.ndarray]
    anchor_frame: np.ndarray
    anchor_timestamp: float


class EventStore:
    def __init__(self, config: EventConfig, encrypted_evidence: EncryptedEvidenceConfig):
        self.config = config
        self.data_dir = Path(config.data_dir)
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self._last_event_at = 0.0
        self._events: list[dict[str, Any]] = []
        self._frame_buffer: deque[tuple[float, np.ndarray]] = deque()
        self._raw_frame_buffer: deque[tuple[float, np.ndarray]] = deque()
        self._pending_clip: PendingClip | None = None
        self._pending_encrypted_evidence: PendingEncryptedEvidence | None = None
        self._clip_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="clip-writer")
        self._encrypted_evidence = EncryptedEvidenceWriter(encrypted_evidence, self.data_dir)
        self._evidence_retention_seconds = max(1, encrypted_evidence.retention_hours) * 3600
        self._load_existing()
        self._cleanup_expired_evidence()

    def _load_existing(self) -> None:
        for path in sorted(self.data_dir.glob("*.json"))[-100:]:
            try:
                self._events.append(json.loads(path.read_text(encoding="utf-8")))
            except Exception:
                continue

    def _cleanup_expired_evidence(self) -> None:
        """Delete expired event artifacts as a group; no raw data is retained indefinitely."""
        cutoff = time.time() - self._evidence_retention_seconds
        retained: list[dict[str, Any]] = []
        for event in self._events:
            created_at = float(event.get("created_at") or 0)
            if created_at >= cutoff:
                retained.append(event)
                continue
            event_id = str(event.get("id") or "")
            if not event_id:
                continue
            for extension in (".json", ".jpg", ".mp4", ".avi", ".egclip"):
                (self.data_dir / f"{event_id}{extension}").unlink(missing_ok=True)
        self._events = retained[-100:]

    def push_frame(
        self,
        frame: np.ndarray,
        timestamp: float | None = None,
        confidential_frame: np.ndarray | None = None,
    ) -> None:
        now = timestamp or time.time()
        frame_copy = frame.copy()
        self._frame_buffer.append((now, frame_copy))
        if self._encrypted_evidence.enabled and confidential_frame is not None:
            self._raw_frame_buffer.append((now, confidential_frame.copy()))
        self._prune_buffer(now)

        if self._pending_clip is None:
            return

        self._pending_clip.frames.append(frame_copy)
        if self._pending_encrypted_evidence is not None and confidential_frame is not None:
            self._pending_encrypted_evidence.frames.append(confidential_frame.copy())
        if now >= self._pending_clip.deadline:
            self._finalize_pending_clip()

    def maybe_save(
        self,
        frame: np.ndarray,
        risk: RiskResult,
        timestamp: float | None = None,
        confidential_frame: np.ndarray | None = None,
    ) -> dict[str, Any] | None:
        now = timestamp or time.time()
        if int(risk.level) < 2:
            return None
        if now - self._last_event_at < self.config.cooldown_seconds:
            return None

        self._last_event_at = now
        event_id = uuid.uuid4().hex[:12]
        image_name = f"{event_id}.jpg"
        json_name = f"{event_id}.json"
        clip_name = f"{event_id}.mp4"
        image_path = self.data_dir / image_name

        cv2.imwrite(str(image_path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), self.config.snapshot_quality])
        event = {
            "id": event_id,
            "created_at": now,
            "risk": risk.to_dict(),
            "snapshot": f"/events/{image_name}",
            "clip": f"/events/{clip_name}",
            "clip_status": "processing",
            "encrypted_evidence": {"status": "disabled"},
        }
        self._persist_event(event)

        pre_frames = [
            saved_frame.copy()
            for ts, saved_frame in self._frame_buffer
            if ts >= now - self.config.clip_seconds_before
        ]
        if not pre_frames:
            pre_frames = [frame.copy()]

        self._pending_clip = PendingClip(
            event_id=event_id,
            clip_path=self.data_dir / clip_name,
            deadline=now + self.config.clip_seconds_after,
            fps=max(1, self.config.clip_fps),
            frames=pre_frames,
        )
        if self._encrypted_evidence.enabled and int(risk.level) >= self._encrypted_evidence.config.minimum_level:
            raw_pre_frames = [
                saved_frame.copy()
                for ts, saved_frame in self._raw_frame_buffer
                if ts >= now - self.config.clip_seconds_before
            ]
            if not raw_pre_frames and confidential_frame is not None:
                raw_pre_frames = [confidential_frame.copy()]
            if raw_pre_frames:
                self._pending_encrypted_evidence = PendingEncryptedEvidence(
                    event_id=event_id,
                    deadline=now + self.config.clip_seconds_after,
                    fps=max(1, self.config.clip_fps),
                    frames=raw_pre_frames,
                    anchor_frame=confidential_frame.copy()
                    if confidential_frame is not None
                    else raw_pre_frames[-1].copy(),
                    anchor_timestamp=now,
                )
                event["encrypted_evidence"] = {"status": "processing"}
                self.update(event_id, event)
        return event

    def recent(self, limit: int = 30) -> list[dict[str, Any]]:
        return list(reversed(self._events[-limit:]))

    def update(self, event_id: str, patch: dict[str, Any]) -> dict[str, Any] | None:
        for event in self._events:
            if event.get("id") == event_id:
                event.update(patch)
                self._write_event_json(event_id, event)
                return event
        return None

    def _persist_event(self, event: dict[str, Any]) -> None:
        self._events.append(event)
        self._events = self._events[-100:]
        self._write_event_json(str(event["id"]), event)

    def _write_event_json(self, event_id: str, event: dict[str, Any]) -> None:
        path = self.data_dir / f"{event_id}.json"
        path.write_text(json.dumps(event, ensure_ascii=False, indent=2), encoding="utf-8")

    def _prune_buffer(self, now: float) -> None:
        keep_after = now - max(self.config.clip_seconds_before + 1, 2)
        while self._frame_buffer and self._frame_buffer[0][0] < keep_after:
            self._frame_buffer.popleft()
        while self._raw_frame_buffer and self._raw_frame_buffer[0][0] < keep_after:
            self._raw_frame_buffer.popleft()

    def _finalize_pending_clip(self) -> None:
        pending = self._pending_clip
        pending_encrypted_evidence = self._pending_encrypted_evidence
        self._pending_clip = None
        self._pending_encrypted_evidence = None
        if pending is None:
            return

        # Encoding a clip can take hundreds of milliseconds. Keep it off the
        # capture/inference thread so the live preview never pauses on events.
        self._clip_executor.submit(self._finalize_clip_async, pending)
        if pending_encrypted_evidence is not None:
            self._clip_executor.submit(self._finalize_encrypted_evidence_async, pending_encrypted_evidence)

    def _finalize_clip_async(self, pending: PendingClip) -> None:
        final_path = self._write_video_clip(pending.clip_path, pending.frames, pending.fps)
        patch: dict[str, Any]
        if final_path is None:
            patch = {"clip_status": "failed", "clip": ""}
        else:
            patch = {
                "clip_status": "ready",
                "clip": f"/events/{final_path.name}",
            }
        self.update(pending.event_id, patch)

    def _finalize_encrypted_evidence_async(self, pending: PendingEncryptedEvidence) -> None:
        evidence = self._encrypted_evidence.write(
            pending.event_id,
            pending.frames,
            pending.fps,
            anchor_frame=pending.anchor_frame,
            anchor_timestamp=pending.anchor_timestamp,
        )
        self.update(
            pending.event_id,
            {"encrypted_evidence": evidence or {"status": "unavailable"}},
        )

    def close(self) -> None:
        self._clip_executor.shutdown(wait=True)

    def _write_video_clip(
        self,
        clip_path: Path,
        frames: list[np.ndarray],
        fps: int,
    ) -> Path | None:
        if not frames:
            return None

        height, width = frames[0].shape[:2]
        primary = self._write_video_file(clip_path, frames, fps, width, height, self.config.clip_codec)
        if primary is not None:
            return primary

        fallback_path = clip_path.with_suffix(".avi")
        fallback = self._write_video_file(fallback_path, frames, fps, width, height, "MJPG")
        return fallback

    @staticmethod
    def _write_video_file(
        path: Path,
        frames: list[np.ndarray],
        fps: int,
        width: int,
        height: int,
        codec: str,
    ) -> Path | None:
        fourcc = cv2.VideoWriter_fourcc(*codec[:4])
        writer = cv2.VideoWriter(str(path), fourcc, fps, (width, height))
        if not writer.isOpened():
            return None

        try:
            for frame in frames:
                if frame.shape[1] != width or frame.shape[0] != height:
                    frame = cv2.resize(frame, (width, height))
                writer.write(frame)
        finally:
            writer.release()
        return path
