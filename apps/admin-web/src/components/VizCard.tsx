import { cn } from "./ui";

export type VizTone = "primary" | "l1" | "l2" | "l3" | "l4" | "muted";

const toneColor: Record<VizTone, string> = {
  primary: "var(--primary)",
  l1: "var(--sev-l1)",
  l2: "var(--sev-l2)",
  l3: "var(--sev-l3)",
  l4: "var(--sev-l4)",
  muted: "var(--muted-foreground)"
};

export function VizRing({ value, max = 100, size = 44, tone = "primary" }: { value: number; max?: number; size?: number; tone?: VizTone }) {
  const stroke = Math.max(4, size / 9);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--secondary)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={toneColor[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <span className="tnum absolute inset-0 grid place-items-center font-extrabold" style={{ fontSize: size / 3.6, color: toneColor[tone] }}>
        {value}
      </span>
    </div>
  );
}

export function VizSeverityBars({ counts, height = 30 }: { counts: Partial<Record<"L4" | "L3" | "L2" | "L1", number>>; height?: number }) {
  const levels: Array<{ key: "L4" | "L3" | "L2" | "L1"; tone: VizTone }> = [
    { key: "L4", tone: "l4" },
    { key: "L3", tone: "l3" },
    { key: "L2", tone: "l2" },
    { key: "L1", tone: "l1" }
  ];
  const maxCount = Math.max(1, ...levels.map((level) => counts[level.key] ?? 0));
  return (
    <div className="flex items-end gap-1" style={{ height }}>
      {levels.map((level) => {
        const count = counts[level.key] ?? 0;
        const barHeight = count > 0 ? Math.max(18, (count / maxCount) * 100) : 8;
        return (
          <span
            key={level.key}
            title={`${level.key} · ${count}`}
            className="flex-1 rounded-sm"
            style={{ height: `${barHeight}%`, background: toneColor[level.tone], opacity: count > 0 ? 1 : 0.25 }}
          />
        );
      })}
    </div>
  );
}

export function VizDotGrid({ items, columns = 8 }: { items: Array<{ tone: VizTone; title?: string }>; columns?: number }) {
  return (
    <div className="flex flex-wrap gap-[5px]" style={{ maxWidth: columns * 16 }}>
      {items.map((item, index) => (
        <span key={index} title={item.title} className="h-[11px] w-[11px] rounded-[4px]" style={{ background: toneColor[item.tone] }} />
      ))}
    </div>
  );
}

export function VizDualBars({ rows }: { rows: Array<{ label: string; value: number; max: number; tone: VizTone }> }) {
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center gap-2 text-[10.5px]">
          <span className="w-9 shrink-0 text-muted-foreground">{row.label}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full"
              style={{ width: `${row.max > 0 ? Math.max(4, (row.value / row.max) * 100) : 0}%`, background: toneColor[row.tone] }}
            />
          </div>
          <span className="tnum w-6 shrink-0 text-right font-extrabold text-foreground">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

export interface VizDistSegment {
  label: string;
  value: number;
  color: string;
}

export function VizDistBar({ segments, topHint }: { segments: VizDistSegment[]; topHint?: React.ReactNode }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className="min-w-0">
      <div className="flex h-4 w-full gap-0.5 overflow-hidden rounded-md">
        {segments.map((s) => (
          <span
            key={s.label}
            title={`${s.label} ${s.value}`}
            className="block h-full rounded-[2px]"
            style={{ width: `${total > 0 ? (s.value / total) * 100 : 0}%`, background: s.color }}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        {segments.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5 text-[9.5px] font-bold text-muted-foreground">
            <span className="h-2 w-2 rounded-[2.5px]" style={{ background: s.color }} />
            {s.label} <b className="text-foreground">{s.value}</b>
          </span>
        ))}
      </div>
      {topHint ? <div className="mt-1.5 text-[10.5px] font-bold">{topHint}</div> : null}
    </div>
  );
}

export function VizStatusDonut({
  segments,
  size = 92,
  stroke
}: {
  segments: Array<{ value: number; color: string }>;
  size?: number;
  stroke?: number;
}) {
  const strokeWidth = stroke ?? Math.max(8, size / 8);
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--secondary)" strokeWidth={strokeWidth} />
        {total > 0
          ? segments.map((segment, index) => {
              const fraction = segment.value / total;
              const dash = fraction * circumference;
              const offset = -acc * circumference;
              acc += fraction;
              return (
                <circle
                  key={index}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                />
              );
            })
          : null}
      </svg>
    </div>
  );
}

export function VizCard({
  label,
  value,
  suffix,
  note,
  noteTone = "muted",
  viz,
  footer
}: {
  label: string;
  value: string | number;
  suffix?: string;
  note?: string;
  noteTone?: VizTone;
  viz?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]">
      <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-center gap-3.5">
        {viz ? <div className="shrink-0">{viz}</div> : null}
        <div className="min-w-0">
          <p className="tnum text-[26px] font-extrabold leading-none tracking-tight text-foreground">
            {value}
            {suffix ? <em className="ml-0.5 text-[12px] font-semibold not-italic text-muted-foreground">{suffix}</em> : null}
          </p>
          {note ? (
            <p className="mt-1.5 text-[10.5px] font-bold" style={{ color: noteTone === "muted" ? "var(--muted-foreground)" : toneColor[noteTone] }}>
              {note}
            </p>
          ) : null}
        </div>
      </div>
      {footer ? <div className="mt-2.5">{footer}</div> : null}
    </div>
  );
}
