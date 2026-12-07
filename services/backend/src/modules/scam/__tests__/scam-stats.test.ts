import { describe, expect, it } from "vitest";
import type { AlertRecord, ConfirmationRequest } from "../../../common/types";
import type { ScamEvent, ScamEventType } from "../chain-types";
import { buildScamStats } from "../scam-stats";

const NOW = new Date("2026-07-24T08:00:00.000Z");

function event(type: ScamEventType, weight: number, timestamp: string): ScamEvent {
  return {
    id: `event-${type}`,
    elderId: "elder-001",
    type,
    source: "test",
    weight,
    timestamp,
    metadata: type === "verification_hit" ? { level: "L4" } : {}
  };
}

function reviewedAlert(
  id: string,
  outcome: "confirmed_scam" | "false_positive"
): AlertRecord {
  return {
    id,
    elderId: "elder-001",
    type: "scam",
    level: "L4",
    title: "核验发现疑似诈骗风险",
    summary: "测试预警",
    actionHint: "暂停操作",
    occurredAt: "2026-07-24T07:00:00.000Z",
    status: "open",
    sourceDeviceIds: [],
    review: {
      outcome,
      familyConfirmed: outcome === "confirmed_scam",
      communityIntervened: false,
      notes: "测试复盘",
      reviewedAt: "2026-07-24T07:30:00.000Z",
      reviewedBy: "test"
    }
  };
}

function chainAlert(): AlertRecord {
  return {
    id: "alert-chain",
    elderId: "elder-001",
    type: "scam",
    level: "L3",
    title: "Scam event chain detected",
    summary: "测试事件链预警",
    actionHint: "暂停操作",
    occurredAt: "2026-07-24T07:10:00.000Z",
    status: "open",
    sourceDeviceIds: []
  };
}

function confirmation(
  id: string,
  status: ConfirmationRequest["status"]
): ConfirmationRequest {
  return {
    id,
    elderId: "elder-001",
    scamEventId: `analysis-${id}`,
    riskLevel: "L4",
    scamType: "冒充公检法",
    summary: "测试确认请求",
    details: {
      content: "测试内容",
      channel: "sms",
      detectionTime: "2026-07-24T07:00:00.000Z"
    },
    status,
    createdAt: "2026-07-24T07:00:00.000Z"
  };
}

describe("buildScamStats", () => {
  it("derives dashboard metrics from events, alerts, and confirmations", () => {
    const result = buildScamStats({
      events: [
        event("unknown_call", 15, "2026-07-24T07:00:00.000Z"),
        event("verification_hit", 50, "2026-07-24T06:00:00.000Z")
      ],
      alerts: [
        reviewedAlert("alert-confirmed", "confirmed_scam"),
        reviewedAlert("alert-false-positive", "false_positive"),
        chainAlert()
      ],
      confirmations: [
        confirmation("confirm-pending", "pending"),
        confirmation("confirm-complete", "confirmed")
      ],
      now: NOW
    });

    expect(result.stats).toEqual({
      todayEvents: 2,
      highRiskAlerts: 1,
      pendingConfirmations: 1,
      chainTriggerCount: 1,
      detectionAccuracy: 50
    });
    expect(result.typeDistribution).toEqual([
      { name: "unknown_call", value: 1 },
      { name: "verification_hit", value: 1 }
    ]);
    expect(result.recentEvents.map((item) => item.type)).toEqual([
      "unknown_call",
      "verification_hit"
    ]);
  });

  it("returns zero accuracy when no scam alert has a conclusive review", () => {
    const result = buildScamStats({
      events: [],
      alerts: [],
      confirmations: [],
      now: NOW
    });

    expect(result.stats.detectionAccuracy).toBe(0);
    expect(result.stats.pendingConfirmations).toBe(0);
    expect(result.stats.chainTriggerCount).toBe(0);
  });

  it("does not mutate the event order stored by the caller", () => {
    const events = [
      event("unknown_call", 15, "2026-07-24T06:00:00.000Z"),
      event("open_bank_app", 25, "2026-07-24T07:00:00.000Z")
    ];

    buildScamStats({
      events,
      alerts: [],
      confirmations: [],
      now: NOW
    });

    expect(events.map((item) => item.type)).toEqual([
      "unknown_call",
      "open_bank_app"
    ]);
  });
});
