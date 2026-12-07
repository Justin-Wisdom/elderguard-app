import { HeartPulse, ShieldAlert, Video } from "lucide-react";
import { Tag, cn, severityChipClass } from "./ui";
import type { AlertSummary } from "../types/admin";

const levelBorder: Record<string, string> = {
  L4: "var(--sev-l4)",
  L3: "var(--sev-l3)",
  L2: "var(--sev-l2)",
  L1: "var(--primary)"
};

function typeMeta(type: string) {
  switch (type) {
    case "fall":
      return { label: "跌倒", icon: Video, cls: "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]" };
    case "psychology":
      return { label: "心理", icon: HeartPulse, cls: "bg-primary-soft text-primary" };
    default:
      return { label: "反诈", icon: ShieldAlert, cls: "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]" };
  }
}

function parseTime(time: string) {
  const match = time.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/);
  if (match) {
    return { day: `${Number(match[2])}月${Number(match[3])}日`, hm: match[4], sortKey: `${match[1]}-${match[2]}-${match[3]} ${match[4]}` };
  }
  return { day: "近期", hm: time, sortKey: time };
}

export interface TimelineFeedProps {
  alerts: AlertSummary[];
  selectedId?: string | null;
  onSelect?: (alert: AlertSummary) => void;
  action?: (alert: AlertSummary) => React.ReactNode;
  showStatus?: boolean;
}

export function TimelineFeed({ alerts, selectedId, onSelect, action, showStatus = true }: TimelineFeedProps) {
  const sorted = [...alerts].sort((a, b) => parseTime(b.time).sortKey.localeCompare(parseTime(a.time).sortKey));
  const groups: Array<{ day: string; items: AlertSummary[] }> = [];
  sorted.forEach((alert) => {
    const { day } = parseTime(alert.time);
    const last = groups[groups.length - 1];
    if (last && last.day === day) {
      last.items.push(alert);
    } else {
      groups.push({ day, items: [alert] });
    }
  });

  return (
    <div>
      {groups.map((group) => (
        <div key={group.day} className="mb-5 last:mb-0">
          <div className="mb-2.5 flex items-center gap-2.5 text-[12px] font-extrabold text-foreground">
            {group.day}
            <span className="rounded-full bg-secondary px-2 py-0.5 text-[9px] font-bold text-muted-foreground">{group.items.length} 条</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="relative pl-6 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-0.5 before:bg-secondary">
            {group.items.map((alert) => {
              const meta = typeMeta(alert.type);
              const Icon = meta.icon;
              const selected = selectedId === alert.id;
              return (
                <div key={alert.id} className="relative flex items-start gap-3 pb-3.5 last:pb-0">
                  <span
                    className="absolute -left-6 top-[7px] h-3.5 w-3.5 rounded-full border-[2.5px] bg-card"
                    style={{ borderColor: levelBorder[alert.level] ?? "var(--primary)" }}
                  />
                  <span className="tnum w-11 shrink-0 pt-0.5 text-[10px] font-extrabold text-muted-foreground">
                    {parseTime(alert.time).hm}
                  </span>
                  <div
                    className={cn(
                      "min-w-0 flex-1 rounded-xl border bg-card p-3 shadow-[var(--shadow-card)] transition-all duration-150",
                      selected ? "border-primary/60 ring-2 ring-primary/15" : "border-border"
                    )}
                  >
                    <div
                      role={onSelect ? "button" : undefined}
                      tabIndex={onSelect ? 0 : undefined}
                      onClick={onSelect ? () => onSelect(alert) : undefined}
                      onKeyDown={onSelect ? (e) => { if (e.key === "Enter" || e.key === " ") onSelect(alert); } : undefined}
                      className={cn(onSelect && "cursor-pointer")}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={cn("grid h-[22px] w-[22px] place-items-center rounded-md", meta.cls)}>
                          <Icon className="h-3 w-3" />
                        </span>
                        <span className="text-[13px] font-extrabold text-foreground">{alert.title}</span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[9.5px] font-bold text-muted-foreground">{alert.elder}</span>
                        <span className="ml-auto flex items-center gap-1.5">
                          <Tag className={severityChipClass(alert.level)}>{alert.level}</Tag>
                          {showStatus ? <Tag className={statusChip(alert.status)}>{statusLabel(alert.status)}</Tag> : null}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-2 border-t border-secondary pt-2.5">
                      <div className="rounded-lg bg-primary/5 px-3 py-2">
                        <p className="text-[10px] font-bold text-primary">建议动作</p>
                        <p className="mt-0.5 text-[11.5px] leading-relaxed text-foreground">{alert.action}</p>
                      </div>
                      {action ? <div>{action(alert)}</div> : null}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function statusLabel(status: string) {
  if (status === "open") return "待处理";
  if (status === "acked") return "已确认";
  return "已闭环";
}

function statusChip(status: string) {
  if (status === "open") return "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]";
  if (status === "acked") return "bg-primary/10 text-primary";
  return "bg-secondary text-muted-foreground";
}
