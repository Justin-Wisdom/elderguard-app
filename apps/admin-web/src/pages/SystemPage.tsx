import { useEffect, useState } from "react";
import { Activity, CheckCircle2, Cpu, Database, RefreshCw, Server, XCircle } from "lucide-react";
import { loadAdminProfile, loadSystemHealth } from "../services/backendApi";
import type { AdminProfileData, SystemHealth } from "../types/admin";
import { Button, Tag, cn } from "../components/ui";

function roleLabel(role: string) {
  if (role === "admin") return "运营管理员";
  if (role === "family") return "家属协同";
  return role;
}

function SectionCard({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2.5 text-[15px] font-extrabold text-foreground">
          <span className="h-4 w-1 rounded-full bg-gradient-to-b from-primary to-primary-bright" />
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function MetricCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]">
      <span className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-primary to-primary-bright" />
      <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
      <p className="tnum mt-2.5 text-[32px] font-extrabold leading-none tracking-tight text-foreground">{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary/40 px-3.5 py-2.5">
      <span className="text-[12px] font-medium text-muted-foreground">{label}</span>
      <span className="tnum text-right text-[13px] font-bold text-foreground">{value}</span>
    </div>
  );
}

export function SystemPage() {
  const [profile, setProfile] = useState<AdminProfileData | null>(null);
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const [profileResult, healthResult] = await Promise.all([loadAdminProfile(), loadSystemHealth()]);
      setProfile(profileResult);
      setHealth(healthResult);
    } catch (error) {
      console.error("Failed to load system page data", error);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const [profileResult, healthResult] = await Promise.all([loadAdminProfile(), loadSystemHealth()]);
        if (active) {
          setProfile(profileResult);
          setHealth(healthResult);
        }
      } catch (error) {
        console.error("Failed to load system page data", error);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  const online = health?.status === "online";
  const checking = health?.status === "checking" || health == null;

  return (
    <div className="space-y-5">
      {/* 系统健康面板 */}
      <SectionCard
        title="系统健康"
        action={
          <Button variant="outline" className="h-8 text-[12px]" onClick={() => refresh()} disabled={refreshing}>
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} />
            刷新
          </Button>
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_1fr]">
          {/* 状态卡 */}
          <div
            className={cn(
              "flex items-center gap-4 rounded-2xl border p-5",
              online
                ? "border-primary/25 bg-primary/5"
                : checking
                  ? "border-border bg-secondary/40"
                  : "border-destructive/25 bg-destructive/5"
            )}
          >
            <span
              className={cn(
                "grid h-12 w-12 shrink-0 place-items-center rounded-2xl",
                online
                  ? "bg-primary/15 text-primary"
                  : checking
                    ? "bg-secondary text-muted-foreground"
                    : "bg-destructive/15 text-destructive"
              )}
            >
              {online ? <CheckCircle2 className="h-6 w-6" /> : checking ? <Activity className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}
            </span>
            <div className="min-w-0">
              <p className="text-[16px] font-extrabold text-foreground">
                {online ? "后端服务在线" : checking ? "正在检查后端…" : "后端连接异常"}
              </p>
              <p className="mt-1 truncate text-[12px] text-muted-foreground">
                {health?.backendUrl ?? "--"}
                {health?.latencyMs != null ? ` · ${health.latencyMs}ms` : ""}
                {health?.checkedAt ? ` · ${health.checkedAt}` : ""}
              </p>
              {health?.error ? <p className="mt-1 text-[12px] font-semibold text-destructive">{health.error}</p> : null}
            </div>
          </div>

          {/* 版本与数据快照 */}
          <div className="grid gap-2">
            <InfoRow label="应用名称" value={health?.appName ?? "--"} />
            <InfoRow label="后端版本" value={health?.version ? `v${health.version}` : "--"} />
            <InfoRow
              label="数据快照"
              value={
                health?.dataSnapshot
                  ? `老人 ${health.dataSnapshot.elders} · 设备 ${health.dataSnapshot.devices} · 预警 ${health.dataSnapshot.alerts}`
                  : "--"
              }
            />
          </div>
        </div>

        {/* 模块清单 */}
        {health?.modules && health.modules.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-border bg-secondary/40 p-4">
            <div className="mb-2.5 flex items-center gap-2">
              <Cpu className="h-3.5 w-3.5 text-primary" />
              <p className="text-[12px] font-extrabold text-foreground">已加载模块（{health.modules.length}）</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {health.modules.map((moduleName) => (
                <Tag key={moduleName} className="bg-card text-secondary-foreground">
                  {moduleName}
                </Tag>
              ))}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {/* 管理员信息 */}
      {!profile ? (
        <SectionCard title="管理员工作台">
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-6">
            <p className="text-sm font-semibold text-foreground">正在加载管理员信息</p>
          </div>
        </SectionCard>
      ) : (
        <>
          <section className="rounded-2xl border border-border bg-card p-5 shadow-[var(--shadow-card)] transition-shadow duration-300 hover:shadow-[var(--shadow-card-hover)]">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_auto] xl:items-center">
              <div className="flex min-w-0 items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-primary-bright text-2xl font-extrabold text-primary-foreground shadow-md shadow-primary/20">
                  {profile.displayName.slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[22px] font-extrabold leading-tight text-foreground">{profile.displayName}</h3>
                    <Tag className="bg-primary/10 text-primary">{roleLabel(profile.role)}</Tag>
                  </div>
                  <p className="mt-1 text-[13px] font-semibold text-muted-foreground">
                    {profile.username} · {profile.pilotScope}
                  </p>
                </div>
              </div>
              <div className="grid min-h-[84px] content-center rounded-2xl border border-border bg-secondary/40 px-4 py-3 text-left xl:min-w-[240px]">
                <p className="text-[12px] font-semibold text-muted-foreground">最近登录</p>
                <p className="mt-1 text-[14px] font-bold text-foreground">{profile.recentLoginAt ?? "暂无记录"}</p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="负责老人" value={profile.managedElderCount} />
            <MetricCard label="接入设备" value={profile.managedDeviceCount} />
            <MetricCard label="未闭环预警" value={profile.openAlertCount} />
            <MetricCard label="启用规则" value={profile.activeRuleCount} />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <SectionCard
              title="负责老人范围"
              action={<Tag className="bg-primary/10 text-primary">{profile.managedElders.length} 位</Tag>}
            >
              {profile.managedElders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-5">
                  <p className="text-[14px] font-semibold text-foreground">暂无负责老人</p>
                </div>
              ) : (
                <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1 [scrollbar-color:rgba(15,23,42,0.28)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-2">
                  {profile.managedElders.map((elder) => (
                    <div
                      key={elder.id}
                      className="grid min-h-[86px] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-border bg-secondary/40 px-4 py-3 transition-colors duration-200 hover:bg-secondary/70"
                    >
                      <div className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-[14px] font-bold text-primary">
                        {elder.name.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[14px] font-extrabold text-foreground">{elder.name}</p>
                        <p className="mt-0.5 text-[12px] text-muted-foreground">{elder.livingType}</p>
                      </div>
                      <span className="shrink-0 text-[12px] font-semibold text-muted-foreground">{elder.id}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="最近操作记录"
              action={<Tag className="bg-primary/10 text-primary">{profile.recentAudits.length} 条</Tag>}
            >
              {profile.recentAudits.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-5">
                  <p className="text-[14px] font-semibold text-foreground">暂无操作记录</p>
                </div>
              ) : (
                <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1 [scrollbar-color:rgba(15,23,42,0.28)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-2">
                  {profile.recentAudits.map((audit) => (
                    <div
                      key={audit.id}
                      className="grid min-h-[86px] grid-cols-[auto_1fr_auto] items-center gap-3 rounded-2xl border border-border bg-secondary/40 px-4 py-3 transition-colors duration-200 hover:bg-secondary/70"
                    >
                      <span className="mt-1 h-2.5 w-2.5 rounded-full bg-primary" />
                      <div className="min-w-0">
                        <p className="text-[14px] font-extrabold text-foreground">{audit.type}</p>
                        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{audit.detail}</p>
                      </div>
                      <span className="shrink-0 text-[12px] font-semibold text-muted-foreground">{audit.createdAt}</span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}

      {/* 数据链路说明 */}
      <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-secondary/40 px-4 py-3">
        <Database className="h-4 w-4 shrink-0 text-primary" />
        <p className="text-[12px] leading-relaxed text-muted-foreground">
          本页数据来自后端 <span className="font-semibold text-foreground">/health</span> 与{" "}
          <span className="font-semibold text-foreground">/admin/profile</span> 接口，每 10 秒由全局状态轮询保持同步。
        </p>
        <Server className="ml-auto h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
    </div>
  );
}
