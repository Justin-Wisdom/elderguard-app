import { randomUUID } from "node:crypto";
import type { ChainConfig, ScamEvent } from "../modules/scam/chain-types";
import { seedState } from "./seed-data";
import type {
  AuditEntry,
  ConfirmationRequest,
  ContactEntry,
  ElderRiskProfile,
  MemoryStoreState,
  PsychologyConversationRecord,
  ScamAnalysisRecord
} from "./types";
import { hashPassword, hashRefreshToken } from "./auth";

class MemoryStore {
  private readonly state: MemoryStoreState = structuredClone(seedState);

  snapshot(): MemoryStoreState {
    return this.state;
  }

  hydrate(nextState: MemoryStoreState) {
    // Existing JSONB snapshots predate newer optional state sections.
    Object.assign(this.state, structuredClone({ ...seedState, ...nextState }));
    normalizeStateCollections(this.state);
    // One-time migration for persisted states from the earlier demo-password schema.
    for (const user of this.state.users as Array<(typeof this.state.users)[number] & { password?: string; active?: boolean }>) {
      if (!user.passwordHash && user.password) {
        user.passwordHash = hashPassword(user.password);
        delete user.password;
      }
      if (typeof user.active !== "boolean") user.active = true;
    }
    for (const session of this.state.sessions as Array<(typeof this.state.sessions)[number] & { accessToken?: string; refreshToken?: string }>) {
      if (!session.id) session.id = this.createId("session");
      if (!session.refreshTokenHash && session.refreshToken) {
        session.refreshTokenHash = hashRefreshToken(session.refreshToken);
        delete session.refreshToken;
      }
      if (!session.refreshExpiresAt) session.refreshExpiresAt = session.expiresAt;
      delete session.accessToken;
    }
  }

  createId(prefix: string): string {
    return `${prefix}-${randomUUID().slice(0, 8)}`;
  }

  pushAudit(type: string, detail: string): AuditEntry {
    const entry: AuditEntry = {
      id: this.createId("audit"),
      type,
      detail,
      createdAt: new Date().toISOString()
    };
    this.state.auditEntries.unshift(entry);
    return entry;
  }

  pushPsychologyConversation(record: Omit<PsychologyConversationRecord, "id">) {
    const entry: PsychologyConversationRecord = {
      id: this.createId("psy"),
      ...record
    };
    this.state.psychologyConversations.unshift(entry);
    return entry;
  }

  pushScamAnalysis(record: Omit<ScamAnalysisRecord, "id">) {
    const entry: ScamAnalysisRecord = {
      id: this.createId("scam"),
      ...record
    };
    this.state.scamAnalyses.unshift(entry);
    return entry;
  }

  pushHomeSafetyReport(record: Omit<MemoryStoreState["homeSafetyReports"][number], "id">) {
    const entry = {
      id: this.createId("report"),
      ...record
    };
    this.state.homeSafetyReports.unshift(entry);
    return entry;
  }

  removeExpiredHomeSafetyReports(now = Date.now()) {
    const before = this.state.homeSafetyReports.length;
    this.state.homeSafetyReports = this.state.homeSafetyReports.filter(
      (report) => Date.parse(report.expiresAt) > now
    );
    return before - this.state.homeSafetyReports.length;
  }

  removeAlert(id: string) {
    const index = this.state.alerts.findIndex((item) => item.id === id);
    if (index < 0) {
      return null;
    }
    const [removed] = this.state.alerts.splice(index, 1);
    return removed;
  }

  removePsychologyConversation(id: string) {
    const index = this.state.psychologyConversations.findIndex((item) => item.id === id);
    if (index < 0) {
      return null;
    }
    const [removed] = this.state.psychologyConversations.splice(index, 1);
    return removed;
  }

  addScamEvent(event: Omit<ScamEvent, "id" | "timestamp">): ScamEvent {
    const newEvent: ScamEvent = {
      id: this.createId("scam-event"),
      timestamp: new Date().toISOString(),
      ...event
    };
    this.state.scamEvents.push(newEvent);
    return newEvent;
  }

  getScamEventsByElder(elderId: string): ScamEvent[] {
    return this.state.scamEvents.filter((event) => event.elderId === elderId);
  }

  getChainConfig(): ChainConfig {
    return this.state.chainConfig;
  }

  updateChainConfig(config: ChainConfig): ChainConfig {
    this.state.chainConfig = config;
    return this.state.chainConfig;
  }

  addConfirmationRequest(request: Omit<ConfirmationRequest, "id">): ConfirmationRequest {
    const newRequest: ConfirmationRequest = {
      id: this.createId("confirm"),
      ...request
    };
    this.state.confirmationRequests.unshift(newRequest);
    return newRequest;
  }

  getConfirmationRequests(filter?: {
    elderId?: string;
    status?: ConfirmationRequest["status"];
  }): ConfirmationRequest[] {
    let requests = this.state.confirmationRequests;
    if (filter?.elderId) {
      requests = requests.filter((request) => request.elderId === filter.elderId);
    }
    if (filter?.status) {
      requests = requests.filter((request) => request.status === filter.status);
    }
    return requests;
  }

  getConfirmationRequest(id: string): ConfirmationRequest | undefined {
    return this.state.confirmationRequests.find((request) => request.id === id);
  }

  updateConfirmationRequest(id: string, updates: Partial<ConfirmationRequest>): ConfirmationRequest | undefined {
    const index = this.state.confirmationRequests.findIndex((request) => request.id === id);
    if (index === -1) {
      return undefined;
    }
    this.state.confirmationRequests[index] = {
      ...this.state.confirmationRequests[index],
      ...updates
    };
    return this.state.confirmationRequests[index];
  }

  upsertElderRiskProfile(profile: ElderRiskProfile): ElderRiskProfile {
    const index = this.state.elderRiskProfiles.findIndex((item) => item.elderId === profile.elderId);
    if (index >= 0) {
      this.state.elderRiskProfiles[index] = profile;
    } else {
      this.state.elderRiskProfiles.push(profile);
    }
    return profile;
  }

  getElderRiskProfile(elderId: string): ElderRiskProfile | undefined {
    return this.state.elderRiskProfiles.find((item) => item.elderId === elderId);
  }

  addContact(entry: Omit<ContactEntry, "id" | "addedAt">): ContactEntry {
    const newEntry: ContactEntry = {
      id: this.createId("contact"),
      addedAt: new Date().toISOString(),
      ...entry
    };
    this.state.contactEntries.push(newEntry);
    return newEntry;
  }

  listContacts(elderId: string, type?: "trusted" | "risky"): ContactEntry[] {
    let entries = this.state.contactEntries.filter((contact) => contact.elderId === elderId);
    if (type) {
      entries = entries.filter((contact) => contact.type === type);
    }
    return entries;
  }

  deleteContact(id: string): boolean {
    const index = this.state.contactEntries.findIndex((contact) => contact.id === id);
    if (index === -1) {
      return false;
    }
    this.state.contactEntries.splice(index, 1);
    return true;
  }

  isContactTrusted(elderId: string, phone: string): boolean {
    return this.state.contactEntries.some(
      (contact) => contact.elderId === elderId && contact.type === "trusted" && contact.phone === phone
    );
  }

  isContactRisky(elderId: string, phone: string): boolean {
    return this.state.contactEntries.some(
      (contact) => contact.elderId === elderId && contact.type === "risky" && contact.phone === phone
    );
  }

  addFamilyFace(entry: Omit<import("./types").FamilyFaceEntry, "id" | "createdAt">) {
    const item = { id: this.createId("face"), createdAt: new Date().toISOString(), ...entry };
    this.state.familyFaces.push(item);
    return item;
  }

  listFamilyFaces(elderId?: string) {
    return elderId ? this.state.familyFaces.filter((item) => item.elderId === elderId) : [...this.state.familyFaces];
  }

  removeFamilyFace(id: string) {
    const index = this.state.familyFaces.findIndex((item) => item.id === id);
    return index < 0 ? undefined : this.state.familyFaces.splice(index, 1)[0];
  }
}

function normalizeStateCollections(state: MemoryStoreState) {
  const collectionKeys = [
    "users",
    "sessions",
    "elders",
    "devices",
    "alerts",
    "rules",
    "auditEntries",
    "psychologyConversations",
    "sleepVitals",
    "wt901Telemetry",
    "wt901Connections",
    "scamAnalyses",
    "homeSafetyReports",
    "scamEvents",
    "confirmationRequests",
    "elderRiskProfiles",
    "contactEntries",
    "familyFaces",
    "evidenceRecipientKeys"
  ] as const;
  for (const key of collectionKeys) {
    if (!Array.isArray(state[key])) {
      (state[key] as unknown) = [];
    }
  }
  if (!state.chainConfig || typeof state.chainConfig !== "object") {
    state.chainConfig = structuredClone(seedState.chainConfig);
  }
  if (!state.riskPolicy || typeof state.riskPolicy !== "object") {
    state.riskPolicy = structuredClone(seedState.riskPolicy);
  }
  if (typeof state.visionSourceDeviceId !== "string" && state.visionSourceDeviceId !== null) {
    state.visionSourceDeviceId = null;
  }
}

export const memoryStore = new MemoryStore();
