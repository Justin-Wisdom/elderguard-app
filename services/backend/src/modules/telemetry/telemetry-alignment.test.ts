import { describe, expect, it } from "vitest";
import { memoryStore } from "../../common/memory-store";
import { AlertsService } from "../alerts/alerts.service";
import { RiskService } from "../risk/risk.service";
import { TelemetryService } from "./telemetry.service";

describe("WT901 visual event alignment", () => {
  it("resamples only the event-centered window and leaves long gaps empty", async () => {
    const original = structuredClone(memoryStore.snapshot());
    try {
      const telemetry = new TelemetryService(new RiskService(new AlertsService()));
      const now = Date.now();
      for (const offset of [-2_500, -2_000, -1_500, 300]) {
        await telemetry.ingestWt901Telemetry({
          elderId: "elder-001",
          deviceName: "WT901-test",
          sampleTime: new Date(now + offset).toISOString(),
          acceleration: { x: 0.1, y: 0.2, z: 1 },
          angularVelocity: { x: 1, y: 2, z: 3 },
          angle: { x: 2, y: 3, z: 0 }
        });
      }
      const window = telemetry.getAlignedWindow({
        eventId: "event-test",
        elderId: "elder-001",
        eventTimestamp: new Date(now).toISOString(),
        sampleRateHz: 10
      });
      expect(window.startTimestamp).toBe(new Date(now - 3_000).toISOString());
      expect(window.endTimestamp).toBe(new Date(now + 2_000).toISOString());
      expect(window.points).toHaveLength(51);
      expect(window.sourceSamples).toBe(4);
      expect(window.points.some((point) => point.accelerationMagnitude === null)).toBe(true);
      expect(window.points.some((point) => point.accelerationMagnitude !== null)).toBe(true);
      expect(window.coverageRatio).toBeLessThan(1);
    } finally {
      memoryStore.hydrate(original);
    }
  });
});
