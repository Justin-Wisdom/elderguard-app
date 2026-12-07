import { Bell, LogOut, Search } from "lucide-react";
import type { AuthUser } from "../types/admin";

interface HeaderBarProps {
  title: string;
  subtitle: string;
  user?: AuthUser;
  onLogout?: () => void;
  openAlertCount?: number;
  onOpenAlerts?: () => void;
}

export function HeaderBar({ title, subtitle, user, onLogout, openAlertCount = 0, onOpenAlerts }: HeaderBarProps) {
  const initial = user?.displayName?.trim().charAt(0) || "管";

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-card/70 px-5 py-4 backdrop-blur-md lg:px-8">
      <div className="min-w-0">
        <h2 className="text-[21px] font-bold leading-tight tracking-tight text-foreground">{title}</h2>
        <p className="mt-1 truncate text-[12.5px] text-muted-foreground">{subtitle}</p>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <button
          type="button"
          className="hidden items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-[12px] text-muted-foreground transition-colors hover:border-primary hover:text-primary md:flex lg:w-[220px]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>搜索老人 / 设备 / 工单…</span>
        </button>

        <button
          type="button"
          aria-label="查看预警"
          onClick={onOpenAlerts}
          className="relative grid h-9 w-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          <Bell className="h-4 w-4" />
          {openAlertCount > 0 ? (
            <span className="absolute right-1.5 top-1.5 grid h-[15px] min-w-[15px] place-items-center rounded-full border-2 border-card bg-destructive px-0.5 text-[8px] font-extrabold text-destructive-foreground">
              {openAlertCount}
            </span>
          ) : null}
        </button>

        {user ? (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-card py-1.5 pl-1.5 pr-3.5 shadow-sm">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-primary to-primary-bright text-[13px] font-bold text-primary-foreground">
                {initial}
              </span>
              <div className="hidden leading-tight sm:block">
                <div className="text-[13px] font-semibold text-foreground">{user.displayName}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              aria-label="退出登录"
              className="grid h-9 w-9 place-items-center rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:border-destructive hover:text-destructive"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
