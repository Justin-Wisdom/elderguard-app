import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface TrendData {
  date: string;
  events: number;
  highRisk: number;
}

export function ScamTrendChart({ data }: { data: TrendData[] }) {
  if (!data || data.length === 0) {
    return (
      <div style={{
        background: "white",
        borderRadius: "8px",
        padding: "24px",
        border: "1px solid #e5e7eb",
        textAlign: "center",
        color: "#9ca3af"
      }}>
        暂无趋势数据
      </div>
    );
  }

  return (
    <div style={{
      background: "white",
      borderRadius: "8px",
      padding: "24px",
      border: "1px solid #e5e7eb"
    }}>
      <h3 style={{ margin: "0 0 16px 0", fontSize: "16px", fontWeight: "600", color: "#374151" }}>
        7天诈骗风险趋势
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis
            dataKey="date"
            stroke="#6b7280"
            style={{ fontSize: "12px" }}
          />
          <YAxis stroke="#6b7280" style={{ fontSize: "12px" }} />
          <Tooltip
            contentStyle={{
              background: "white",
              border: "1px solid #e5e7eb",
              borderRadius: "6px"
            }}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="events"
            stroke="#3b82f6"
            strokeWidth={2}
            name="总事件数"
            dot={{ fill: "#3b82f6", r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="highRisk"
            stroke="#ef4444"
            strokeWidth={2}
            name="高风险事件"
            dot={{ fill: "#ef4444", r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
