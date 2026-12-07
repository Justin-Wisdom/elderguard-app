import type { AdminRouteKey } from "../types/admin";
import { cn } from "./ui";

export interface EntryTab {
  key: AdminRouteKey;
  label: string;
  badge?: number;
}

interface EntryTabsProps {
  tabs: EntryTab[];
  activeRoute: AdminRouteKey;
  onSelect: (route: AdminRouteKey) => void;
}

/** 入口内次级导航（Tab 栏），置于顶栏与页面内容之间 */
export function EntryTabs({ tabs, activeRoute, onSelect }: EntryTabsProps) {
  if (tabs.length <= 1) return null;

  return (
    <div className="flex items-center gap-2 border-b border-border bg-card/70 px-5 py-2.5 backdrop-blur-md lg:px-8">
      {tabs.map((tab) => {
        const active = tab.key === activeRoute;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => onSelect(tab.key)}
            className={cn(
              "flex items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-bold transition-all",
              active
                ? "bg-gradient-to-r from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)]"
                : "border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary"
            )}
          >
            {tab.label}
            {tab.badge != null && tab.badge > 0 ? (
              <b
                className={cn(
                  "tnum grid h-[17px] min-w-[17px] place-items-center rounded-full px-1 text-[10px] font-extrabold",
                  active ? "bg-white/25 text-primary-foreground" : "bg-destructive text-destructive-foreground"
                )}
              >
                {tab.badge}
              </b>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
