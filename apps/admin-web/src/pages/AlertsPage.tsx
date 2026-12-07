import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Phone,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Video,
  HeartPulse,
  ShieldAlert,
  BedDouble,
  Camera,
  FileWarning,
  ScanFace
} from "lucide-react";
import { acknowledgeAlert, deleteAlert, loadAdminAlerts, loadFallOverview } from "../services/backendApi";
import { parseFallModelReview } from "../services/fallReview";
import type { AlertSummary, DeviceSummary, ElderProfile, FallModelReview, FallMonitorOverview } from "../types/admin";
import { Button, Tag, cn, severityChipClass, severityRailClass } from "../components/ui";
import { TimelineFeed } from "../components/TimelineFeed";

const HIDDEN_ALERTS_STORAGE_KEY = "elderguard.admin.hiddenAlertIds";

type AlertTypeFilter = "all" | AlertSummary["type"];
type AlertLevelFilter = "all" | AlertSummary["level"];
type AlertStatusFilter = "all" | "open" | "acked";

const typeMeta: Record<AlertSummary["type"], { label: string; icon: typeof Video; tone: string }> = {
  fall: { label: "跌倒风险", icon: Video, tone: "text-[var(--sev-l2-text)]" },
  psychology: { label: "心理风险", icon: HeartPulse, tone: "text-[var(--sev-l1-text)]" },
  scam: { label: "反诈风险", icon: ShieldAlert, tone: "text-[var(--sev-l4-text)]" }
};

function statusLabel(status: AlertSummary["status"]) {
  return status === "acked" ? "已确认" : status === "closed" ? "已关闭" : "待处置";
}

function statusChipClass(status: AlertSummary["status"]) {
  if (status === "acked") return "bg-primary/10 text-primary";
  if (status === "closed") return "bg-secondary text-secondary-foreground";
  return "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]";
}

function deviceStatusLabel(status: DeviceSummary["status"]) {
  if (status === "online") return "在线";
  if (status === "warning") return "异常";
  return "离线";
}

function deviceStatusChip(status: DeviceSummary["status"]) {
  if (status === "online") return "bg-primary/10 text-primary";
  if (status === "warning") return "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]";
  return "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]";
}

function levelRank(level: AlertSummary["level"]) {
  const rank: Record<AlertSummary["level"], number> = { L4: 0, L3: 1, L2: 2, L1: 3 };
  return rank[level];
}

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

function buildActionSteps(alert: AlertSummary) {
  if (alert.type === "fall") {
    return [
      "立即电话确认——拨打老人床头电话或手机，确认意识与伤情，通话时保持安抚。",
      "视情况上门——无应答或表述异常时，联系同住家属/邻里先行上门，必要时呼叫 120。",
      "记录并跟踪——处置后在本工单记录结果，48 小时内随访，观察是否有延迟性不适。"
    ];
  }
  if (alert.type === "psychology") {
    return [
      "主动联系老人或家属——电话或视频沟通，了解情绪、睡眠与活动变化。",
      "记录状态——在档案中记录本次沟通要点与情绪变化。",
      "持续异常时升级——若连续异常，联系社区或专业机构随访干预。"
    ];
  }
  if (alert.securityCategory === "stranger_recognition") {
    return [
      "查看来访时间与停留时长，先通过可信联系方式联系老人确认情况。",
      "无法确认身份时联系家属或物业核实，必要时联系社区或警方。",
      "确认后在工单中记录处理结果，避免将陌生人识别误判为诈骗或深度伪造。"
    ];
  }
  return [
    "核实可疑内容——回拨核实陌生号码或查看可疑链接/话术来源。",
    "提醒老人——明确告知不要转账、不要透露验证码与银行卡信息。",
    "联系家属止损——必要时联系家属协助冻结账户或报警处理。"
  ];
}

function pickLatestFallReview(overview: FallMonitorOverview | null): FallModelReview | null {
  if (!overview) return null;
  if (overview.status.latestEvent?.largeModelReview) {
    return overview.status.latestEvent.largeModelReview;
  }
  const withReview = overview.events.find((event) => event.largeModelReview);
  return withReview?.largeModelReview ?? null;
}

export function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [elders, setElders] = useState<ElderProfile[]>([]);
  const [devices, setDevices] = useState<DeviceSummary[]>([]);
  const [fallReview, setFallReview] = useState<FallModelReview | null>(null);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);
  const [hiddenAlertIds, setHiddenAlertIds] = useState<string[]>(() =>
    typeof window === "undefined" ? [] : loadStringList(HIDDEN_ALERTS_STORAGE_KEY)
  );
  const [typeFilter, setTypeFilter] = useState<AlertTypeFilter>("all");
  const [levelFilter, setLevelFilter] = useState<AlertLevelFilter>("all");
  const [statusFilter, setStatusFilter] = useState<AlertStatusFilter>("all");
  const [highOnly, setHighOnly] = useState(false);
  const [busyAlertId, setBusyAlertId] = useState<string | null>(null);

  const refresh = async () => {
    const [result, fallOverview] = await Promise.all([loadAdminAlerts(), loadFallOverview()]);
    setAlerts(result.alerts);
    setElders(result.elders);
    setDevices(result.devices);
    setFallReview(pickLatestFallReview(fallOverview));
    setSelectedAlertId((current) => current ?? result.alerts[0]?.id ?? null);
  };

  useEffect(() => {
    let active = true;
    const safeRefresh = async () => {
      try {
        const [result, fallOverview] = await Promise.all([loadAdminAlerts(), loadFallOverview()]);
        if (!active) return;
        setAlerts(result.alerts);
        setElders(result.elders);
        setDevices(result.devices);
        setFallReview(pickLatestFallReview(fallOverview));
        setSelectedAlertId((current) => current ?? result.alerts[0]?.id ?? null);
      } catch (error) {
        console.error("Failed to load alerts page", error);
      }
    };
    safeRefresh();
    const timer = window.setInterval(safeRefresh, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(HIDDEN_ALERTS_STORAGE_KEY, JSON.stringify(hiddenAlertIds));
    }
  }, [hiddenAlertIds]);

  const visibleAlerts = useMemo(
    () => alerts.filter((item) => !hiddenAlertIds.includes(item.id)),
    [alerts, hiddenAlertIds]
  );

  const filteredAlerts = useMemo(() => {
    return visibleAlerts
      .filter((item) => {
        if (highOnly && item.level !== "L3" && item.level !== "L4") return false;
        if (typeFilter !== "all" && item.type !== typeFilter) return false;
        if (levelFilter !== "all" && item.level !== levelFilter) return false;
        if (statusFilter !== "all" && item.status !== statusFilter) return false;
        return true;
      })
      .sort((left, right) => {
        const leftOpen = left.status === "open" ? 0 : 1;
        const rightOpen = right.status === "open" ? 0 : 1;
        if (leftOpen !== rightOpen) return leftOpen - rightOpen;
        const levelDiff = levelRank(left.level) - levelRank(right.level);
        if (levelDiff !== 0) return levelDiff;
        return right.time.localeCompare(left.time);
      });
  }, [highOnly, levelFilter, statusFilter, typeFilter, visibleAlerts]);

  const selectedAlert = useMemo(() => {
    return (
      filteredAlerts.find((item) => item.id === selectedAlertId) ??
      filteredAlerts[0] ??
      visibleAlerts.find((item) => item.id === selectedAlertId) ??
      visibleAlerts[0] ??
      null
    );
  }, [filteredAlerts, selectedAlertId, visibleAlerts]);

  const selectedElder = useMemo(() => {
    return selectedAlert ? elders.find((elder) => elder.id === selectedAlert.elderId) ?? null : null;
  }, [elders, selectedAlert]);

  const selectedSourceDevices = useMemo(() => {
    if (!selectedAlert) return [];
    if (selectedAlert.sourceDevices && selectedAlert.sourceDevices.length > 0) {
      return selectedAlert.sourceDevices;
    }
    return selectedAlert.sourceDeviceIds
      .map((id) => devices.find((device) => device.id === id))
      .filter((device): device is DeviceSummary => Boolean(device));
  }, [devices, selectedAlert]);

  const stats = useMemo(
    () => ({
      total: visibleAlerts.length,
      open: visibleAlerts.filter((item) => item.status === "open").length,
      highPriority: visibleAlerts.filter((item) => item.level === "L3" || item.level === "L4").length,
      acked: visibleAlerts.filter((item) => item.status === "acked").length
    }),
    [visibleAlerts]
  );

  const resetFilters = () => {
    setTypeFilter("all");
    setLevelFilter("all");
    setStatusFilter("all");
    setHighOnly(false);
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    setBusyAlertId(alertId);
    setAlerts((current) =>
      current.map((item) =>
        item.id === alertId
          ? {
              ...item,
              status: "acked",
              ackByUserId: "admin-web",
              ackAt: new Date().toLocaleString("zh-CN", { hour12: false })
            }
          : item
      )
    );
    try {
      await acknowledgeAlert(alertId);
      await refresh();
    } catch (error) {
      console.error("Failed to acknowledge alert", error);
    } finally {
      setBusyAlertId(null);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    setBusyAlertId(alertId);
    setHiddenAlertIds((current) => (current.includes(alertId) ? current : [...current, alertId]));
    setAlerts((current) => current.filter((item) => item.id !== alertId));
    setSelectedAlertId((current) => (current === alertId ? null : current));
    try {
      await deleteAlert(alertId);
      await refresh();
    } catch (error) {
      console.error("Failed to delete alert", error);
    } finally {
      setBusyAlertId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶部筛选条：状态分段 + 类型/等级 + 高风险独立 toggle */}
      <div className="flex flex-wrap items-center gap-3">
        {/* 状态分类：分段控件 */}
        <div className="flex rounded-xl border border-border bg-card p-1 shadow-[var(--shadow-card)]">
          <SegButton active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
            全部 <b className="tnum">{stats.total}</b>
          </SegButton>
          <SegButton active={statusFilter === "open"} onClick={() => setStatusFilter("open")}>
            待处理 <b className="tnum">{stats.open}</b>
          </SegButton>
          <SegButton active={statusFilter === "acked"} onClick={() => setStatusFilter("acked")}>
            已闭环 <b className="tnum">{stats.acked}</b>
          </SegButton>
        </div>
        <select className="h-9 rounded-[0.7rem] border border-border bg-card px-3 text-[12.5px] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as AlertTypeFilter)}>
          <option value="all">全部类型</option>
          <option value="fall">跌倒</option>
          <option value="psychology">心理</option>
          <option value="scam">诈骗</option>
        </select>
        <select className="h-9 rounded-[0.7rem] border border-border bg-card px-3 text-[12.5px] text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" value={levelFilter} onChange={(e) => setLevelFilter(e.target.value as AlertLevelFilter)}>
          <option value="all">全部等级</option>
          <option value="L4">L4</option>
          <option value="L3">L3</option>
          <option value="L2">L2</option>
          <option value="L1">L1</option>
        </select>
        <Button variant="ghost" className="h-9 text-[12px]" onClick={resetFilters}>
          <RotateCcw className="h-3.5 w-3.5" />
          重置
        </Button>
        {/* 高风险：独立 toggle 开关 */}
        <button
          type="button"
          onClick={() => setHighOnly((current) => !current)}
          className={cn(
            "ml-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2 transition-all duration-200",
            highOnly
              ? "border-[var(--sev-l4)] bg-[var(--sev-l4-bg)]/40 shadow-[0_1px_6px_rgba(217,79,61,0.12)]"
              : "border-border bg-card hover:border-[var(--sev-l4)]/40"
          )}
        >
          <span className={cn("h-2 w-2 rounded-full", highOnly ? "animate-pulse bg-[var(--sev-l4)]" : "bg-secondary")} />
          <span className={cn("text-[12px] font-extrabold", highOnly ? "text-[var(--sev-l4-text)]" : "text-muted-foreground")}>只看高风险</span>
          <span className={cn("tnum rounded-full px-2 py-0.5 text-[11px] font-extrabold", highOnly ? "bg-[var(--sev-l4)] text-white" : "bg-secondary text-muted-foreground")}>
            {stats.highPriority}
          </span>
          <span className={cn("relative h-[21px] w-[38px] shrink-0 rounded-full transition-colors duration-200", highOnly ? "bg-[var(--sev-l4)]" : "bg-secondary")}>
            <span className={cn("absolute top-[2.5px] h-4 w-4 rounded-full bg-white transition-all duration-200", highOnly ? "right-[2.5px]" : "left-[2.5px]")} />
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[430px_1fr]">
        {/* 左：工单列表（与右侧等高·内部滚动） */}
        <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
          <div className="flex shrink-0 items-center justify-between border-b border-secondary px-4 py-3.5">
            <span className="text-[13px] font-extrabold text-foreground">工单列表</span>
            <span className="text-[10.5px] font-semibold text-muted-foreground">共 {filteredAlerts.length} 条</span>
          </div>
          {filteredAlerts.length === 0 ? (
            <div className="grid flex-1 place-items-center px-6 py-16 text-center">
              <div>
                <CircleAlert className="mx-auto h-8 w-8 text-muted-foreground/40" />
                <p className="mt-3 text-sm font-semibold text-foreground">没有符合筛选条件的预警</p>
                <p className="mt-1 text-[12px] text-muted-foreground">调整上方筛选条件试试</p>
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto p-4 [scrollbar-color:rgba(15,23,42,0.28)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5">
              <TimelineFeed
                alerts={filteredAlerts}
                selectedId={selectedAlert?.id}
                onSelect={(alert) => setSelectedAlertId(alert.id)}
              />
            </div>
          )}
        </div>

        {/* 右：工单详情 · 证据链 */}
        <div className="xl:sticky xl:top-[150px]">
          {!selectedAlert ? (
            <div className="grid h-full place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center shadow-[var(--shadow-card)]">
              <p className="text-sm font-semibold text-foreground">从左侧选择一个工单查看详情</p>
            </div>
          ) : (
            <AlertDetail
              alert={selectedAlert}
              elder={selectedElder}
              sourceDevices={selectedSourceDevices}
              fallReview={fallReview}
              busy={busyAlertId === selectedAlert.id}
              onAck={() => handleAcknowledgeAlert(selectedAlert.id)}
              onDelete={() => handleDeleteAlert(selectedAlert.id)}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 分段控件按钮 ---------------- */
function SegButton({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[12px] font-bold transition-all duration-150",
        active
          ? "bg-gradient-to-r from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)]"
          : "text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

/* ---------------- 右侧工单详情 ---------------- */
function AlertDetail({
  alert,
  elder,
  sourceDevices,
  fallReview,
  busy,
  onAck,
  onDelete
}: {
  alert: AlertSummary;
  elder: ElderProfile | null;
  sourceDevices: DeviceSummary[];
  fallReview: FallModelReview | null;
  busy: boolean;
  onAck: () => void;
  onDelete: () => void;
}) {
  const meta = alert.securityCategory === "stranger_recognition"
    ? { label: "陌生人识别", icon: ScanFace, tone: "text-[var(--sev-l3-text)]" }
    : typeMeta[alert.type];
  const TypeIcon = meta.icon;
  const levelText = alert.level === "L4" ? "紧急" : alert.level === "L3" ? "高风险" : alert.level === "L2" ? "关注" : "提示";
  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
      {/* 头部：大等级块 + 标题 + 图标化元信息 */}
      <div className="flex items-start gap-4">
        <div
          className={cn(
            "flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-[1.5px]",
            severityChipClass(alert.level),
            alert.level === "L4" && "border-[var(--sev-l4)]",
            alert.level === "L3" && "border-[var(--sev-l3)]",
            alert.level === "L2" && "border-[var(--sev-l2)]",
            alert.level === "L1" && "border-[var(--sev-l1)]"
          )}
        >
          <span className="text-[20px] font-extrabold leading-none">{alert.level}</span>
          <span className="mt-1 text-[9px] font-extrabold">{levelText}</span>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-[18px] font-extrabold leading-snug tracking-tight text-foreground">{alert.title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className={cn("flex items-center gap-1.5 text-[11.5px] font-semibold", meta.tone)}>
              <TypeIcon className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
              👵 <b className="text-foreground">{alert.elder}</b>
              {elder ? ` · ${elder.age}岁 · ${elder.livingType}` : ""}
            </span>
            <span className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted-foreground">
              🕐 <b className="text-foreground">{alert.time}</b>
            </span>
          </div>
        </div>
        {alert.type === "fall" && fallReview ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-3 py-1 text-[10px] font-extrabold text-white">
            <Sparkles className="h-3 w-3" />
            大模型已复核
          </span>
        ) : null}
      </div>

      {/* 摘要 + 建议提示框 */}
      <div className="mt-5">
        <div className="rounded-xl bg-secondary/60 p-4 text-[13px] leading-relaxed text-foreground/90">
          {alert.summary}
        </div>
        {alert.action ? (
          <div className="mt-2.5 flex gap-2.5 rounded-r-xl border-l-[3px] border-primary bg-primary-soft px-4 py-3">
            <span className="shrink-0 text-[15px]">💡</span>
            <p className="text-[12.5px] leading-relaxed text-foreground">
              <b className="text-primary">建议动作：</b>
              {alert.action}
            </p>
          </div>
        ) : null}
      </div>

      {/* 证据链 */}
      <EvidenceSection alert={alert} sourceDevices={sourceDevices} fallReview={fallReview} />

      {/* 标准处置流程：编号时间线 */}
      <div className="mt-6">
        <SectionTitle icon={<FileWarning className="h-3.5 w-3.5" />} tone="bg-primary-soft text-primary">
          标准处置流程
        </SectionTitle>
        <div className="mt-3">
          {buildActionSteps(alert).map((step, index) => (
            <div key={index} className="relative flex gap-3 pb-3.5 pl-8 last:pb-0">
              {index < buildActionSteps(alert).length - 1 ? (
                <span className="absolute left-[11px] top-6 bottom-0 w-0.5 bg-secondary" />
              ) : null}
              <span className="absolute left-0 top-0 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-primary text-[11px] font-extrabold text-primary-foreground">
                {index + 1}
              </span>
              <span className="pt-0.5 text-[12.5px] leading-relaxed text-foreground/85">{step}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 操作条 */}
      <div className="mt-6 flex flex-wrap gap-2.5 border-t border-secondary pt-5">
        {alert.status === "open" ? (
          <Button disabled={busy} onClick={onAck}>
            <CheckCircle2 className="h-4 w-4" />
            {busy ? "确认中…" : "确认并开始处置"}
          </Button>
        ) : (
          <Tag className="bg-primary/10 px-3 py-1.5 text-primary">✓ 已确认 {alert.ackByUserId ? `· ${alert.ackByUserId}` : ""}</Tag>
        )}
        <Button variant="outline">
          <Phone className="h-4 w-4" />
          联系老人
        </Button>
        <Button variant="ghost">
          <Share2 className="h-4 w-4" />
          转发家属
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onDelete} className="ml-auto text-[var(--sev-l4-text)] hover:bg-[var(--sev-l4-bg)]">
          <Trash2 className="h-4 w-4" />
          删除
        </Button>
      </div>
    </div>
  );
}

/* ---------------- 证据链 ---------------- */
function EvidenceSection({
  alert,
  sourceDevices,
  fallReview
}: {
  alert: AlertSummary;
  sourceDevices: DeviceSummary[];
  fallReview: FallModelReview | null;
}) {
  const parsedReview = useMemo(() => parseFallModelReview(fallReview), [fallReview]);
  return (
    <div className="mt-6 space-y-6">
      {/* 现场佐证 */}
      <div>
        <SectionTitle icon={<Camera className="h-3.5 w-3.5" />} tone="bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]">
          现场佐证
        </SectionTitle>
        <div className="mt-3 overflow-hidden rounded-xl border border-border bg-gradient-to-br from-[#2d3a33] to-[#1a2620]">
          <div className="relative grid aspect-video place-items-center">
            <span className="absolute left-3 top-3 flex items-center gap-1.5 text-[9px] font-extrabold text-red-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" />
              REC 抓拍
            </span>
            <div className="text-center">
              <BedDouble className="mx-auto h-8 w-8 text-[#7fb89f]/60" />
              <p className="mt-2 text-[11px] text-[#7fb89f]">
              {alert.securityCategory === "stranger_recognition"
                ? "房门口陌生人识别抓拍"
                : alert.type === "fall" ? "跌倒事件现场姿态抓拍" : "事件现场画面"}
              </p>
            </div>
            <span className="absolute bottom-3 right-3 text-[9px] text-[#5d8a72]">{alert.time} · 来源设备</span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <EvidenceBox label="检测来源" value={sourceDevices[0]?.name ?? "雷达 / 摄像头"} />
          <EvidenceBox label="应答情况" value={alert.level === "L4" ? "多次呼叫无应答" : "待人工确认"} danger={alert.level === "L4"} />
        </div>
      </div>

      {/* 大模型复核（紫色高亮卡） */}
      {alert.type === "fall" ? (
        <div>
          <SectionTitle
            icon={<Sparkles className="h-3.5 w-3.5" />}
            tone="bg-violet-100 text-violet-700"
            extra={
              <span className="ml-auto text-[10px] font-semibold text-muted-foreground">VLM 视觉复核</span>
            }
          >
            大模型复核
          </SectionTitle>
          <div className="mt-3">
            {parsedReview ? (
              <div className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-2 py-0.5 text-[9px] font-extrabold text-white">
                    <Sparkles className="h-2.5 w-2.5" />
                    VLM
                  </span>
                  <span className="text-[13px] font-extrabold text-violet-700">
                    {parsedReview.ok ? `✓ ${parsedReview.category ?? "复核完成"}` : "✗ 复核未通过或调用失败"}
                  </span>
                  {parsedReview.confidenceText ? (
                    <span className="ml-auto rounded-full bg-violet-100 px-2.5 py-0.5 text-[10px] font-extrabold text-violet-700">
                      置信度 {parsedReview.confidenceText}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-violet-900/80">{parsedReview.explanation}</p>
                {parsedReview.action ? (
                  <p className="mt-2 text-[12px] font-bold leading-relaxed text-violet-700">建议：{parsedReview.action}</p>
                ) : null}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-3 text-[12px] leading-relaxed text-muted-foreground">
                最新算法事件暂无大模型复核记录——复核在事件生成后异步回写，或视觉大模型未启用。
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* 来源设备 */}
      {sourceDevices.length > 0 ? (
        <div>
          <SectionTitle icon={<Video className="h-3.5 w-3.5" />} tone="bg-secondary text-muted-foreground">
            来源设备
          </SectionTitle>
          <div className="mt-3 space-y-2">
            {sourceDevices.map((device) => (
              <div key={device.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-foreground">{device.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {device.location} · {device.type}
                  </p>
                </div>
                <Tag className={deviceStatusChip(device.status)}>{deviceStatusLabel(device.status)}</Tag>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ---------------- 小组件 ---------------- */
function SectionTitle({
  icon,
  tone,
  extra,
  children
}: {
  icon: React.ReactNode;
  tone: string;
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <h4 className="flex items-center gap-2 text-[12.5px] font-extrabold text-foreground">
      <span className={cn("grid h-6 w-6 place-items-center rounded-lg", tone)}>{icon}</span>
      {children}
      {extra}
    </h4>
  );
}

function EvidenceBox({
  label,
  value,
  full,
  danger,
  highlight
}: {
  label: string;
  value: string;
  full?: boolean;
  danger?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-secondary/50 px-3.5 py-3", full && "col-span-2")}>
      <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1.5 text-[12.5px] font-bold leading-relaxed text-foreground",
          danger && "text-[var(--sev-l4-text)]",
          highlight && "text-[var(--sev-l4-text)]"
        )}
      >
        {value}
      </p>
    </div>
  );
}
