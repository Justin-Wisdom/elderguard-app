import { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "./ui";

export function DetailPanel({
  open,
  title,
  badge,
  onClose,
  children
}: {
  open: boolean;
  title: string;
  badge?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110]">
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col border-l border-border bg-card shadow-2xl animate-[slideIn_.22s_ease]">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-secondary px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-[16px] font-extrabold leading-snug text-foreground">{title}</h3>
            {badge ? <div className="mt-1.5 flex flex-wrap gap-1.5">{badge}</div> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 [scrollbar-width:thin]">{children}</div>
      </aside>
      <style>{`@keyframes slideIn{from{transform:translateX(24px);opacity:0}to{transform:translateX(0);opacity:1}}`}</style>
    </div>
  );
}

export function DetailSection({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-1.5 text-[10.5px] font-extrabold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="text-[12.5px] leading-relaxed text-foreground/90">{children}</div>
    </div>
  );
}

export function DetailChip({ tone = "muted", children }: { tone?: "muted" | "primary" | "l3" | "l4"; children: React.ReactNode }) {
  const cls = {
    muted: "bg-secondary text-muted-foreground",
    primary: "bg-primary/10 text-primary",
    l3: "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]",
    l4: "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]"
  }[tone];
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold", cls)}>{children}</span>;
}
