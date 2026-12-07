import type { Pool, PoolClient } from "pg";
import type { MemoryStoreState } from "../common/types";

type ProjectedRow = {
  id: string;
  values: unknown[];
};

const migrationSql = `
CREATE TABLE IF NOT EXISTS eg_data_retention_policy (
  policy_key TEXT PRIMARY KEY,
  retention_days INTEGER NOT NULL CHECK (retention_days > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO eg_data_retention_policy (policy_key, retention_days) VALUES
  ('wt901_telemetry', 30), ('sleep_vitals', 180), ('audit_entries', 365)
ON CONFLICT (policy_key) DO NOTHING;
`;

export class RelationalProjectionStore {
  constructor(private readonly pool: Pool) {}

  async initializeSchema() {
    // 002 is loaded by DatabaseStore. This small policy table is separate so
    // retention can be changed without editing application code.
    await this.pool.query(migrationSql);
  }

  async sync(state: MemoryStoreState) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await this.syncUsers(client, state);
      await this.syncSessions(client, state);
      await this.syncElders(client, state);
      await this.syncDevices(client, state);
      await this.syncAlerts(client, state);
      await this.syncRules(client, state);
      await this.syncAudit(client, state);
      await this.syncPsychology(client, state);
      await this.syncScamAnalyses(client, state);
      await this.syncScamEvents(client, state);
      await this.syncWt901(client, state);
      await this.syncWt901Connections(client, state);
      await this.syncSleep(client, state);
      await this.syncConfirmations(client, state);
      await this.syncRiskProfiles(client, state);
      await this.syncContacts(client, state);
      await this.syncFamilyFaces(client, state);
      await this.syncEvidenceKeys(client, state);
      await this.syncReports(client, state);
      await this.syncConfigs(client, state);
      await this.cleanup(client);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  private async syncUsers(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_users", ["id", "username", "display_name", "role", "elder_ids", "password_hash", "active", "record_json"], state.users.map((item) => row(item.id, [item.id, item.username, item.displayName, item.role, json(item.elderIds), item.passwordHash, item.active, json(item)])));
  }

  private async syncSessions(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_sessions", ["id", "user_id", "expires_at", "refresh_expires_at", "revoked_at", "record_json"], state.sessions.map((item) => row(item.id, [item.id, item.userId, date(item.expiresAt), date(item.refreshExpiresAt), date(item.revokedAt), json(item)])));
  }

  private async syncElders(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_elders", ["id", "name", "age", "gender", "living_type", "record_json"], state.elders.map((item) => row(item.id, [item.id, item.name, item.age, item.gender, item.livingType, json(item)])));
  }

  private async syncDevices(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_devices", ["id", "elder_id", "type", "serial", "status", "location", "last_seen_at", "record_json"], state.devices.map((item) => row(item.id, [item.id, item.elderId, item.type, item.serial, item.status, item.location, date(item.lastSeenAt), json(item)])));
  }

  private async syncAlerts(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_alerts", ["id", "elder_id", "type", "level", "status", "occurred_at", "record_json"], state.alerts.map((item) => row(item.id, [item.id, item.elderId, item.type, item.level, item.status, date(item.occurredAt), json(item)])));
  }

  private async syncRules(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_rules", ["id", "scope", "updated_at_source", "record_json"], state.rules.map((item) => row(item.id, [item.id, item.scope, date(item.updatedAt), json(item)])));
  }

  private async syncAudit(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_audit_entries", ["id", "type", "created_at_source", "record_json"], state.auditEntries.map((item) => row(item.id, [item.id, item.type, date(item.createdAt), json(item)])));
  }

  private async syncPsychology(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_psychology_conversations", ["id", "elder_id", "risk_level", "score", "created_at_source", "record_json"], state.psychologyConversations.map((item) => row(item.id, [item.id, item.elderId, item.riskLevel, item.score, date(item.createdAt), json(item)])));
  }

  private async syncScamAnalyses(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_scam_analyses", ["id", "elder_id", "channel", "risk_level", "score", "created_at_source", "record_json"], state.scamAnalyses.map((item) => row(item.id, [item.id, item.elderId, item.channel, item.assessment.level, item.assessment.score, date(item.createdAt), json(item)])));
  }

  private async syncScamEvents(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_scam_events", ["id", "elder_id", "event_type", "weight", "occurred_at", "record_json"], state.scamEvents.map((item) => row(item.id, [item.id, item.elderId, item.type, item.weight, date(item.timestamp), json(item)])));
  }

  private async syncWt901(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_wt901_telemetry", ["id", "elder_id", "sample_time", "received_at", "risk_level", "risk_score", "record_json"], state.wt901Telemetry.map((item) => row(item.id, [item.id, item.elderId, date(item.sampleTime), date(item.receivedAt), item.riskLevel, item.riskScore, json(item)])));
  }

  private async syncWt901Connections(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_wt901_connections", ["id", "elder_id", "device_name", "status", "last_seen_at", "record_json"], state.wt901Connections.map((item) => row(`${item.elderId}:${item.deviceName}`, [`${item.elderId}:${item.deviceName}`, item.elderId, item.deviceName, item.status, date(item.lastSeenAt), json(item)])));
  }

  private async syncSleep(client: PoolClient, state: MemoryStoreState) {
    const sleepVitals = Array.isArray(state.sleepVitals) ? state.sleepVitals : [];
    await this.bulkUpsert(client, "eg_sleep_vitals", ["id", "elder_id", "device_id", "detected_at", "received_at", "record_json"], sleepVitals.map((item) => row(item.id, [item.id, item.elderId, item.deviceId, date(item.detectedAt), date(item.receivedAt), json(item)])));
  }

  private async syncConfirmations(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_scam_confirmation_requests", ["id", "elder_id", "risk_level", "status", "created_at_source", "record_json"], state.confirmationRequests.map((item) => row(item.id, [item.id, item.elderId, item.riskLevel, item.status, date(item.createdAt), json(item)])));
  }

  private async syncRiskProfiles(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_risk_profiles", ["elder_id", "generated_at", "model_used", "record_json"], state.elderRiskProfiles.map((item) => row(item.elderId, [item.elderId, date(item.generatedAt), item.modelUsed, json(item)])), "elder_id");
  }

  private async syncContacts(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_contacts", ["id", "elder_id", "contact_type", "added_at", "record_json"], state.contactEntries.map((item) => row(item.id, [item.id, item.elderId, item.type, date(item.addedAt), json(item)])));
  }

  private async syncEvidenceKeys(client: PoolClient, state: MemoryStoreState) {
    const evidenceRecipientKeys = Array.isArray(state.evidenceRecipientKeys) ? state.evidenceRecipientKeys : [];
    await this.bulkUpsert(client, "eg_evidence_recipient_keys", ["id", "elder_id", "owner_user_id", "label", "algorithm", "public_key_pem", "active", "created_at_source", "revoked_at", "record_json"], evidenceRecipientKeys.map((item) => row(item.id, [item.id, item.elderId, item.ownerUserId, item.label, item.algorithm, item.publicKeyPem, item.active, date(item.createdAt), date(item.revokedAt), json(item)])));
  }

  private async syncFamilyFaces(client: PoolClient, state: MemoryStoreState) {
    const familyFaces = Array.isArray(state.familyFaces) ? state.familyFaces : [];
    await this.bulkUpsert(client, "eg_family_faces", ["id", "elder_id", "face_id", "created_at_source", "record_json"], familyFaces.map((item) => row(item.id, [item.id, item.elderId, item.faceId, date(item.createdAt), json(item)])));
  }

  private async syncReports(client: PoolClient, state: MemoryStoreState) {
    await this.bulkUpsert(client, "eg_home_safety_reports", ["id", "elder_id", "overall_level", "overall_score", "generated_at", "expires_at", "record_json"], state.homeSafetyReports.map((item) => row(item.id, [item.id, item.elderId, item.overallLevel, item.overallScore, date(item.generatedAt), date(item.expiresAt), json(item)])));
  }

  private async syncConfigs(client: PoolClient, state: MemoryStoreState) {
    await client.query(
      `INSERT INTO eg_runtime_configs (config_key, config_json) VALUES ($1, $2::jsonb), ($3, $4::jsonb)
       ON CONFLICT (config_key) DO UPDATE SET config_json = EXCLUDED.config_json, updated_at = NOW()`,
      ["scam_chain", json(state.chainConfig), "vision_source_device", json(state.visionSourceDeviceId)]
    );
  }

  private async bulkUpsert(client: PoolClient, table: string, columns: string[], rows: ProjectedRow[], conflictColumn = "id") {
    if (rows.length === 0) {
      await client.query(`DELETE FROM ${table}`);
      return;
    }
    const updates = columns.filter((column) => column !== conflictColumn).map((column) => `${column} = EXCLUDED.${column}`).join(", ");
    // PostgreSQL binds every row value as a query parameter. A long-lived
    // audit log can otherwise exceed the protocol's parameter limit and make
    // the whole backend fail during startup. Deletion happens after all
    // batches so a partial batch never removes rows that are still pending.
    const batchSize = 100;
    for (let offset = 0; offset < rows.length; offset += batchSize) {
      const params: unknown[] = [];
      const valueGroups = rows.slice(offset, offset + batchSize).map((item) => {
        const placeholders = item.values.map((value) => {
          params.push(value);
          return `$${params.length}`;
        });
        return `(${placeholders.join(", ")})`;
      });
      await client.query(
        `INSERT INTO ${table} (${columns.join(", ")}) VALUES ${valueGroups.join(", ")}
         ON CONFLICT (${conflictColumn}) DO UPDATE SET ${updates}, updated_at = NOW()`,
        params
      );
    }
    const ids = rows.map((item) => item.id);
    if (conflictColumn === "id") {
      await client.query(`DELETE FROM ${table} WHERE id <> ALL($1::text[])`, [ids]);
    } else {
      await client.query(`DELETE FROM ${table} WHERE elder_id <> ALL($1::text[])`, [ids]);
    }
  }

  private async cleanup(client: PoolClient) {
    await client.query("DELETE FROM eg_sessions WHERE (refresh_expires_at IS NOT NULL AND refresh_expires_at < NOW()) OR revoked_at < NOW() - make_interval(days => (SELECT retention_days FROM eg_data_retention_policy WHERE policy_key = 'sessions'))");
    await client.query("DELETE FROM eg_home_safety_reports WHERE expires_at IS NOT NULL AND expires_at < NOW()");
    await client.query("DELETE FROM eg_wt901_telemetry WHERE COALESCE(sample_time, received_at) < NOW() - make_interval(days => (SELECT retention_days FROM eg_data_retention_policy WHERE policy_key = 'wt901_telemetry'))");
    await client.query("DELETE FROM eg_sleep_vitals WHERE COALESCE(detected_at, received_at) < NOW() - make_interval(days => (SELECT retention_days FROM eg_data_retention_policy WHERE policy_key = 'sleep_vitals'))");
    await client.query("DELETE FROM eg_audit_entries WHERE COALESCE(created_at_source, updated_at) < NOW() - make_interval(days => (SELECT retention_days FROM eg_data_retention_policy WHERE policy_key = 'audit_entries'))");
  }
}

function row(id: string, values: unknown[]): ProjectedRow {
  return { id, values };
}

function json(value: unknown) {
  return JSON.stringify(value ?? null);
}

function date(value: string | number | undefined | null) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = typeof value === "number"
    ? new Date(value > 1e12 ? value : value * 1000)
    : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
