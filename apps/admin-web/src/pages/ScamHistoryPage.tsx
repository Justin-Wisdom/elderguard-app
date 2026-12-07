import { useEffect, useState } from "react";
import { BACKEND_BASE_URL, fetchJson } from "../services/backendApi";
import { ScamEventFilters } from "../components/ScamEventFilters";
import { ScamEventDetailModal } from "../components/ScamEventDetailModal";
import { Pagination } from "../components/Pagination";

interface ScamEvent {
  id: string;
  elderId: string;
  type: string;
  source: string;
  weight: number;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

interface ScamHistoryResponse {
  total: number;
  page: number;
  pageSize: number;
  items: ScamEvent[];
}

const typeLabels: Record<string, string> = {
  unknown_call: "陌生来电",
  verification_hit: "核验命中",
  open_bank_app: "银行APP异常",
  download_unknown_app: "下载陌生App",
  screen_share_detected: "开启远程控制",
  open_transfer_page: "打开转账页面",
  call_forwarding_set: "设置呼叫转移",
  identity_info_leaked: "身份信息泄露"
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

function getDescription(event: ScamEvent): string {
  const type = typeLabels[event.type] || event.type;
  const source = event.source || "系统检测";
  return `从 ${source} 检测到${type}，权重 ${event.weight} 分`;
}

export function ScamHistoryPage() {
  const [events, setEvents] = useState<ScamEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [selectedEvent, setSelectedEvent] = useState<ScamEvent | null>(null);
  const [filters, setFilters] = useState<{
    type?: string;
    level?: string;
    startDate?: string;
    endDate?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize)
      });

      if (filters.type) params.append("type", filters.type);
      if (filters.level) params.append("level", filters.level);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const response = await fetchJson<ScamHistoryResponse>(`/scam/events?${params}`);
      setEvents(response.data.items);
      setTotal(response.data.total);
    } catch (error) {
      console.error("Failed to load scam events:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [page, pageSize, filters]);

  const handleFilterChange = (newFilters: typeof filters) => {
    setFilters(newFilters);
    setPage(1);
  };

  const handleExport = (format: "csv" | "excel") => {
    const params = new URLSearchParams();
    if (filters.type) params.append("type", filters.type);
    if (filters.level) params.append("level", filters.level);
    if (filters.startDate) params.append("startDate", filters.startDate);
    if (filters.endDate) params.append("endDate", filters.endDate);

    const path = format === "csv"
      ? `/scam/analyses/export/csv`
      : `/scam/analyses/export/excel`;

    const url = `${BACKEND_BASE_URL}${path}?${params}`;
    window.open(url, "_blank");
  };

  return (
    <div className="grid">
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "16px" }}>
          <div>
            <h2 style={{ marginTop: 0 }}>诈骗事件历史</h2>
            <p style={{ color: "#6b7280", fontSize: "14px", margin: 0 }}>
              查看所有诈骗事件的详细历史记录
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              onClick={() => handleExport("csv")}
              className="secondary-button"
              style={{ fontSize: "13px", padding: "6px 14px" }}
              title="导出为 CSV"
            >
              ↓ CSV
            </button>
            <button
              onClick={() => handleExport("excel")}
              className="primary-button"
              style={{ fontSize: "13px", padding: "6px 14px" }}
              title="导出为 Excel"
            >
              ↓ Excel
            </button>
          </div>
        </div>

        <ScamEventFilters onFilterChange={handleFilterChange} />

        {loading ? (
          <div style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
            加载中...
          </div>
        ) : events.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
            暂无数据
          </div>
        ) : (
          <>
            <div className="table" style={{ marginBottom: "16px" }}>
              <div className="table-header">
                <div className="table-cell" style={{ width: "150px" }}>事件类型</div>
                <div className="table-cell" style={{ width: "150px" }}>老人ID</div>
                <div className="table-cell" style={{ width: "100px" }}>风险等级</div>
                <div className="table-cell" style={{ width: "180px" }}>发生时间</div>
                <div className="table-cell" style={{ width: "80px" }}>权重</div>
                <div className="table-cell" style={{ flex: 1 }}>描述</div>
                <div className="table-cell" style={{ width: "100px" }}>操作</div>
              </div>
              {events.map((event) => {
                const riskLevel = getRiskLevel(event.weight);
                return (
                  <div key={event.id} className="table-row">
                    <div className="table-cell" style={{ width: "150px" }}>
                      {typeLabels[event.type] || event.type}
                    </div>
                    <div className="table-cell" style={{ width: "150px" }}>
                      {event.elderId}
                    </div>
                    <div className="table-cell" style={{ width: "100px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "2px 8px",
                          borderRadius: "12px",
                          background: levelColors[riskLevel] || "#6b7280",
                          color: "white",
                          fontSize: "12px",
                          fontWeight: "500"
                        }}
                      >
                        {riskLevel}
                      </span>
                    </div>
                    <div className="table-cell" style={{ width: "180px" }}>
                      {new Date(event.timestamp).toLocaleString("zh-CN")}
                    </div>
                    <div className="table-cell" style={{ width: "80px" }}>
                      {event.weight} 分
                    </div>
                    <div className="table-cell" style={{ flex: 1 }}>
                      {getDescription(event)}
                    </div>
                    <div className="table-cell" style={{ width: "100px" }}>
                      <button
                        onClick={() => setSelectedEvent(event)}
                        className="btn-secondary"
                        style={{ fontSize: "14px" }}
                      >
                        详情
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              currentPage={page}
              totalPages={Math.ceil(total / pageSize)}
              total={total}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </>
        )}
      </div>

      {selectedEvent && (
        <ScamEventDetailModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
