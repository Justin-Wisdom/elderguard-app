import type { AlertReviewSummary, AlertSummary } from "../../types/admin";

export interface AlertApiItem {
  id: string;
  level: "L1" | "L2" | "L3" | "L4";
  type: "fall" | "psychology" | "scam";
  elderId: string;
  title?: string;
  occurredAt: string;
  summary: string;
  actionHint: string;
  status?: "open" | "acked" | "closed";
  sourceDeviceIds?: string[] | string;
  review?: AlertReviewSummary;
  securityCategory?: "stranger_recognition" | "deepfake_detection" | "scam_detection";
}

export interface ReviewFormState {
  outcome: "confirmed_scam" | "false_positive" | "unknown";
  familyConfirmed: boolean;
  communityIntervened: boolean;
  notes: string;
  reviewedBy: string;
}

export function mapAlert(
  item: AlertApiItem,
  elderNameMap: Map<string, string>
): AlertSummary {
  return {
    id: item.id,
    level: item.level,
    type: item.type,
    elderId: item.elderId,
    elder: elderNameMap.get(item.elderId) ?? item.elderId,
    title: item.title ?? item.summary,
    time: formatDateTime(item.occurredAt),
    summary: item.summary,
    action: item.actionHint,
    status: item.status ?? "open",
    sourceDeviceIds: normalizeStringArray(item.sourceDeviceIds),
    review: item.review,
    securityCategory: item.securityCategory
  };
}

export function createReviewForm(review?: AlertReviewSummary): ReviewFormState {
  if (review) {
    return {
      outcome: review.outcome,
      familyConfirmed: review.familyConfirmed,
      communityIntervened: review.communityIntervened,
      notes: review.notes,
      reviewedBy: review.reviewedBy
    };
  }

  return {
    outcome: "unknown",
    familyConfirmed: false,
    communityIntervened: false,
    notes: "",
    reviewedBy: "管理员"
  };
}

export function formatDateTime(value: string) {
  if (!value) {
    return "--";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.replace("T", " ").slice(0, 19);
  }

  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  })
    .format(date)
    .replace(/\//g, "-");
}

function normalizeStringArray(value?: string[] | string) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    return value
      .split(/[\s,，、]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}
