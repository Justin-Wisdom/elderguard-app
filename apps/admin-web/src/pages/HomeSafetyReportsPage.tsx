import { FormEvent, useEffect, useState } from "react";
import { FileText, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { generateHomeSafetyReport, loadElders, loadHomeSafetyReports } from "../services/backendApi";
import type { ElderProfile, HomeSafetyReport } from "../types/admin";
import { Button, Card, SectionHeader, Tag, cn, severityChipClass } from "../components/ui";

function localDateTime(date: Date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function displayDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("zh-CN", { hour12: false });
}

function riskLabel(type: string) {
  if (type === "fall") return "跌倒";
  if (type === "psychology") return "心理";
  return "诈骗";
}

export function HomeSafetyReportsPage() {
  const [elders, setElders] = useState<ElderProfile[]>([]);
  const [reports, setReports] = useState<HomeSafetyReport[]>([]);
  const [elderId, setElderId] = useState("");
  const [periodEnd, setPeriodEnd] = useState(localDateTime(new Date()));
  const [periodStart, setPeriodStart] = useState(localDateTime(new Date(Date.now() - 7 * 24 * 3600 * 1000)));
  const [retentionHours, setRetentionHours] = useState("168");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = async (selectedElderId = elderId) => {
    setLoading(true);
    try {
      const [nextElders, nextReports] = await Promise.all([
        loadElders(),
        loadHomeSafetyReports(selectedElderId || undefined)
      ]);
      setElders(nextElders);
      setReports(nextReports);
      if (!elderId && nextElders[0]) setElderId(nextElders[0].id);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "报告数据加载失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!elderId) return setError("请先选择老人");
    setGenerating(true);
    setError(null);
    try {
      const report = await generateHomeSafetyReport({
        elderId,
        periodStart: new Date(periodStart).toISOString(),
        periodEnd: new Date(periodEnd).toISOString(),
        retentionHours: Number(retentionHours)
      });
      setReports((current) => [report, ...current.filter((item) => item.id !== report.id)]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Qwen 报告生成失败");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card>
        <SectionHeader title="生成居家安全报告" action={<Sparkles className="h-5 w-5 text-primary" />} />
        <p className="mb-5 text-[13px] leading-relaxed text-muted-foreground">从数据库读取选定时间内的跌倒、心理、诈骗数据，由 Qwen 生成综合评估。原始隐私内容不会写入报告提示词。</p>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-5 md:items-end">
          <label className="grid gap-1.5 text-[12px] font-semibold text-muted-foreground">老人<select className="h-10 rounded-xl border border-border bg-card px-3 text-foreground" value={elderId} onChange={(event) => { setElderId(event.target.value); void refresh(event.target.value); }}><option value="">选择老人</option>{elders.map((elder) => <option key={elder.id} value={elder.id}>{elder.name}</option>)}</select></label>
          <label className="grid gap-1.5 text-[12px] font-semibold text-muted-foreground">开始时间<input className="h-10 rounded-xl border border-border bg-card px-3 text-foreground" type="datetime-local" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></label>
          <label className="grid gap-1.5 text-[12px] font-semibold text-muted-foreground">结束时间<input className="h-10 rounded-xl border border-border bg-card px-3 text-foreground" type="datetime-local" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></label>
          <label className="grid gap-1.5 text-[12px] font-semibold text-muted-foreground">报告保留<select className="h-10 rounded-xl border border-border bg-card px-3 text-foreground" value={retentionHours} onChange={(event) => setRetentionHours(event.target.value)}><option value="24">24 小时</option><option value="168">7 天</option><option value="720">30 天</option></select></label>
          <Button type="submit" disabled={generating || loading} className="h-10">{generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}生成报告</Button>
        </form>
        {error ? <p className="mt-4 rounded-xl bg-destructive/10 px-3 py-2 text-[12px] text-destructive">{error}</p> : null}
      </Card>
      <Card>
        <SectionHeader title="报告历史" action={<Button variant="outline" onClick={() => void refresh()} disabled={loading}><RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />刷新</Button>} />
        {loading ? <p className="text-sm text-muted-foreground">正在读取报告...</p> : reports.length === 0 ? <p className="text-sm text-muted-foreground">当前没有仍在保留期内的报告。</p> : <div className="space-y-4">{reports.map((report) => <ReportCard key={report.id} report={report} />)}</div>}
      </Card>
    </div>
  );
}

function ReportCard({ report }: { report: HomeSafetyReport }) {
  return <article className="rounded-2xl border border-border bg-secondary/25 p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="mb-1 flex items-center gap-2"><Tag className={severityChipClass(report.overallLevel)}>{report.overallLevel} · {report.overallScore}分</Tag><span className="text-[12px] text-muted-foreground">{report.elderName}</span></div><h3 className="text-[16px] font-bold text-foreground">居家安全综合报告</h3><p className="mt-1 text-[11px] text-muted-foreground">评估：{displayDate(report.periodStart)} 至 {displayDate(report.periodEnd)} · 生成于 {displayDate(report.generatedAt)}</p></div><span className="text-[11px] text-muted-foreground">保留至 {displayDate(report.expiresAt)}</span></div>
    <p className="mt-4 text-[13px] leading-relaxed text-foreground">{report.executiveSummary}</p>
    <div className="mt-4 grid gap-3 md:grid-cols-3">{report.sections.map((section) => <div key={section.type} className="rounded-xl border border-border bg-card p-3"><div className="flex items-center justify-between"><strong className="text-[13px]">{riskLabel(section.type)}</strong><Tag className={severityChipClass(section.level)}>{section.level} · {section.score}</Tag></div><p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{section.assessment}</p><p className="mt-2 text-[12px] leading-relaxed">记录 {section.eventCount} 条</p></div>)}</div>
    {report.recommendations.length > 0 ? <div className="mt-4 rounded-xl bg-primary-soft p-3"><strong className="text-[12px]">综合建议</strong><ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-muted-foreground">{report.recommendations.map((item, index) => <li key={`${report.id}-recommendation-${index}`}>{item}</li>)}</ul></div> : null}
    <p className="mt-3 text-[11px] text-muted-foreground">模型：{report.model.name}</p>
  </article>;
}
