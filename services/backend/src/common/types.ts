import type { ChainConfig, ScamEvent } from "../modules/scam/chain-types";

export type RiskType = "fall" | "psychology" | "scam";
export type RiskLevel = "L1" | "L2" | "L3" | "L4";
export type DeviceStatus = "online" | "warning" | "offline";
export type UserRole = "admin" | "family";

export interface AppUser {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  role: UserRole;
  elderIds: string[];
  active: boolean;
}

export interface AuthSession {
  id: string;
  refreshTokenHash: string;
  userId: string;
  expiresAt: string;
  refreshExpiresAt: string;
  revokedAt?: string;
}

export interface ElderRecord {
  id: string;
  name: string;
  age: number;
  gender: "male" | "female";
  livingType: string;
  address: string;
  tags: string[];
  latestSummary: string;
  emergencyContacts: Array<{
    name: string;
    relation: string;
    phone: string;
  }>;
}

export interface DeviceRecord {
  id: string;
  name: string;
  type: string;
  serial: string;
  location: string;
  status: DeviceStatus;
  elderId: string | null;
  note: string;
  lastSeenAt: string;
  capabilities: string[];
}

export interface AlertReview {
  outcome: "confirmed_scam" | "false_positive" | "unknown";
  familyConfirmed: boolean;
  communityIntervened: boolean;
  notes: string;
  reviewedAt: string;
  reviewedBy: string;
}

export interface AlertRecord {
  id: string;
  level: RiskLevel;
  type: RiskType;
  elderId: string;
  title: string;
  summary: string;
  actionHint: string;
  occurredAt: string;
  status: "open" | "acked" | "closed";
  sourceDeviceIds: string[];
  sourceEventId?: string;
  /** Distinguishes physical stranger recognition from deepfake/scam analysis. */
  securityCategory?: "stranger_recognition" | "deepfake_detection" | "scam_detection";
  ackByUserId?: string;
  ackAt?: string;
  review?: AlertReview;
}

export interface RuleRecord {
  id: string;
  name: string;
  scope: string;
  value: string;
  note: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  type: string;
  detail: string;
  createdAt: string;
}

export interface PsychologyConversationRecord {
  id: string;
  elderId: string;
  userMessage: string;
  assistantReply: string;
  elderSummary: string;
  familySummary: string;
  riskLevel: RiskLevel;
  mood: "stable" | "low" | "anxious" | "lonely" | "urgent";
  score: number;
  keywords: string[];
  followUpFocus: string;
  createdAt: string;
  modelProvider: "external-openai-compatible" | "local-fallback";
  modelName: string;
  usedFallback: boolean;
  alertId?: string;
}

export type Wt901ConnectionStatus =
  | "idle"
  | "scanning"
  | "connecting"
  | "connected"
  | "streaming"
  | "disconnected"
  | "error";

export interface Wt901Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Wt901AnalysisSnapshot {
  preprocessing: {
    method: string;
    windowSize: number;
    repairedSamples: number;
    denoisedAcceleration: Wt901Vector3;
    denoisedAngularVelocity: Wt901Vector3;
    denoisedAngle: Wt901Vector3;
  };
  window: {
    windowMs: number;
    sampleCount: number;
    accelerationMagnitude: {
      avg: number;
      peak: number;
    };
    angularVelocityMagnitude: {
      avg: number;
      peak: number;
    };
    tiltDegrees: {
      avg: number;
      peak: number;
      delta: number;
    };
    spikeCount: number;
    stillnessSeconds: number;
  };
  baseline: {
    sampleCount: number;
    accelerationMagnitudeAvg: number;
    angularVelocityMagnitudeAvg: number;
    tiltDegreesAvg: number;
    deviationScore: number;
  };
  anomaly: {
    score: number;
    level: "low" | "medium" | "high";
    reasons: string[];
  };
  model: {
    available: boolean;
    modelType: string;
    score: number | null;
    level: RiskLevel | null;
    confidence: number | null;
    binaryRiskProbability: number | null;
    stagePrediction: "sit" | "walk" | "turn_or_trial" | "unknown";
    stageProbabilities: Record<string, number>;
    summary: string;
    error?: string;
  };
  event: {
    stage: "raw" | "suspicious" | "event";
    level: RiskLevel;
    title: string;
    summary: string;
    shouldAlert: boolean;
  };
}

export interface Wt901TelemetryRecord {
  id: string;
  elderId: string;
  deviceName: string;
  deviceAddress?: string;
  source: "android-ble" | "android-witsdk";
  sessionId?: string;
  sampleIndex?: number;
  activityLabel?: string;
  sceneLabel?: string;
  wearPosition?: "waist" | "chest" | "wrist" | "ankle" | "other";
  acceleration: Wt901Vector3;
  angularVelocity: Wt901Vector3;
  angle: Wt901Vector3;
  temperature?: number | null;
  battery?: number | null;
  sampleTime: string;
  receivedAt: string;
  /** Timestamp normalized onto the backend clock; use this for cross-device correlation. */
  serverTimestamp: string;
  clockSkewMs: number;
  riskScore: number;
  riskLevel: RiskLevel;
  riskSummary: string;
  triggerReasons: string[];
  analysis: Wt901AnalysisSnapshot;
  rawHex?: string;
}

export interface AlignedImuPoint {
  timestamp: string;
  offsetMs: number;
  acceleration: Wt901Vector3 | null;
  angularVelocity: Wt901Vector3 | null;
  angle: Wt901Vector3 | null;
  accelerationMagnitude: number | null;
  angularVelocityMagnitude: number | null;
  tiltDegrees: number | null;
  interpolated: boolean;
}

export interface FallImuAlignmentWindow {
  eventId: string;
  elderId: string;
  eventTimestamp: string;
  startTimestamp: string;
  endTimestamp: string;
  sampleRateHz: number;
  sourceSamples: number;
  alignedSamples: number;
  coverageRatio: number;
  maxGapMs: number | null;
  clock: "backend-received" | "device-synchronized";
  points: AlignedImuPoint[];
}

export interface RiskPolicyRecord {
  version: number;
  updatedAt: string;
  updatedBy: string;
  weights: Record<RiskType, number>;
  thresholds: { l2: number; l3: number; l4: number };
  alertUpgrade: { fallL3RequiresEvidence: boolean; minimumConsecutiveSignals: number };
}

export interface Wt901ConnectionRecord {
  elderId: string;
  deviceName: string;
  deviceAddress?: string;
  status: Wt901ConnectionStatus;
  lastSeenAt: string;
  lastError?: string;
  battery?: number | null;
}

export type SleepState = "awake" | "light" | "deep" | "rem" | "unknown";

export interface SleepVitalsRecord {
  id: string;
  deviceId: string;
  elderId: string | null;
  heartRate: number;
  breathRate: number;
  sleepState: SleepState;
  motionLevel: number;
  detectedAt: string;
  receivedAt: string;
  sleepScore?: number | null;
  sleepGrade?: string | null;
  reportStartTime?: string | null;
  reportEndTime?: string | null;
  meanHeartRate?: number | null;
  meanBreathRate?: number | null;
  sleepSuggestions?: string[] | null;
}

export interface IngestWt901TelemetryInput {
  elderId: string;
  deviceName?: string;
  deviceAddress?: string;
  source?: "android-ble" | "android-witsdk";
  sessionId?: string;
  sampleIndex?: number;
  activityLabel?: string;
  sceneLabel?: string;
  wearPosition?: "waist" | "chest" | "wrist" | "ankle" | "other";
  acceleration: Wt901Vector3;
  angularVelocity: Wt901Vector3;
  angle: Wt901Vector3;
  temperature?: number | null;
  battery?: number | null;
  sampleTime?: string;
  rawHex?: string;
}

export interface UpdateWt901ConnectionInput {
  elderId: string;
  deviceName?: string;
  deviceAddress?: string;
  status: Wt901ConnectionStatus;
  lastSeenAt?: string;
  lastError?: string;
  battery?: number | null;
}

export interface IngestRiskEventInput {
  elderId: string;
  type: RiskType;
  title?: string;
  summary: string;
  level?: RiskLevel;
  sourceDeviceIds?: string[];
  sourceEventId?: string;
}

export type ScamChannel = "sms" | "call" | "chat" | "other";

export interface ScamAnalyzeInput {
  elderId?: string;
  content?: string;
  channel?: ScamChannel;
  senderNumber?: string;
  digestOnly?: boolean;
}

export interface ScamAssessment {
  score: number;
  level: RiskLevel;
  scamType: string;
  tactics: string[];
  explanation: string;
  elderAdvice: string;
  familyAdvice: string;
}

export interface ScamAnalysisRecord {
  id: string;
  elderId: string;
  channel: ScamChannel;
  senderNumberMasked: string | null;
  contentDigest: string;
  content: string | null;
  truncated: boolean;
  assessment: ScamAssessment;
  alertId: string | null;
  model: { name: string; usedFallback: boolean };
  createdAt: string;
}

export interface HomeSafetyReportSection {
  type: RiskType;
  level: RiskLevel;
  score: number;
  eventCount: number;
  assessment: string;
  signals: string[];
  recommendations: string[];
}

export interface HomeSafetyReportRecord {
  id: string;
  elderId: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  expiresAt: string;
  model: {
    name: string;
    profileId: string;
  };
  overallLevel: RiskLevel;
  overallScore: number;
  executiveSummary: string;
  sections: HomeSafetyReportSection[];
  recommendations: string[];
}

export interface ConfirmationRequest {
  id: string;
  elderId: string;
  scamEventId: string;
  riskLevel: "L3" | "L4";
  scamType: string;
  summary: string;
  details: {
    content: string;
    channel: string;
    senderNumber?: string;
    detectionTime: string;
  };
  status: "pending" | "confirmed" | "false_positive";
  createdAt: string;
  respondedAt?: string;
  respondedBy?: string;
  responseNote?: string;
  eventTimeline?: Array<{
    type: string;
    timestamp: string;
    weight: number;
    description: string;
  }>;
  suggestedFamilyScript?: string;
  elderAdvice?: string;
}

export interface ElderRiskProfile {
  elderId: string;
  sensitivityLevel: 1 | 2 | 3 | 4 | 5;
  vulnerabilityFactors: string[];
  recommendedThreshold: number;
  adjustedWeights: Partial<{
    unknown_call: number;
    open_bank_app: number;
    verification_hit_l2: number;
    verification_hit_l3: number;
    verification_hit_l4: number;
    download_unknown_app: number;
    screen_share_detected: number;
    open_transfer_page: number;
    call_forwarding_set: number;
    identity_info_leaked: number;
  }>;
  summary: string;
  generatedAt: string;
  modelUsed: string;
}

export interface ContactEntry {
  id: string;
  elderId: string;
  name: string;
  phone?: string;
  organization?: string;
  type: "trusted" | "risky";
  reason: string;
  addedAt: string;
}

export interface FamilyFaceEntry {
  id: string;
  elderId: string;
  name: string;
  relation: string;
  faceId: string;
  createdAt: string;
}

export interface EzvizCallbackPayload {
  eventType?: string;
  deviceSerial?: string;
  elderId?: string;
  summary?: string;
  level?: RiskLevel;
  raw?: unknown;
}

/** Public key only. The matching private key stays in the authorized Android app. */
export interface EvidenceRecipientKey {
  id: string;
  elderId: string;
  ownerUserId: string;
  label: string;
  algorithm: "RSA-OAEP-256";
  publicKeyPem: string;
  active: boolean;
  createdAt: string;
  revokedAt?: string;
  rotationGeneration?: number;
  keyFingerprint?: string;
}

export interface MemoryStoreState {
  users: AppUser[];
  sessions: AuthSession[];
  elders: ElderRecord[];
  devices: DeviceRecord[];
  alerts: AlertRecord[];
  rules: RuleRecord[];
  auditEntries: AuditEntry[];
  psychologyConversations: PsychologyConversationRecord[];
  wt901Telemetry: Wt901TelemetryRecord[];
  wt901Connections: Wt901ConnectionRecord[];
  sleepVitals: SleepVitalsRecord[];
  scamAnalyses: ScamAnalysisRecord[];
  homeSafetyReports: HomeSafetyReportRecord[];
  scamEvents: ScamEvent[];
  chainConfig: ChainConfig;
  confirmationRequests: ConfirmationRequest[];
  elderRiskProfiles: ElderRiskProfile[];
  contactEntries: ContactEntry[];
  familyFaces: FamilyFaceEntry[];
  visionSourceDeviceId: string | null;
  evidenceRecipientKeys: EvidenceRecipientKey[];
  riskPolicy: RiskPolicyRecord;
}
