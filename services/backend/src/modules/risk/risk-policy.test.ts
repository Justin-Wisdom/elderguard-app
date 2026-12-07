import { describe, expect, it } from "vitest";
import { memoryStore } from "../../common/memory-store";
import { HttpError } from "../../common/http";
import { AlertsService } from "../alerts/alerts.service";
import { RiskService } from "./risk.service";

describe("versioned risk policy", () => {
  it("versions valid updates and rejects non-normalized weights", () => {
    const original = structuredClone(memoryStore.snapshot());
    try {
      const service = new RiskService(new AlertsService());
      const initial = service.getPolicy();
      const next = service.updatePolicy({
        weights: { fall: 0.5, psychology: 0.2, scam: 0.3 },
        thresholds: { l2: 30, l3: 58, l4: 82 }
      }, "user-admin-001");
      expect(next.version).toBe(initial.version + 1);
      expect(next.updatedBy).toBe("user-admin-001");
      expect(() => service.updatePolicy({ weights: { fall: 0.7, psychology: 0.2, scam: 0.3 } }, "admin"))
        .toThrow(HttpError);
    } finally {
      memoryStore.hydrate(original);
    }
  });
});
