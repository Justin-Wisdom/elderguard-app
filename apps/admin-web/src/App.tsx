import { useEffect, useMemo, useState } from "react";
import { HeaderBar } from "./components/HeaderBar";
import { Sidebar } from "./components/Sidebar";
import { getBackendBaseUrl, loadAdminAlerts, loadSystemHealth, logoutAdmin } from "./services/backendApi";
import { appSummary } from "./services/mockData";
import type { AdminRouteKey, AuthSession, FallMonitorEventSummary, SystemHealth } from "./types/admin";
import { AdminProfilePage } from "./pages/AdminProfilePage";
import { AlertsPage } from "./pages/AlertsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DevicesPage } from "./pages/DevicesPage";
import { EldersPage } from "./pages/EldersPage";
import { EventChainPage } from "./pages/EventChainPage";
import { FallAnalysisPage } from "./pages/FallAnalysisPage";
import { FallEventReportPage } from "./pages/FallEventReportPage";
import { LlmProfilesPage } from "./pages/LlmProfilesPage";
import { LoginPage } from "./pages/LoginPage";
import { PsychologyStreamPage } from "./pages/PsychologyStreamPage";
import { RulesPage } from "./pages/RulesPage";
import { ScamAnalysisPage } from "./pages/ScamAnalysisPage";
import { ScamChainConfigPage } from "./pages/ScamChainConfigPage";
import { ScamHistoryPage } from "./pages/ScamHistoryPage";
import { SystemPage } from "./pages/SystemPage";
import { FamilyAccountsPage } from "./pages/FamilyAccountsPage";
import { HomeSafetyReportsPage } from "./pages/HomeSafetyReportsPage";

const AUTH_STORAGE_KEY = "elderguard.admin.auth";

function createInitialHealth(): SystemHealth {
  return {
    status: "checking",
    backendUrl: getBackendBaseUrl(),
    checkedAt: "--"
  };
}

function loadStoredSession() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const session = JSON.parse(raw) as AuthSession;
    if (!session.accessToken || new Date(session.expiresAt).getTime() <= Date.now()) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

const routeMeta: Record<AdminRouteKey, { title: string; subtitle: string }> = {
  dashboard: {
    title: "运营总览",
    subtitle: `当前试点覆盖 ${appSummary.pilotHomes} 户家庭、${appSummary.totalElders} 位老人，设备在线率 ${appSummary.onlineDeviceRate}。`
  },
  fall: {
    title: "跌倒分析",
    subtitle: "查看跌倒算法服务、实时风险、事件片段与正式预警。"
  },
  psychology: {
    title: "心理分析流",
    subtitle: "实时查看老人对话、模型研判结果与升级预警。"
  },
  scam: {
    title: "反诈核验",
    subtitle: "查看老人端可疑内容识别、诈骗分析与升级处置。"
  },
  elders: {
    title: "老人档案",
    subtitle: "统一管理老人画像、联系人、风险标签与照护摘要。"
  },
  devices: {
    title: "设备管理",
    subtitle: "查看摄像头、睡眠伴侣、WT901 与平台接入设备状态。"
  },
  alerts: {
    title: "预警中心",
    subtitle: "统一处置跌倒、心理、诈骗三类正式预警与闭环工单。"
  },
  rules: {
    title: "策略配置",
    subtitle: "维护阈值、通知规则与多模块分析策略。"
  },
  llm: {
    title: "模型配置",
    subtitle: "管理大模型档案、连通性测试与模块分配。"
  },
  "llm-profiles": {
    title: "模型配置",
    subtitle: "管理大模型档案、连通性测试与模块分配。"
  },
  "event-chain": {
    title: "事件链可视化",
    subtitle: "查看诈骗事件链检测、触发过程与时间线分析。"
  },
  "scam-history": {
    title: "诈骗事件历史",
    subtitle: "查看诈骗事件明细、分页检索与导出。"
  },
  "scam-chain-config": {
    title: "链检测配置",
    subtitle: "调整诈骗事件链触发阈值、时间窗口与权重。"
  },
  accounts: {
    title: "账号与授权",
    subtitle: "管理家属端登录账号、授权老人范围、密码重置与会话安全。"
  },
  system: {
    title: "系统状态",
    subtitle: "查看后端健康、模块状态与管理员工作台。"
  },
  profile: {
    title: "管理员个人页",
    subtitle: "查看账号信息、负责范围与最近操作记录。"
  },
  reports: {
    title: "居家安全报告",
    subtitle: "按时间范围汇总三类风险，由 Qwen 生成并保存可查阅的安全报告。"
  }
};

export function App() {
  const [activeRoute, setActiveRoute] = useState<AdminRouteKey>("dashboard");
  const [session, setSession] = useState<AuthSession | null>(() => loadStoredSession());
  const [systemHealth, setSystemHealth] = useState<SystemHealth>(() => createInitialHealth());
  const [openAlertCount, setOpenAlertCount] = useState(0);
  const [selectedFallEvent, setSelectedFallEvent] = useState<FallMonitorEventSummary | null>(null);

  useEffect(() => {
    let active = true;

    const refreshHealth = async () => {
      const nextHealth = await loadSystemHealth();
      if (active) {
        setSystemHealth(nextHealth);
      }
    };

    const refreshAlerts = async () => {
      try {
        const result = await loadAdminAlerts();
        if (active) {
          setOpenAlertCount(result.alerts.filter((item) => item.status === "open").length);
        }
      } catch {
        // Keep the last badge state when polling is temporarily unavailable.
      }
    };

    void refreshHealth();
    void refreshAlerts();
    const timer = window.setInterval(() => {
      void refreshHealth();
      void refreshAlerts();
    }, 10000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const content = useMemo(() => {
    switch (activeRoute) {
      case "dashboard":
        return <DashboardPage onNavigate={setActiveRoute} />;
      case "fall":
        return selectedFallEvent ? (
          <FallEventReportPage event={selectedFallEvent} onBack={() => setSelectedFallEvent(null)} />
        ) : (
          <FallAnalysisPage onOpenEventReport={setSelectedFallEvent} />
        );
      case "psychology":
        return <PsychologyStreamPage />;
      case "scam":
        return <ScamAnalysisPage />;
      case "elders":
        return <EldersPage />;
      case "devices":
        return <DevicesPage />;
      case "alerts":
        return <AlertsPage />;
      case "rules":
        return <RulesPage />;
      case "llm":
      case "llm-profiles":
        return <LlmProfilesPage />;
      case "event-chain":
        return <EventChainPage />;
      case "scam-history":
        return <ScamHistoryPage />;
      case "scam-chain-config":
        return <ScamChainConfigPage />;
      case "accounts":
        return <FamilyAccountsPage />;
      case "system":
        return <SystemPage />;
      case "profile":
        return <AdminProfilePage />;
      case "reports":
        return <HomeSafetyReportsPage />;
      default:
        return <DashboardPage onNavigate={setActiveRoute} />;
    }
  }, [activeRoute, selectedFallEvent]);

  const handleLogin = (nextSession: AuthSession) => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
  };

  const handleLogout = () => {
    void logoutAdmin();
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
    setActiveRoute("dashboard");
    setSelectedFallEvent(null);
  };

  if (!session) {
    return <LoginPage onLogin={handleLogin} systemHealth={systemHealth} />;
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        activeRoute={activeRoute}
        onSelect={(route) => {
          setSelectedFallEvent(null);
          setActiveRoute(route);
        }}
        systemHealth={systemHealth}
        openAlertCount={openAlertCount}
      />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <HeaderBar
          title={routeMeta[activeRoute].title}
          subtitle={routeMeta[activeRoute].subtitle}
          user={session.user}
          onLogout={handleLogout}
          openAlertCount={openAlertCount}
          onOpenAlerts={() => setActiveRoute("alerts")}
        />
        <main className="flex-1 px-5 py-5 lg:px-8 lg:py-7">{content}</main>
      </div>
    </div>
  );
}
