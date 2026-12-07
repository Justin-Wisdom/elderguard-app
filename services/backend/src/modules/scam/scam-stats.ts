import type {
  AlertRecord,
  ConfirmationRequest
} from "../../common/types";
import type { ScamEvent } from "./chain-types";

export interface ScamStatsResponse {
  stats: {
    todayEvents: number;
    highRiskAlerts: number;
    pendingConfirmations: number;
    chainTriggerCount: number;
    detectionAccuracy: number;
  };
  typeDistribution: Array<{ name: string; value: number }>;
  trendData: Array<{ date: string; events: number; highRisk: number }>;
  recentEvents: ScamEvent[];
}

export function buildScamStats(input: {
  events: ScamEvent[];
  alerts: AlertRecord[];
  confirmations: ConfirmationRequest[];
  now?: Date;
}): ScamStatsResponse {
  const now = input.now ?? new Date();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const reviewedScamAlerts = input.alerts.filter(
    (alert) =>
      alert.type === "scam" &&
      (alert.review?.outcome === "confirmed_scam" ||
        alert.review?.outcome === "false_positive")
  );
  const confirmedScamCount = reviewedScamAlerts.filter(
    (alert) => alert.review?.outcome === "confirmed_scam"
  ).length;

  const typeCounts = new Map<string, number>();
  for (const event of input.events) {
    typeCounts.set(event.type, (typeCounts.get(event.type) ?? 0) + 1);
  }

  const trendData: ScamStatsResponse["trendData"] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const day = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - offset
    );
    const nextDay = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate() + 1
    );
    const dayEvents = input.events.filter((event) => {
      const eventTime = new Date(event.timestamp);
      return eventTime >= day && eventTime < nextDay;
    });

    trendData.push({
      date: day.toLocaleDateString("zh-CN", {
        month: "short",
        day: "numeric"
      }),
      events: dayEvents.length,
      highRisk: dayEvents.filter((event) => event.weight >= 40).length
    });
  }

  return {
    stats: {
      todayEvents: input.events.filter(
        (event) => new Date(event.timestamp) >= today
      ).length,
      highRiskAlerts: input.events.filter((event) => {
        const eventTime = new Date(event.timestamp);
        return eventTime >= last24Hours && eventTime <= now && event.weight >= 40;
      }).length,
      pendingConfirmations: input.confirmations.filter(
        (request) => request.status === "pending"
      ).length,
      chainTriggerCount: input.alerts.filter(
        (alert) =>
          alert.type === "scam" &&
          alert.title === "Scam event chain detected"
      ).length,
      detectionAccuracy:
        reviewedScamAlerts.length === 0
          ? 0
          : Math.round(
              (confirmedScamCount / reviewedScamAlerts.length) * 100
            )
    },
    typeDistribution: Array.from(typeCounts, ([name, value]) => ({
      name,
      value
    })),
    trendData,
    recentEvents: [...input.events]
      .sort(
        (left, right) =>
          new Date(right.timestamp).getTime() -
          new Date(left.timestamp).getTime()
      )
      .slice(0, 10)
  };
}
