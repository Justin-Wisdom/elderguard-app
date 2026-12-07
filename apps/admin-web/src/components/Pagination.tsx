interface PaginationProps {
  currentPage: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function Pagination({
  currentPage,
  totalPages,
  total,
  pageSize,
  onPageChange,
  onPageSizeChange
}: PaginationProps) {
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, total);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 7;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);

      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  if (totalPages <= 1) return null;

  return (
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "12px 0",
      borderTop: "1px solid #e5e7eb",
      marginTop: "16px"
    }}>
      <div style={{ fontSize: "14px", color: "#6b7280" }}>
        显示 {startItem}-{endItem} 条，共 {total} 条
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          style={{
            marginLeft: "12px",
            padding: "4px 8px",
            border: "1px solid #d1d5db",
            borderRadius: "4px",
            fontSize: "14px"
          }}
        >
          <option value={10}>10 条/页</option>
          <option value={20}>20 条/页</option>
          <option value={50}>50 条/页</option>
        </select>
      </div>

      <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          style={{
            padding: "6px 12px",
            border: "1px solid #d1d5db",
            borderRadius: "4px",
            background: currentPage <= 1 ? "#f3f4f6" : "white",
            color: currentPage <= 1 ? "#9ca3af" : "#374151",
            cursor: currentPage <= 1 ? "not-allowed" : "pointer",
            fontSize: "14px"
          }}
        >
          上一页
        </button>

        {getPageNumbers().map((page, idx) =>
          typeof page === "string" ? (
            <span key={`ellipsis-${idx}`} style={{ padding: "6px 4px", color: "#9ca3af" }}>
              …
            </span>
          ) : (
            <button
              key={page}
              onClick={() => onPageChange(page)}
              style={{
                padding: "6px 12px",
                border: page === currentPage ? "1px solid #3b82f6" : "1px solid #d1d5db",
                borderRadius: "4px",
                background: page === currentPage ? "#3b82f6" : "white",
                color: page === currentPage ? "white" : "#374151",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: page === currentPage ? "600" : "400"
              }}
            >
              {page}
            </button>
          )
        )}

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          style={{
            padding: "6px 12px",
            border: "1px solid #d1d5db",
            borderRadius: "4px",
            background: currentPage >= totalPages ? "#f3f4f6" : "white",
            color: currentPage >= totalPages ? "#9ca3af" : "#374151",
            cursor: currentPage >= totalPages ? "not-allowed" : "pointer",
            fontSize: "14px"
          }}
        >
          下一页
        </button>
      </div>
    </div>
  );
}
