import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Radio,
  Sparkles,
  VideoOff
} from "lucide-react";
import { loadAdminAlerts, loadFallOverview, loadWt901Overview, streamUrlWithToken } from "../services/backendApi";
import { parseFallModelReview } from "../services/fallReview";
import type { AlertSummary, FallMonitorEventSummary, FallMonitorOverview, Wt901OverviewData } from "../types/admin";
import { Button, Tag, cn, severityChipClass, severityRailClass } from "../components/ui";
import { VizRing } from "../components/VizCard";

function eventLevelChipClass(level: string) {
  if (level === "FALL" || level === "L4") return severityChipClass("L4");
  if (level === "HIGH" || level === "L3") return severityChipClass("L3");
  return severityChipClass(level);
}

function formatRiskScore(score: number) {
  return Number.isFinite(score) ? score.toFixed(2) : "--";
}

function alertStatusLabel(status: AlertSummary["status"]) {
  if (status === "open") return "待处置";
  if (status === "acked") return "已确认";
  return "已关闭";
}

function alertStatusClass(status: AlertSummary["status"]) {
  if (status === "open") return "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]";
  if (status === "acked") return "bg-primary/10 text-primary";
  return "bg-secondary text-secondary-foreground";
}

function sourceDeviceText(alert: AlertSummary) {
  if (alert.sourceDevices?.length) {
    return alert.sourceDevices.map((device) => `${device.name} / ${device.location}`).join("、");
  }
  if (alert.sourceDeviceIds.length) {
    return alert.sourceDeviceIds.join("、");
  }
  return "暂无来源设备";
}

function formatPercent(value: number | null | undefined) {
  if (!Number.isFinite(Number(value))) {
    return "--";
  }
  return `${Math.round(Number(value) * 100)}%`;
}

function wt901StageLabel(stage: "sit" | "walk" | "turn_or_trial" | "unknown") {
  switch (stage) {
    case "sit":
      return "坐下/低风险";
    case "walk":
      return "行走/中风险";
    case "turn_or_trial":
      return "转身/TUG 高风险阶段";
    default:
      return "未知";
  }
}

function SectionCard({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
          <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Wt901ModelSection({ overview }: { overview: Wt901OverviewData }) {
  const latest = overview.latest;
  const model = latest?.analysis.model;
  const connection = overview.connections[0];
  const online = connection?.status === "streaming" || connection?.status === "connected";

  return (
    <SectionCard
      title="WT901 IMU 跌倒前置分析"
      action={
        <Tag className={online ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"}>
          <Radio className="h-3.5 w-3.5" />
          {online ? "实时接入" : "等待上传"}
        </Tag>
      }
    >
      {!latest ? (
        <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
          <Radio className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-semibold text-foreground">暂无 WT901 实时数据</p>
          <p className="max-w-xl text-[12px] leading-relaxed text-muted-foreground">
            老人端连接 WT901 并上传第一帧数据后，这里会显示原始窗口、规则评分、TUG 模型证据和正式风险分层。
          </p>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-bold text-muted-foreground">融合风险分</p>
              <p className="mt-2 text-3xl font-extrabold text-foreground">{latest.riskScore}</p>
              <Tag className={severityChipClass(latest.riskLevel)}>{latest.riskLevel}</Tag>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-bold text-muted-foreground">TUG 模型分</p>
              <p className="mt-2 text-3xl font-extrabold text-foreground">{model?.score ?? "--"}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">{model?.available ? model.level : "规则兜底"}</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-bold text-muted-foreground">模型阶段</p>
              <p className="mt-2 text-[15px] font-extrabold text-foreground">
                {wt901StageLabel(model?.stagePrediction ?? "unknown")}
              </p>
              <p className="mt-1 text-[12px] text-muted-foreground">置信度 {formatPercent(model?.confidence)}</p>
            </div>
            <div className="rounded-2xl border border-border bg-secondary/40 p-4">
              <p className="text-[11px] font-bold text-muted-foreground">窗口样本</p>
              <p className="mt-2 text-3xl font-extrabold text-foreground">{latest.analysis.window.sampleCount}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">{latest.analysis.window.windowMs} ms</p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-secondary/30 p-4">
            <p className="text-[13px] font-extrabold text-foreground">三层分析结果</p>
            <div className="mt-3 grid gap-2 text-[12px] leading-relaxed text-muted-foreground">
              <p>原始数据：加速度峰值 {latest.analysis.window.accelerationMagnitude.peak.toFixed(2)}g，角速度峰值 {latest.analysis.window.angularVelocityMagnitude.peak.toFixed(1)}°/s。</p>
              <p>疑似异常：基线偏离 {latest.analysis.baseline.deviationScore}%，突变 {latest.analysis.window.spikeCount} 次，静止 {latest.analysis.window.stillnessSeconds.toFixed(1)} 秒。</p>
              <p>正式事件：{latest.riskSummary}</p>
              <p>模型证据：{model?.summary ?? "模型未参与本次评分。"}</p>
            </div>
          </div>

          <div className="xl:col-span-2">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[13px] font-extrabold text-foreground">最近 WT901 样本</p>
              <p className="text-[12px] text-muted-foreground">{connection?.deviceName ?? latest.deviceName} · {connection?.status ?? "unknown"}</p>
            </div>
            <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
              {overview.history.slice(0, 4).map((item) => (
                <div key={item.id} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between gap-2">
                    <Tag className={severityChipClass(item.riskLevel)}>{item.riskLevel}</Tag>
                    <span className="text-[11px] text-muted-foreground">{new Date(item.receivedAt).toLocaleTimeString("zh-CN", { hour12: false })}</span>
                  </div>
                  <p className="mt-2 text-[12px] font-bold text-foreground">分数 {item.riskScore}</p>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{item.riskSummary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </SectionCard>
  );
}

export function FallAnalysisPage({ onOpenEventReport }: { onOpenEventReport: (event: FallMonitorEventSummary) => void }) {
  const [fallOverview, setFallOverview] = useState<FallMonitorOverview | null>(null);
  const [wt901Overview, setWt901Overview] = useState<Wt901OverviewData>({
    latest: null,
    history: [],
    connections: []
  });
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);

  useEffect(() => {
    let active = true;

    const refresh = async () => {
      const [fallResult, wt901Result, alertResult] = await Promise.all([
        loadFallOverview(),
        loadWt901Overview(),
        loadAdminAlerts()
      ]);
      if (!active) {
        return;
      }

      setFallOverview(fallResult);
      setWt901Overview(wt901Result);
      setAlerts(alertResult.alerts.filter((item) => item.type === "fall"));
    };

    refresh().catch((error) => console.error("Failed to load fall analysis", error));
    const timer = window.setInterval(() => {
      refresh().catch((error) => console.error("Failed to refresh fall analysis", error));
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const latestRisk = fallOverview?.status.latestRisk;
  const latestEvent = fallOverview?.status.latestEvent ?? null;
  const serviceRunning = fallOverview?.status.running === true;
  const events = fallOverview?.events ?? [];
  const openAlerts = alerts.filter((item) => item.status === "open");

  const stats = useMemo(
    () => ({
      alertCount: alerts.length,
      l4Count: alerts.filter((item) => item.level === "L4").length,
      openCount: openAlerts.length,
      ackedCount: alerts.filter((item) => item.status === "acked").length,
      eventCount: events.length
    }),
    [alerts, events.length, openAlerts.length]
  );

  const riskReasonText = latestRisk?.reasons.length
    ? latestRisk.reasons.join("、")
    : serviceRunning
      ? "算法暂未返回触发原因，继续等待下一帧推理结果。"
      : "Python fall 服务未运行，当前只展示平台已保存的正式预警。";

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <SectionCard
          title="跌倒分析画面"
          action={
            <span className="flex items-center gap-3">
              {/* 实时风险 */}
              <span className="flex items-center gap-2">
                <VizRing
                  value={Math.round((latestRisk?.score ?? 0) * 100)}
                  max={100}
                  size={40}
                  tone={(latestRisk?.score ?? 0) >= 0.75 ? "l4" : (latestRisk?.score ?? 0) >= 0.45 ? "l3" : "primary"}
                />
                <span className="flex flex-col leading-tight">
                  <span className="text-[9px] font-semibold text-muted-foreground">实时风险</span>
                  <span className={cn(
                    "tnum text-[15px] font-extrabold",
                    (latestRisk?.score ?? 0) >= 0.75 ? "text-[var(--sev-l4-text)]" : (latestRisk?.score ?? 0) >= 0.45 ? "text-[var(--sev-l3-text)]" : "text-foreground"
                  )}>
                    {formatRiskScore(latestRisk?.score ?? 0)}
                  </span>
                </span>
              </span>
              {/* 是否接入 */}
              <Tag
                className={cn(
                  "flex items-center gap-1.5",
                  serviceRunning ? "bg-primary/10 text-primary" : "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]"
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", serviceRunning ? "animate-pulse bg-primary" : "bg-[var(--sev-l3)]")} />
                {serviceRunning ? "已接入 · 监测中" : "未接入"}
              </Tag>
            </span>
          }
        >
          <div className="mb-4 rounded-xl border border-border bg-secondary/40 px-4 py-3">
            <p className="text-[13px] font-bold text-foreground">实时算法标注 MJPEG 画面</p>
            <p className="mt-1 break-all text-[12px] leading-relaxed text-muted-foreground">
              {fallOverview?.streamUrl ?? "等待后端返回 streamUrl"}
            </p>
          </div>

          {serviceRunning && fallOverview?.streamUrl ? (
            <div className="flex flex-col gap-3">
              <div className="min-h-[300px] overflow-hidden rounded-xl border border-border bg-[#102a43]">
                <img
                  className="block h-full min-h-[300px] w-full object-cover"
                  src={streamUrlWithToken(fallOverview.streamUrl)}
                  alt="跌倒分析实时画面"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Tag className="justify-center bg-secondary text-secondary-foreground">
                  读取 {fallOverview.status.framesSeen} 帧
                </Tag>
                <Tag className="justify-center bg-secondary text-secondary-foreground">
                  推理 {fallOverview.status.framesInferred} 帧
                </Tag>
                <Tag className="justify-center bg-secondary text-secondary-foreground">
                  风险 {formatRiskScore(latestRisk?.score ?? 0)}
                </Tag>
              </div>
            </div>
          ) : (
            <div className="grid min-h-[300px] place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
              <div>
                <VideoOff className="mx-auto h-9 w-9 text-muted-foreground" />
                <p className="mt-4 text-base font-semibold text-foreground">Python fall 服务未启动</p>
                {fallOverview?.dashboardUrl ? (
                  <a href={fallOverview.dashboardUrl} target="_blank" rel="noreferrer">
                    <Button variant="outline" className="mt-4">
                      <ExternalLink className="h-3.5 w-3.5" />
                      打开 fall 服务页面
                    </Button>
                  </a>
                ) : null}
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="算法事件记录"
          action={<Tag className="bg-primary/10 text-primary">{events.length} 条事件</Tag>}
        >
          <div className="mb-4 rounded-xl border border-border bg-secondary/40 px-4 py-3">
            <p className="text-[13px] font-bold text-foreground">最新算法判断</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{riskReasonText}</p>
          </div>
          {events.length === 0 ? (
            <div className="grid min-h-[300px] place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
              <div>
                <CheckCircle2 className="mx-auto h-9 w-9 text-muted-foreground" />
                <p className="mt-4 text-base font-semibold text-foreground">暂无算法事件</p>
              </div>
            </div>
          ) : (
            <div className="max-h-[330px] space-y-2.5 overflow-y-auto pr-1">
              {events.map((event) => (
                <FallEventRow key={event.id || `${event.createdAt}-${event.label}`} event={event} onOpenReport={onOpenEventReport} />
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <Wt901ModelSection overview={wt901Overview} />

      <SectionCard title="正式跌倒预警台账" action={<Tag className="bg-primary/10 text-primary">{stats.alertCount} 条</Tag>}>
        {alerts.length === 0 ? (
          <div className="grid place-items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center shadow-[var(--shadow-card)]">
            <CheckCircle2 className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold text-foreground">暂无正式跌倒预警</p>
          </div>
        ) : (
          <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {alerts.map((alert) => (
              <FallAlertRow key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function FallEventRow({ event, onOpenReport }: { event: FallMonitorEventSummary; onOpenReport: (event: FallMonitorEventSummary) => void }) {
  const review = parseFallModelReview(event.largeModelReview);
  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-secondary/40 px-4 py-3 transition-all duration-300 hover:bg-secondary/70">
      <span className={cn("absolute inset-y-0 left-0 w-1", event.level === "FALL" ? "bg-[var(--sev-l4)]" : "bg-primary")} />
      <div className="flex flex-wrap items-start justify-between gap-3 pl-1">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Tag className={eventLevelChipClass(event.level)}>{event.level || "EVENT"}</Tag>
            <p className="text-[14px] font-bold text-foreground">
              {event.label || "算法事件"}
            </p>
          </div>
          <div className="mt-2 flex items-center gap-1 text-[12px] text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" />
            {event.createdAt || "时间未知"}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {event.reasons.length ? (
              event.reasons.map((reason) => (
                <Tag key={reason} className="bg-secondary text-secondary-foreground">
                  {reason}
                </Tag>
              ))
            ) : (
              <Tag className="bg-secondary text-secondary-foreground">暂无触发原因</Tag>
            )}
          </div>
          {review ? (
            <div className="mt-2.5 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-violet-700">
                <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-violet-600 to-purple-500 px-2 py-0.5 text-[9px] font-extrabold text-white">
                  <Sparkles className="h-2.5 w-2.5" />
                  大模型复核
                </span>
                {review.category ? <span>· {review.category}</span> : null}
                {review.confidenceText ? <span>（置信度 {review.confidenceText}）</span> : null}
              </p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-foreground/85" title={review.explanation}>
                {review.explanation}
              </p>
              {review.action ? (
                <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-violet-700">
                  建议：{review.action}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-2.5 rounded-lg border border-dashed border-border bg-secondary/30 px-3.5 py-2">
              <p className="text-[11px] font-semibold text-muted-foreground">
                复核未触发 · 该事件低于 VLM 复核阈值，仅记录不入复核队列
              </p>
            </div>
          )}
        </div>
        <Button variant="outline" className="h-8 text-[12px]" onClick={() => onOpenReport(event)}>
          查看报告
        </Button>
      </div>
    </div>
  );
}

function FallAlertRow({ alert }: { alert: AlertSummary }) {
  const isL4 = alert.level === "L4";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]",
        isL4 && "border-[var(--sev-l4)]/25"
      )}
    >
      <span className={cn("absolute inset-y-0 left-0 w-1.5", severityRailClass(alert.level))} />
      <div className="grid gap-2 pl-2">
        <div className="grid items-start gap-2 xl:grid-cols-[0.58fr_3fr]">
          <div className="min-w-0 rounded-xl bg-secondary/35 px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Tag className={severityChipClass(alert.level)}>
                {alert.level === "L4" ? "L4 紧急" : alert.level}
              </Tag>
              <Tag className={alertStatusClass(alert.status)}>{alertStatusLabel(alert.status)}</Tag>
            </div>
            <p className="mt-3 text-[20px] font-extrabold leading-none text-foreground">{alert.elder}</p>
            <div className="mt-2 rounded-lg bg-background/70 px-3 py-1.5">
              <p className="text-[11px] font-bold text-muted-foreground">发生时间</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">{alert.time}</p>
            </div>
          </div>

          <div className="grid min-w-0 gap-2 self-center md:grid-cols-3 xl:translate-y-2">
            <div
              className={cn(
                "grid h-full place-items-center rounded-xl border border-border bg-background/75 px-4 py-3 text-center",
                isL4 && "border-[var(--sev-l4)]/15 bg-[var(--sev-l4-bg)]/25"
              )}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-muted-foreground">事件事实</p>
                <p className="mt-1 line-clamp-2 text-[13px] font-bold leading-relaxed text-foreground" title={alert.title || alert.summary}>
                  {alert.title || alert.summary}
                </p>
              </div>
            </div>
            <div className="grid h-full place-items-center rounded-xl border border-border bg-background/75 px-4 py-3 text-center">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-muted-foreground">来源设备</p>
                <p className="mt-1 line-clamp-2 text-[13px] font-bold leading-relaxed text-foreground" title={sourceDeviceText(alert)}>
                  {sourceDeviceText(alert)}
                </p>
              </div>
            </div>
            <div className="grid h-full place-items-center rounded-xl border border-border bg-background/75 px-4 py-3 text-center">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-muted-foreground">确认记录</p>
                {alert.ackAt ? (
                  <p className="mt-1 line-clamp-2 text-[13px] font-bold leading-relaxed text-foreground" title={`${alert.ackByUserId ?? "未知用户"} · ${alert.ackAt}`}>
                    <span className="font-bold">{alert.ackByUserId ?? "未知用户"}</span>
                    <span className="mx-1 text-muted-foreground">·</span>
                    {alert.ackAt}
                  </p>
                ) : (
                  <p className="mt-1 text-[13px] font-bold text-[var(--sev-l4-text)]">
                    尚未确认
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div
          className={cn(
            "rounded-xl border border-border bg-primary/5 px-4 py-2",
            isL4 && "border-[var(--sev-l4)]/20 bg-[var(--sev-l4-bg)]/35"
          )}
        >
          <p className="text-[11px] font-bold text-muted-foreground">建议处置</p>
          <p className="mt-1 text-[13px] font-bold leading-relaxed text-foreground">{alert.action}</p>
        </div>
      </div>
    </div>
  );
}
