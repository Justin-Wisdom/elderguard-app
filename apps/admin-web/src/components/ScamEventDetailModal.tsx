interface ScamEventDetailModalProps {
  event: {
    id: string;
    elderId: string;
    type: string;
    source: string;
    weight: number;
    timestamp: string;
    metadata?: Record<string, unknown>;
  };
  onClose: () => void;
}

const typeLabels: Record<string, string> = {
  unknown_call: "陌生来电",
  verification_hit: "核验命中",
  open_bank_app: "银行APP异常"
};

const levelColors: Record<string, string> = {
  L4: "#dc2626",
  L3: "#f59e0b",
  L2: "#3b82f6",
  L1: "#6b7280"
};

function getRiskLevel(weight: number): string {
  if (weight >= 50) return "L4";
  if (weight >= 40) return "L3";
  if (weight >= 25) return "L2";
  return "L1";
}

export function ScamEventDetailModal({ event, onClose }: ScamEventDetailModalProps) {
  const riskLevel = getRiskLevel(event.weight);
  const type = typeLabels[event.type] || event.type;

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "rgba(0, 0, 0, 0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000
    }} onClick={onClose}>
      <div style={{
        background: "white",
        borderRadius: "12px",
        padding: "24px",
        maxWidth: "600px",
        width: "90%",
        maxHeight: "80vh",
        overflow: "auto"
      }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "20px" }}>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "600" }}>事件详情</h2>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: "24px",
              cursor: "pointer",
              color: "#6b7280"
            }}
          >
            ×
          </button>
        </div>

        <div style={{ display: "grid", gap: "16px" }}>
          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>事件ID</div>
            <div style={{ fontSize: "16px", fontWeight: "500", fontFamily: "monospace" }}>{event.id}</div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>事件类型</div>
            <div style={{ fontSize: "16px", fontWeight: "500" }}>{type}</div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>风险等级</div>
            <div
              style={{
                display: "inline-block",
                padding: "4px 12px",
                borderRadius: "16px",
                background: levelColors[riskLevel] || "#6b7280",
                color: "white",
                fontSize: "14px",
                fontWeight: "500"
              }}
            >
              {riskLevel}
            </div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>老人信息</div>
            <div style={{ fontSize: "16px", fontWeight: "500" }}>{event.elderId}</div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>来源</div>
            <div style={{ fontSize: "16px" }}>{event.source || "系统检测"}</div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>发生时间</div>
            <div style={{ fontSize: "16px" }}>{new Date(event.timestamp).toLocaleString("zh-CN")}</div>
          </div>

          <div>
            <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "4px" }}>权重分数</div>
            <div style={{ fontSize: "16px", fontWeight: "500" }}>{event.weight} 分</div>
          </div>

          {event.metadata && Object.keys(event.metadata).length > 0 && (
            <div>
              <div style={{ fontSize: "14px", color: "#6b7280", marginBottom: "8px" }}>元数据</div>
              <div style={{
                padding: "12px",
                background: "#f9fafb",
                borderRadius: "6px",
                fontSize: "14px"
              }}>
                {Object.entries(event.metadata).map(([key, value]) => (
                  <div key={key} style={{ marginBottom: "4px" }}>
                    <span style={{ fontWeight: "500", color: "#374151" }}>{key}:</span>{" "}
                    <span style={{ color: "#6b7280" }}>{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: "24px", display: "flex", justifyContent: "flex-end", gap: "12px" }}>
          <button
            onClick={onClose}
            style={{
              padding: "8px 20px",
              background: "#f3f4f6",
              border: "1px solid #d1d5db",
              borderRadius: "6px",
              cursor: "pointer",
              fontSize: "14px"
            }}
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
