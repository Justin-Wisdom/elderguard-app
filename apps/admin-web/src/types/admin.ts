export type AdminRouteKey =
  | "dashboard"
  | "fall"
  | "psychology"
  | "scam"
  | "elders"
  | "devices"
  | "alerts"
  | "rules"
  | "llm"
  | "llm-profiles"
  | "event-chain"
  | "scam-history"
  | "scam-chain-config"
  | "accounts"
  | "system"
  | "profile"
  | "reports";

export interface NavItem {
  key: AdminRouteKey;
  title: string;
  description: string;
  badge?: string;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface KpiCard {
  title: string;
  value: string;
  note: string;
}

export interface RiskBreakdown {
  label: string;
  score: number;
}

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: "admin" | "family";
  elderIds: string[];
}

export interface AuthSession {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  refreshExpiresAt: string;
}

export interface FamilyAccountSummary {
  id: string;
  username: string;
  displayName: string;
  role: "family";
  elderIds: string[];
  active: boolean;
  activeSessionCount: number;
}

export type SystemHealthState = "checking" | "online" | "offline";

export interface SystemHealth {
  status: SystemHealthState;
  backendUrl: string;
  checkedAt: string;
  latencyMs?: number;
  appName?: string;
  version?: string;
  modules?: string[];
  dataSnapshot?: {
    elders: number;
    devices: number;
    alerts: number;
  };
  error?: string;
}

export interface ElderContact {
  name: string;
  relation: string;
  phone: string;
}

export interface DeviceSummary {
  id: string;
  name: string;
  type: string;
  serial: string;
  location: string;
  status: "online" | "warning" | "offline";
  note: string;
  elderId: string | null;
  elderName: string;
  lastSeenAt: string;
  capabilities: string[];
}

export interface ElderProfile {
  id: string;
  name: string;
  age: number;
  gender?: "male" | "female";
  livingType: string;
  address?: string;
  tags: string[];
  latestSummary: string;
  emergencyContacts?: ElderContact[];
  deviceCount?: number;
  recentAlertCount?: number;
  devices?: DeviceSummary[];
  alerts?: AlertSummary[];
}

export interface ElderRiskFocusArea {
  type: "fall" | "psychology" | "scam";
  score: number;
  level: "L1" | "L2" | "L3" | "L4";
  summary: string;
}

export interface ElderRiskSummary {
  elderId: string;
  elderName: string;
  overallScore: number;
  overallLevel: "L1" | "L2" | "L3" | "L4";
  latestSummary: string;
  focusAreas: ElderRiskFocusArea[];
  openAlerts: AlertSummary[];
  devices: DeviceSummary[];
}

export interface CameraPreviewConfig {
  deviceName: string;
  accessToken: string;
  url: string;
  template: "simple" | "pcLive" | "pcRec" | "security" | "voice";
}

export interface EzvizCapabilitySummary {
  sdk: string[];
  api: string[];
  status: string;
  note: string;
}

export interface FallModelReview {
  ok: boolean;
  summary: string;
}

export interface FallMonitorEventSummary {
  id: string;
  level: string;
  label: string;
  score?: number;
  reasons: string[];
  metrics?: Record<string, number>;
  snapshot: string;
  createdAt: string;
  largeModelReview?: FallModelReview | null;
  clip?: string;
  clipStatus?: string;
  imuAlignment?: FallImuAlignmentWindow | null;
}

export interface FallImuAlignmentPoint {
  timestamp: string;
  offsetMs: number;
  accelerationMagnitude: number | null;
  angularVelocityMagnitude: number | null;
  tiltDegrees: number | null;
  interpolated: boolean;
}

export interface FallImuAlignmentWindow {
  eventId: string;
  eventTimestamp: string;
  startTimestamp: string;
  endTimestamp: string;
  sampleRateHz: number;
  sourceSamples: number;
  alignedSamples: number;
  coverageRatio: number;
  maxGapMs: number | null;
  clock: "backend-received" | "device-synchronized";
  points: FallImuAlignmentPoint[];
}

export interface FallMonitorOverview {
  status: {
    running: boolean;
    startedAt: number | null;
    framesSeen: number;
    framesInferred: number;
    latestRisk: {
      score: number;
      label: string;
      reasons: string[];
    };
    latestEvent: FallMonitorEventSummary | null;
    error: string | null;
  };
  events: FallMonitorEventSummary[];
  streamUrl: string;
  dashboardUrl: string;
}

export interface FallMultimodalReport {
  eventId: string;
  model: string;
  generatedAt: string;
  imuIncluded: boolean;
  imuAlignment?: FallImuAlignmentWindow | null;
  summary: string;
  evidence: string[];
  imuAssessment: string;
  confidence: number;
  recommendation: string;
}

export interface AlertSummary {
  id: string;
  level: "L1" | "L2" | "L3" | "L4";
  type: "fall" | "psychology" | "scam";
  elder: string;
  elderId: string;
  title: string;
  time: string;
  summary: string;
  action: string;
  status: "open" | "acked" | "closed";
  sourceDeviceIds: string[];
  sourceDevices?: DeviceSummary[];
  ackByUserId?: string;
  ackAt?: string;
  review?: AlertReviewSummary;
  securityCategory?: "stranger_recognition" | "deepfake_detection" | "scam_detection";
}

export interface AlertReviewSummary {
  outcome: "confirmed_scam" | "false_positive" | "unknown";
  familyConfirmed: boolean;
  communityIntervened: boolean;
  notes: string;
  reviewedAt: string;
  reviewedBy: string;
}

export interface RuleSummary {
  id: string;
  name: string;
  scope: string;
  value: string;
  note: string;
  updatedAt: string;
}

export type LlmModuleKey = "psychology" | "scam" | "vision" | "report";

export interface LlmProfileSummary {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  apiKeyEnv: string;
  temperature: number;
  maxTokens: number;
  purpose: string;
  active: boolean;
  modules: LlmModuleKey[];
  apiKeyPresent: boolean;
}

export type LlmProfile = LlmProfileSummary;

export interface LlmProfilesData {
  activeProfileId: string;
  moduleProfiles: Partial<Record<LlmModuleKey, string>>;
  items: LlmProfileSummary[];
}

export interface LlmProfilePreset {
  id: string;
  name: string;
  model: string;
  baseUrl: string;
  apiKeyEnv: string;
  description: string;
}

export interface LlmTestResult {
  ok: boolean;
  latencyMs: number;
  model?: string;
  reply?: string;
  detail?: string;
}

export interface PsychologyConversationSummary {
  id: string;
  elderName: string;
  riskLevel: "L1" | "L2" | "L3" | "L4";
  score: number;
  mood: string;
  familySummary: string;
  elderSummary: string;
  keywords: string[];
  followUpFocus: string;
  createdAt: string;
  userMessage?: string;
  modelProvider: "external-openai-compatible" | "local-fallback";
  modelName: string;
  usedFallback: boolean;
  alertId?: string;
}

export interface PsychologyFeedData {
  conversations: PsychologyConversationSummary[];
  stats: {
    total: number;
    highRisk: number;
    deepseekUsed: number;
    fallbackUsed: number;
  };
}

export interface ScamAnalysisSummary {
  id: string;
  elderName: string;
  channel: "sms" | "call" | "chat" | "other";
  senderNumberMasked: string | null;
  contentDigest: string;
  score: number;
  level: "L1" | "L2" | "L3" | "L4";
  scamType: string;
  tactics: string[];
  explanation: string;
  elderAdvice: string;
  familyAdvice: string;
  alertId: string | null;
  modelName: string;
  usedFallback: boolean;
  createdAt: string;
}

export interface ScamFeedData {
  analyses: ScamAnalysisSummary[];
  stats: {
    total: number;
    highRisk: number;
    alertLinked: number;
    fallbackUsed: number;
  };
}

export interface HomeSafetyReportSection {
  type: "fall" | "psychology" | "scam";
  level: "L1" | "L2" | "L3" | "L4";
  score: number;
  eventCount: number;
  assessment: string;
  signals: string[];
  recommendations: string[];
}

export interface HomeSafetyReport {
  id: string;
  elderId: string;
  elderName: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  expiresAt: string;
  model: { name: string; profileId: string };
  overallLevel: "L1" | "L2" | "L3" | "L4";
  overallScore: number;
  executiveSummary: string;
  sections: HomeSafetyReportSection[];
  recommendations: string[];
}

export interface AdminDashboardData {
  summary: {
    pilotHomes: number;
    totalElders: number;
    onlineDeviceRate: string;
    unresolvedHighPriority: number;
  };
  kpis: KpiCard[];
  riskBreakdown: RiskBreakdown[];
  riskElders: ElderRiskSummary[];
  elders: ElderProfile[];
  alerts: AlertSummary[];
  psychologyConversations: PsychologyConversationSummary[];
}

export interface AdminAuditItem {
  id: string;
  type: string;
  detail: string;
  createdAt: string;
}

export interface AdminProfileData {
  id: string;
  username: string;
  displayName: string;
  role: string;
  pilotScope: string;
  managedElderCount: number;
  managedDeviceCount: number;
  openAlertCount: number;
  activeRuleCount: number;
  recentLoginAt: string | null;
  managedElders: Array<{
    id: string;
    name: string;
    livingType: string;
  }>;
  recentAudits: AdminAuditItem[];
}

export interface Wt901AnalysisSnapshot {
  preprocessing: {
    method: string;
    windowSize: number;
    repairedSamples: number;
    denoisedAcceleration: {
      x: number;
      y: number;
      z: number;
    };
    denoisedAngularVelocity: {
      x: number;
      y: number;
      z: number;
    };
    denoisedAngle: {
      x: number;
      y: number;
      z: number;
    };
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
    level: "L1" | "L2" | "L3" | "L4" | null;
    confidence: number | null;
    binaryRiskProbability: number | null;
    stagePrediction: "sit" | "walk" | "turn_or_trial" | "unknown";
    stageProbabilities: Record<string, number>;
    summary: string;
    error?: string;
  };
  event: {
    stage: "raw" | "suspicious" | "event";
    level: "L1" | "L2" | "L3" | "L4";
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
  acceleration: {
    x: number;
    y: number;
    z: number;
  };
  angularVelocity: {
    x: number;
    y: number;
    z: number;
  };
  angle: {
    x: number;
    y: number;
    z: number;
  };
  temperature?: number | null;
  battery?: number | null;
  sampleTime: string;
  receivedAt: string;
  riskScore: number;
  riskLevel: "L1" | "L2" | "L3" | "L4";
  riskSummary: string;
  triggerReasons: string[];
  analysis: Wt901AnalysisSnapshot;
  rawHex?: string;
}

export interface Wt901ConnectionRecord {
  elderId: string;
  deviceName: string;
  deviceAddress?: string;
  status: "idle" | "scanning" | "connecting" | "connected" | "streaming" | "disconnected" | "error";
  lastSeenAt: string;
  lastError?: string;
  battery?: number | null;
}

export interface Wt901OverviewData {
  latest: Wt901TelemetryRecord | null;
  history: Wt901TelemetryRecord[];
  connections: Wt901ConnectionRecord[];
}

export interface ScamStatsData {
  totalEvents: number;
  highRiskCount: number;
  pendingConfirmCount: number;
  chainTriggerCount: number;
  typeDistribution: { type: string; count: number }[];
  dailyTrend: { date: string; count: number }[];
}
