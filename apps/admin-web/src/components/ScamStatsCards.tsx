interface ScamStatsData {
  todayEvents: number;
  highRiskAlerts: number;
  pendingConfirmations: number;
  detectionAccuracy: number;
}

export function ScamStatsCards({ data }: { data: ScamStatsData }) {
  const cards = [
    {
      label: "今日诈骗事件",
      value: data.todayEvents,
      color: "#3b82f6",
      bg: "#eff6ff"
    },
    {
      label: "高风险预警",
      value: data.highRiskAlerts,
      color: "#ef4444",
      bg: "#fef2f2"
    },
    {
      label: "待家属确认",
      value: data.pendingConfirmations,
      color: "#f59e0b",
      bg: "#fffbeb"
    },
    {
      label: "检测准确率",
      value: `${data.detectionAccuracy}%`,
      color: "#10b981",
      bg: "#ecfdf5"
    }
  ];

  return (
    <div style={{
      display: "grid",
      gridTemplateColumns: "repeat(4, 1fr)",
      gap: "16px",
      marginBottom: "24px"
    }}>
      {cards.map((card) => (
        <div
          key={card.label}
          style={{
            background: card.bg,
            borderRadius: "8px",
            padding: "20px",
            borderLeft: `4px solid ${card.color}`
          }}
        >
          <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "8px" }}>
            {card.label}
          </div>
          <div style={{ fontSize: "32px", fontWeight: "700", color: card.color }}>
            {card.value}
          </div>
        </div>
      ))}
    </div>
  );
}
