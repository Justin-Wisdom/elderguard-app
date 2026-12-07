import {
  LayoutGrid,
  Siren,
  Radio,
  FolderCog,
  Settings2,
  Leaf
} from "lucide-react";
import type { AdminRouteKey, SystemHealth } from "../types/admin";

interface IconRailProps {
  activeRoute: AdminRouteKey;
  onSelect: (route: AdminRouteKey) => void;
  systemHealth: SystemHealth;
  openAlertCount?: number;
}

interface RailEntry {
  key: AdminRouteKey;
  label: string;
  icon: typeof LayoutGrid;
  /** 该入口聚合了哪些现有路由（用于高亮判断） */
  routes: AdminRouteKey[];
}

const entries: RailEntry[] = [
  { key: "dashboard", label: "运营总览", icon: LayoutGrid, routes: ["dashboard"] },
  { key: "alerts", label: "工单处置", icon: Siren, routes: ["alerts", "elders"] },
  { key: "fall", label: "风险监测", icon: Radio, routes: ["fall", "psychology", "scam"] },
  { key: "devices", label: "档案配置", icon: FolderCog, routes: ["devices", "rules", "llm"] },
  { key: "system", label: "系统状态", icon: Settings2, routes: ["system", "profile"] }
];

function healthTip(systemHealth: SystemHealth) {
  if (systemHealth.status === "online") {
    return `后端在线${systemHealth.latencyMs != null ? ` · ${systemHealth.latencyMs}ms` : ""}${systemHealth.version ? ` · v${systemHealth.version}` : ""}`;
  }
  if (systemHealth.status === "checking") return "正在检查后端…";
  return "后端连接异常";
}

export function IconRail({ activeRoute, onSelect, systemHealth, openAlertCount }: IconRailProps) {
  const online = systemHealth.status === "online";
  const checking = systemHealth.status === "checking";

  return (
    <aside className="sticky top-0 z-40 flex h-screen w-[72px] shrink-0 flex-col items-center border-r border-border bg-card py-4">
      {/* 品牌 */}
      <div className="mb-5 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)]">
        <Leaf className="h-5 w-5" strokeWidth={2.2} />
      </div>

      {/* 5 入口 */}
      <nav className="flex flex-col items-center gap-2">
        {entries.map((entry) => {
          const Icon = entry.icon;
          const isActive = entry.routes.includes(activeRoute);
          const showBadge = entry.key === "alerts" && (openAlertCount ?? 0) > 0;
          return (
            <button
              key={entry.key}
              type="button"
              aria-label={entry.label}
              onClick={() => onSelect(entry.key)}
              className={`group relative grid h-[50px] w-[50px] place-items-center rounded-2xl transition-all duration-200 ${
                isActive
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}
            >
              {isActive ? (
                <span className="absolute -left-[11px] top-[22%] bottom-[22%] w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
              ) : null}
              <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.3 : 1.9} />
              {showBadge ? (
                <span className="absolute right-1 top-1 grid h-[17px] min-w-[17px] place-items-center rounded-full border-2 border-card bg-destructive px-1 text-[9px] font-extrabold text-destructive-foreground">
                  {openAlertCount}
                </span>
              ) : null}
              {/* hover 提示 */}
              <span className="pointer-events-none absolute left-[62px] z-50 -translate-x-1 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] font-semibold text-card opacity-0 shadow-lg transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100">
                {entry.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* 底部：健康 + 头像 */}
      <div className="mt-auto flex flex-col items-center gap-3.5">
        <div className="group relative">
          <span
            className={`block h-2.5 w-2.5 rounded-full ${
              online
                ? "bg-primary shadow-[0_0_0_3px_rgba(26,156,91,0.18)]"
                : checking
                  ? "bg-muted-foreground"
                  : "bg-destructive"
            }`}
          />
          <span className="pointer-events-none absolute bottom-[-2px] left-[22px] z-50 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] font-semibold text-card opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
            {healthTip(systemHealth)}
          </span>
        </div>
      </div>
    </aside>
  );
}
