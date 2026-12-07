import {
  alerts as mockAlerts,
  appSummary,
  cameraPreviewConfig as mockCameraPreviewConfig,
  dashboardKpis,
  devices as mockDevices,
  elders as mockElders,
  psychologyConversations as mockPsychologyConversations,
  riskBreakdown as mockRiskBreakdown,
  rules as mockRules,
  scamAnalyses as mockScamAnalyses
} from "./mockData";
import type {
  AdminDashboardData,
  AdminProfileData,
  AlertSummary,
  AuthSession,
  CameraPreviewConfig,
  DeviceSummary,
  ElderRiskSummary,
  ElderProfile,
  FamilyAccountSummary,
  EzvizCapabilitySummary,
  FallMonitorOverview,
  FallMultimodalReport,
  HomeSafetyReport,
  KpiCard,
  LlmModuleKey,
  LlmProfilePreset,
  LlmProfilesData,
  LlmProfileSummary,
  LlmTestResult,
  PsychologyConversationSummary,
  PsychologyFeedData,
  RiskBreakdown,
  RuleSummary,
  ScamAnalysisSummary,
  ScamFeedData,
  ScamStatsData,
  SystemHealth,
  Wt901OverviewData
} from "../types/admin";

function resolveBackendBaseUrl() {
  const configuredUrl = import.meta.env.VITE_BACKEND_BASE_URL?.trim();
  if (configuredUrl) {
    return configuredUrl;
  }

  // Local demos frequently move between Wi-Fi networks. Follow the page host so
  // a phone opening the LAN URL reaches the backend on the same computer.
  if (typeof window !== "undefined") {
    // Production is served by Nginx, which exposes the backend under /api.
    // Keep the port-based fallback for the Vite development server.
    if (!window.location.port || window.location.port === "80" || window.location.port === "443") {
      return `${window.location.protocol}//${window.location.host}/api`;
    }
    return `${window.location.protocol}//${window.location.hostname}:8080`;
  }

  return "http://127.0.0.1:8080";
}

export const BACKEND_BASE_URL = resolveBackendBaseUrl();
const AUTH_STORAGE_KEY = "elderguard.admin.auth";

export function getBackendBaseUrl() {
  return BACKEND_BASE_URL;
}

export function streamUrlWithToken(url: string): string {
  if (!url) return url;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    const token = raw ? (JSON.parse(raw) as AuthSession).accessToken : "";
    return token ? `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}` : url;
  } catch {
    return url;
  }
}

interface FetchJsonResult<T> {
  data: T;
}

interface SystemHealthApiItem {
  appName?: string;
  version?: string;
  status?: string;
  time?: string;
  modules?: string[];
  dataSnapshot?: {
    elders: number;
    devices: number;
    alerts: number;
  };
}

interface ElderApiItem {
  id: string;
  name: string;
  age: number;
  gender?: "male" | "female";
  livingType: string;
  address?: string;
  tags?: string[];
  latestSummary?: string;
  emergencyContacts?: Array<{
    name: string;
    relation: string;
    phone: string;
  }>;
  devices?: DeviceApiItem[];
  alerts?: AlertApiItem[];
}

interface AlertApiItem {
  id: string;
  level: "L1" | "L2" | "L3" | "L4";
  type: "fall" | "psychology" | "scam";
  elderId: string;
  title?: string;
  occurredAt: string;
  summary: string;
  actionHint: string;
  status?: "open" | "acked" | "closed";
  sourceDeviceIds?: string[] | string;
  ackByUserId?: string;
  ackAt?: string;
  securityCategory?: "stranger_recognition" | "deepfake_detection" | "scam_detection";
}

interface PsychologyApiItem {
  id: string;
  elderId: string;
  elderName?: string;
  riskLevel: "L1" | "L2" | "L3" | "L4";
  score?: number;
  mood: string;
  familySummary: string;
  elderSummary: string;
  keywords?: string[];
  followUpFocus: string;
  createdAt: string;
  userMessage?: string;
  modelProvider?: "external-openai-compatible" | "local-fallback";
  modelName?: string;
  usedFallback?: boolean;
  alertId?: string;
}

interface DeviceApiItem {
  id: string;
  name: string;
  type: string;
  serial?: string;
  location: string;
  status: "online" | "warning" | "offline";
  note: string;
  elderId?: string | null;
  lastSeenAt?: string;
  capabilities?: string[] | string;
}

interface EzvizPreviewApiItem {
  deviceName?: string;
  accessToken?: string;
  previewUrl?: string;
  template?: "simple" | "pcLive" | "pcRec" | "security" | "voice";
}

interface FallOverviewApiItem {
  status: FallMonitorOverview["status"];
  events: FallMonitorOverview["events"];
  streamUrl: string;
  dashboardUrl: string;
}

interface AdminProfileApiItem {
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
  recentAudits: Array<{
    id: string;
    type: string;
    detail: string;
    createdAt: string;
  }>;
}

interface EzvizCapabilityApiItem {
  sdk?: string[];
  api?: string[];
  status?: string;
  note?: string;
}

interface RuleApiItem {
  id: string;
  name: string;
  scope: string;
  value: string;
  note: string;
  updatedAt: string;
}

interface ScamAnalysisApiItem {
  id: string;
  elderId: string;
  elderName?: string;
  channel: "sms" | "call" | "chat" | "other";
  senderNumberMasked: string | null;
  contentDigest: string;
  assessment: {
    score: number;
    level: "L1" | "L2" | "L3" | "L4";
    scamType: string;
    tactics?: string[];
    explanation: string;
    elderAdvice: string;
    familyAdvice: string;
  };
  alertId: string | null;
  model: {
    name: string;
    usedFallback: boolean;
  };
  createdAt: string;
}

interface ElderRiskSummaryApiItem {
  elderId: string;
  elderName: string;
  overallScore: number;
  overallLevel: "L1" | "L2" | "L3" | "L4";
  latestSummary?: string;
  focusAreas?: Array<{
    type: "fall" | "psychology" | "scam";
    score: number;
    level: "L1" | "L2" | "L3" | "L4";
    summary: string;
  }>;
  openAlerts?: AlertApiItem[];
  devices?: DeviceApiItem[];
}

interface ScamStatsApiItem {
  stats?: {
    todayEvents?: number;
    highRiskAlerts?: number;
    pendingConfirmations?: number;
    chainTriggerCount?: number;
  };
  typeDistribution?: Array<{ name?: string; type?: string; value?: number; count?: number }>;
  trendData?: Array<{ date: string; events?: number; count?: number; highRisk?: number }>;
}

export interface ElderMutationInput {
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

export interface DeviceMutationInput {
  name: string;
  type: string;
  serial: string;
  location: string;
  status: "online" | "warning" | "offline";
  elderId?: string | null;
  note?: string;
  capabilities?: string[];
}

export interface PsychologyChatInput {
  elderId: string;
  message: string;
  history?: Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}

export interface ScamAnalyzeInput {
  elderId: string;
  channel: "sms" | "call" | "chat" | "other";
  content: string;
  senderNumber?: string;
  digestOnly?: boolean;
}

export interface LlmProfileMutationInput {
  name: string;
  baseUrl: string;
  model: string;
  apiKey?: string;
  apiKeyEnv?: string;
  temperature: number;
  maxTokens: number;
  purpose?: string;
}

export interface HomeSafetyReportInput {
  elderId: string;
  periodStart: string;
  periodEnd: string;
  retentionHours?: number;
}

export async function loginAdmin(payload: { username: string; password: string }): Promise<AuthSession> {
  const response = await fetchJson<AuthSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return response.data;
}

export async function loadSystemHealth(): Promise<SystemHealth> {
  const startedAt = Date.now();

  try {
    const response = await fetchJson<SystemHealthApiItem>("/health");
    const latencyMs = Date.now() - startedAt;
    const item = response.data;

    return {
      status: "online",
      backendUrl: BACKEND_BASE_URL,
      checkedAt: formatDateTime(item.time ?? new Date().toISOString()),
      latencyMs,
      appName: item.appName,
      version: item.version,
      modules: item.modules ?? [],
      dataSnapshot: item.dataSnapshot
    };
  } catch (error) {
    return {
      status: "offline",
      backendUrl: BACKEND_BASE_URL,
      checkedAt: formatDateTime(new Date().toISOString()),
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "后端健康检查失败"
    };
  }
}

export async function loadAdminDashboard(): Promise<AdminDashboardData> {
  try {
    const [dashboardResponse, eldersResponse, alertsResponse, psychologyResponse] = await Promise.all([
      fetchJson<{ item: Record<string, unknown> }>("/risk/dashboard"),
      fetchJson<{ items: ElderApiItem[] }>("/elders"),
      fetchJson<{ items: AlertApiItem[] }>("/alerts"),
      fetchJson<{ items: PsychologyApiItem[] }>("/psychology/conversations?limit=8")
    ]);

    const dashboard = dashboardResponse.data.item;
    const dashboardElders = (dashboard.elders as ElderRiskSummaryApiItem[]) ?? [];
    const riskElders = dashboardElders.map(mapElderRiskSummary);
    const elders = (eldersResponse.data.items ?? []).map(mapElder);
    const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
    const alerts = (alertsResponse.data.items ?? []).map((item) => mapAlert(item, elderNameMap));
    const psychologyConversations = (psychologyResponse.data.items ?? []).map((item) =>
      mapPsychologyConversation(item, elderNameMap)
    );

    const deepseekUsed = psychologyConversations.filter((item) => !item.usedFallback).length;
    const highRisk = psychologyConversations.filter(
      (item) => item.riskLevel === "L3" || item.riskLevel === "L4"
    ).length;

    const kpis: KpiCard[] = [
      {
        title: "综合安全指数",
        value: String((dashboard.overallScore as number) ?? (dashboard.overallScoreAverage as number) ?? 82),
        note: "结合跌倒、心理、诈骗三类风险的综合评分。"
      },
      {
        title: "高优先级事件",
        value: String((dashboard.unresolvedHighPriority as number) ?? 0),
        note: "当前待处置的 L3 / L4 正式预警数量。"
      },
      {
        title: "设备在线率",
        value: `${(dashboard.onlineDeviceRate as number) ?? 0}%`,
        note: "按当前试点设备实时统计。"
      },
      {
        title: "心理对话 / 高风险",
        value: `${psychologyConversations.length} / ${highRisk}`,
        note: `DeepSeek 参与 ${deepseekUsed} 条分析。`
      }
    ];

    return {
      summary: {
        pilotHomes: (dashboard.pilotHomes as number) ?? appSummary.pilotHomes,
        totalElders: (dashboard.totalElders as number) ?? appSummary.totalElders,
        onlineDeviceRate: `${(dashboard.onlineDeviceRate as number) ?? 0}%`,
        unresolvedHighPriority:
          (dashboard.unresolvedHighPriority as number) ?? appSummary.unresolvedHighPriority
      },
      kpis,
      riskBreakdown: buildRiskBreakdown(dashboardElders),
      riskElders,
      elders,
      alerts,
      psychologyConversations
    };
  } catch (error) {
    console.error("loadAdminDashboard fallback", error);
    return {
      summary: {
        pilotHomes: appSummary.pilotHomes,
        totalElders: appSummary.totalElders,
        onlineDeviceRate: appSummary.onlineDeviceRate,
        unresolvedHighPriority: appSummary.unresolvedHighPriority
      },
      kpis: dashboardKpis,
      riskBreakdown: mockRiskBreakdown,
      riskElders: [],
      elders: mockElders,
      alerts: mockAlerts,
      psychologyConversations: mockPsychologyConversations
    };
  }
}

export async function loadAdminAlerts(): Promise<{
  alerts: AlertSummary[];
  psychologyConversations: PsychologyConversationSummary[];
  elders: ElderProfile[];
  devices: DeviceSummary[];
}> {
  try {
    const [eldersResponse, alertsResponse, psychologyResponse, devicesResponse] = await Promise.all([
      fetchJson<{ items: ElderApiItem[] }>("/elders"),
      fetchJson<{ items: AlertApiItem[] }>("/alerts"),
      fetchJson<{ items: PsychologyApiItem[] }>("/psychology/conversations?limit=10"),
      fetchJson<{ items: DeviceApiItem[] }>("/devices")
    ]);

    const elders = (eldersResponse.data.items ?? []).map(mapElder);
    const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
    const devices = (devicesResponse.data.items ?? []).map((item) => mapDevice(item, elderNameMap));
    const deviceMap = new Map(devices.map((device) => [device.id, device]));

    return {
      alerts: (alertsResponse.data.items ?? []).map((item) => mapAlert(item, elderNameMap, deviceMap)),
      psychologyConversations: (psychologyResponse.data.items ?? []).map((item) =>
        mapPsychologyConversation(item, elderNameMap)
      ),
      elders,
      devices
    };
  } catch (error) {
    console.error("loadAdminAlerts fallback", error);
    return {
      alerts: mockAlerts,
      psychologyConversations: mockPsychologyConversations,
      elders: mockElders,
      devices: mockDevices
    };
  }
}

export async function loadPsychologyFeed(): Promise<PsychologyFeedData> {
  try {
    const [eldersResponse, psychologyResponse] = await Promise.all([
      fetchJson<{ items: ElderApiItem[] }>("/elders"),
      fetchJson<{ items: PsychologyApiItem[] }>("/psychology/conversations?limit=20")
    ]);

    const elders = (eldersResponse.data.items ?? []).map(mapElder);
    const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
    const conversations = (psychologyResponse.data.items ?? []).map((item) =>
      mapPsychologyConversation(item, elderNameMap)
    );

    return {
      conversations,
      stats: buildPsychologyStats(conversations)
    };
  } catch (error) {
    console.error("loadPsychologyFeed fallback", error);
    return {
      conversations: mockPsychologyConversations,
      stats: buildPsychologyStats(mockPsychologyConversations)
    };
  }
}

export async function loadScamFeed(): Promise<ScamFeedData> {
  try {
    const [eldersResponse, scamResponse] = await Promise.all([
      fetchJson<{ items: ElderApiItem[] }>("/elders"),
      fetchJson<{ items: ScamAnalysisApiItem[] }>("/scam/analyses?limit=20")
    ]);

    const elders = (eldersResponse.data.items ?? []).map(mapElder);
    const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
    const analyses = (scamResponse.data.items ?? []).map((item) =>
      mapScamAnalysis(item, elderNameMap)
    );

    return {
      analyses,
      stats: buildScamStats(analyses)
    };
  } catch (error) {
    console.error("loadScamFeed failed", error);
    return {
      analyses: mockScamAnalyses,
      stats: buildScamStats(mockScamAnalyses)
    };
  }
}

export async function loadScamStats(): Promise<ScamStatsData> {
  try {
    const response = await fetchJson<ScamStatsApiItem>("/scam/stats");
    const item = response.data;
    return {
      totalEvents: item.stats?.todayEvents ?? 0,
      highRiskCount: item.stats?.highRiskAlerts ?? 0,
      pendingConfirmCount: item.stats?.pendingConfirmations ?? 0,
      chainTriggerCount: item.stats?.chainTriggerCount ?? 0,
      typeDistribution: (item.typeDistribution ?? []).map((entry) => ({
        type: entry.type ?? entry.name ?? "unknown",
        count: entry.count ?? entry.value ?? 0
      })),
      dailyTrend: (item.trendData ?? []).map((entry) => ({
        date: entry.date,
        count: entry.count ?? entry.events ?? 0
      }))
    };
  } catch (error) {
    console.error("loadScamStats fallback", error);
    return {
      totalEvents: mockScamAnalyses.length,
      highRiskCount: mockScamAnalyses.filter((item) => item.level === "L3" || item.level === "L4").length,
      pendingConfirmCount: 0,
      chainTriggerCount: mockScamAnalyses.filter((item) => Boolean(item.alertId)).length,
      typeDistribution: mockScamAnalyses.reduce<Array<{ type: string; count: number }>>((acc, item) => {
        const existing = acc.find((entry) => entry.type === item.scamType);
        if (existing) {
          existing.count += 1;
        } else {
          acc.push({ type: item.scamType, count: 1 });
        }
        return acc;
      }, []),
      dailyTrend: []
    };
  }
}

export async function submitPsychologyChat(payload: PsychologyChatInput) {
  return fetchJson<{ item: unknown }>("/psychology/chat", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function submitScamAnalysis(payload: ScamAnalyzeInput) {
  return fetchJson<{ item: unknown }>("/scam/analyze", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function loadDevicesOverview(): Promise<{
  devices: DeviceSummary[];
  elders: ElderProfile[];
  previewConfig: CameraPreviewConfig;
  ezvizCapabilities: EzvizCapabilitySummary;
}> {
  try {
    const [devicesResponse, eldersResponse, previewResponse, capabilitiesResponse] = await Promise.all([
      fetchJson<{ items: DeviceApiItem[] }>("/devices"),
      fetchJson<{ items: ElderApiItem[] }>("/elders"),
      fetchJson<{ item: EzvizPreviewApiItem }>("/ezviz/live-config"),
      fetchJson<{ item: EzvizCapabilityApiItem }>("/ezviz/capabilities")
    ]);

    const elders = (eldersResponse.data.items ?? []).map(mapElder);
    const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));

    return {
      devices: (devicesResponse.data.items ?? []).map((item) => mapDevice(item, elderNameMap)),
      elders,
      previewConfig: {
        deviceName: previewResponse.data.item?.deviceName ?? "",
        accessToken: previewResponse.data.item?.accessToken ?? "",
        url: previewResponse.data.item?.previewUrl ?? "",
        template: previewResponse.data.item?.template ?? "pcLive"
      },
      ezvizCapabilities: mapEzvizCapabilities(capabilitiesResponse.data.item)
    };
  } catch (error) {
    console.error("loadDevicesOverview fallback", error);
    return {
      devices: mockDevices,
      elders: mockElders,
      previewConfig: mockCameraPreviewConfig,
      ezvizCapabilities: {
        sdk: [],
        api: [],
        status: "fallback",
        note: "后端不可用，当前显示本地兜底设备数据。"
      }
    };
  }
}

export async function bindDevice(payload: {
  deviceId: string;
  elderId: string;
  location?: string;
}): Promise<DeviceSummary> {
  const eldersResponse = await fetchJson<{ items: ElderApiItem[] }>("/elders");
  const elders = (eldersResponse.data.items ?? []).map(mapElder);
  const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
  const response = await fetchJson<{ item: DeviceApiItem }>("/devices/bind", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return mapDevice(response.data.item, elderNameMap);
}

export async function createDevice(payload: DeviceMutationInput): Promise<DeviceSummary> {
  const eldersResponse = await fetchJson<{ items: ElderApiItem[] }>("/elders");
  const elders = (eldersResponse.data.items ?? []).map(mapElder);
  const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
  const response = await fetchJson<{ item: DeviceApiItem }>("/devices", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return mapDevice(response.data.item, elderNameMap);
}

export async function deleteDevice(id: string): Promise<DeviceSummary> {
  const eldersResponse = await fetchJson<{ items: ElderApiItem[] }>("/elders");
  const elders = (eldersResponse.data.items ?? []).map(mapElder);
  const elderNameMap = new Map(elders.map((elder) => [elder.id, elder.name]));
  const response = await fetchJson<{ item: DeviceApiItem }>(`/devices/${id}`, {
    method: "DELETE"
  });
  return mapDevice(response.data.item, elderNameMap);
}

export async function loadFallOverview(): Promise<FallMonitorOverview | null> {
  try {
    const response = await fetchJson<{ item: FallOverviewApiItem }>("/fall/overview");
    return response.data.item;
  } catch (error) {
    console.error("loadFallOverview failed", error);
    return null;
  }
}

export async function generateHomeSafetyReport(payload: HomeSafetyReportInput): Promise<HomeSafetyReport> {
  const response = await fetchJson<{ item: HomeSafetyReport }>("/reports/home-safety", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return response.data.item;
}

export async function loadHomeSafetyReports(elderId?: string): Promise<HomeSafetyReport[]> {
  const query = elderId ? `?elderId=${encodeURIComponent(elderId)}&limit=20` : "?limit=20";
  const response = await fetchJson<{ items: HomeSafetyReport[] }>(`/reports/home-safety${query}`);
  return response.data.items ?? [];
}

export async function generateFallReport(eventId: string): Promise<FallMultimodalReport> {
  const response = await fetchJson<{ item: FallMultimodalReport }>(`/fall/events/${encodeURIComponent(eventId)}/report`, { method: "POST" });
  return response.data.item;
}

export async function loadWt901Overview(elderId = "elder-001"): Promise<Wt901OverviewData> {
  try {
    const query = `elderId=${encodeURIComponent(elderId)}`;
    const [latestResponse, historyResponse, connectionResponse] = await Promise.all([
      fetchJson<{ item: Wt901OverviewData["latest"] }>(`/telemetry/wt901/latest?${query}`),
      fetchJson<{ items: Wt901OverviewData["history"] }>(`/telemetry/wt901/history?${query}&limit=8`),
      fetchJson<{ items: Wt901OverviewData["connections"] }>(`/telemetry/wt901/connections?${query}`)
    ]);

    return {
      latest: latestResponse.data.item ?? null,
      history: historyResponse.data.items ?? [],
      connections: connectionResponse.data.items ?? []
    };
  } catch (error) {
    console.error("loadWt901Overview failed", error);
    return {
      latest: null,
      history: [],
      connections: []
    };
  }
}

export async function loadRules(): Promise<RuleSummary[]> {
  try {
    const response = await fetchJson<{ items: RuleApiItem[] }>("/rules");
    return (response.data.items ?? []).map(mapRule);
  } catch (error) {
    console.error("loadRules fallback", error);
    return mockRules.map((rule) => ({
      ...rule,
      updatedAt: rule.updatedAt || "--"
    }));
  }
}

export async function updateRule(
  id: string,
  payload: { value: string; note: string }
): Promise<RuleSummary> {
  const response = await fetchJson<{ item: RuleApiItem }>(`/rules/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
  return mapRule(response.data.item);
}

export async function loadLlmProfiles(): Promise<LlmProfilesData> {
  const response = await fetchJson<LlmProfilesData>("/llm/profiles");
  return response.data;
}

export async function loadLlmPresets(): Promise<LlmProfilePreset[]> {
  const response = await fetchJson<{ items: LlmProfilePreset[] }>("/llm/presets");
  return response.data.items ?? [];
}

export async function createLlmProfile(payload: LlmProfileMutationInput): Promise<LlmProfileSummary> {
  const response = await fetchJson<{ item: LlmProfileSummary }>("/llm/profiles", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return response.data.item;
}

export async function updateLlmProfile(
  id: string,
  payload: Partial<LlmProfileMutationInput> & { clearApiKey?: boolean }
): Promise<LlmProfileSummary> {
  const response = await fetchJson<{ item: LlmProfileSummary }>(`/llm/profiles/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload)
  });
  return response.data.item;
}

export async function activateLlmProfile(id: string): Promise<LlmProfileSummary> {
  const response = await fetchJson<{ item: LlmProfileSummary }>(`/llm/profiles/${id}/activate`, {
    method: "POST"
  });
  return response.data.item;
}

export async function assignLlmProfile(id: string, moduleName: LlmModuleKey): Promise<LlmProfilesData> {
  const response = await fetchJson<LlmProfilesData>(`/llm/profiles/${id}/assign`, {
    method: "POST",
    body: JSON.stringify({ module: moduleName })
  });
  return response.data;
}

export async function testLlmProfile(id: string): Promise<LlmTestResult> {
  const response = await fetchJson<LlmTestResult>(`/llm/profiles/${id}/test`, {
    method: "POST"
  });
  return response.data;
}

export async function loadElders(): Promise<ElderProfile[]> {
  try {
    const response = await fetchJson<{ items: ElderApiItem[] }>("/admin/elders");
    return (response.data.items ?? []).map(mapElder);
  } catch (error) {
    console.error("loadElders fallback", error);
    return mockElders;
  }
}

export async function loadElderRiskSummary(elderId: string): Promise<ElderRiskSummary> {
  const response = await fetchJson<{ item: ElderRiskSummaryApiItem }>(`/risk/elders/${elderId}/summary`);
  return mapElderRiskSummary(response.data.item);
}

function mapElderRiskSummary(item: ElderRiskSummaryApiItem): ElderRiskSummary {
  const elderNameMap = new Map([[item.elderId, item.elderName]]);
  const devices = (item.devices ?? []).map((device) => mapDevice(device, elderNameMap));
  const deviceMap = new Map(devices.map((device) => [device.id, device]));

  return {
    elderId: item.elderId,
    elderName: item.elderName,
    overallScore: item.overallScore,
    overallLevel: item.overallLevel,
    latestSummary: item.latestSummary ?? "",
    focusAreas: item.focusAreas ?? [],
    openAlerts: (item.openAlerts ?? []).map((alert) => mapAlert(alert, elderNameMap, deviceMap)),
    devices
  };
}

export async function createElder(payload: ElderMutationInput): Promise<ElderProfile> {
  const response = await fetchJson<{ item: ElderApiItem }>("/admin/elders", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return mapElder(response.data.item);
}

export async function updateElder(id: string, payload: ElderMutationInput): Promise<ElderProfile> {
  const response = await fetchJson<{ item: ElderApiItem }>(`/admin/elders/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
  return mapElder(response.data.item);
}

export async function loadAdminProfile(): Promise<AdminProfileData> {
  try {
    const response = await fetchJson<{ item: AdminProfileApiItem }>("/admin/profile");
    const item = response.data.item;
    return {
      ...item,
      recentLoginAt: item.recentLoginAt ? formatDateTime(item.recentLoginAt) : null,
      recentAudits: item.recentAudits.map((audit) => ({
        ...audit,
        createdAt: formatDateTime(audit.createdAt)
      }))
    };
  } catch (error) {
    console.error("loadAdminProfile fallback", error);
    return {
      id: "admin-local",
      username: "admin",
      displayName: "平台管理员",
      role: "admin",
      pilotScope: "居家老人多模态风险试点",
      managedElderCount: mockElders.length,
      managedDeviceCount: mockDevices.length,
      openAlertCount: mockAlerts.length,
      activeRuleCount: 3,
      recentLoginAt: formatDateTime(new Date().toISOString()),
      managedElders: mockElders.map((item) => ({
        id: item.id,
        name: item.name,
        livingType: item.livingType
      })),
      recentAudits: []
    };
  }
}

export async function acknowledgeAlert(id: string) {
  return fetchJson<{ item: unknown }>(`/alerts/${id}/ack`, {
    method: "POST",
    body: JSON.stringify({ userId: "admin-web" })
  });
}

export async function deleteAlert(id: string) {
  return fetchJson<{ item: unknown }>(`/alerts/${id}`, { method: "DELETE" });
}

export async function deletePsychologyConversation(id: string) {
  return fetchJson<{ item: unknown }>(`/psychology/conversations/${id}`, { method: "DELETE" });
}

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<FetchJsonResult<T>> {
  let response = await requestWithSession(path, init);
  if (response.status === 401 && path !== "/auth/login" && path !== "/auth/refresh") {
    if (await refreshStoredSession()) {
      response = await requestWithSession(path, init);
    }
  }

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

export interface FamilyAccountMutationInput {
  username?: string;
  displayName: string;
  password?: string;
  elderIds: string[];
  active?: boolean;
}

export async function loadFamilyAccounts(): Promise<FamilyAccountSummary[]> {
  const response = await fetchJson<{ items: FamilyAccountSummary[] }>("/admin/family-users");
  return response.data.items ?? [];
}

export async function createFamilyAccount(payload: Required<Pick<FamilyAccountMutationInput, "username" | "displayName" | "password" | "elderIds">>) {
  const response = await fetchJson<{ item: FamilyAccountSummary }>("/admin/family-users", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  return response.data.item;
}

export async function updateFamilyAccount(id: string, payload: Omit<FamilyAccountMutationInput, "username" | "password">) {
  const response = await fetchJson<{ item: FamilyAccountSummary }>(`/admin/family-users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
  return response.data.item;
}

export async function resetFamilyAccountPassword(id: string, password: string) {
  const response = await fetchJson<{ item: { id: string; username: string; passwordReset: boolean } }>(
    `/admin/family-users/${id}/reset-password`,
    { method: "POST", body: JSON.stringify({ password }) }
  );
  return response.data.item;
}

async function requestWithSession(path: string, init?: RequestInit) {
  const token = readStoredAccessToken();
  return fetch(`${BACKEND_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {})
    }
  });
}

function readStoredAccessToken() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthSession).accessToken : "";
  } catch {
    return "";
  }
}

async function refreshStoredSession() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return false;
    const session = JSON.parse(raw) as AuthSession;
    if (!session.refreshToken) return false;
    const response = await fetch(`${BACKEND_BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken })
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { data: Pick<AuthSession, "accessToken" | "refreshToken" | "expiresAt" | "refreshExpiresAt"> };
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ ...session, ...payload.data }));
    return true;
  } catch {
    return false;
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetchJson<{ ok: boolean }>("/auth/logout", { method: "POST" });
  } catch {
    // Local cleanup still matters when the backend is unavailable.
  }
}

function mapElder(item: ElderApiItem): ElderProfile {
  const elderNameMap = new Map([[item.id, item.name]]);
  const devices = (item.devices ?? []).map((device) => mapDevice(device, elderNameMap));
  const alerts = (item.alerts ?? []).map((alert) => mapAlert(alert, elderNameMap));

  return {
    id: item.id,
    name: item.name,
    age: item.age,
    gender: item.gender,
    livingType: item.livingType,
    address: item.address,
    tags: item.tags ?? [],
    latestSummary: item.latestSummary ?? "",
    emergencyContacts: item.emergencyContacts ?? [],
    deviceCount: devices.length,
    recentAlertCount: alerts.length,
    devices,
    alerts
  };
}

function mapDevice(item: DeviceApiItem, elderNameMap: Map<string, string>): DeviceSummary {
  const elderId = item.elderId ?? null;
  return {
    id: item.id,
    name: item.name,
    type: item.type,
    serial: item.serial ?? "",
    location: item.location,
    status: item.status,
    note: item.note,
    elderId,
    elderName: elderId ? elderNameMap.get(elderId) ?? elderId : "未绑定",
    lastSeenAt: item.lastSeenAt ? formatDateTime(item.lastSeenAt) : "--",
    capabilities: normalizeStringArray(item.capabilities)
  };
}

function mapEzvizCapabilities(item?: EzvizCapabilityApiItem): EzvizCapabilitySummary {
  return {
    sdk: item?.sdk ?? [],
    api: item?.api ?? [],
    status: item?.status ?? "unknown",
    note: item?.note ?? "暂无萤石接入状态说明。"
  };
}

function mapAlert(
  item: AlertApiItem,
  elderNameMap: Map<string, string>,
  deviceMap?: Map<string, DeviceSummary>
): AlertSummary {
  const sourceDeviceIds = normalizeStringArray(item.sourceDeviceIds);

  return {
    id: item.id,
    level: item.level,
    type: item.type,
    elderId: item.elderId,
    elder: elderNameMap.get(item.elderId) ?? item.elderId,
    title: item.title ?? item.summary,
    time: formatDateTime(item.occurredAt),
    summary: item.summary,
    action: item.actionHint,
    status: item.status ?? "open",
    sourceDeviceIds,
    sourceDevices: sourceDeviceIds
      .map((id) => deviceMap?.get(id))
      .filter((device): device is DeviceSummary => Boolean(device)),
    ackByUserId: item.ackByUserId,
    ackAt: item.ackAt ? formatDateTime(item.ackAt) : undefined,
    securityCategory: item.securityCategory
  };
}

function normalizeStringArray(value?: string[] | string) {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    return value
      .split(/[\s,，、]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function mapPsychologyConversation(
  item: PsychologyApiItem,
  elderNameMap: Map<string, string>
): PsychologyConversationSummary {
  return {
    id: item.id,
    elderName: item.elderName ?? elderNameMap.get(item.elderId) ?? item.elderId,
    riskLevel: item.riskLevel,
    score: Number(item.score ?? 0),
    mood: item.mood,
    familySummary: item.familySummary,
    elderSummary: item.elderSummary,
    keywords: item.keywords ?? [],
    followUpFocus: item.followUpFocus,
    createdAt: formatDateTime(item.createdAt),
    userMessage: item.userMessage,
    modelProvider: item.modelProvider ?? "local-fallback",
    modelName: item.modelName ?? "rule-based-fallback",
    usedFallback: item.usedFallback ?? true,
    alertId: item.alertId
  };
}

function mapScamAnalysis(
  item: ScamAnalysisApiItem,
  elderNameMap: Map<string, string>
): ScamAnalysisSummary {
  return {
    id: item.id,
    elderName: item.elderName ?? elderNameMap.get(item.elderId) ?? item.elderId,
    channel: item.channel,
    senderNumberMasked: item.senderNumberMasked,
    contentDigest: item.contentDigest,
    score: item.assessment.score,
    level: item.assessment.level,
    scamType: item.assessment.scamType,
    tactics: item.assessment.tactics ?? [],
    explanation: item.assessment.explanation,
    elderAdvice: item.assessment.elderAdvice,
    familyAdvice: item.assessment.familyAdvice,
    alertId: item.alertId,
    modelName: item.model.name,
    usedFallback: item.model.usedFallback,
    createdAt: formatDateTime(item.createdAt)
  };
}

function mapRule(item: RuleApiItem): RuleSummary {
  return {
    id: item.id,
    name: item.name,
    scope: item.scope,
    value: item.value,
    note: item.note,
    updatedAt: formatDateTime(item.updatedAt)
  };
}

function buildRiskBreakdown(elders: Array<{ focusAreas?: ElderRiskSummaryApiItem["focusAreas"] }>): RiskBreakdown[] {
  const scores = { fall: 0, psychology: 0, scam: 0 };
  const count = elders.length || 1;

  elders.forEach((elder) => {
    const focusAreas = Array.isArray(elder.focusAreas) ? elder.focusAreas : [];
    focusAreas.forEach((area) => {
      const item = area as { type?: string; score?: number };
      if (item.type === "fall") scores.fall += item.score ?? 0;
      if (item.type === "psychology") scores.psychology += item.score ?? 0;
      if (item.type === "scam") scores.scam += item.score ?? 0;
    });
  });

  return [
    { label: "跌倒风险", score: Math.round(scores.fall / count) || 0 },
    { label: "心理风险", score: Math.round(scores.psychology / count) || 0 },
    { label: "诈骗风险", score: Math.round(scores.scam / count) || 0 }
  ];
}

function buildPsychologyStats(conversations: PsychologyConversationSummary[]) {
  return {
    total: conversations.length,
    highRisk: conversations.filter((item) => item.riskLevel === "L3" || item.riskLevel === "L4").length,
    deepseekUsed: conversations.filter((item) => !item.usedFallback).length,
    fallbackUsed: conversations.filter((item) => item.usedFallback).length
  };
}

function buildScamStats(analyses: ScamAnalysisSummary[]) {
  return {
    total: analyses.length,
    highRisk: analyses.filter((item) => item.level === "L3" || item.level === "L4").length,
    alertLinked: analyses.filter((item) => Boolean(item.alertId)).length,
    fallbackUsed: analyses.filter((item) => item.usedFallback).length
  };
}

function formatDateTime(value: string) {
  if (!value) {
    return "--";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value.replace("T", " ").slice(0, 19);
  }

  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  })
    .format(date)
    .replace(/\//g, "-");
}
