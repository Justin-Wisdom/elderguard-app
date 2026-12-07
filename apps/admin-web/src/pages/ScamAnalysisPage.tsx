import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  FileSearch,
  Loader2,
  RefreshCw,
  ShieldCheck
} from "lucide-react";
import {
  loadElders,
  loadScamFeed
} from "../services/backendApi";
import type { ElderProfile, ScamAnalysisSummary, ScamFeedData } from "../types/admin";
import { Tag, cn } from "../components/ui";
import { VizDistBar, VizSeverityBars } from "../components/VizCard";
import { DetailChip, DetailPanel, DetailSection } from "../components/DetailPanel";

function channelLabel(channel: string) {
  switch (channel) {
    case "sms":
      return "短信";
    case "call":
      return "通话转写";
    case "chat":
      return "聊天记录";
    default:
      return "其他";
  }
}

function SectionCard({
  title,
  action,
  children
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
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

function FilterChip({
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
        "flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-bold transition-all",
        active
          ? "bg-gradient-to-r from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)]"
          : "border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary"
      )}
    >
      {children}
    </button>
  );
}

export function ScamAnalysisPage() {
  const [data, setData] = useState<ScamFeedData | null>(null);
  const [elders, setElders] = useState<ElderProfile[]>([]);
  const [recordFilter, setRecordFilter] = useState("all");
  const [updatedAt, setUpdatedAt] = useState("--");

  const refresh = async () => {
    const [feed, elderItems] = await Promise.all([loadScamFeed(), loadElders()]);
    setData(feed);
    setElders(elderItems);
    setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
  };

  useEffect(() => {
    let active = true;

    const safeRefresh = async () => {
      try {
        const [feed, elderItems] = await Promise.all([loadScamFeed(), loadElders()]);
        if (!active) return;
        setData(feed);
        setElders(elderItems);
        setUpdatedAt(new Date().toLocaleTimeString("zh-CN", { hour12: false }));
      } catch (error) {
        console.error("Failed to load scam feed", error);
      }
    };

    safeRefresh();
    const timer = window.setInterval(safeRefresh, 10000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const visibleAnalyses = useMemo(() => {
    const analyses = data?.analyses ?? [];
    if (recordFilter === "all") return analyses;
    const elder = elders.find((item) => item.id === recordFilter);
    return analyses.filter((item) => item.elderName === elder?.name);
  }, [data, elders, recordFilter]);

  const highRiskAnalyses = useMemo(() => {
    return data?.analyses.filter((item) => item.level === "L3" || item.level === "L4").length ?? 0;
  }, [data]);

  const tacticDistribution = useMemo(() => {
    const source = visibleAnalyses;
    const total = source.length;
    const counts = new Map<string, number>();
    source.forEach((item) => {
      counts.set(item.scamType, (counts.get(item.scamType) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count, percent: total > 0 ? Math.round((count / total) * 100) : 0 }))
      .sort((left, right) => right.count - left.count);
  }, [visibleAnalyses]);

  const topTactic = tacticDistribution[0];

  const scamTypeSegments = useMemo(() => {
    const palette = ["var(--sev-l4)", "var(--sev-l3)", "var(--sev-l2)", "var(--primary)", "var(--sev-l1)", "var(--muted-foreground)"];
    return tacticDistribution.slice(0, 5).map((item, index) => ({
      label: item.name,
      value: item.count,
      color: palette[index % palette.length]
    }));
  }, [tacticDistribution]);

  if (!data) {
    return (
      <div className="grid place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-20 text-center shadow-[var(--shadow-card)]">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          正在加载老人端反诈核验记录...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title="反诈风险监测"
        action={
          <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <RefreshCw className="h-3.5 w-3.5 text-primary" />
            最近刷新 {updatedAt}
          </span>
        }
      >
        <div className="flex flex-wrap items-stretch gap-x-10 gap-y-5">
          {/* 高风险内容 */}
          <div className="flex items-center gap-3.5">
            <div>
              <p className="text-[11px] font-bold text-muted-foreground">高风险内容</p>
              <p className={cn("tnum mt-1 text-[26px] font-extrabold leading-none", highRiskAnalyses > 0 ? "text-[var(--sev-l4-text)]" : "text-foreground")}>
                {highRiskAnalyses} <em className="text-[11px] font-semibold not-italic text-muted-foreground">条</em>
              </p>
              <p className="mt-1 text-[10px] font-semibold text-muted-foreground">L3 / L4 建议电话核实</p>
            </div>
            <VizSeverityBars
              counts={{
                L4: data.analyses.filter((i) => i.level === "L4").length,
                L3: data.analyses.filter((i) => i.level === "L3").length,
                L2: data.analyses.filter((i) => i.level === "L2").length,
                L1: data.analyses.filter((i) => i.level === "L1").length
              }}
              height={30}
            />
          </div>
          {/* 诈骗类型分布 */}
          <div className="min-w-[280px] flex-1">
            <p className="text-[11px] font-bold text-muted-foreground">诈骗类型分布</p>
            <div className="mt-2.5">
              <VizDistBar
                segments={scamTypeSegments}
                topHint={topTactic ? (
                  <span className="text-muted-foreground">当前「<b className="text-[var(--sev-l4-text)]">{topTactic.name}</b>」最高发，建议加强宣教</span>
                ) : undefined}
              />
            </div>
          </div>
          {/* 正式预警 */}
          <div>
            <p className="text-[11px] font-bold text-muted-foreground">正式预警</p>
            <p className={cn("tnum mt-1 text-[26px] font-extrabold leading-none", data.stats.alertLinked > 0 ? "text-[var(--sev-l3-text)]" : "text-foreground")}>
              {data.stats.alertLinked} <em className="text-[11px] font-semibold not-italic text-muted-foreground">条</em>
            </p>
            <p className="mt-1 text-[10px] font-semibold text-muted-foreground">已生成 alertId 进入闭环</p>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="反诈核验台账"
        action={
          <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            {visibleAnalyses.length} 条
          </span>
        }
      >
        <div className="mb-4 flex flex-wrap gap-2">
          <FilterChip active={recordFilter === "all"} onClick={() => setRecordFilter("all")}>
            全部老人
          </FilterChip>
          {elders.map((elder) => (
            <FilterChip
              key={elder.id}
              active={recordFilter === elder.id}
              onClick={() => setRecordFilter(elder.id)}
            >
              {elder.name}
            </FilterChip>
          ))}
        </div>

        {visibleAnalyses.length === 0 ? (
          <div className="grid min-h-[300px] place-items-center rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
            <div>
              <FileSearch className="mx-auto h-9 w-9 text-muted-foreground" />
              <p className="mt-4 text-sm font-extrabold text-foreground">暂无反诈核验记录</p>
            </div>
          </div>
        ) : (
          <div className="max-h-[560px] overflow-y-auto rounded-2xl border border-border bg-card [scrollbar-color:rgba(15,23,42,0.28)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-2">
            {visibleAnalyses.map((item) => (
              <ScamRecordCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}

function ScamRecordCard({ item }: { item: ScamAnalysisSummary }) {
  const [open, setOpen] = useState(false);
  const levelTone =
    item.level === "L4" ? "text-[var(--sev-l4-text)]" : item.level === "L3" ? "text-[var(--sev-l3-text)]" : item.level === "L2" ? "text-[var(--sev-l2-text)]" : "text-primary";
  return (
    <>
      <div className="group flex items-start gap-4 border-b border-secondary px-4 py-3.5 transition-colors last:border-none hover:bg-secondary/50">
        <div className={cn("w-12 shrink-0 text-center", levelTone)}>
          <p className="tnum text-[21px] font-extrabold leading-none">{item.score}</p>
          <p className="mt-0.5 text-[9px] font-extrabold">{item.level}</p>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[13.5px] font-extrabold text-foreground">{item.scamType}</span>
            <span className="text-[11px] font-semibold text-muted-foreground">{channelLabel(item.channel)} · {item.elderName}</span>
          </div>
          <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-foreground/80">
            {item.explanation}
            {item.alertId ? <span className="ml-1 font-bold text-[var(--sev-l4-text)]">⚠ 已升级预警</span> : null}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className="text-[10.5px] text-muted-foreground">{item.createdAt}</span>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid h-7 w-7 place-items-center rounded-lg border border-border bg-card text-muted-foreground transition-all hover:border-primary hover:text-primary"
            title="查看详情"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <DetailPanel
        open={open}
        onClose={() => setOpen(false)}
        title={item.scamType}
        badge={
          <>
            <DetailChip tone={item.level === "L4" ? "l4" : item.level === "L3" ? "l3" : "muted"}>{item.level} · {item.score} 分</DetailChip>
            <DetailChip tone="primary">{channelLabel(item.channel)}</DetailChip>
            <DetailChip tone="muted">{item.usedFallback ? "规则兜底" : item.modelName}</DetailChip>
            {item.senderNumberMasked ? <DetailChip tone="muted">{item.senderNumberMasked}</DetailChip> : null}
          </>
        }
      >
        {item.contentDigest ? (
          <DetailSection label="可疑内容">
            <p className="rounded-r-xl border-l-[3px] border-[var(--sev-l3)] bg-secondary/50 px-4 py-3">{item.contentDigest}</p>
          </DetailSection>
        ) : null}
        <DetailSection label="判定解释">{item.explanation}</DetailSection>
        {item.tactics.length > 0 ? (
          <DetailSection label="命中话术信号">
            <div className="flex flex-wrap gap-1.5">
              {item.tactics.map((tactic) => <DetailChip key={tactic} tone="l3">{tactic}</DetailChip>)}
            </div>
          </DetailSection>
        ) : null}
        <DetailSection label="给老人的提醒">{item.elderAdvice}</DetailSection>
        <DetailSection label="给家属的建议">{item.familyAdvice}</DetailSection>
        <DetailSection label="预警联动">
          {item.alertId ? (
            <DetailChip tone="l4">已升级预警 {item.alertId}</DetailChip>
          ) : (
            <span className="text-muted-foreground">未达预警阈值，仅保留分析记录</span>
          )}
        </DetailSection>
        <p className="mt-2 border-t border-secondary pt-3 text-[10.5px] text-muted-foreground">{item.elderName} · {item.createdAt}</p>
      </DetailPanel>
    </>
  );
}
