import type { ReactNode } from "react";

export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export type SeverityLevel = "L1" | "L2" | "L3" | "L4";

const severityStyles: Record<SeverityLevel, { chip: string; rail: string; dot: string }> = {
  L4: {
    chip: "bg-[var(--sev-l4-bg)] text-[var(--sev-l4-text)]",
    rail: "bg-[var(--sev-l4)]",
    dot: "bg-[var(--sev-l4)]"
  },
  L3: {
    chip: "bg-[var(--sev-l3-bg)] text-[var(--sev-l3-text)]",
    rail: "bg-[var(--sev-l3)]",
    dot: "bg-[var(--sev-l3)]"
  },
  L2: {
    chip: "bg-[var(--sev-l2-bg)] text-[var(--sev-l2-text)]",
    rail: "bg-[var(--sev-l2)]",
    dot: "bg-[var(--sev-l2)]"
  },
  L1: {
    chip: "bg-[var(--sev-l1-bg)] text-[var(--sev-l1-text)]",
    rail: "bg-[var(--sev-l1)]",
    dot: "bg-[var(--sev-l1)]"
  }
};

export function severityChipClass(level: string) {
  return severityStyles[(level as SeverityLevel) in severityStyles ? (level as SeverityLevel) : "L1"].chip;
}

export function severityRailClass(level: string) {
  return severityStyles[(level as SeverityLevel) in severityStyles ? (level as SeverityLevel) : "L1"].rail;
}

export function severityDotClass(level: string) {
  return severityStyles[(level as SeverityLevel) in severityStyles ? (level as SeverityLevel) : "L1"].dot;
}

export function Card({
  className,
  padding = "default",
  style,
  children
}: {
  className?: string;
  padding?: "default" | "flush";
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  return (
    <section
      style={style}
      className={cn(
        "rounded-[1.125rem] border border-border/70 bg-card shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]",
        padding === "default" && "p-5",
        className
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  action,
  className
}: {
  title: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-3", className)}>
      <h3 className="text-[15px] font-semibold text-foreground">{title}</h3>
      {action}
    </div>
  );
}

type ButtonVariant = "primary" | "outline" | "ghost" | "danger";

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-gradient-to-r from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)] hover:brightness-[1.06] hover:shadow-[0_6px_18px_rgba(26,156,91,0.36)] active:brightness-95",
  outline: "border border-border bg-card text-foreground hover:bg-primary-soft hover:border-primary/30 hover:text-primary",
  ghost: "text-muted-foreground hover:bg-primary-soft hover:text-primary",
  danger: "bg-destructive text-destructive-foreground hover:bg-destructive/90"
};

export function Button({
  variant = "primary",
  className,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
}) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-9 items-center justify-center gap-1.5 rounded-[0.7rem] px-3.5 text-[13px] font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50",
        buttonStyles[variant],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Tag({
  className,
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        className
      )}
    >
      {children}
    </span>
  );
}
