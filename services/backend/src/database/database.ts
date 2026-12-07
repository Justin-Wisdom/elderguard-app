import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { memoryStore } from "../common/memory-store";
import type { MemoryStoreState } from "../common/types";
import type { FallImuAlignmentWindow, HomeSafetyReportRecord, PsychologyConversationRecord, ScamAnalysisRecord, Wt901TelemetryRecord } from "../common/types";
import { RelationalProjectionStore } from "./relational-projection";

const migrationSql = readFileSync(
  new URL("../../db/migrations/001_application_state.sql", import.meta.url),
  "utf8"
);
const relationalMigrationSql = readFileSync(
  new URL("../../db/migrations/002_relational_tables.sql", import.meta.url),
  "utf8"
);
const operationalMigrationSql = readFileSync(
  new URL("../../db/migrations/003_operational_fall_and_policy.sql", import.meta.url),
  "utf8"
);

export class DatabaseStore {
  private readonly pool: Pool | null;
  private readonly relational: RelationalProjectionStore | null;
  private ready = false;
  private persistQueue: Promise<void> = Promise.resolve();

  constructor(databaseUrl: string) {
    this.pool = databaseUrl
      ? new Pool({
          connectionString: databaseUrl,
          max: 4,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 5_000,
          application_name: "elderguard-backend"
        })
      : null;
    this.relational = this.pool ? new RelationalProjectionStore(this.pool) : null;
  }

  status() {
    return {
      enabled: Boolean(this.pool),
      ready: this.ready,
      mode: this.pool ? "postgresql" : "memory-fallback"
    } as const;
  }

  async initialize() {
    if (!this.pool) {
      return;
    }

    await this.pool.query(migrationSql);
    await this.pool.query(relationalMigrationSql);
    await this.pool.query(operationalMigrationSql);
    await this.relational?.initializeSchema();
    const result = await this.pool.query<{ state: MemoryStoreState }>(
      "SELECT state FROM elderguard_application_state WHERE id = 1"
    );

    if (result.rowCount && result.rows[0]) {
      memoryStore.hydrate(result.rows[0].state);
      if (memoryStore.removeExpiredHomeSafetyReports() > 0) {
        await this.persistNow();
      }
      await this.relational?.sync(memoryStore.snapshot());
    } else {
      await this.persistNow();
    }

    this.ready = true;
  }

  async persist() {
    if (!this.pool) {
      return;
    }

    this.persistQueue = this.persistQueue
      .catch(() => undefined)
      .then(() => this.persistNow());
    return this.persistQueue;
  }

  private async persistNow() {
    if (!this.pool) {
      return;
    }

    await this.pool.query(
      `INSERT INTO elderguard_application_state (id, version, state)
       VALUES (1, 1, $1::jsonb)
       ON CONFLICT (id) DO UPDATE
       SET state = EXCLUDED.state,
           version = elderguard_application_state.version + 1,
           updated_at = NOW()`,
      [JSON.stringify(memoryStore.snapshot())]
    );
    await this.relational?.sync(memoryStore.snapshot());
    await this.recordRiskPolicy(memoryStore.snapshot().riskPolicy);
  }

  async check() {
    if (!this.pool) {
      return this.status();
    }

    try {
      await this.pool.query("SELECT 1");
      return { ...this.status(), reachable: true };
    } catch (error) {
      return {
        ...this.status(),
        reachable: false,
        error: error instanceof Error ? error.message : "database check failed"
      };
    }
  }

  async close() {
    await this.pool?.end();
  }

  /** Direct operational writes avoid reconstructing event evidence from JSONB. */
  async recordFallEvent(record: {
    id: string; elderId: string; createdAt: string; level: string; score: number; label: string;
    snapshot: string; clip: string; encryptedEvidence: unknown; metrics: unknown; reasons: unknown;
  }) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_fall_events (id, elder_id, event_timestamp, level, score, label, snapshot_url, clip_url, encrypted_evidence, metrics, reasons, record_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb)
       ON CONFLICT (id) DO UPDATE SET level=EXCLUDED.level, score=EXCLUDED.score, label=EXCLUDED.label, snapshot_url=EXCLUDED.snapshot_url, clip_url=EXCLUDED.clip_url, encrypted_evidence=EXCLUDED.encrypted_evidence, metrics=EXCLUDED.metrics, reasons=EXCLUDED.reasons, record_json=EXCLUDED.record_json, updated_at=NOW()`,
      [record.id, record.elderId, record.createdAt, record.level, record.score, record.label, record.snapshot, record.clip, JSON.stringify(record.encryptedEvidence ?? {}), JSON.stringify(record.metrics ?? {}), JSON.stringify(record.reasons ?? []), JSON.stringify(record)]
    );
  }

  async recordFallImuWindow(window: FallImuAlignmentWindow) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_fall_imu_windows (event_id, elder_id, event_timestamp, start_timestamp, end_timestamp, sample_rate_hz, source_samples, aligned_samples, coverage_ratio, max_gap_ms, clock_source, window_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)
       ON CONFLICT (event_id) DO UPDATE SET source_samples=EXCLUDED.source_samples, aligned_samples=EXCLUDED.aligned_samples, coverage_ratio=EXCLUDED.coverage_ratio, max_gap_ms=EXCLUDED.max_gap_ms, clock_source=EXCLUDED.clock_source, window_json=EXCLUDED.window_json, updated_at=NOW()`,
      [window.eventId, window.elderId, window.eventTimestamp, window.startTimestamp, window.endTimestamp, window.sampleRateHz, window.sourceSamples, window.alignedSamples, window.coverageRatio, window.maxGapMs, window.clock, JSON.stringify(window)]
    );
  }

  async recordTelemetry(record: Wt901TelemetryRecord) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_wt901_telemetry (id, elder_id, sample_time, received_at, risk_level, risk_score, record_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)
       ON CONFLICT (id) DO UPDATE SET record_json=EXCLUDED.record_json, updated_at=NOW()`,
      [record.id, record.elderId, record.sampleTime, record.serverTimestamp, record.riskLevel, record.riskScore, JSON.stringify(record)]
    );
  }

  async recordPsychology(record: PsychologyConversationRecord) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_psychology_conversations (id, elder_id, risk_level, score, created_at_source, record_json)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT (id) DO UPDATE SET record_json=EXCLUDED.record_json, updated_at=NOW()`,
      [record.id, record.elderId, record.riskLevel, record.score, record.createdAt, JSON.stringify(record)]
    );
  }

  async recordScamAnalysis(record: ScamAnalysisRecord) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_scam_analyses (id, elder_id, channel, risk_level, score, created_at_source, record_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT (id) DO UPDATE SET record_json=EXCLUDED.record_json, updated_at=NOW()`,
      [record.id, record.elderId, record.channel, record.assessment.level, record.assessment.score, record.createdAt, JSON.stringify(record)]
    );
  }

  async recordHomeSafetyReport(record: HomeSafetyReportRecord) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_home_safety_reports (id, elder_id, overall_level, overall_score, generated_at, expires_at, record_json)
       VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb) ON CONFLICT (id) DO UPDATE SET record_json=EXCLUDED.record_json, expires_at=EXCLUDED.expires_at, updated_at=NOW()`,
      [record.id, record.elderId, record.overallLevel, record.overallScore, record.generatedAt, record.expiresAt, JSON.stringify(record)]
    );
  }

  async recordRiskPolicy(policy: { version: number; updatedAt: string; updatedBy: string }) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_risk_policy_versions (version, policy_json, updated_by, created_at) VALUES ($1,$2::jsonb,$3,$4)
       ON CONFLICT (version) DO UPDATE SET policy_json=EXCLUDED.policy_json, updated_by=EXCLUDED.updated_by, created_at=EXCLUDED.created_at`,
      [policy.version, JSON.stringify(policy), policy.updatedBy, policy.updatedAt]
    );
  }

  async recordEvidenceLifecycle(input: { eventId: string; elderId: string; status: string; encrypted: boolean; recipientKeyCount: number; retentionUntil: string | null }) {
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO eg_evidence_lifecycle (event_id, elder_id, retention_until, encrypted, recipient_key_count, key_rotation_generation, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (event_id) DO UPDATE SET retention_until=EXCLUDED.retention_until, encrypted=EXCLUDED.encrypted, recipient_key_count=EXCLUDED.recipient_key_count, status=EXCLUDED.status, updated_at=NOW()`,
      [input.eventId, input.elderId, input.retentionUntil, input.encrypted, input.recipientKeyCount, 0, input.status]
    );
  }
}
