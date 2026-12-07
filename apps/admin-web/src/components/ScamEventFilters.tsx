interface ScamEventFiltersProps {
  onFilterChange: (filters: {
    type?: string;
    level?: string;
    startDate?: string;
    endDate?: string;
  }) => void;
}

export function ScamEventFilters({ onFilterChange }: ScamEventFiltersProps) {
  return (
    <div style={{
      display: "flex",
      gap: "16px",
      marginBottom: "20px",
      padding: "16px",
      background: "#f9fafb",
      borderRadius: "8px"
    }}>
      <div style={{ flex: 1 }}>
        <label style={{ display: "block", fontSize: "14px", fontWeight: "500", marginBottom: "4px" }}>
          事件类型
        </label>
        <select
          style={{
            width: "100%",
            padding: "8px",
            border: "1px solid #d1d5db",
            borderRadius: "6px"
          }}
          onChange={(e) => onFilterChange({ type: e.target.value || undefined })}
        >
          <option value="">全部类型</option>
          <option value="unknown_call">陌生来电</option>
          <option value="verification_hit">核验命中</option>
          <option value="open_bank_app">银行APP异常</option>
        </select>
      </div>

      <div style={{ flex: 1 }}>
        <label style={{ display: "block", fontSize: "14px", fontWeight: "500", marginBottom: "4px" }}>
          风险等级
        </label>
        <select
          style={{
            width: "100%",
            padding: "8px",
            border: "1px solid #d1d5db",
            borderRadius: "6px"
          }}
          onChange={(e) => onFilterChange({ level: e.target.value || undefined })}
        >
          <option value="">全部等级</option>
          <option value="L4">L4 - 极高风险</option>
          <option value="L3">L3 - 高风险</option>
          <option value="L2">L2 - 中风险</option>
          <option value="L1">L1 - 低风险</option>
        </select>
      </div>

      <div style={{ flex: 1 }}>
        <label style={{ display: "block", fontSize: "14px", fontWeight: "500", marginBottom: "4px" }}>
          开始日期
        </label>
        <input
          type="date"
          style={{
            width: "100%",
            padding: "8px",
            border: "1px solid #d1d5db",
            borderRadius: "6px"
          }}
          onChange={(e) => onFilterChange({ startDate: e.target.value || undefined })}
        />
      </div>

      <div style={{ flex: 1 }}>
        <label style={{ display: "block", fontSize: "14px", fontWeight: "500", marginBottom: "4px" }}>
          结束日期
        </label>
        <input
          type="date"
          style={{
            width: "100%",
            padding: "8px",
            border: "1px solid #d1d5db",
            borderRadius: "6px"
          }}
          onChange={(e) => onFilterChange({ endDate: e.target.value || undefined })}
        />
      </div>
    </div>
  );
}
