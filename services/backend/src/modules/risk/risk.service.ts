import { memoryStore } from "../../common/memory-store";
import { HttpError } from "../../common/http";
import type { IngestRiskEventInput, RiskLevel, RiskPolicyRecord, RiskType } from "../../common/types";
import { AlertsService } from "../alerts/alerts.service";

export class RiskService {
  constructor(private readonly alertsService: AlertsService) {}

  getPipelines() {
    return {
      fall: ["camera-gait", "wt901-imu", "event-evidence"],
      psychology: ["dialogue-analysis", "sleep-report"],
      scam: ["call-sms-analysis", "face-security", "manual-confirmation"],
      policy: this.getPolicy()
    };
  }

  getPolicy() {
    return structuredClone(memoryStore.snapshot().riskPolicy);
  }

  updatePolicy(input: Partial<Omit<RiskPolicyRecord, "version" | "updatedAt" | "updatedBy">>, updatedBy: string) {
    const current = this.getPolicy();
    const next: RiskPolicyRecord = {
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy,
      weights: { ...current.weights, ...(input.weights ?? {}) },
      thresholds: { ...current.thresholds, ...(input.thresholds ?? {}) },
      alertUpgrade: { ...current.alertUpgrade, ...(input.alertUpgrade ?? {}) }
    };
    const weightSum = Object.values(next.weights).reduce((sum, value) => sum + Number(value), 0);
    if (Object.values(next.weights).some((value) => !Number.isFinite(value) || value < 0) || Math.abs(weightSum - 1) > 0.001) {
      throw new HttpError(400, "risk policy weights must be non-negative and sum to 1");
    }
    if (!(next.thresholds.l2 > 0 && next.thresholds.l2 < next.thresholds.l3 && next.thresholds.l3 < next.thresholds.l4 && next.thresholds.l4 <= 100)) {
      throw new HttpError(400, "risk policy thresholds must satisfy 0 < l2 < l3 < l4 <= 100");
    }
    if (!Number.isInteger(next.alertUpgrade.minimumConsecutiveSignals) || next.alertUpgrade.minimumConsecutiveSignals < 1 || next.alertUpgrade.minimumConsecutiveSignals > 10) {
      throw new HttpError(400, "minimumConsecutiveSignals must be an integer between 1 and 10");
    }
    memoryStore.snapshot().riskPolicy = next;
    memoryStore.pushAudit("risk.policy.update", `Updated risk policy to version ${next.version} by ${updatedBy}.`);
    return next;
  }

  getDashboard() {
    const state = memoryStore.snapshot();
    const totalDevices = state.devices.length;
    const onlineDevices = state.devices.filter((device) => device.status === "online").length;
    const unresolvedHighPriority = state.alerts.filter(
      (alert) => alert.status === "open" && (alert.level === "L3" || alert.level === "L4")
    ).length;

    return {
      pilotHomes: 2,
      totalElders: state.elders.length,
      onlineDeviceRate: totalDevices === 0 ? 0 : Math.round((onlineDevices / totalDevices) * 100),
      unresolvedHighPriority,
      elders: state.elders.map((elder) => this.getElderSummary(elder.id)),
      generatedAt: new Date().toISOString()
    };
  }

  getElderSummary(elderId: string) {
    const state = memoryStore.snapshot();
    const elder = state.elders.find((item) => item.id === elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }

    const alerts = state.alerts.filter((alert) => alert.elderId === elderId);
    const devices = state.devices.filter((device) => device.elderId === elderId);

    const fallScore = this.computeTypeScore("fall", alerts, devices, elder.tags);
    const psychologyScore = this.computeTypeScore("psychology", alerts, devices, elder.tags);
    const scamScore = this.computeTypeScore("scam", alerts, devices, elder.tags, elder.livingType);
    const policy = this.getPolicy();
    const overallScore = Math.round(
      fallScore * policy.weights.fall + psychologyScore * policy.weights.psychology + scamScore * policy.weights.scam
    );

    return {
      elderId: elder.id,
      elderName: elder.name,
      overallScore,
      overallLevel: this.scoreToLevel(overallScore, policy),
      policyVersion: policy.version,
      latestSummary: elder.latestSummary,
      focusAreas: [
        {
          type: "fall",
          score: fallScore,
          level: this.scoreToLevel(fallScore, policy),
          summary: "结合跌倒雷达、水浸传感器与活动路径进行评估。"
        },
        {
          type: "psychology",
          score: psychologyScore,
          level: this.scoreToLevel(psychologyScore, policy),
          summary: "结合睡眠、血压与活动变化进行评估。"
        },
        {
          type: "scam",
          score: scamScore,
          level: this.scoreToLevel(scamScore, policy),
          summary: "结合陌生接触、远程控制和转账前风险进行评估。"
        }
      ],
      openAlerts: alerts.filter((alert) => alert.status === "open"),
      devices
    };
  }

  ingestEvent(input: IngestRiskEventInput) {
    const state = memoryStore.snapshot();
    const elder = state.elders.find((item) => item.id === input.elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${input.elderId}`);
    }

    const existing = input.sourceEventId
      ? state.alerts.find((item) => item.sourceEventId === input.sourceEventId)
      : undefined;
    if (existing) return { alert: existing, summary: this.getElderSummary(input.elderId), deduplicated: true };
    const alert = this.alertsService.create({
      elderId: input.elderId,
      type: input.type,
      level: input.level ?? this.defaultLevelByType(input.type),
      title: input.title ?? this.defaultTitleByType(input.type),
      summary: input.summary,
      actionHint: this.defaultActionHintByType(input.type),
      occurredAt: new Date().toISOString(),
      sourceDeviceIds: input.sourceDeviceIds ?? [],
      sourceEventId: input.sourceEventId
    });

    elder.latestSummary = `最新事件：${alert.title}`;
    memoryStore.pushAudit("risk.ingest", `Ingested ${input.type} event for ${elder.name}.`);

    return {
      alert,
      summary: this.getElderSummary(input.elderId),
      policyVersion: this.getPolicy().version
    };
  }

  private computeTypeScore(
    type: RiskType,
    alerts: ReturnType<typeof memoryStore.snapshot>["alerts"],
    devices: ReturnType<typeof memoryStore.snapshot>["devices"],
    tags: string[],
    livingType?: string
  ) {
    const alertContribution = alerts
      .filter((alert) => alert.type === type)
      .reduce((sum, alert) => sum + this.levelWeight(alert.level), 0);

    const warningContribution = devices.filter((device) => device.status === "warning").length * 4;
    const tagContribution = tags.filter((tag) =>
      type === "fall"
        ? ["高血压", "夜间起夜频繁"].includes(tag)
        : type === "psychology"
          ? ["近月活动下降", "轻度焦虑倾向", "活动量下降"].includes(tag)
          : ["独居"].includes(tag)
    ).length * 6;

    const livingTypeContribution = type === "scam" && livingType === "独居" ? 10 : 0;
    const base = type === "fall" ? 28 : type === "psychology" ? 22 : 18;

    return Math.min(
      100,
      base + alertContribution + warningContribution + tagContribution + livingTypeContribution
    );
  }

  private levelWeight(level: RiskLevel) {
    switch (level) {
      case "L4":
        return 28;
      case "L3":
        return 18;
      case "L2":
        return 10;
      default:
        return 4;
    }
  }

  private scoreToLevel(score: number, policy = this.getPolicy()): RiskLevel {
    if (score >= policy.thresholds.l4) {
      return "L4";
    }
    if (score >= policy.thresholds.l3) {
      return "L3";
    }
    if (score >= policy.thresholds.l2) {
      return "L2";
    }
    return "L1";
  }

  private defaultLevelByType(type: RiskType): RiskLevel {
    return type === "fall" ? "L3" : type === "psychology" ? "L2" : "L2";
  }

  private defaultTitleByType(type: RiskType) {
    return type === "fall"
      ? "检测到跌倒相关异常事件"
      : type === "psychology"
        ? "检测到心理健康相关异常事件"
        : "检测到诈骗相关异常事件";
  }

  private defaultActionHintByType(type: RiskType) {
    return type === "fall"
      ? "优先电话确认，必要时安排上门查看。"
      : type === "psychology"
        ? "建议主动沟通，并记录近期状态变化。"
        : "提醒暂停转账，必要时联系家属或 138****0000。";
  }
}
