import { memoryStore } from "../../common/memory-store";
import { HttpError } from "../../common/http";
import type { AlertRecord, RiskLevel, RiskType } from "../../common/types";
import type { ScamEvent } from "../scam/chain-types";

export class AlertsService {
  /**
   * Stranger recognition is an independent safety signal. It must be visible
   * in the alert center even when it does not form a scam event chain.
   */
  ensureStrangerAlert(event: ScamEvent) {
    if (event.type !== "stranger_visit" && event.type !== "stranger_frequency") {
      return null;
    }

    const state = memoryStore.snapshot();
    const existing = state.alerts.find((alert) => alert.sourceEventId === event.id);
    if (existing) {
      return existing;
    }

    const metadata = event.metadata ?? {};
    const isFrequency = event.type === "stranger_frequency";
    const count = Number(metadata.count ?? 0);
    const level: RiskLevel = isFrequency && count >= 10 ? "L3" : "L2";
    const trackId = typeof metadata.trackId === "string" ? metadata.trackId : "unknown";
    const duration = Number(metadata.durationSeconds ?? 0);
    const alert = this.create({
      elderId: event.elderId,
      type: "scam",
      level,
      title: isFrequency ? "陌生人频繁到访" : "识别到陌生人到访",
      summary: isFrequency
        ? `房门口摄像头在最近 ${Number(metadata.windowHours ?? 24)} 小时内记录 ${count} 次陌生人活动。该事件属于陌生人识别，不等同于诈骗或深度伪造。`
        : `房门口摄像头识别到陌生人停留${duration > 0 ? `约 ${duration.toFixed(1)} 秒` : ""}。该事件属于陌生人识别，不等同于诈骗或深度伪造。`,
      actionHint: "请家属核实来访者身份；无法确认时联系老人并保留现场记录。",
      occurredAt: event.timestamp,
      sourceDeviceIds: ["device-h6c-entry"],
      sourceEventId: event.id,
      securityCategory: "stranger_recognition"
    });
    return alert;
  }

  ensureStrangerAlerts(events: ScamEvent[]) {
    return events
      .filter((event) => event.type === "stranger_visit" || event.type === "stranger_frequency")
      .map((event) => this.ensureStrangerAlert(event))
      .filter((alert): alert is AlertRecord => Boolean(alert));
  }

  list(filters: {
    elderId?: string;
    type?: RiskType;
    level?: RiskLevel;
    status?: AlertRecord["status"];
  }) {
    const state = memoryStore.snapshot();
    return state.alerts.filter((alert) => {
      if (filters.elderId && alert.elderId !== filters.elderId) {
        return false;
      }
      if (filters.type && alert.type !== filters.type) {
        return false;
      }
      if (filters.level && alert.level !== filters.level) {
        return false;
      }
      if (filters.status && alert.status !== filters.status) {
        return false;
      }
      return true;
    });
  }

  getById(id: string) {
    const state = memoryStore.snapshot();
    const alert = state.alerts.find((item) => item.id === id);
    if (!alert) {
      throw new HttpError(404, `Alert not found: ${id}`);
    }
    return alert;
  }

  acknowledge(id: string, input: { userId?: string }) {
    const state = memoryStore.snapshot();
    const alert = state.alerts.find((item) => item.id === id);
    if (!alert) {
      throw new HttpError(404, `Alert not found: ${id}`);
    }

    alert.status = "acked";
    alert.ackAt = new Date().toISOString();
    alert.ackByUserId = input.userId ?? "manual";
    memoryStore.pushAudit("alerts.ack", `Acknowledged alert ${id}.`);

    return alert;
  }

  deleteById(id: string) {
    const removed = memoryStore.removeAlert(id);
    if (!removed) {
      throw new HttpError(404, `Alert not found: ${id}`);
    }
    memoryStore.pushAudit("alerts.delete", `Deleted alert ${id}.`);
    return removed;
  }

  create(input: Omit<AlertRecord, "id" | "status" | "ackAt" | "ackByUserId">) {
    const state = memoryStore.snapshot();
    const alert: AlertRecord = {
      ...input,
      id: memoryStore.createId("alert"),
      status: "open"
    };
    state.alerts.unshift(alert);
    memoryStore.pushAudit("alerts.create", `Created alert ${alert.id}.`);
    return alert;
  }
}
