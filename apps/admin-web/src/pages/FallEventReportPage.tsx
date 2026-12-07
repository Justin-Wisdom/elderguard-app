import { useState } from "react";
import { Activity, ArrowLeft, ChartNoAxesCombined, CircleAlert, EyeOff, Film, Gauge, ShieldCheck, Sparkles } from "lucide-react";
import type { FallMonitorEventSummary, FallMultimodalReport } from "../types/admin";
import { Button, Card, Tag, cn, severityChipClass } from "../components/ui";
import { generateFallReport } from "../services/backendApi";

const metricDefinitions: Array<{ key: string; label: string; unit: string; precision: number; note: string }> = [
  { key: "body_angle", label: "躯干倾角", unit: "°", precision: 1, note: "躯干相对常态的倾斜程度" },
  { key: "height_ratio", label: "人体高度比", unit: "", precision: 2, note: "当前人体垂直高度与基线的比值" },
  { key: "hip_drop_velocity", label: "髋部下沉速度", unit: "", precision: 2, note: "骨盆关键点的瞬时下沉变化" },
  { key: "sway", label: "姿态波动", unit: "", precision: 2, note: "短时姿态轨迹的波动强度" },
  { key: "model_score", label: "模型风险证据", unit: "", precision: 2, note: "时序姿态模型输出的风险证据" }
];

function formatEventTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value || "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

function riskConclusion(event: FallMonitorEventSummary) {
  if (event.level === "L4") return "检测到跌倒确认信号，建议立即通过电话或紧急联络方式核实老人状态。";
  if (event.level === "L3") return "检测到明显高风险动作模式，建议尽快查看证据并关注后续静止状态。";
  if (event.level === "L2") return "检测到需要关注的姿态异常，本次作为中风险算法事件留存。";
  return "检测到轻度姿态偏离，当前未达到正式预警升级条件。";
}

function riskRail(level: string) {
  if (level === "L4") return "bg-[var(--sev-l4)]";
  if (level === "L3") return "bg-[var(--sev-l3)]";
  if (level === "L2") return "bg-[var(--sev-l2)]";
  return "bg-[var(--sev-l1)]";
}

export function FallEventReportPage({ event, onBack }: { event: FallMonitorEventSummary; onBack: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [report, setReport] = useState<FallMultimodalReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const metrics = metricDefinitions.filter((definition) => Number.isFinite(event.metrics?.[definition.key]));
  const hasClip = Boolean(event.clip && event.clipStatus === "ready" && !videoFailed);
  const alignment = report?.imuAlignment ?? event.imuAlignment ?? null;

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="outline" className="h-9 w-9 shrink-0 px-0" aria-label="返回跌倒分析" title="返回跌倒分析" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-foreground">算法事件报告</h2>
              <Tag className={severityChipClass(event.level)}>{event.level} · {event.label || "算法事件"}</Tag>
            </div>
            <p className="mt-1 text-[13px] text-muted-foreground">事件编号 {event.id || "--"} · {formatEventTime(event.createdAt)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Tag className="bg-primary/10 text-primary"><ShieldCheck className="h-3.5 w-3.5" />脱敏证据报告</Tag>
          <Button disabled={reportLoading} onClick={() => { setReportLoading(true); setReportError(""); void generateFallReport(event.id).then(setReport).catch((error) => setReportError(error instanceof Error ? error.message : "报告生成失败")).finally(() => setReportLoading(false)); }}>
            <Sparkles className="h-4 w-4" />{reportLoading ? "分析中..." : "生成多模态报告"}
          </Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.18fr)_minmax(340px,0.82fr)]">
        <Card padding="flush" className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <p className="text-[15px] font-extrabold text-foreground">骨架证据帧</p>
              <p className="mt-1 text-[12px] text-muted-foreground">仅保留人体骨架与风险叠加信息，未展示原始室内画面。</p>
            </div>
            <EyeOff className="h-5 w-5 shrink-0 text-primary" />
          </div>
          <div className="aspect-video bg-[#071827] p-3">
            {event.snapshot && !imageFailed ? (
              <img className="h-full w-full object-contain" src={event.snapshot} alt="跌倒算法脱敏骨架证据" onError={() => setImageFailed(true)} />
            ) : (
              <div className="grid h-full place-items-center border border-dashed border-slate-600 text-center">
                <EyeOff className="h-8 w-8 text-slate-400" />
                <p className="text-sm font-semibold text-slate-200">骨架证据暂不可用</p>
              </div>
            )}
          </div>
        </Card>

        <Card className="relative overflow-hidden">
          <span className={cn("absolute inset-y-0 left-0 w-1.5", riskRail(event.level))} />
          <div className="pl-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[13px] font-bold text-muted-foreground">融合风险评分</p>
                <p className="mt-1 text-5xl font-extrabold leading-none text-foreground">{Number.isFinite(event.score) ? event.score?.toFixed(2) : "--"}</p>
              </div>
              <div className="rounded-xl bg-secondary/60 p-2.5 text-primary"><Gauge className="h-5 w-5" /></div>
            </div>
            <div className="mt-5 rounded-xl border border-border bg-secondary/35 p-3.5">
              <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-foreground"><CircleAlert className="h-4 w-4 text-primary" />分析结论</p>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{riskConclusion(event)}</p>
            </div>
            <div className="mt-4">
              <p className="text-[13px] font-extrabold text-foreground">触发依据</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {event.reasons.length ? event.reasons.map((reason) => <Tag key={reason} className="bg-primary/10 text-primary">{reason}</Tag>) : <span className="text-[12px] text-muted-foreground">未返回明确触发原因</span>}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex items-center gap-2">
          <ChartNoAxesCombined className="h-4 w-4 text-primary" />
          <div>
            <p className="text-[15px] font-extrabold text-foreground">姿态分析指标</p>
            <p className="mt-0.5 text-[12px] text-muted-foreground">指标来自事件触发时刻的姿态序列与时序模型输出。</p>
          </div>
        </div>
        {metrics.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {metrics.map((metric) => {
              const value = event.metrics?.[metric.key] ?? 0;
              return (
                <div key={metric.key} className="rounded-xl border border-border bg-secondary/35 p-3.5">
                  <p className="text-[11px] font-bold text-muted-foreground">{metric.label}</p>
                  <p className="mt-2 text-2xl font-extrabold text-foreground">{value.toFixed(metric.precision)}<span className="ml-1 text-xs font-semibold text-muted-foreground">{metric.unit}</span></p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{metric.note}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-secondary/25 px-4 py-7 text-center text-[13px] text-muted-foreground">本次历史事件未保存量化姿态指标。</div>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /><div><p className="text-[15px] font-extrabold text-foreground">WT901 对齐传感器窗口</p><p className="mt-0.5 text-[12px] text-muted-foreground">以视觉事件时刻为 0 秒，展示前 3 秒至后 2 秒的后端统一时间轴。</p></div></div>
          {alignment && <Tag className="bg-primary/10 text-primary">覆盖 {Math.round(alignment.coverageRatio * 100)}% · {alignment.clock === "device-synchronized" ? "设备时钟已校准" : "后端接收时钟"}</Tag>}
        </div>
        {alignment ? <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div className="rounded-xl border border-border bg-secondary/35 p-3"><p className="text-[11px] font-bold text-muted-foreground">有效采样</p><p className="mt-1 text-xl font-extrabold">{alignment.alignedSamples}/{alignment.points.length}</p><p className="mt-1 text-[11px] text-muted-foreground">{alignment.sampleRateHz}Hz 重采样</p></div>
          <div className="rounded-xl border border-border bg-secondary/35 p-3"><p className="text-[11px] font-bold text-muted-foreground">原始样本</p><p className="mt-1 text-xl font-extrabold">{alignment.sourceSamples}</p><p className="mt-1 text-[11px] text-muted-foreground">窗口内真实上传包</p></div>
          <div className="rounded-xl border border-border bg-secondary/35 p-3"><p className="text-[11px] font-bold text-muted-foreground">最大采样间隙</p><p className="mt-1 text-xl font-extrabold">{alignment.maxGapMs ?? "--"}<span className="ml-1 text-xs">ms</span></p><p className="mt-1 text-[11px] text-muted-foreground">缺失不会插值伪造</p></div>
          <div className="rounded-xl border border-border bg-secondary/35 p-3 sm:col-span-2"><p className="text-[11px] font-bold text-muted-foreground">事件附近传感器摘要</p><p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{alignment.points.filter((point) => point.accelerationMagnitude !== null).slice(Math.max(0, Math.floor(alignment.points.length / 2) - 2), Math.floor(alignment.points.length / 2) + 3).map((point) => `${(point.offsetMs / 1000).toFixed(1)}s: 加速度 ${point.accelerationMagnitude?.toFixed(2)}g / 倾角 ${point.tiltDegrees?.toFixed(1)}°`).join("；") || "该时间窗未收到可用 WT901 数据"}</p></div>
        </div> : <div className="mt-4 rounded-xl border border-dashed border-border bg-secondary/25 px-4 py-6 text-center text-[13px] text-muted-foreground">等待 WT901 在视觉事件前后上传数据；系统不会以“最近一条”替代对齐窗口。</div>}
      </Card>

      {(report || reportError) && <Card>
        <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /><p className="text-[15px] font-extrabold text-foreground">Qwen 多模态融合报告</p>{report && <Tag className="bg-primary/10 text-primary">{report.imuIncluded ? "已融合 WT901" : "未接入 IMU"}</Tag>}</div>
        {reportError ? <p className="mt-3 text-sm text-[var(--sev-l4-text)]">{reportError}</p> : report && <div className="mt-4 grid gap-4 text-[13px] leading-relaxed text-muted-foreground"><p><strong className="text-foreground">综合结论：</strong>{report.summary}</p><p><strong className="text-foreground">IMU 分析：</strong>{report.imuAssessment}</p><p><strong className="text-foreground">处置建议：</strong>{report.recommendation}</p><div><strong className="text-foreground">证据：</strong><ul className="mt-2 list-disc pl-5">{report.evidence.map((item) => <li key={item}>{item}</li>)}</ul></div><p>模型置信度 {Math.round(report.confidence * 100)}% · {report.model}</p></div>}
      </Card>}

      <Card padding="flush" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-primary" />
            <div>
              <p className="text-[15px] font-extrabold text-foreground">脱敏事件片段</p>
              <p className="mt-0.5 text-[12px] text-muted-foreground">事件前后骨架帧合成，不含可识别的原始视频。</p>
            </div>
          </div>
          <Tag className={hasClip ? "bg-primary/10 text-primary" : "bg-secondary text-secondary-foreground"}>{hasClip ? "已就绪" : "暂不可用"}</Tag>
        </div>
        {hasClip ? (
          <div className="bg-[#071827] p-4"><video className="aspect-video max-h-[520px] w-full bg-black" controls preload="metadata" src={event.clip} onError={() => setVideoFailed(true)} /></div>
        ) : (
          <div className="flex min-h-36 items-center justify-center gap-2 px-5 text-[13px] text-muted-foreground"><Activity className="h-4 w-4" />片段仍在生成，或该历史事件未保存片段。</div>
        )}
      </Card>
    </div>
  );
}
