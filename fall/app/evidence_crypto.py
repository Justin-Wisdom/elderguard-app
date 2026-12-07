from __future__ import annotations

import base64
import io
import json
import logging
import os
import time
import urllib.error
import urllib.request
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.config import EncryptedEvidenceConfig

LOGGER = logging.getLogger(__name__)
MAGIC = b"EGCE1"
FORMAT = "elderguard.encrypted-jpeg-zip.v2"


@dataclass(frozen=True)
class Recipient:
    recipient_id: str
    public_key_pem: str


class RecipientKeyProvider:
    def __init__(self, config: EncryptedEvidenceConfig):
        self.config = config
        self._cached: list[Recipient] = []
        self._expires_at = 0.0

    def get(self) -> list[Recipient]:
        debug_recipient_id = self.config.debug_recipient_id.strip()
        debug_public_key = self.config.debug_public_key_pem.strip()
        if debug_recipient_id and debug_public_key:
            return [Recipient(debug_recipient_id, debug_public_key)]
        if time.time() < self._expires_at:
            return self._cached
        if not self.config.backend_url or not self.config.edge_token or not self.config.elder_id:
            return []

        url = f"{self.config.backend_url.rstrip('/')}/privacy/edge/elders/{self.config.elder_id}/recipients"
        request = urllib.request.Request(
            url,
            headers={"X-ElderGuard-Edge-Token": self.config.edge_token},
            method="GET",
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                payload = json.loads(response.read().decode("utf-8"))
            items = payload.get("data", {}).get("items", [])
            recipients = [
                Recipient(str(item["recipientId"]), str(item["publicKeyPem"]))
                for item in items
                if item.get("algorithm") == "RSA-OAEP-256" and item.get("recipientId") and item.get("publicKeyPem")
            ]
            self._cached = recipients
            self._expires_at = time.time() + max(30, self.config.recipient_refresh_seconds)
            return recipients
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as exc:
            LOGGER.warning("Encrypted evidence recipient lookup failed: %s", exc)
            return self._cached if time.time() < self._expires_at else []


class EncryptedEvidenceWriter:
    def __init__(self, config: EncryptedEvidenceConfig, data_dir: Path):
        self.config = config
        self.data_dir = Path(data_dir)
        self.recipients = RecipientKeyProvider(config)

    @property
    def enabled(self) -> bool:
        return self.config.enabled and bool(self.config.elder_id)

    def write(
        self,
        event_id: str,
        frames: list[np.ndarray],
        fps: int,
        anchor_frame: np.ndarray | None = None,
        anchor_timestamp: float | None = None,
    ) -> dict[str, Any] | None:
        if not self.enabled or not frames:
            return None
        recipients = self.recipients.get()
        if not recipients:
            LOGGER.info("No authorized public key for encrypted evidence; raw frames discarded.")
            return None

        try:
            plaintext = self._encode_frames(frames, fps, anchor_frame, anchor_timestamp)
            data_key = AESGCM.generate_key(bit_length=256)
            nonce = os.urandom(12)
            ciphertext = AESGCM(data_key).encrypt(nonce, plaintext, event_id.encode("utf-8"))
            wrapped_keys = self._wrap_data_key(data_key, recipients)
            if not wrapped_keys:
                return None

            encrypted_name = f"{event_id}.egclip"
            # Only ciphertext is written. The JPEG zip exists as BytesIO in this method.
            (self.data_dir / encrypted_name).write_bytes(MAGIC + nonce + ciphertext)
            return {
                "status": "ready",
                "path": f"/events/{encrypted_name}",
                "format": FORMAT,
                "algorithm": "AES-256-GCM",
                "aad": event_id,
                "frame_count": len(frames),
                "fps": fps,
                "anchor_frame": "anchor.jpg" if anchor_frame is not None else "",
                "anchor_timestamp": anchor_timestamp,
                "recipient_keys": wrapped_keys,
            }
        except Exception as exc:
            LOGGER.warning("Encrypted evidence creation failed: %s", exc)
            return None

    def _encode_frames(
        self,
        frames: list[np.ndarray],
        fps: int,
        anchor_frame: np.ndarray | None = None,
        anchor_timestamp: float | None = None,
    ) -> bytes:
        encoded_frames: list[tuple[str, bytes]] = []
        for index, frame in enumerate(frames):
            ok, encoded = cv2.imencode(
                ".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), self.config.jpeg_quality]
            )
            if ok:
                encoded_frames.append((f"frames/{index:04d}.jpg", encoded.tobytes()))
        if not encoded_frames:
            raise ValueError("No frame could be encoded")

        anchor_bytes: bytes | None = None
        if anchor_frame is not None:
            ok, encoded_anchor = cv2.imencode(
                ".jpg", anchor_frame, [int(cv2.IMWRITE_JPEG_QUALITY), self.config.jpeg_quality]
            )
            if ok:
                anchor_bytes = encoded_anchor.tobytes()

        stream = io.BytesIO()
        manifest = {
            "version": 2,
            "encoding": "jpeg",
            "fps": fps,
            "anchor": "anchor.jpg" if anchor_bytes is not None else "",
            "anchor_timestamp": anchor_timestamp,
            "frames": [name for name, _ in encoded_frames],
        }
        with zipfile.ZipFile(stream, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False))
            # The anchor is the exact risk-triggering raw frame.
            if anchor_bytes is not None:
                archive.writestr("anchor.jpg", anchor_bytes)
            for name, encoded in encoded_frames:
                archive.writestr(name, encoded)
        return stream.getvalue()

    @staticmethod
    def _wrap_data_key(data_key: bytes, recipients: list[Recipient]) -> list[dict[str, str]]:
        wrapped: list[dict[str, str]] = []
        for recipient in recipients:
            try:
                key = serialization.load_pem_public_key(recipient.public_key_pem.encode("utf-8"))
                if not isinstance(key, rsa.RSAPublicKey):
                    continue
                encrypted_key = key.encrypt(
                    data_key,
                    padding.OAEP(
                        # Matches Android Keystore's cross-version OAEP MGF1 profile.
                        mgf=padding.MGF1(algorithm=hashes.SHA1()),
                        algorithm=hashes.SHA256(),
                        label=None,
                    ),
                )
                wrapped.append(
                    {
                        "recipient_id": recipient.recipient_id,
                        "algorithm": "RSA-OAEP-256",
                        "wrapped_key_b64": base64.b64encode(encrypted_key).decode("ascii"),
                    }
                )
            except (ValueError, TypeError):
                LOGGER.warning("Skipping invalid recipient public key: %s", recipient.recipient_id)
        return wrapped
