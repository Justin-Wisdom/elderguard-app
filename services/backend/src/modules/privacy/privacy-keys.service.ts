import { createHash, createPublicKey } from "node:crypto";

import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { AuthPrincipal } from "../../common/auth";
import type { EvidenceRecipientKey } from "../../common/types";

export class PrivacyKeysService {
  register(user: AuthPrincipal, input: Record<string, unknown>): EvidenceRecipientKey {
    const elderId = this.requireElderAccess(user, String(input.elderId ?? "").trim());
    const publicKeyPem = String(input.publicKeyPem ?? "").trim();
    if (!publicKeyPem) throw new HttpError(400, "publicKeyPem is required");
    this.assertRsaOaepPublicKey(publicKeyPem);

    const label = String(input.label ?? "Android 私钥设备").trim().slice(0, 80) || "Android 私钥设备";
    const state = memoryStore.snapshot();
    const fingerprint = createHash("sha256").update(publicKeyPem).digest("hex").slice(0, 16);
    const sameKey = state.evidenceRecipientKeys.find(
      (item) => item.elderId === elderId && item.ownerUserId === user.id && item.keyFingerprint === fingerprint
    );
    if (sameKey) {
      sameKey.active = true;
      sameKey.revokedAt = undefined;
      return sameKey;
    }
    const priorKeys = state.evidenceRecipientKeys.filter(
      (item) => item.elderId === elderId && item.ownerUserId === user.id
    );
    const generation = Math.max(0, ...priorKeys.map((item) => item.rotationGeneration ?? 0)) + 1;
    // Retired keys stay recorded for authorized historical evidence download;
    // only active keys are returned to the edge for future encryption.
    for (const item of priorKeys.filter((item) => item.active)) {
      item.active = false;
      item.revokedAt = new Date().toISOString();
    }
    const next: EvidenceRecipientKey = {
      id: memoryStore.createId("evidence-key"),
      elderId,
      ownerUserId: user.id,
      label,
      algorithm: "RSA-OAEP-256",
      publicKeyPem,
      active: true,
      createdAt: new Date().toISOString(),
      rotationGeneration: generation,
      keyFingerprint: fingerprint
    };
    state.evidenceRecipientKeys.unshift(next);
    memoryStore.pushAudit("privacy.evidence-key.rotate", `Registered evidence key generation ${generation} for ${elderId}.`);
    return next;
  }

  listForUser(user: AuthPrincipal, elderId: string, includeRevoked = false) {
    this.requireElderAccess(user, elderId);
    return memoryStore.snapshot().evidenceRecipientKeys
      .filter((item) => item.elderId === elderId && (includeRevoked ? item.ownerUserId === user.id : item.active))
      .map(({ publicKeyPem, ...item }) => ({ ...item, hasPublicKey: Boolean(publicKeyPem) }));
  }

  listOwnedKeys(user: AuthPrincipal, elderId: string) {
    this.requireElderAccess(user, elderId);
    return memoryStore.snapshot().evidenceRecipientKeys.filter(
      (item) => item.elderId === elderId && item.ownerUserId === user.id
    );
  }

  listForEdge(elderId: string) {
    if (!memoryStore.snapshot().elders.some((item) => item.id === elderId)) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }
    return memoryStore.snapshot().evidenceRecipientKeys
      .filter((item) => item.elderId === elderId && item.active)
      .map((item) => ({ recipientId: item.id, algorithm: item.algorithm, publicKeyPem: item.publicKeyPem }));
  }

  revoke(user: AuthPrincipal, id: string) {
    const record = memoryStore.snapshot().evidenceRecipientKeys.find((item) => item.id === id);
    if (!record) throw new HttpError(404, `Evidence recipient key not found: ${id}`);
    this.requireElderAccess(user, record.elderId);
    record.active = false;
    record.revokedAt = new Date().toISOString();
    memoryStore.pushAudit("privacy.evidence-key.revoke", `Revoked encrypted evidence key ${id}.`);
    return record;
  }

  requireElderAccess(user: AuthPrincipal, elderId: string) {
    if (!elderId) throw new HttpError(400, "elderId is required");
    if (user.role !== "admin" && !user.elderIds.includes(elderId)) {
      throw new HttpError(403, "User is not authorized for this elder");
    }
    if (!memoryStore.snapshot().elders.some((item) => item.id === elderId)) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }
    return elderId;
  }

  private assertRsaOaepPublicKey(pem: string) {
    try {
      const key = createPublicKey(pem);
      if (key.asymmetricKeyType !== "rsa" && key.asymmetricKeyType !== "rsa-pss") throw new Error("not RSA");
    } catch {
      throw new HttpError(400, "publicKeyPem must be a valid RSA public key in PEM format");
    }
  }
}
