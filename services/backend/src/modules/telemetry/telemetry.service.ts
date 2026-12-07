import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import { appConfig } from "../../app.config";
import { maskDeviceAddress } from "../../common/privacy";
import type {
  IngestWt901TelemetryInput,
  RiskLevel,
  UpdateWt901ConnectionInput,
  Wt901AnalysisSnapshot,
  Wt901ConnectionRecord,
  Wt901TelemetryRecord
} from "../../common/types";
import { RiskService } from "../risk/risk.service";
import type { DatabaseStore } from "../../database/database";
import type { AlignedImuPoint, FallImuAlignmentWindow } from "../../common/types";

const HIGH_RISK_ALERT_WINDOW_MS = 90_000;
const ANALYSIS_WINDOW_MS = 3_000;
const ANALYSIS_LIMIT = 8;
const STABLE_ACCEL_THRESHOLD = 1.08;
const STABLE_GYRO_THRESHOLD = 18;
const STABLE_TILT_THRESHOLD = 10;
const MODEL_WINDOW_SIZE = 120;
const MODEL_MIN_SAMPLES = 100;
const MODEL_HISTORY_LIMIT = 119;
const MODEL_INFERENCE_INTERVAL = 25;
const MODEL_REUSE_WINDOW_MS = 30_000;
const MAX_BATCH_SIZE = 40;

interface TugModelResult {
  available: boolean;
  modelType?: string;
  score?: number;
  level?: RiskLevel;
  summary?: string;
  binary?: {
    confidence?: number;
    probabilities?: Record<string, number>;
  };
  threeClass?: {
    prediction?: number;
    confidence?: number;
    probabilities?: Record<string, number>;
  };
  error?: string;
}

export class TelemetryService {
  constructor(
    private readonly riskService: RiskService,
    private readonly databaseStore?: DatabaseStore
  ) {}

  listWt901Telemetry(filters?: { elderId?: string; limit?: number }) {
    return memoryStore
      .snapshot()
      .wt901Telemetry.filter((item) => {
        if (filters?.elderId && item.elderId !== filters.elderId) {
          return false;
        }
        return true;
      })
      .slice(0, filters?.limit ?? 20);
  }

  getLatestWt901Telemetry(elderId?: string) {
    const items = this.listWt901Telemetry({ elderId, limit: 1 });
    return items[0] ?? null;
  }

  listWt901Connections(filters?: { elderId?: string }) {
    return memoryStore.snapshot().wt901Connections.filter((item) => {
      if (filters?.elderId && item.elderId !== filters.elderId) {
        return false;
      }
      return true;
    });
  }

  updateWt901Connection(input: UpdateWt901ConnectionInput) {
    const elder = this.assertElderExists(input.elderId);
    const state = memoryStore.snapshot();
    const lastSeenAt = input.lastSeenAt ?? new Date().toISOString();

    const existing = state.wt901Connections.find(
      (item) =>
        item.elderId === input.elderId &&
        item.deviceName === (input.deviceName?.trim() || "WT901BLECL")
    );

    const next: Wt901ConnectionRecord = {
      elderId: input.elderId,
      deviceName: input.deviceName?.trim() || existing?.deviceName || "WT901BLECL",
      deviceAddress: maskDeviceAddress(input.deviceAddress) || existing?.deviceAddress,
      status: input.status,
      lastSeenAt,
      lastError: input.lastError?.trim() || undefined,
      battery: input.battery ?? existing?.battery ?? null
    };

    if (existing) {
      Object.assign(existing, next);
    } else {
      state.wt901Connections.unshift(next);
    }

    memoryStore.pushAudit(
      "wt901.connection",
      `WT901 connection status for ${elder.name} updated to ${input.status}.`
    );

    return next;
  }

  async ingestWt901Telemetry(input: IngestWt901TelemetryInput) {
    const elder = this.assertElderExists(input.elderId);
    const deviceName = input.deviceName?.trim() || "WT901BLECL";
    const sampleTime = input.sampleTime?.trim() || new Date().toISOString();
    const receivedAt = new Date().toISOString();
    const clock = this.normalizeServerTimestamp(input.sampleTime, receivedAt);
    const state = memoryStore.snapshot();
    const sessionId = input.sessionId?.trim() || undefined;

    const rawSample = {
      acceleration: this.normalizeVector(input.acceleration, "acceleration"),
      angularVelocity: this.normalizeVector(input.angularVelocity, "angularVelocity"),
      angle: this.normalizeVector(input.angle, "angle")
    };

    const historySamples = this.collectAnalysisWindow(
      state.wt901Telemetry,
      input.elderId,
      deviceName,
      sessionId,
      receivedAt,
      ANALYSIS_WINDOW_MS,
      ANALYSIS_LIMIT
    );
    const modelHistorySamples = this.collectModelWindow(
      state.wt901Telemetry,
      input.elderId,
      deviceName,
      sessionId,
      MODEL_HISTORY_LIMIT
    );
    const analysis = await this.buildAnalysisSnapshot(
      rawSample,
      historySamples,
      modelHistorySamples,
      receivedAt,
      Number.isFinite(Number(input.sampleIndex)) ? Number(input.sampleIndex) : undefined
    );

    const record: Wt901TelemetryRecord = {
      id: memoryStore.createId("wt901"),
      elderId: input.elderId,
      deviceName,
      deviceAddress: maskDeviceAddress(input.deviceAddress),
      source: input.source ?? "android-ble",
      sessionId,
      sampleIndex: Number.isFinite(Number(input.sampleIndex)) ? Number(input.sampleIndex) : undefined,
      activityLabel: input.activityLabel?.trim() || undefined,
      sceneLabel: input.sceneLabel?.trim() || undefined,
      wearPosition: input.wearPosition ?? "waist",
      acceleration: analysis.preprocessing.denoisedAcceleration,
      angularVelocity: analysis.preprocessing.denoisedAngularVelocity,
      angle: analysis.preprocessing.denoisedAngle,
      temperature: input.temperature ?? null,
      battery: input.battery ?? null,
      sampleTime,
      receivedAt,
      serverTimestamp: clock.timestamp,
      clockSkewMs: clock.skewMs,
      riskScore: analysis.anomaly.score,
      riskLevel: analysis.event.level,
      riskSummary: analysis.event.summary,
      triggerReasons: analysis.anomaly.reasons,
      analysis,
      // Binary packets are unnecessary after feature extraction and are not retained.
      rawHex: undefined
    };

    state.wt901Telemetry.unshift(record);
    state.wt901Telemetry.splice(120);
    await this.databaseStore?.recordTelemetry(record);

    elder.latestSummary = `WT901 ${analysis.event.stage} ${record.riskLevel}: ${record.riskSummary}`;

    const existingConnection = state.wt901Connections.find(
      (item) => item.elderId === input.elderId && item.deviceName === record.deviceName
    );
    if (existingConnection) {
      existingConnection.status = "streaming";
      existingConnection.lastSeenAt = receivedAt;
      existingConnection.deviceAddress = record.deviceAddress ?? existingConnection.deviceAddress;
      existingConnection.battery = record.battery ?? existingConnection.battery ?? null;
      existingConnection.lastError = undefined;
    } else {
      state.wt901Connections.unshift({
        elderId: input.elderId,
        deviceName: record.deviceName,
        deviceAddress: record.deviceAddress,
        status: "streaming",
        lastSeenAt: receivedAt,
        battery: record.battery ?? null
      });
    }

    let alertCreated: ReturnType<RiskService["ingestEvent"]>["alert"] | null = null;
    if (analysis.event.shouldAlert) {
      alertCreated = this.riskService.ingestEvent({
        elderId: input.elderId,
        type: "fall",
        level: record.riskLevel,
        title: analysis.event.title,
        summary: `${record.riskSummary}; reasons: ${record.triggerReasons.join(", ") || "none"}`,
        sourceDeviceIds: []
      }).alert;
    }

    memoryStore.pushAudit(
      "wt901.telemetry",
      `Stored WT901 telemetry for ${elder.name} with ${record.riskLevel} / ${record.riskScore}.`
    );

    return {
      record,
      alertCreated,
      latestSummary: elder.latestSummary,
      analysis
    };
  }

  /**
   * Returns a fixed-rate series on the backend clock. Visual events and IMU
   * packets can therefore be compared even when Android packet delivery is
   * jittery. Missing spans are left null instead of being fabricated.
   */
  getAlignedWindow(input: {
    eventId: string;
    elderId: string;
    eventTimestamp: string;
    beforeMs?: number;
    afterMs?: number;
    sampleRateHz?: number;
  }): FallImuAlignmentWindow {
    const eventMs = Date.parse(input.eventTimestamp);
    if (!Number.isFinite(eventMs)) throw new HttpError(400, "eventTimestamp must be a valid ISO date");
    const beforeMs = Math.max(0, input.beforeMs ?? 3_000);
    const afterMs = Math.max(0, input.afterMs ?? 2_000);
    const sampleRateHz = Math.min(20, Math.max(1, Math.round(input.sampleRateHz ?? 10)));
    const startMs = eventMs - beforeMs;
    const endMs = eventMs + afterMs;
    const source = memoryStore.snapshot().wt901Telemetry
      .filter((item) => item.elderId === input.elderId)
      .map((item) => ({ item, timestampMs: this.recordTimestampMs(item) }))
      .filter((item) => Number.isFinite(item.timestampMs) && item.timestampMs >= startMs - 1_000 && item.timestampMs <= endMs + 1_000)
      .sort((left, right) => left.timestampMs - right.timestampMs);
    const intervalMs = Math.round(1_000 / sampleRateHz);
    const points: AlignedImuPoint[] = [];
    for (let timestampMs = startMs; timestampMs <= endMs; timestampMs += intervalMs) {
      points.push(this.interpolatePoint(source, timestampMs, eventMs));
    }
    const timestamps = source.map((item) => item.timestampMs);
    const maxGapMs = timestamps.length < 2 ? null : Math.max(...timestamps.slice(1).map((value, index) => value - timestamps[index]));
    const populated = points.filter((item) => item.acceleration !== null).length;
    const usesDeviceClock = source.some((item) => Math.abs(item.item.clockSkewMs) <= 60_000);
    return {
      eventId: input.eventId,
      elderId: input.elderId,
      eventTimestamp: new Date(eventMs).toISOString(),
      startTimestamp: new Date(startMs).toISOString(),
      endTimestamp: new Date(endMs).toISOString(),
      sampleRateHz,
      sourceSamples: source.length,
      alignedSamples: populated,
      coverageRatio: Number((populated / Math.max(1, points.length)).toFixed(3)),
      maxGapMs,
      clock: usesDeviceClock ? "device-synchronized" : "backend-received",
      points
    };
  }

  private normalizeServerTimestamp(sampleTime: string | undefined, receivedAt: string) {
    const receivedMs = Date.parse(receivedAt);
    const sourceMs = sampleTime ? Date.parse(sampleTime) : Number.NaN;
    if (!Number.isFinite(sourceMs)) return { timestamp: receivedAt, skewMs: 0 };
    const skewMs = sourceMs - receivedMs;
    // Trust a reasonably synchronized handset clock; stale/offline batch data
    // stays on backend arrival time rather than corrupting cross-modal timing.
    if (Math.abs(skewMs) > 5 * 60_000) return { timestamp: receivedAt, skewMs };
    return { timestamp: new Date(sourceMs).toISOString(), skewMs };
  }

  private recordTimestampMs(record: Wt901TelemetryRecord) {
    return Date.parse(record.serverTimestamp || record.receivedAt || record.sampleTime);
  }

  private interpolatePoint(
    source: Array<{ item: Wt901TelemetryRecord; timestampMs: number }>,
    timestampMs: number,
    eventMs: number
  ): AlignedImuPoint {
    const base = {
      timestamp: new Date(timestampMs).toISOString(),
      offsetMs: timestampMs - eventMs,
      acceleration: null,
      angularVelocity: null,
      angle: null,
      accelerationMagnitude: null,
      angularVelocityMagnitude: null,
      tiltDegrees: null,
      interpolated: false
    } satisfies AlignedImuPoint;
    if (!source.length) return base;
    const nextIndex = source.findIndex((item) => item.timestampMs >= timestampMs);
    const previous = source[nextIndex <= 0 ? 0 : nextIndex - 1];
    const next = nextIndex < 0 ? source[source.length - 1] : source[nextIndex];
    if (!previous || !next || timestampMs - previous.timestampMs > 750 || next.timestampMs - timestampMs > 750) return base;
    const span = next.timestampMs - previous.timestampMs;
    const ratio = span <= 0 ? 0 : (timestampMs - previous.timestampMs) / span;
    const interpolate = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => ({
      x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio, z: a.z + (b.z - a.z) * ratio
    });
    const acceleration = interpolate(previous.item.acceleration, next.item.acceleration);
    const angularVelocity = interpolate(previous.item.angularVelocity, next.item.angularVelocity);
    const angle = interpolate(previous.item.angle, next.item.angle);
    return {
      ...base,
      acceleration,
      angularVelocity,
      angle,
      accelerationMagnitude: this.vectorMagnitude(acceleration),
      angularVelocityMagnitude: this.vectorMagnitude(angularVelocity),
      tiltDegrees: Math.max(Math.abs(angle.x), Math.abs(angle.y)),
      interpolated: previous.timestampMs !== timestampMs
    };
  }

  async ingestWt901TelemetryBatch(inputs: IngestWt901TelemetryInput[]) {
    if (!Array.isArray(inputs) || inputs.length === 0) {
      throw new HttpError(400, "samples must contain at least one WT901 telemetry sample");
    }
    if (inputs.length > MAX_BATCH_SIZE) {
      throw new HttpError(400, `samples must contain no more than ${MAX_BATCH_SIZE} items`);
    }

    let latest: Awaited<ReturnType<TelemetryService["ingestWt901Telemetry"]>> | null = null;
    const alerts: NonNullable<ReturnType<RiskService["ingestEvent"]>["alert"]>[] = [];
    for (const input of inputs) {
      const result = await this.ingestWt901Telemetry(input);
      latest = result;
      if (result.alertCreated) {
        alerts.push(result.alertCreated);
      }
    }
    return {
      accepted: inputs.length,
      latest: latest!,
      alerts
    };
  }

  private async buildAnalysisSnapshot(
    rawSample: {
      acceleration: { x: number; y: number; z: number };
      angularVelocity: { x: number; y: number; z: number };
      angle: { x: number; y: number; z: number };
    },
    historySamples: Wt901TelemetryRecord[],
    modelHistorySamples: Wt901TelemetryRecord[],
    receivedAt: string,
    sampleIndex?: number
  ): Promise<Wt901AnalysisSnapshot> {
    const chronological = [...historySamples].reverse();
    const rawSeries = [
      ...chronological.map((item) => ({
        acceleration: item.acceleration,
        angularVelocity: item.angularVelocity,
        angle: item.angle,
        receivedAt: item.receivedAt
      })),
      {
        acceleration: rawSample.acceleration,
        angularVelocity: rawSample.angularVelocity,
        angle: rawSample.angle,
        receivedAt
      }
    ];

    const smoothedSeries = rawSeries.map((_, index) => {
      const start = Math.max(0, index - 2);
      const slice = rawSeries.slice(start, index + 1);
      return {
        acceleration: this.averageVector(slice.map((item) => item.acceleration)),
        angularVelocity: this.averageVector(slice.map((item) => item.angularVelocity)),
        angle: this.averageVector(slice.map((item) => item.angle))
      };
    });

    const currentSmoothed = smoothedSeries[smoothedSeries.length - 1];
    const windowMetrics = smoothedSeries.map((item) => ({
      acc: this.vectorMagnitude(item.acceleration),
      gyro: this.vectorMagnitude(item.angularVelocity),
      tilt: Math.max(Math.abs(item.angle.x), Math.abs(item.angle.y))
    }));
    const currentMetrics = windowMetrics[windowMetrics.length - 1];
    const baseline = this.computeBaseline(historySamples, rawSample);
    const windowMs = this.calculateWindowMs(rawSeries);
    const sampleCount = rawSeries.length;
    const sampleIntervalMs = sampleCount > 1 ? windowMs / (sampleCount - 1) : 1000;
    const spikeCount = this.countSpikes(windowMetrics);
    const stillnessSeconds = Math.round((this.countStableTail(windowMetrics) * sampleIntervalMs) / 100) / 10;
    const anomalyScore = this.scoreAnomaly({
      current: currentMetrics,
      spikeCount,
      stillnessSeconds,
      deviationScore: baseline.deviationScore
    });
    const model = await this.resolveTugModelEvidence(
      modelHistorySamples,
      this.buildModelSeries(modelHistorySamples, rawSample, receivedAt),
      receivedAt,
      sampleIndex
    );
    const fusedScore = this.fuseRiskScore(anomalyScore, model.score);
    const anomalyLevel = fusedScore >= 65 ? "high" : fusedScore >= 35 ? "medium" : "low";
    const riskLevel = this.scoreToRiskLevel(fusedScore);
    const stage = riskLevel === "L1" ? "raw" : riskLevel === "L2" ? "suspicious" : "event";
    const reasons = this.buildReasonList({
      current: currentMetrics,
      spikeCount,
      stillnessSeconds,
      deviationScore: baseline.deviationScore
    });
    if (model.available && model.score !== null) {
      reasons.push(`TUG 模型分 ${model.score}，${model.summary}`);
    } else if (model.error) {
      reasons.push(`TUG 模型暂未参与：${model.error}`);
    }

    return {
      preprocessing: {
        method: "3-sample moving average",
        windowSize: Math.min(3, rawSeries.length),
        repairedSamples: 0,
        denoisedAcceleration: currentSmoothed.acceleration,
        denoisedAngularVelocity: currentSmoothed.angularVelocity,
        denoisedAngle: currentSmoothed.angle
      },
      window: {
        windowMs,
        sampleCount,
        accelerationMagnitude: {
          avg: this.average(windowMetrics.map((item) => item.acc)),
          peak: Math.max(...windowMetrics.map((item) => item.acc))
        },
        angularVelocityMagnitude: {
          avg: this.average(windowMetrics.map((item) => item.gyro)),
          peak: Math.max(...windowMetrics.map((item) => item.gyro))
        },
        tiltDegrees: {
          avg: this.average(windowMetrics.map((item) => item.tilt)),
          peak: Math.max(...windowMetrics.map((item) => item.tilt)),
          delta: Math.abs(windowMetrics[windowMetrics.length - 1].tilt - windowMetrics[0].tilt)
        },
        spikeCount,
        stillnessSeconds
      },
      baseline: {
        ...baseline,
        sampleCount: baseline.sampleCount
      },
      anomaly: {
        score: fusedScore,
        level: anomalyLevel,
        reasons
      },
      model,
      event: {
        stage,
        level: riskLevel,
        title:
          stage === "event"
            ? "WT901 进入正式风险事件"
            : stage === "suspicious"
              ? "WT901 出现可疑姿态变化"
              : "WT901 原始数据稳定",
        summary: this.buildSummary({
          stage,
          riskLevel,
          current: currentMetrics,
          deviationScore: baseline.deviationScore,
          ruleScore: anomalyScore,
          modelScore: model.score,
          modelAvailable: model.available
        }),
        shouldAlert: riskLevel === "L3" || riskLevel === "L4"
      }
    };
  }

  private collectAnalysisWindow(
    telemetry: Wt901TelemetryRecord[],
    elderId: string,
    deviceName: string,
    sessionId: string | undefined,
    receivedAt: string,
    windowMs: number,
    limit: number
  ) {
    const cutoff = Date.parse(receivedAt) - windowMs;
    return telemetry
      .filter((item) => item.elderId === elderId && item.deviceName === deviceName)
      .filter((item) => !sessionId || !item.sessionId || item.sessionId === sessionId)
      .filter((item) => Date.parse(item.receivedAt) >= cutoff)
      .sort((left, right) => this.recordTimestampMs(right) - this.recordTimestampMs(left))
      .slice(0, limit);
  }

  private collectModelWindow(
    telemetry: Wt901TelemetryRecord[],
    elderId: string,
    deviceName: string,
    sessionId: string | undefined,
    limit: number
  ) {
    return telemetry
      .filter((item) => item.elderId === elderId && item.deviceName === deviceName)
      .filter((item) => !sessionId || !item.sessionId || item.sessionId === sessionId)
      .sort((left, right) => this.recordTimestampMs(right) - this.recordTimestampMs(left))
      .slice(0, limit);
  }

  private buildModelSeries(
    modelHistorySamples: Wt901TelemetryRecord[],
    rawSample: {
      acceleration: { x: number; y: number; z: number };
      angularVelocity: { x: number; y: number; z: number };
    },
    receivedAt: string
  ) {
    return [
      ...modelHistorySamples.slice(0, MODEL_HISTORY_LIMIT).reverse().map((item) => ({
        acceleration: item.acceleration,
        angularVelocity: item.angularVelocity,
        receivedAt: item.receivedAt
      })),
      {
        acceleration: rawSample.acceleration,
        angularVelocity: rawSample.angularVelocity,
        receivedAt
      }
    ];
  }

  private computeBaseline(
    historySamples: Wt901TelemetryRecord[],
    fallback: {
      acceleration: { x: number; y: number; z: number };
      angularVelocity: { x: number; y: number; z: number };
      angle: { x: number; y: number; z: number };
    }
  ) {
    const stableSamples = historySamples.filter((item) => item.riskLevel === "L1" || item.riskLevel === "L2");
    const pool = stableSamples.length >= 3 ? stableSamples : historySamples;

    if (pool.length === 0) {
      return {
        sampleCount: 1,
        accelerationMagnitudeAvg: this.vectorMagnitude(fallback.acceleration),
        angularVelocityMagnitudeAvg: this.vectorMagnitude(fallback.angularVelocity),
        tiltDegreesAvg: Math.max(Math.abs(fallback.angle.x), Math.abs(fallback.angle.y)),
        deviationScore: 0
      };
    }

    const accelerationMagnitudes = pool.map((item) => this.vectorMagnitude(item.acceleration));
    const angularVelocityMagnitudes = pool.map((item) => this.vectorMagnitude(item.angularVelocity));
    const tiltValues = pool.map((item) => Math.max(Math.abs(item.angle.x), Math.abs(item.angle.y)));
    const accelerationMagnitudeAvg = this.average(accelerationMagnitudes);
    const angularVelocityMagnitudeAvg = this.average(angularVelocityMagnitudes);
    const tiltDegreesAvg = this.average(tiltValues);
    const currentDeviation =
      Math.abs(this.vectorMagnitude(fallback.acceleration) - accelerationMagnitudeAvg) * 28 +
      Math.abs(this.vectorMagnitude(fallback.angularVelocity) - angularVelocityMagnitudeAvg) * 0.12 +
      Math.abs(Math.max(Math.abs(fallback.angle.x), Math.abs(fallback.angle.y)) - tiltDegreesAvg) * 0.6;

    return {
      sampleCount: pool.length,
      accelerationMagnitudeAvg,
      angularVelocityMagnitudeAvg,
      tiltDegreesAvg,
      deviationScore: this.clamp(Math.round(currentDeviation), 0, 100)
    };
  }

  private scoreAnomaly(input: {
    current: { acc: number; gyro: number; tilt: number };
    spikeCount: number;
    stillnessSeconds: number;
    deviationScore: number;
  }) {
    let score = 10;

    if (input.current.acc >= 1.8) {
      score += 28;
    } else if (input.current.acc >= 1.35) {
      score += 16;
    }

    if (input.current.gyro >= 260) {
      score += 18;
    } else if (input.current.gyro >= 140) {
      score += 8;
    }

    if (input.current.tilt >= 65) {
      score += 24;
    } else if (input.current.tilt >= 40) {
      score += 12;
    }

    if (input.spikeCount >= 2) {
      score += 12;
    } else if (input.spikeCount === 1) {
      score += 6;
    }

    if (input.stillnessSeconds >= 1.2 && (input.current.acc >= 1.35 || input.current.tilt >= 40)) {
      score += 12;
    }

    if (input.deviationScore >= 35) {
      score += 14;
    } else if (input.deviationScore >= 20) {
      score += 8;
    }

    return this.clamp(Math.round(score), 0, 100);
  }

  private buildReasonList(input: {
    current: { acc: number; gyro: number; tilt: number };
    spikeCount: number;
    stillnessSeconds: number;
    deviationScore: number;
  }) {
    return [
      `加速度峰值 ${input.current.acc.toFixed(2)}g`,
      `角速度峰值 ${input.current.gyro.toFixed(1)}°/s`,
      `姿态倾角 ${input.current.tilt.toFixed(1)}°`,
      `窗口突变 ${input.spikeCount} 次`,
      `持续静止 ${input.stillnessSeconds.toFixed(1)} 秒`,
      `偏离基线 ${input.deviationScore}%`
    ];
  }

  private buildSummary(input: {
    stage: "raw" | "suspicious" | "event";
    riskLevel: RiskLevel;
    current: { acc: number; gyro: number; tilt: number };
    deviationScore: number;
    ruleScore: number;
    modelScore: number | null;
    modelAvailable: boolean;
  }) {
    const stageText =
      input.stage === "event" ? "正式风险事件" : input.stage === "suspicious" ? "可疑异常" : "原始稳定";
    const modelText = input.modelAvailable && input.modelScore !== null
      ? `，TUG 模型分 ${input.modelScore}`
      : "，TUG 模型暂未参与";
    return `近 3 秒窗口判定为${stageText}，风险等级 ${input.riskLevel}，规则分 ${input.ruleScore}${modelText}，加速度 ${input.current.acc.toFixed(
      2
    )}g、角速度 ${input.current.gyro.toFixed(1)}°/s、倾角 ${input.current.tilt.toFixed(
      1
    )}°，较个人基线偏离 ${input.deviationScore}%。`;
  }

  private async resolveTugModelEvidence(
    modelHistorySamples: Wt901TelemetryRecord[],
    modelSeries: Array<{
      acceleration: { x: number; y: number; z: number };
      angularVelocity: { x: number; y: number; z: number };
      receivedAt: string;
    }>,
    receivedAt: string,
    sampleIndex?: number
  ): Promise<Wt901AnalysisSnapshot["model"]> {
    const latestReusable = modelHistorySamples.find((item) => {
      const model = item.analysis.model;
      return (
        model.available &&
        Date.parse(receivedAt) - Date.parse(item.receivedAt) <= MODEL_REUSE_WINDOW_MS
      );
    });
    const shouldRun =
      modelSeries.length >= MODEL_MIN_SAMPLES &&
      (sampleIndex === undefined || sampleIndex % MODEL_INFERENCE_INTERVAL === MODEL_INFERENCE_INTERVAL - 1);

    if (!shouldRun) {
      if (latestReusable) {
        return {
          ...latestReusable.analysis.model,
          summary: `${latestReusable.analysis.model.summary}（复用最近一次模型推理）`
        };
      }
      return this.emptyModelResult(
        modelSeries.length < MODEL_MIN_SAMPLES
          ? `窗口样本不足 ${MODEL_MIN_SAMPLES} 帧`
          : `等待第 ${MODEL_INFERENCE_INTERVAL} 帧节流推理`
      );
    }

    return this.runTugModel(modelSeries);
  }

  private async runTugModel(rawSeries: Array<{
    acceleration: { x: number; y: number; z: number };
    angularVelocity: { x: number; y: number; z: number };
  }>): Promise<Wt901AnalysisSnapshot["model"]> {
    if (rawSeries.length < MODEL_MIN_SAMPLES) {
      return this.emptyModelResult(`窗口样本不足 ${MODEL_MIN_SAMPLES} 帧`);
    }

    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), 5_000);
    try {
      const response = await fetch(`${appConfig.fallServiceBaseUrl.replace(/\/$/, "")}/api/imu/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ samples: rawSeries, windowSize: MODEL_WINDOW_SIZE }),
        signal: abort.signal
      });
      if (!response.ok) {
        return this.emptyModelResult(`IMU inference service returned ${response.status}`);
      }

      const parsed = (await response.json()) as TugModelResult;
      if (!parsed.available) {
        return this.emptyModelResult(parsed.error ?? "IMU inference service unavailable");
      }
      const stagePrediction = this.mapStagePrediction(parsed.threeClass?.prediction);
      return {
        available: Boolean(parsed.available),
        modelType: parsed.modelType ?? "TUG_IMU_TEMPORAL_CNN",
        score: Number.isFinite(Number(parsed.score)) ? Number(parsed.score) : null,
        level: parsed.level ?? null,
        confidence: Number.isFinite(Number(parsed.threeClass?.confidence))
          ? Number(parsed.threeClass?.confidence)
          : Number.isFinite(Number(parsed.binary?.confidence))
            ? Number(parsed.binary?.confidence)
            : null,
        binaryRiskProbability: Number.isFinite(Number(parsed.binary?.probabilities?.["1"]))
          ? Number(parsed.binary?.probabilities?.["1"])
          : null,
        stagePrediction,
        stageProbabilities: parsed.threeClass?.probabilities ?? {},
        summary: this.modelSummary(stagePrediction, parsed.score, parsed.level)
      };
    } catch (error) {
      return this.emptyModelResult(error instanceof Error ? error.message : String(error));
    } finally {
      clearTimeout(timeout);
    }
  }

  private emptyModelResult(error: string): Wt901AnalysisSnapshot["model"] {
    return {
      available: false,
      modelType: "TUG_IMU_TEMPORAL_CNN",
      score: null,
      level: null,
      confidence: null,
      binaryRiskProbability: null,
      stagePrediction: "unknown",
      stageProbabilities: {},
      summary: "TUG IMU 模型未参与本次评分，当前使用规则与个体基线兜底。",
      error
    };
  }

  private mapStagePrediction(value: unknown): Wt901AnalysisSnapshot["model"]["stagePrediction"] {
    if (Number(value) === 0) return "sit";
    if (Number(value) === 1) return "walk";
    if (Number(value) === 2) return "turn_or_trial";
    return "unknown";
  }

  private modelSummary(
    stagePrediction: Wt901AnalysisSnapshot["model"]["stagePrediction"],
    score: unknown,
    level: unknown
  ) {
    const label =
      stagePrediction === "sit"
        ? "坐下/低风险阶段"
        : stagePrediction === "walk"
          ? "行走/中风险阶段"
          : stagePrediction === "turn_or_trial"
            ? "转身或完整 TUG/较高风险阶段"
            : "未知阶段";
    return `模型识别为${label}，模型分 ${Number(score ?? 0)}，模型等级 ${String(level ?? "--")}。`;
  }

  private fuseRiskScore(ruleScore: number, modelScore: number | null) {
    if (!Number.isFinite(Number(modelScore))) {
      return this.clamp(Math.round(ruleScore), 0, 100);
    }
    return this.clamp(Math.round(ruleScore * 0.55 + Number(modelScore) * 0.45), 0, 100);
  }

  private countStableTail(values: Array<{ acc: number; gyro: number; tilt: number }>) {
    let count = 0;
    for (let index = values.length - 1; index >= 0; index -= 1) {
      const item = values[index];
      if (item.acc <= STABLE_ACCEL_THRESHOLD && item.gyro <= STABLE_GYRO_THRESHOLD && item.tilt <= STABLE_TILT_THRESHOLD) {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }

  private countSpikes(values: Array<{ acc: number; gyro: number; tilt: number }>) {
    let spikes = 0;
    for (let index = 1; index < values.length; index += 1) {
      const prev = values[index - 1];
      const current = values[index];
      const accDelta = Math.abs(current.acc - prev.acc);
      const gyroDelta = Math.abs(current.gyro - prev.gyro);
      const tiltDelta = Math.abs(current.tilt - prev.tilt);
      if (accDelta >= 0.35 || gyroDelta >= 80 || tiltDelta >= 18) {
        spikes += 1;
      }
    }
    return spikes;
  }

  private calculateWindowMs(samples: Array<{ receivedAt: string }>) {
    if (samples.length <= 1) {
      return 1000;
    }
    const start = Date.parse(samples[0].receivedAt);
    const end = Date.parse(samples[samples.length - 1].receivedAt);
    return Math.max(1000, end - start);
  }

  private scoreToRiskLevel(score: number): RiskLevel {
    if (score >= 85) {
      return "L4";
    }
    if (score >= 60) {
      return "L3";
    }
    if (score >= 35) {
      return "L2";
    }
    return "L1";
  }

  private normalizeVector(
    vector: { x?: number; y?: number; z?: number } | undefined,
    fieldName: string
  ) {
    if (!vector) {
      throw new HttpError(400, `${fieldName} is required`);
    }

    return {
      x: this.toNumber(vector.x, `${fieldName}.x`),
      y: this.toNumber(vector.y, `${fieldName}.y`),
      z: this.toNumber(vector.z, `${fieldName}.z`)
    };
  }

  private toNumber(value: unknown, fieldName: string) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      throw new HttpError(400, `${fieldName} must be a finite number`);
    }
    return parsed;
  }

  private vectorMagnitude(vector: { x: number; y: number; z: number }) {
    return Math.sqrt(vector.x ** 2 + vector.y ** 2 + vector.z ** 2);
  }

  private averageVector(vectors: Array<{ x: number; y: number; z: number }>) {
    const count = vectors.length || 1;
    const totals = vectors.reduce(
      (acc, vector) => {
        acc.x += vector.x;
        acc.y += vector.y;
        acc.z += vector.z;
        return acc;
      },
      { x: 0, y: 0, z: 0 }
    );
    return {
      x: totals.x / count,
      y: totals.y / count,
      z: totals.z / count
    };
  }

  private average(values: number[]) {
    if (values.length === 0) {
      return 0;
    }
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  private clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(max, value));
  }

  private assertElderExists(elderId: string) {
    const elder = memoryStore.snapshot().elders.find((item) => item.id === elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }
    return elder;
  }

  private shouldCreateHighRiskAlert(record: Wt901TelemetryRecord) {
    if (record.riskLevel !== "L3" && record.riskLevel !== "L4") {
      return false;
    }

    const cutoff = Date.parse(record.receivedAt) - HIGH_RISK_ALERT_WINDOW_MS;
    return !memoryStore.snapshot().alerts.some((alert) => {
      if (alert.elderId !== record.elderId || alert.type !== "fall") {
        return false;
      }
      if (alert.level !== "L3" && alert.level !== "L4") {
        return false;
      }
      if (!alert.title.toLowerCase().includes("wt901")) {
        return false;
      }
      return Date.parse(alert.occurredAt) >= cutoff;
    });
  }
}
