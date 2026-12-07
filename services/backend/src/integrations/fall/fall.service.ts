import { appConfig } from "../../app.config";
import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { LlmProfileStore } from "../../common/llm-profiles";
import type { DatabaseStore } from "../../database/database";
import type { FallImuAlignmentWindow, RiskLevel } from "../../common/types";
import { TelemetryService } from "../../modules/telemetry/telemetry.service";
import { RiskService } from "../../modules/risk/risk.service";

interface FallStatusResponse {
  running: boolean;
  started_at?: number | null;
  frames_seen?: number;
  frames_inferred?: number;
  latest_risk?: {
    score?: number;
    label?: string;
    reasons?: string[];
  };
  latest_event?: {
    id?: string;
    level?: string | number;
    label?: string;
    reasons?: string[];
    risk?: FallRiskPayload;
    snapshot?: string;
    clip?: string;
    clip_status?: string;
    created_at?: string | number;
    large_model_review?: unknown;
    encrypted_evidence?: EncryptedEvidence;
  } | null;
  error?: string | null;
}

interface FallEventsResponse {
  items?: Array<{
    id?: string;
    level?: string | number;
    label?: string;
    reasons?: string[];
    risk?: FallRiskPayload;
    snapshot?: string;
    clip?: string;
    clip_status?: string;
    created_at?: string | number;
    large_model_review?: unknown;
    encrypted_evidence?: EncryptedEvidence;
  }>;
}

interface FallRiskPayload {
  score?: number;
  level?: string | number;
  label?: string;
  reasons?: string[];
  metrics?: Record<string, number>;
}

interface FallEventPayload {
  id?: string;
  level?: string | number;
  label?: string;
  reasons?: string[];
  risk?: FallRiskPayload;
  snapshot?: string;
  clip?: string;
  clip_status?: string;
  created_at?: string | number;
  large_model_review?: unknown;
  encrypted_evidence?: EncryptedEvidence;
}

interface EncryptedEvidence {
  status?: string;
  path?: string;
  format?: string;
  algorithm?: string;
  aad?: string;
  recipient_keys?: Array<{ recipient_id?: string; wrapped_key_b64?: string }>;
}

export interface EncryptedEvidenceAsset {
  filename: string;
  content: ArrayBuffer;
  wrappedKeyBase64: string;
  format: string;
}

export class FallIntegrationService {
  constructor(
    private readonly telemetryService?: TelemetryService,
    private readonly databaseStore?: DatabaseStore,
    private readonly riskService?: RiskService
  ) {}

  async getOverview(includeRecipientKeys = true) {
    // Keep the live view compact, but do not hide an authorized family's only
    // decryptable evidence just because the fall service was restarted later.
    const [status, events] = await Promise.all([this.fetchStatus(), this.fetchEvents(100)]);
    const startedAt = typeof status.startedAt === "number" ? status.startedAt : null;
    const sessionEvents =
      startedAt == null
        ? events
        : events.filter((event) => {
            const raw = event.createdAt as unknown;
            const createdAtMs =
              typeof raw === "number"
                ? raw > 1e12
                  ? raw
                  : raw * 1000
                : Date.parse(String(raw));
            if (Number.isNaN(createdAtMs)) {
              return true;
            }
            return createdAtMs >= startedAt * 1000;
          });

    const visibleEvents = [...sessionEvents];
    for (const event of events) {
      if (event.encryptedEvidence.status === "ready" && !visibleEvents.some((item) => item.id === event.id)) {
        visibleEvents.push(event);
      }
    }

    const aligned = await Promise.all(visibleEvents.map((event) => this.persistAndAlign(event)));
    const alignmentByEventId = new Map(aligned.map((item) => [item.eventId, item.alignment]));
    return {
      status,
      events: visibleEvents.map((event) => ({
        ...this.serializeEvent(event, includeRecipientKeys),
        imuAlignment: alignmentByEventId.get(event.id) ?? null
      })),
      streamUrl: `${appConfig.fallServicePublicBaseUrl.replace(/\/$/, "")}/stream.mjpg`,
      dashboardUrl: `${appConfig.fallServicePublicBaseUrl.replace(/\/$/, "")}/`
    };
  }

  private serializeEvent<T extends { encryptedEvidence: ReturnType<FallIntegrationService["mapEncryptedEvidence"]> }>(event: T, includeRecipientKeys: boolean) {
    if (includeRecipientKeys) return event;
    return { ...event, encryptedEvidence: { ...event.encryptedEvidence, recipientKeys: [] } };
  }

  private async fetchStatus() {
    const response = await fetch(`${appConfig.fallServiceBaseUrl.replace(/\/$/, "")}/api/status`);
    if (!response.ok) {
      throw new HttpError(502, `Fall service status request failed: ${response.status}`);
    }

    const status = (await response.json()) as FallStatusResponse;
    return {
      running: Boolean(status.running),
      startedAt: status.started_at ?? null,
      framesSeen: status.frames_seen ?? 0,
      framesInferred: status.frames_inferred ?? 0,
      latestRisk: {
        score: Number(status.latest_risk?.score ?? 0),
        label: status.latest_risk?.label ?? "暂无",
        reasons: status.latest_risk?.reasons ?? []
      },
      latestEvent: status.latest_event
        ? this.mapEvent(status.latest_event)
        : null,
      error: status.error ?? null
    };
  }

  private async fetchEvents(limit = 8) {
    const response = await fetch(`${appConfig.fallServiceBaseUrl.replace(/\/$/, "")}/api/events?limit=${limit}`);
    if (!response.ok) {
      throw new HttpError(502, `Fall service events request failed: ${response.status}`);
    }

    const payload = (await response.json()) as FallEventsResponse;
    return (payload.items ?? []).map((item) => this.mapEvent(item));
  }

  private mapEvent(event: FallEventPayload) {
    const risk = event.risk;
    const rawLevel = risk?.level ?? event.level;
    const label = risk?.label ?? event.label ?? "算法事件";
    return {
      id: event.id ?? "",
      level: this.normalizeFallLevel(rawLevel, label),
      label,
      score: Number(risk?.score ?? 0),
      reasons: risk?.reasons ?? event.reasons ?? [],
      metrics: this.normalizeMetrics(risk?.metrics),
      snapshot: this.resolveAssetUrl(event.snapshot ?? ""),
      clip: this.resolveAssetUrl(event.clip ?? ""),
      clipStatus: event.clip_status ?? "",
      createdAt: this.normalizeCreatedAt(event.created_at),
      largeModelReview: event.large_model_review ?? null,
      encryptedEvidence: this.mapEncryptedEvidence(event.encrypted_evidence)
    };
  }

  private normalizeFallLevel(level: string | number | undefined, label: string): RiskLevel {
    if (typeof level === "string" && /^L[1-4]$/.test(level)) return level as RiskLevel;
    if (level === "FALL" || label.includes("跌倒确认")) return "L4";
    if (level === "HIGH" || label.includes("高风险")) return "L3";
    if (level === "MEDIUM" || label.includes("中风险")) return "L2";
    if (level === "LOW" || label.includes("低风险")) return "L1";
    const numeric = Number(level);
    if (numeric >= 4) return "L4";
    if (numeric >= 3) return "L3";
    if (numeric >= 2) return "L2";
    return "L1";
  }

  private normalizeMetrics(metrics?: Record<string, number>) {
    return Object.fromEntries(
      Object.entries(metrics ?? {}).filter(([, value]) => Number.isFinite(Number(value))).map(([key, value]) => [key, Number(value)])
    );
  }

  private normalizeCreatedAt(value?: string | number) {
    if (typeof value === "number") {
      const milliseconds = value > 1e12 ? value : value * 1000;
      return new Date(milliseconds).toISOString();
    }
    return value ?? "";
  }

  async downloadEncryptedEvidence(eventId: string, recipientId: string): Promise<EncryptedEvidenceAsset> {
    const event = (await this.fetchEvents(100)).find((item) => item.id === eventId);
    const encrypted = event?.encryptedEvidence;
    if (!event || encrypted?.status !== "ready" || !encrypted.path) {
      throw new HttpError(404, "Encrypted evidence is unavailable for this event");
    }
    const recipient = encrypted.recipientKeys.find((item) => item.recipientId === recipientId && item.wrappedKeyBase64);
    if (!recipient?.wrappedKeyBase64) {
      throw new HttpError(403, "No encrypted evidence key is registered for this account");
    }
    const path = encrypted.path.replace(/^\//, "");
    if (!/^events\/[a-zA-Z0-9_-]+\.egclip$/.test(path)) {
      throw new HttpError(502, "Encrypted evidence path is invalid");
    }
    const response = await fetch(`${appConfig.fallServiceBaseUrl.replace(/\/$/, "")}/${path}`);
    if (!response.ok) throw new HttpError(502, `Encrypted evidence fetch failed: ${response.status}`);
    return {
      filename: `${eventId}.egclip`,
      content: await response.arrayBuffer(),
      wrappedKeyBase64: recipient.wrappedKeyBase64,
      format: encrypted.format || "elderguard-egclip-v1"
    };
  }

  async generateMultimodalReport(eventId: string, llmProfiles: LlmProfileStore) {
    const event = (await this.fetchEvents(100)).find((item) => item.id === eventId);
    if (!event) throw new HttpError(404, "Fall event not found");
    const persisted = await this.persistAndAlign(event);
    const imuAlignment = persisted.alignment;
    const model = llmProfiles.resolveFor("vision");
    if (!model) {
      throw new HttpError(409, "请先在模型配置中配置并分配 Qwen 视觉模型到视觉分析");
    }
    if (!event.snapshot) {
      throw new HttpError(409, "该事件没有可用的脱敏骨架图，暂时无法生成报告");
    }

    const prompt = [
      "你是老年人跌倒前置风险评估辅助模型。该事件代表事前动作异常/失稳风险信号，不可把它表述为已发生跌倒，除非视觉等级为 L4 且输入事实明确说明已确认。",
      "请只依据输入的脱敏骨架图、视觉算法结果和与事件时间对齐的 WT901 IMU 序列生成中文事件报告。",
      "不要臆测身份、房间隐私或医学诊断；明确区分算法证据与不确定性。",
      "请严格返回 JSON：{summary:string, evidence:string[], imuAssessment:string, confidence:number, recommendation:string}",
      `视觉结果：等级=${event.level}，标签=${event.label}，分数=${event.score ?? 0}，原因=${event.reasons.join("、") || "无"}`,
      `视觉指标：${JSON.stringify(event.metrics ?? {})}`,
      `WT901 对齐窗口（事件前 3 秒到后 2 秒；${imuAlignment ? `覆盖率 ${Math.round(imuAlignment.coverageRatio * 100)}%，${imuAlignment.alignedSamples}/${imuAlignment.points.length} 个有效重采样点，时钟=${imuAlignment.clock}` : "未接入"}）：${imuAlignment ? JSON.stringify(this.compactAlignment(imuAlignment)) : "未接入"}`
    ].join("\n");

    const response = await fetch(`${model.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${model.apiKey}` },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model: model.model,
        temperature: 0.1,
        max_tokens: Math.min(model.maxTokens, 1200),
        messages: [{ role: "user", content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: event.snapshot } }
        ] }]
      })
    });
    if (!response.ok) throw new HttpError(502, `视觉大模型请求失败：${response.status}`);
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content?.trim() ?? "";
    const parsed = this.parseReport(content);
    return {
      eventId,
      model: model.model,
      generatedAt: new Date().toISOString(),
      imuIncluded: Boolean(imuAlignment?.alignedSamples),
      imuAlignment,
      ...parsed
    };
  }

  private async persistAndAlign(event: ReturnType<FallIntegrationService["mapEvent"]>) {
    const elderId = this.resolveEventElderId();
    const alignment = this.telemetryService?.getAlignedWindow({
      eventId: event.id,
      elderId,
      eventTimestamp: event.createdAt,
      beforeMs: 3_000,
      afterMs: 2_000,
      sampleRateHz: 10
    }) ?? null;
    await this.databaseStore?.recordFallEvent({
      id: event.id,
      elderId,
      createdAt: event.createdAt,
      level: event.level,
      score: event.score,
      label: event.label,
      snapshot: event.snapshot,
      clip: event.clip,
      encryptedEvidence: event.encryptedEvidence,
      metrics: event.metrics,
      reasons: event.reasons
    });
    const evidence = event.encryptedEvidence;
    await this.databaseStore?.recordEvidenceLifecycle({
      eventId: event.id,
      elderId,
      status: evidence.status,
      encrypted: evidence.status === "ready",
      recipientKeyCount: evidence.recipientKeys.length,
      retentionUntil: evidence.status === "ready" ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null
    });
    if (alignment) await this.databaseStore?.recordFallImuWindow(alignment);
    if (this.shouldMaterializeAlert(event, alignment) && this.riskService) {
      this.riskService.ingestEvent({
        elderId,
        type: "fall",
        level: event.level,
        title: `视觉跌倒前置风险：${event.label}`,
        summary: `视觉事件 ${event.id}：${event.reasons.join("；") || "高风险动作模式"}。IMU 对齐覆盖 ${Math.round((alignment?.coverageRatio ?? 0) * 100)}%。`,
        sourceDeviceIds: [],
        sourceEventId: `vision:${event.id}`
      });
      await this.databaseStore?.persist();
    }
    return { eventId: event.id, alignment };
  }

  private resolveEventElderId() {
    const state = memoryStore.snapshot();
    const configured = state.visionSourceDeviceId
      ? state.devices.find((device) => device.id === state.visionSourceDeviceId)
      : undefined;
    const camera = configured ?? state.devices.find((device) => /C6c|camera|摄像/i.test(`${device.type} ${device.name}`));
    return camera?.elderId ?? state.elders[0]?.id ?? "elder-001";
  }

  private compactAlignment(window: FallImuAlignmentWindow) {
    return {
      eventTimestamp: window.eventTimestamp,
      coverageRatio: window.coverageRatio,
      maxGapMs: window.maxGapMs,
      samples: window.points.map((point) => ({
        offsetMs: point.offsetMs,
        accelerationMagnitude: point.accelerationMagnitude,
        angularVelocityMagnitude: point.angularVelocityMagnitude,
        tiltDegrees: point.tiltDegrees,
        interpolated: point.interpolated
      }))
    };
  }

  private shouldMaterializeAlert(
    event: ReturnType<FallIntegrationService["mapEvent"]>,
    alignment: FallImuAlignmentWindow | null
  ) {
    if (event.level === "L4") return true;
    if (event.level !== "L3" || !this.riskService) return false;
    const policy = this.riskService.getPolicy();
    const visualSignals = Number(event.metrics.duration_frames ?? event.metrics.frame_count ?? 0);
    if (visualSignals < policy.alertUpgrade.minimumConsecutiveSignals) return false;
    if (policy.alertUpgrade.fallL3RequiresEvidence && !event.snapshot) return false;
    // IMU is supporting evidence, not a hard dependency: a camera-only high
    // risk event remains visible and the missing alignment is recorded.
    void alignment;
    return true;
  }

  private parseReport(content: string) {
    try {
      const jsonText = content.replace(/^```json\s*/i, "").replace(/\s*```$/i, "");
      const value = JSON.parse(jsonText) as Record<string, unknown>;
      return {
        summary: String(value.summary ?? "模型未返回摘要"),
        evidence: Array.isArray(value.evidence) ? value.evidence.map(String).slice(0, 8) : [],
        imuAssessment: String(value.imuAssessment ?? "未返回 IMU 研判"),
        confidence: Math.max(0, Math.min(1, Number(value.confidence ?? 0))),
        recommendation: String(value.recommendation ?? "请由工作人员结合现场情况核实")
      };
    } catch {
      return { summary: content || "模型未返回有效报告", evidence: [], imuAssessment: "模型返回格式异常", confidence: 0, recommendation: "请人工核实" };
    }
  }

  private mapEncryptedEvidence(evidence?: EncryptedEvidence) {
    return {
      status: evidence?.status ?? "disabled",
      path: evidence?.path ?? "",
      format: evidence?.format ?? "",
      algorithm: evidence?.algorithm ?? "",
      aad: evidence?.aad ?? "",
      recipientKeys: (evidence?.recipient_keys ?? []).map((item) => ({
        recipientId: item.recipient_id ?? "",
        wrappedKeyBase64: item.wrapped_key_b64 ?? ""
      }))
    };
  }

  private resolveAssetUrl(path: string) {
    if (!path) {
      return "";
    }
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    return `${appConfig.fallServicePublicBaseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
  }
}
