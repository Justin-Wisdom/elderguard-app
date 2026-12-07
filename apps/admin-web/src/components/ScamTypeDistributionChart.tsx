import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

interface ScamTypeData {
  name: string;
  value: number;
}

const COLORS = ["#ef4444", "#f59e0b", "#3b82f6", "#10b981", "#8b5cf6", "#ec4899", "#6b7280"];

export function ScamTypeDistributionChart({ data }: { data: ScamTypeData[] }) {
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
        暂无诈骗类型分布数据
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
        诈骗类型分布
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
            label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}
          >
            {data.map((_, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value) => [`${value} 次`, "数量"]} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
