import { afterEach, describe, expect, it } from "vitest";
import type { AuthPrincipal } from "../../common/auth";
import { LlmProfileStore } from "../../common/llm-profiles";
import { memoryStore } from "../../common/memory-store";
import type { MemoryStoreState } from "../../common/types";
import { ConfirmService } from "../confirm/confirm.service";
import { RiskService } from "../risk/risk.service";
import { AlertsService } from "../alerts/alerts.service";
import { ScamService } from "./scam.service";

const originalState = structuredClone(memoryStore.snapshot()) as MemoryStoreState;

afterEach(() => {
  memoryStore.hydrate(originalState);
});

function principal(overrides: Partial<AuthPrincipal> = {}): AuthPrincipal {
  return {
    id: "user-family-001",
    username: "family",
    role: "family",
    elderIds: ["elder-001"],
    ...overrides
  };
}

function createService() {
  return new ScamService(
    new RiskService(new AlertsService()),
    new LlmProfileStore(),
    new ConfirmService()
  );
}

describe("ScamService family data authorization", () => {
  it("allows a family account to list only its authorized elder analyses", () => {
    const service = createService();
    memoryStore.pushScamAnalysis({
      elderId: "elder-001",
      channel: "sms",
      senderNumberMasked: "139****677",
      contentDigest: "sha256:test",
      content: null,
      truncated: false,
      assessment: {
        score: 82,
        level: "L4",
        scamType: "钓鱼链接",
        tactics: ["陌生链接"],
        explanation: "测试记录",
        elderAdvice: "先不要点击",
        familyAdvice: "请联系老人核实"
      },
      alertId: null,
      model: { name: "test", usedFallback: true },
      createdAt: new Date().toISOString()
    });

    expect(service.listAnalyses(undefined, principal())).toHaveLength(1);
    expect(() => service.listAnalyses({ elderId: "elder-002" }, principal())).toThrow(
      "Family account is not authorized for this elder"
    );
  });

  it("keeps administrator access across managed elders", () => {
    const service = createService();
    expect(service.listAnalyses(undefined, principal({
      id: "user-admin-001",
      username: "admin",
      role: "admin",
      elderIds: ["elder-001", "elder-002"]
    }))).toEqual([]);
  });
});
