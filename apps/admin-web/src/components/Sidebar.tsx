import { useEffect, useState } from "react";
import {
  Activity,
  BellRing,
  BrainCircuit,
  ChevronDown,
  FileClock,
  FileText,
  FolderCog,
  HeartPulse,
  LayoutDashboard,
  Leaf,
  MonitorSmartphone,
  Network,
  Radio,
  Server,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Users
} from "lucide-react";
import type { AdminRouteKey, SystemHealth } from "../types/admin";
import { cn } from "./ui";

interface SidebarProps {
  activeRoute: AdminRouteKey;
  onSelect: (route: AdminRouteKey) => void;
  systemHealth: SystemHealth;
  openAlertCount?: number;
}

const routeIcons: Record<AdminRouteKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  fall: Activity,
  psychology: HeartPulse,
  scam: ShieldAlert,
  elders: Users,
  devices: MonitorSmartphone,
  alerts: BellRing,
  rules: SlidersHorizontal,
  llm: BrainCircuit,
  "llm-profiles": BrainCircuit,
  "event-chain": Network,
  "scam-history": FileClock,
  "scam-chain-config": Settings2,
  accounts: ShieldCheck,
  system: Server,
  profile: Server,
  reports: FileText
};

interface NavGroup {
  id: string;
  title: string;
  icon: typeof LayoutDashboard;
  routes: AdminRouteKey[];
  items: Array<{
    key: AdminRouteKey;
    title: string;
    description: string;
  }>;
}

const navGroups: NavGroup[] = [
  {
    id: "overview",
    title: "运营总览",
    icon: LayoutDashboard,
    routes: ["dashboard"],
    items: [{ key: "dashboard", title: "综合看板", description: "全局态势与核心指标" }]
  },
  {
    id: "risk",
    title: "风险监测",
    icon: Radio,
    routes: ["fall", "psychology", "scam"],
    items: [
      { key: "fall", title: "跌倒分析", description: "算法服务、视频片段与预警" },
      { key: "psychology", title: "心理分析", description: "对话流与心理风险研判" },
      { key: "scam", title: "反诈核验", description: "诈骗识别与内容核验" }
    ]
  },
  {
    id: "workbench",
    title: "处置中心",
    icon: BellRing,
    routes: ["alerts", "event-chain", "scam-history", "reports"],
    items: [
      { key: "alerts", title: "预警中心", description: "正式预警与闭环工单" },
      { key: "event-chain", title: "事件链可视化", description: "诈骗链路与触发过程" },
      { key: "scam-history", title: "诈骗事件历史", description: "历史样本与导出查询" },
      { key: "reports", title: "居家安全报告", description: "三类风险汇总与 Qwen 报告" }
    ]
  },
  {
    id: "objects",
    title: "对象管理",
    icon: FolderCog,
    routes: ["elders", "devices"],
    items: [
      { key: "elders", title: "老人档案", description: "画像、联系人与照护标签" },
      { key: "devices", title: "设备管理", description: "设备状态、预览与绑定" }
    ]
  },
  {
    id: "settings",
    title: "系统配置",
    icon: Settings2,
    routes: ["rules", "llm", "llm-profiles", "scam-chain-config", "accounts", "system", "profile"],
    items: [
      { key: "rules", title: "策略配置", description: "阈值、通知与规则策略" },
      { key: "llm", title: "模型配置", description: "大模型档案与模块分配" },
      { key: "scam-chain-config", title: "链检测配置", description: "诈骗事件链参数设置" },
      { key: "accounts", title: "账号授权", description: "家属账号、密码与老人范围" },
      { key: "system", title: "系统状态", description: "服务健康与数据快照" },
      { key: "profile", title: "管理员", description: "账号信息与最近操作" }
    ]
  }
];

function healthLabel(status: SystemHealth["status"]) {
  if (status === "online") return "后端在线";
  if (status === "checking") return "检查后端中";
  return "后端异常";
}

export function Sidebar({ activeRoute, onSelect, systemHealth, openAlertCount = 0 }: SidebarProps) {
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    navGroups.filter((group) => group.routes.includes(activeRoute)).map((group) => group.id)
  );

  useEffect(() => {
    const activeGroup = navGroups.find((group) => group.routes.includes(activeRoute));
    if (!activeGroup) return;
    setOpenGroups((current) => (current.includes(activeGroup.id) ? current : [...current, activeGroup.id]));
  }, [activeRoute]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((current) =>
      current.includes(groupId) ? current.filter((item) => item !== groupId) : [...current, groupId]
    );
  };

  const online = systemHealth.status === "online";
  const checking = systemHealth.status === "checking";

  return (
    <aside className="sticky top-0 z-40 flex h-screen w-[258px] shrink-0 flex-col border-r border-border bg-card px-4 py-5">
      <div className="mb-6 flex items-center gap-3 px-1">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary-bright text-primary-foreground shadow-[var(--shadow-primary)]">
          <Leaf className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <div className="leading-tight">
          <div className="text-[18px] font-extrabold text-foreground">银龄守望</div>
          <div className="mt-0.5 text-[11px] font-medium text-muted-foreground">居家风险预警平台</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        {navGroups.map((group) => {
          const GroupIcon = group.icon;
          const open = openGroups.includes(group.id);
          const groupActive = group.routes.includes(activeRoute);
          const alertBadge = group.id === "workbench" && openAlertCount > 0;

          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-all duration-200",
                  groupActive
                    ? "bg-primary-soft text-primary"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                    groupActive ? "bg-card text-primary shadow-sm" : "bg-secondary text-muted-foreground"
                  )}
                >
                  <GroupIcon className="h-4 w-4" strokeWidth={groupActive ? 2.3 : 1.9} />
                </span>
                <span className="min-w-0 flex-1 text-[14px] font-extrabold">{group.title}</span>
                {alertBadge ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-[10px] font-extrabold text-destructive-foreground">
                    {openAlertCount}
                  </span>
                ) : null}
                <ChevronDown
                  className={cn("h-4 w-4 shrink-0 transition-transform duration-200", open ? "rotate-180" : "")}
                  strokeWidth={2.2}
                />
              </button>

              {open ? (
                <div className="ml-[23px] mt-1 space-y-1 border-l border-border py-1 pl-3">
                  {group.items.map((item) => {
                    const ItemIcon = routeIcons[item.key];
                    const isActive = activeRoute === item.key || (activeRoute === "llm-profiles" && item.key === "llm");
                    const showBadge = item.key === "alerts" && openAlertCount > 0;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onSelect(item.key)}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-all duration-200",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        <ItemIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={isActive ? 2.25 : 1.8} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-bold leading-tight">{item.title}</span>
                          <span
                            className={cn(
                              "mt-0.5 block truncate text-[10.5px] leading-tight",
                              isActive ? "text-primary-foreground/75" : "text-muted-foreground"
                            )}
                          >
                            {item.description}
                          </span>
                        </span>
                        {showBadge ? (
                          <span
                            className={cn(
                              "grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-extrabold",
                              isActive ? "bg-white/25 text-primary-foreground" : "bg-destructive text-destructive-foreground"
                            )}
                          >
                            {openAlertCount}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div
        className={cn(
          "mt-4 flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[12px]",
          online
            ? "border-primary/25 bg-primary/5"
            : checking
              ? "border-border bg-secondary"
              : "border-destructive/25 bg-destructive/5"
        )}
      >
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            online ? "bg-primary" : checking ? "bg-muted-foreground" : "bg-destructive"
          )}
        />
        <span className="font-semibold text-foreground">{healthLabel(systemHealth.status)}</span>
        <span className="ml-auto text-muted-foreground">
          {online ? `${systemHealth.latencyMs ?? "--"} ms` : ""}
        </span>
      </div>
    </aside>
  );
}
