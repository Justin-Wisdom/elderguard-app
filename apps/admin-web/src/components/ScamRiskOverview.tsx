import { useEffect, useState } from "react";
import {
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { StatCard } from "./StatCard";
import { loadScamStats } from "../services/backendApi";
import type { ScamStatsData } from "../types/admin";

const PIE_COLORS = ["#ef4444", "#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899"];

export function ScamRiskOverview() {
  const [stats, setStats] = useState<ScamStatsData | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      const result = await loadScamStats();
      if (active) {
        setStats(result);
      }
    };

    void load();
    const timer = window.setInterval(() => void load(), 30000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const pieData =
    stats?.typeDistribution.map((item) => ({
      name: item.type,
      value: item.count
    })) ?? [];

  const lineData = stats?.dailyTrend ?? [];

  return (
    <section className="card">
      <h3 className="section-title">诈骗风险态势</h3>

      <div className="grid cols-4" style={{ marginBottom: "24px" }}>
        <StatCard
          title="今日诈骗事件数"
          value={String(stats?.totalEvents ?? 0)}
          note="今日检测到的可疑诈骗事件总数"
        />
        <StatCard
          title="高风险预警数"
          value={String(stats?.highRiskCount ?? 0)}
          note="L3/L4 级别高风险预警"
        />
        <StatCard
          title="待确认请求数"
          value={String(stats?.pendingConfirmCount ?? 0)}
          note="等待家属或管理员确认的事件"
        />
        <StatCard
          title="事件链触发次数"
          value={String(stats?.chainTriggerCount ?? 0)}
          note="诈骗事件链累计触发次数"
        />
      </div>

      {pieData.length === 0 && lineData.length === 0 ? (
        <p style={{ textAlign: "center", color: "#9ca3af", padding: "32px 0" }}>暂无统计数据</p>
      ) : (
        <div className="grid cols-2">
          {pieData.length > 0 ? (
            <div>
              <h4 className="section-title">诈骗类型分布</h4>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} 次`, "数量"]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ textAlign: "center", color: "#9ca3af" }}>暂无类型分布数据</p>
          )}

          {lineData.length > 0 ? (
            <div>
              <h4 className="section-title">7 日风险趋势</h4>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={lineData}>
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="count"
                    name="事件数"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ textAlign: "center", color: "#9ca3af" }}>暂无趋势数据</p>
          )}
        </div>
      )}
    </section>
  );
}
