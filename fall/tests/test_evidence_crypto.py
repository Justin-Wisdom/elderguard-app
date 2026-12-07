from __future__ import annotations

import base64
import io
import json
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

import numpy as np
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding, rsa
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import EncryptedEvidenceConfig
from app.evidence_crypto import MAGIC, EncryptedEvidenceWriter, Recipient
from app.event_store import EventStore
from app.config import EventConfig
from app.models import RiskLevel, RiskResult


class EncryptedEvidenceWriterTests(unittest.TestCase):
    def test_writes_only_decryptable_ciphertext(self) -> None:
        private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        public_pem = private_key.public_key().public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
        ).decode("utf-8")
        config = EncryptedEvidenceConfig(enabled=True, elder_id="elder-001")
        with tempfile.TemporaryDirectory() as directory:
            writer = EncryptedEvidenceWriter(config, Path(directory))
            writer.recipients._cached = [Recipient("recipient-1", public_pem)]
            writer.recipients._expires_at = float("inf")
            evidence = writer.write("event-1", [np.full((32, 32, 3), 80, dtype=np.uint8)], 8)

            self.assertIsNotNone(evidence)
            assert evidence is not None
            encrypted_path = Path(directory) / "event-1.egclip"
            encrypted = encrypted_path.read_bytes()
            self.assertTrue(encrypted.startswith(MAGIC))
            self.assertNotIn(b"JFIF", encrypted)  # A JPEG never appears as a plaintext file.

            wrapped = base64.b64decode(evidence["recipient_keys"][0]["wrapped_key_b64"])
            data_key = private_key.decrypt(
                wrapped,
                # Must match Android Keystore's interoperable OAEP MGF1-SHA1 profile.
                padding.OAEP(mgf=padding.MGF1(hashes.SHA1()), algorithm=hashes.SHA256(), label=None),
            )
            plaintext = AESGCM(data_key).decrypt(encrypted[5:17], encrypted[17:], b"event-1")
            with zipfile.ZipFile(io.BytesIO(plaintext)) as archive:
                self.assertIn("manifest.json", archive.namelist())
                self.assertIn("frames/0000.jpg", archive.namelist())

    def test_event_store_encrypts_only_high_risk_raw_evidence(self) -> None:
        private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        public_pem = private_key.public_key().public_bytes(
            serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
        ).decode("utf-8")
        with tempfile.TemporaryDirectory() as directory:
            store = EventStore(
                EventConfig(data_dir=Path(directory), clip_seconds_before=1, clip_seconds_after=0, clip_fps=4),
                EncryptedEvidenceConfig(enabled=True, elder_id="elder-001", minimum_level=3),
            )
            store._encrypted_evidence.recipients._cached = [Recipient("recipient-1", public_pem)]
            store._encrypted_evidence.recipients._expires_at = float("inf")
            skeleton = np.zeros((32, 32, 3), dtype=np.uint8)
            raw = np.full((32, 32, 3), 200, dtype=np.uint8)
            store.push_frame(skeleton, timestamp=100, confidential_frame=raw)
            event = store.maybe_save(
                skeleton,
                RiskResult(0.8, RiskLevel.HIGH, "high", [], {}),
                timestamp=100,
                confidential_frame=raw,
            )
            self.assertIsNotNone(event)
            store.push_frame(skeleton, timestamp=101, confidential_frame=raw)
            store.close()

            persisted = json.loads((Path(directory) / f"{event['id']}.json").read_text(encoding="utf-8"))
            self.assertEqual(persisted["encrypted_evidence"]["status"], "ready")
            encrypted = (Path(directory) / f"{event['id']}.egclip").read_bytes()
            self.assertTrue(encrypted.startswith(MAGIC))


if __name__ == "__main__":
    unittest.main()
