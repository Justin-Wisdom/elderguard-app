import { describe, expect, it } from "vitest";
import { seedState } from "../common/seed-data";
import type { MemoryStoreState } from "../common/types";
import { RelationalProjectionStore } from "./relational-projection";

function fakePool() {
  const queries: string[] = [];
  const client = {
    query: async (sql: string) => {
      queries.push(sql);
      return { rows: [], rowCount: 0 };
    },
    release: () => undefined
  };
  const pool = {
    query: async (sql: string) => {
      queries.push(sql);
      return { rows: [], rowCount: 0 };
    },
    connect: async () => client
  };
  return { pool, queries };
}

describe("RelationalProjectionStore", () => {
  it("projects the current snapshot and executes retention cleanup", async () => {
    const { pool, queries } = fakePool();
    const store = new RelationalProjectionStore(pool as never);
    await store.sync(structuredClone(seedState));

    expect(queries.some((sql) => sql.includes("INSERT INTO eg_users"))).toBe(true);
    expect(queries.some((sql) => sql.includes("DELETE FROM eg_evidence_recipient_keys"))).toBe(true);
    expect(queries.some((sql) => sql.includes("eg_data_retention_policy"))).toBe(true);
  });

  it("deletes a projection table when the source collection is empty", async () => {
    const { pool, queries } = fakePool();
    const store = new RelationalProjectionStore(pool as never);
    const state = structuredClone(seedState) as MemoryStoreState;
    state.alerts = [];
    await store.sync(state);

    expect(queries).toContain("DELETE FROM eg_alerts");
  });
});
