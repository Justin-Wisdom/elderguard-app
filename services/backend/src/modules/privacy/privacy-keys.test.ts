import { generateKeyPairSync } from "node:crypto";

import { describe, expect, it } from "vitest";

import { memoryStore } from "../../common/memory-store";
import { PrivacyKeysService } from "./privacy-keys.service";

describe("encrypted evidence recipient keys", () => {
  it("registers an authorized RSA public key and returns it only to the edge view", () => {
    const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }).toString();
    const user = memoryStore.snapshot().users.find((item) => item.id === "user-family-001");
    expect(user).toBeDefined();
    const service = new PrivacyKeysService();
    const registered = service.register(user!, { elderId: "elder-001", label: "test-device", publicKeyPem });

    expect(service.listForUser(user!, "elder-001")[0]).not.toHaveProperty("publicKeyPem");
    expect(service.listForEdge("elder-001")[0]).toMatchObject({
      recipientId: registered.id,
      publicKeyPem: publicKeyPem.trim()
    });
  });
});
