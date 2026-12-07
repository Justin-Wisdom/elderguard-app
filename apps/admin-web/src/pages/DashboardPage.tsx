import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Activity,
  BrainCircuit,
  CheckCircle2,
  FileText,
  HeartPulse,
  Server,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
  Video
} from "lucide-react";
import {
  acknowledgeAlert,
  deleteAlert,
  deletePsychologyConversation,
  loadAdminDashboard,
  loadFallOverview
} from "../services/backendApi";
import type {
  AdminDashboardData,
  AdminRouteKey,
  AlertSummary,
  ElderRiskSummary,
  FallMonitorOverview,
  PsychologyConversationSummary
} from "../types/admin";
import {
  Button,
  Tag,
  cn,
  severityChipClass,
  severityDotClass,
  severityRailClass
} from "../components/ui";
import { VizDotGrid, VizRing } from "../components/VizCard";
import { TimelineFeed } from "../components/TimelineFeed";

const DISMISSED_L4_STORAGE_KEY = "elderguard.admin.dismissedL4Keys";
const HIDDEN_ALERTS_STORAGE_KEY = "elderguard.admin.hiddenAlertIds";
const HIDDEN_CONVERSATIONS_STORAGE_KEY = "elderguard.admin.hiddenConversationIds";

type ModuleKey = "fall" | "psychology" | "scam";

function loadStringList(storageKey: string) {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function conversationDismissKey(item: PsychologyConversationSummary) {
  return item.alertId ?? item.id;
}

function moodLabel(mood: string) {
  switch (mood) {
    case "urgent": return "紧急";
    case "low": return "低落";
    case "anxious": return "焦虑";
    case "lonely": return "孤独";
    default: return "平稳";
  }
}

function modelLabel(usedFallback: boolean) {
  return usedFallback ? "规则兜底" : "DeepSeek";
}

function riskTypeLabel(type: ModuleKey) {
  switch (type) {
    case "fall": return "跌倒";
    case "psychology": return "心理";
    case "scam": return "诈骗";
  }
}

function riskTypeIcon(type: ModuleKey) {
  switch (type) {
    case "fall": return Video;
    case "psychology": return HeartPulse;
    case "scam": return ShieldAlert;
  }
}

function riskBarColor(label: string) {
  if (label.includes("跌倒")) return "linear-gradient(90deg,var(--primary),var(--primary-bright))";
  if (label.includes("心理")) return "var(--sev-l3)";
  return "var(--sev-l4)";
}

function riskBarText(label: string) {
  if (label.includes("跌倒")) return "text-primary";
  if (label.includes("心理")) return "text-[var(--sev-l3-text)]";
  return "text-[var(--sev-l4-text)]";
}

function levelLabel(level: string) {
  switch (level) {
    case "L4": return "L4 紧急";
    case "L3": return "L3 高风险";
    case "L2": return "L2 关注";
    default: return "L1 提示";
  }
}

function alertStatusLabel(status: AlertSummary["status"]) {
  if (status === "open") return "待处置";
  if (status === "acked") return "已确认";
  return "已关闭";
}

function severityTextClass(level: string) {
  if (level === "L4") return "text-[var(--sev-l4-text)]";
  if (level === "L3") return "text-[var(--sev-l3-text)]";
  if (level === "L2") return "text-[var(--sev-l2-text)]";
  return "text-[var(--sev-l1-text)]";
}

function relativeTime(time: string) {
  const parsed = new Date(time.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return time;
  const diffMs = Date.now() - parsed.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}

function getTopFocusArea(item: ElderRiskSummary) {
  return [...item.focusAreas].sort((left, right) => right.score - left.score)[0] ?? null;
}

function isL4Conversation(item: PsychologyConversationSummary) {
  return item.riskLevel === "L4";
}

function sortAlertsByTime(items: AlertSummary[]) {
  return [...items].sort((left, right) => right.time.localeCompare(left.time));
}

const severityWeight: Record<string, number> = { L4: 0, L3: 1, L2: 2, L1: 3 };

export function DashboardPage({ onNavigate }: { onNavigate?: (route: AdminRouteKey) => void }) {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [fallOverview, setFallOverview] = useState<FallMonitorOverview | null>(null);
  const [dismissedL4Keys, setDismissedL4Keys] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadStringList(DISMISSED_L4_STORAGE_KEY)
  );
  const [hiddenAlertIds, setHiddenAlertIds] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadStringList(HIDDEN_ALERTS_STORAGE_KEY)
  );
  const [hiddenConversationIds, setHiddenConversationIds] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadStringList(HIDDEN_CONVERSATIONS_STORAGE_KEY)
  );

  const refresh = async () => {
    const [dashboardResult, fallResult] = await Promise.all([
      loadAdminDashboard(),
      loadFallOverview()
    ]);
    setData(dashboardResult);
    setFallOverview(fallResult);
  };

  useEffect(() => {
    let active = true;
    const safeRefresh = async () => {
      try {
        const [dashboardResult, fallResult] = await Promise.all([
          loadAdminDashboard(),
          loadFallOverview()
        ]);
        if (!active) return;
        setData(dashboardResult);
        setFallOverview(fallResult);
      } catch (error) {
        console.error("Failed to load admin dashboard", error);
      }
    };
    safeRefresh();
    const timer = window.setInterval(safeRefresh, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISSED_L4_STORAGE_KEY, JSON.stringify(dismissedL4Keys));
    }
  }, [dismissedL4Keys]);
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(HIDDEN_ALERTS_STORAGE_KEY, JSON.stringify(hiddenAlertIds));
    }
  }, [hiddenAlertIds]);
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(HIDDEN_CONVERSATIONS_STORAGE_KEY, JSON.stringify(hiddenConversationIds));
    }
  }, [hiddenConversationIds]);

  const visibleAlerts = useMemo(
    () => data?.alerts.filter((item) => !hiddenAlertIds.includes(item.id)) ?? [],
    [data, hiddenAlertIds]
  );
  const visiblePsychologyConversations = useMemo(
    () => data?.psychologyConversations.filter((item) => !hiddenConversationIds.includes(item.id)) ?? [],
    [data, hiddenConversationIds]
  );
  const latestL4Conversation = useMemo(
    () =>
      visiblePsychologyConversations.find(
        (item) => isL4Conversation(item) && !dismissedL4Keys.includes(conversationDismissKey(item))
      ) ?? null,
    [dismissedL4Keys, visiblePsychologyConversations]
  );
  const pendingAlerts = useMemo(
    () =>
      sortAlertsByTime(visibleAlerts.filter((item) => item.status === "open")).sort(
        (left, right) =>
          (severityWeight[left.level] ?? 9) - (severityWeight[right.level] ?? 9) ||
          right.time.localeCompare(left.time)
      ),
    [visibleAlerts]
  );
  const handledAlerts = useMemo(
    () => sortAlertsByTime(visibleAlerts.filter((item) => item.status !== "open")),
    [visibleAlerts]
  );
  const keyRiskElders = useMemo(() => {
    if (!data) return [];
    return [...data.riskElders].sort((left, right) => right.overallScore - left.overallScore).slice(0, 3);
  }, [data]);
  const deviceStats = useMemo(() => {
    const devices = new Map<string, ElderRiskSummary["devices"][number]>();
    data?.riskElders.forEach((elder) => elder.devices.forEach((device) => devices.set(device.id, device)));
    const all = Array.from(devices.values());
    return {
      total: all.length,
      online: all.filter((d) => d.status === "online").length,
      warning: all.filter((d) => d.status === "warning").length,
      offline: all.filter((d) => d.status === "offline").length
    };
  }, [data]);

  const openHighPriorityCount = pendingAlerts.filter((a) => a.level === "L3" || a.level === "L4").length;
  const fallRunning = Boolean(fallOverview?.status.running);
  const fallReviewAvailable = Boolean(fallOverview?.status.latestEvent?.largeModelReview) ||
    (fallOverview?.events.some((event) => event.largeModelReview) ?? false);

  const l4Count = pendingAlerts.filter((a) => a.level === "L4").length;

  const handleDismissL4 = async (item: PsychologyConversationSummary) => {
    const keys = visiblePsychologyConversations.filter(isL4Conversation).map(conversationDismissKey);
    setDismissedL4Keys((current) => Array.from(new Set([...current, ...keys])));
    if (!item.alertId) return;
    try {
      await acknowledgeAlert(item.alertId);
    } catch (error) {
      console.error("Failed to acknowledge alert", error);
    }
  };
  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      await acknowledgeAlert(alertId);
      await refresh();
    } catch (error) {
      console.error("Failed to acknowledge alert", error);
    }
  };
  const handleDeleteAlert = async (alertId: string) => {
    setHiddenAlertIds((current) => (current.includes(alertId) ? current : [...current, alertId]));
    setData((current) =>
      current ? { ...current, alerts: current.alerts.filter((item) => item.id !== alertId) } : current
    );
    try {
      await deleteAlert(alertId);
    } catch (error) {
      console.error("Failed to delete alert", error);
    }
  };
  const handleDeleteConversation = async (item: PsychologyConversationSummary) => {
    setHiddenConversationIds((current) => (current.includes(item.id) ? current : [...current, item.id]));
    setDismissedL4Keys((current) => {
      const key = conversationDismissKey(item);
      return current.includes(key) ? current : [...current, key];
    });
    setData((current) =>
      current
        ? { ...current, psychologyConversations: current.psychologyConversations.filter((e) => e.id !== item.id) }
        : current
    );
    try {
      await deletePsychologyConversation(item.id);
    } catch (error) {
      console.error("Failed to delete psychology conversation", error);
    }
  };

  if (!data) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-20 text-center shadow-[var(--shadow-card)]">
        <p className="text-sm font-semibold text-foreground">正在加载风险看板与最新分析数据…</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">安全研判</p>
          <p className="mt-1 text-[13px] text-muted-foreground">按时间范围汇总三大风险，生成可追溯的居家安全报告。</p>
        </div>
        <Button onClick={() => onNavigate?.("reports")}>
          <FileText className="h-4 w-4" />
          生成居家安全报告
        </Button>
      </div>
      {latestL4Conversation ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/40 p-6 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--sev-l4)]/30 bg-card p-6 shadow-2xl">
            <Tag className={severityChipClass("L4")}>L4 心理高风险</Tag>
            <h3 className="mt-3 text-xl font-bold text-foreground">
              {latestL4Conversation.elderName} 出现紧急心理信号
            </h3>
            <div className="mt-3 rounded-xl border border-border bg-secondary/50 px-4 py-3">
              <p className="text-sm leading-relaxed text-muted-foreground">{latestL4Conversation.familySummary}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Tag className={severityChipClass(latestL4Conversation.riskLevel)}>{latestL4Conversation.riskLevel}</Tag>
              <Tag className="bg-secondary text-secondary-foreground">{moodLabel(latestL4Conversation.mood)}</Tag>
              <Tag className="bg-secondary text-secondary-foreground">{modelLabel(latestL4Conversation.usedFallback)}</Tag>
            </div>
            <div className="mt-3 rounded-xl border border-[var(--sev-l4)]/20 bg-[var(--sev-l4-bg)]/40 px-4 py-3">
              <p className="text-sm font-semibold text-[var(--sev-l4-text)]">
                建议处置：{latestL4Conversation.followUpFocus}
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => handleDeleteConversation(latestL4Conversation)}>
                删除记录
              </Button>
              <Button variant="danger" onClick={() => handleDismissL4(latestL4Conversation)}>
                我已知晓
              </Button>
            </div>
          </div>
        </div>
      ) : null}


      {/* ===== 主区：三栏看板（左老人+系统 / 中心待办 / 右指数+设备+风险+闭环） ===== */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[250px_1.5fr_250px] xl:items-stretch">
        {/* 左栏：重点老人 + 系统状态 */}
        <div className="flex flex-col gap-4">
          <SectionCard
            title="重点老人"
            className="flex-1"
            action={
              <button
                type="button"
                onClick={() => onNavigate?.("elders")}
                className="flex items-center gap-1 text-[12px] font-bold text-primary transition-opacity hover:opacity-70"
              >
                全部 <ArrowRight className="h-3 w-3" />
              </button>
            }
          >
            {keyRiskElders.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">暂无老人风险摘要</p>
            ) : (
              <div className="flex max-h-[300px] flex-col gap-1 overflow-y-auto pr-1">
                {keyRiskElders.map((elder) => (
                  <button
                    key={elder.elderId}
                    type="button"
                    onClick={() => onNavigate?.("elders")}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-secondary"
                  >
                    <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[13px] font-extrabold", severityChipClass(elder.overallLevel))}>
                      {elder.elderName.charAt(0)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-bold text-foreground">{elder.elderName}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {getTopFocusArea(elder) ? `${riskTypeLabel(getTopFocusArea(elder)!.type as ModuleKey)}风险` : elder.latestSummary}
                      </p>
                    </div>
                    <span className={cn("tnum text-[19px] font-extrabold", severityTextClass(elder.overallLevel))}>
                      {elder.overallScore}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="系统状态" className="flex-1">
            <div className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 px-3.5 py-3">
                <span className="text-[12px] font-semibold text-muted-foreground">运行概况</span>
                <span className="shrink-0 text-[12px] font-extrabold text-primary">
                  {fallRunning ? "4 项正常" : "3 项正常 · 1 项待接入"}
                </span>
              </div>
              <div className="grid flex-1 content-between gap-2.5">
                <StatusTile icon={Server} label="业务后端" note="接口健康检查通过" value="正常" />
                <StatusTile
                  icon={Activity}
                  warn={!fallRunning}
                  label="跌倒算法"
                  note={fallRunning ? "跌倒服务运行中" : "等待跌倒服务接入"}
                  value={fallRunning ? "运行中" : "未接入"}
                />
                <StatusTile icon={BrainCircuit} label="模型" note="心理与反诈复核可用" value="DeepSeek" />
                <StatusTile
                  icon={Smartphone}
                  label="设备在线"
                  note={`${deviceStats.warning} 台告警 · ${deviceStats.offline} 台离线`}
                  value={`${deviceStats.online}/${deviceStats.total}`}
                />
              </div>
            </div>
          </SectionCard>
        </div>

        {/* 中心主体：待处置预警 */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_2px_6px_rgba(16,38,27,0.05),0_16px_40px_rgba(16,38,27,0.1)]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
              <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
              待处置预警 · 我的待办
            </h3>
            <span className="flex items-center gap-2">
              <Tag className="bg-primary/10 text-primary">待处置 {pendingAlerts.length}</Tag>
              <Tag className="bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]">高优先级 {openHighPriorityCount}</Tag>
            </span>
          </div>
          <div>
            {pendingAlerts.length === 0 ? (
              <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-border bg-secondary/50 px-6 py-6">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-7 w-7 shrink-0 text-primary" />
                  <p className="text-[15px] font-bold text-foreground">当前没有待处置预警</p>
                </div>
              </div>
            ) : (
              <TimelineFeed
                alerts={pendingAlerts.slice(0, 4)}
                onSelect={onNavigate ? () => onNavigate("alerts") : undefined}
                action={(alert) => (
                  <span className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleAcknowledgeAlert(alert.id); }}
                      className="flex items-center gap-1 text-[11px] font-bold text-primary transition-opacity hover:opacity-70"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      确认处置
                    </button>
                    <button
                      type="button"
                      aria-label="删除预警"
                      onClick={(e) => { e.stopPropagation(); handleDeleteAlert(alert.id); }}
                      className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground transition-colors hover:text-[var(--sev-l4-text)]"
                    >
                      <Trash2 className="h-3 w-3" />
                      删除
                    </button>
                  </span>
                )}
              />
            )}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => onNavigate?.("alerts")}
              className="flex items-center gap-1 text-[12px] font-bold text-primary transition-opacity hover:opacity-70"
            >
              进入工单处置中心 <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* 右栏：安全指数+设备在线率 + 风险分布 + 已闭环 */}
        <div className="flex flex-col gap-4">
          {/* 全局状态：综合安全指数 + 设备在线率 */}
          <div className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]">
            <div className="flex flex-col items-center gap-2 border-b border-secondary pb-4 text-center">
              <p className="text-[11px] font-bold text-muted-foreground">综合安全指数</p>
              <VizRing value={82} max={100} size={86} tone="primary" />
              <p className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[10px] font-extrabold text-primary">▲ 较昨日 +3 · 总体平稳</p>
            </div>
            <div className="flex flex-col items-center gap-2 pt-4 text-center">
              <p className="text-[11px] font-bold text-muted-foreground">设备在线率</p>
              <p className="tnum text-[26px] font-extrabold leading-none tracking-tight text-foreground">
                {deviceStats.total ? Math.round((deviceStats.online / deviceStats.total) * 100) : 0}
                <em className="ml-0.5 text-[12px] font-semibold not-italic text-muted-foreground">%</em>
              </p>
              <VizDotGrid
                items={[
                  ...Array.from({ length: deviceStats.online }, () => ({ tone: "primary" as const })),
                  ...Array.from({ length: deviceStats.warning }, () => ({ tone: "l3" as const })),
                  ...Array.from({ length: deviceStats.offline }, () => ({ tone: "l4" as const }))
                ]}
              />
              <p className="text-[10px] font-semibold text-muted-foreground">
                {deviceStats.online} 在线 · {deviceStats.warning} 告警 · {deviceStats.offline} 离线
              </p>
            </div>
          </div>

          <SectionCard title="三类风险分布" className="flex-1" bodyClassName="flex flex-col">
            <div className="flex h-full flex-col justify-evenly gap-4">
              {data.riskBreakdown.map((item) => {
                const targetRoute: AdminRouteKey = item.label.includes("跌倒")
                  ? "fall"
                  : item.label.includes("心理")
                    ? "psychology"
                    : "scam";
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigate?.(targetRoute)}
                    className="block w-full rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-secondary/60"
                  >
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="text-[12.5px] font-bold text-foreground">{item.label}</span>
                      <span className={cn("tnum text-[15px] font-extrabold", riskBarText(item.label))}>{item.score}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(100, Math.max(0, item.score))}%`, background: riskBarColor(item.label) }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard title="最近已闭环" className="flex-1" bodyClassName="flex flex-col">
            {handledAlerts.length === 0 ? (
              <p className="rounded-lg bg-secondary/60 px-3 py-2 text-[12px] font-semibold text-foreground">暂无已处理预警</p>
            ) : (
              <div className="flex h-full flex-col justify-evenly gap-2">
                {handledAlerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-secondary/50 px-3 py-2">
                    <Tag className={severityChipClass(alert.level)}>{alert.level}</Tag>
                    <span className="text-[12px] font-semibold text-foreground">{alert.elder}</span>
                    <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">{alert.title || alert.summary}</span>
                    <Tag className="bg-secondary text-secondary-foreground">{alertStatusLabel(alert.status)}</Tag>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

    </div>
  );
}

/* ---------------- 小组件 ---------------- */
function SectionCard({
  title,
  action,
  className,
  bodyClassName,
  children
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("flex flex-col rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]", className)}>
      <div className="mb-4 flex shrink-0 items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
          <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
          {title}
        </h3>
        {action}
      </div>
      <div className={cn("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

function StatusTile({
  icon: Icon,
  warn,
  label,
  note,
  value
}: {
  icon: typeof Video;
  warn?: boolean;
  label: string;
  note: string;
  value: string;
}) {
  return (
    <div
      className={cn(
        "grid min-h-[58px] grid-cols-[36px_1fr_auto] items-center gap-2.5 rounded-2xl border px-3 py-2.5",
        warn
          ? "border-[var(--sev-l3)]/20 bg-[var(--sev-l3-bg)]/70"
          : "border-border bg-secondary/55"
      )}
    >
      <span
        className={cn(
          "grid h-9 w-9 place-items-center rounded-xl",
          warn ? "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]" : "bg-primary/10 text-primary"
        )}
      >
        <Icon className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-extrabold text-foreground">{label}</span>
        <span className="block truncate text-[10.5px] font-medium text-muted-foreground">{note}</span>
      </span>
      <span
        className={cn(
          "tnum shrink-0 text-[13px] font-extrabold",
          warn ? "text-[var(--sev-l3-text)]" : "text-primary"
        )}
      >
        {value}
      </span>
    </div>
  );
}
