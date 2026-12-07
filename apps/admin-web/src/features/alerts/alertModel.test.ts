import { describe, expect, it } from "vitest";
import { createReviewForm, mapAlert } from "./alertModel";

const reviewedApiAlert = {
  id: "alert-001",
  level: "L4" as const,
  type: "scam" as const,
  elderId: "elder-001",
  occurredAt: "2026-07-25T08:00:00.000Z",
  summary: "检测到高风险诈骗内容",
  actionHint: "立即停止转账并联系家属",
  review: {
    outcome: "confirmed_scam" as const,
    familyConfirmed: true,
    communityIntervened: false,
    notes: "已电话核实",
    reviewedAt: "2026-07-25T08:05:00.000Z",
    reviewedBy: "admin-e2e"
  }
};

const unreviewedApiAlert = {
  id: "alert-002",
  level: "L2" as const,
  type: "psychology" as const,
  elderId: "elder-002",
  occurredAt: "2026-07-25T09:00:00.000Z",
  summary: "需要持续观察",
  actionHint: "安排家属回访"
};

describe("alert API model", () => {
  it("maps the backend review into the alert summary", () => {
    const alert = mapAlert(reviewedApiAlert, new Map([["elder-001", "王秀兰"]]));

    expect(alert).toEqual({
      id: "alert-001",
      level: "L4",
      type: "scam",
      elderId: "elder-001",
      elder: "王秀兰",
      time: "2026-07-25 16:00:00",
      summary: "检测到高风险诈骗内容",
      action: "立即停止转账并联系家属",
      title: "检测到高风险诈骗内容",
      status: "open",
      sourceDeviceIds: [],
      review: reviewedApiAlert.review
    });
  });

  it("leaves review undefined when the backend has no review", () => {
    expect(mapAlert(unreviewedApiAlert, new Map()).review).toBeUndefined();
  });

  it("initializes every review form field from backend data", () => {
    expect(createReviewForm(reviewedApiAlert.review)).toEqual({
      outcome: "confirmed_scam",
      familyConfirmed: true,
      communityIntervened: false,
      notes: "已电话核实",
      reviewedBy: "admin-e2e"
    });
  });

  it("uses stable defaults for an unreviewed alert", () => {
    expect(createReviewForm()).toEqual({
      outcome: "unknown",
      familyConfirmed: false,
      communityIntervened: false,
      notes: "",
      reviewedBy: "管理员"
    });
  });
});
