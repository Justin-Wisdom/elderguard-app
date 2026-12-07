import { useEffect, useRef, useState } from "react";
import { wsClient, type WebSocketNotification } from "../services/websocket";

interface NotificationItem extends WebSocketNotification {
  id: string;
}

export function NotificationBell() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    wsClient.connect();

    const unsubscribe = wsClient.subscribe((notification) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setNotifications((prev) => [
        { ...notification, id },
        ...prev.slice(0, 49) // Keep last 50 notifications
      ]);
    });

    return () => {
      unsubscribe();
      wsClient.disconnect();
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const getTypeLabel = (type: string): string => {
    switch (type) {
      case "scam_event":
        return "诈骗事件";
      case "chain_alert":
        return "链检测告警";
      case "confirmation":
        return "家属确认";
      case "stats_update":
        return "统计更新";
      default:
        return type;
    }
  };

  const getTypeColor = (type: string): string => {
    switch (type) {
      case "scam_event":
        return "#f59e0b";
      case "chain_alert":
        return "#dc2626";
      case "confirmation":
        return "#3b82f6";
      case "stats_update":
        return "#10b981";
      default:
        return "#6b7280";
    }
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  return (
    <div style={{ position: "relative" }} ref={panelRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          position: "relative",
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "8px",
          fontSize: "20px"
        }}
        aria-label="通知"
      >
        🔔
        {notifications.length > 0 && (
          <span
            style={{
              position: "absolute",
              top: "4px",
              right: "4px",
              background: "#dc2626",
              color: "white",
              borderRadius: "10px",
              padding: "2px 6px",
              fontSize: "11px",
              fontWeight: "600",
              minWidth: "18px",
              textAlign: "center"
            }}
          >
            {notifications.length > 99 ? "99+" : notifications.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            right: 0,
            width: "400px",
            maxHeight: "600px",
            background: "white",
            borderRadius: "8px",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
            overflow: "hidden",
            zIndex: 1000
          }}
        >
          <div
            style={{
              padding: "16px",
              borderBottom: "1px solid #e5e7eb",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <h3 style={{ margin: 0, fontSize: "16px", fontWeight: "600" }}>
              通知
            </h3>
            {notifications.length > 0 && (
              <button
                onClick={clearNotifications}
                style={{
                  background: "none",
                  border: "none",
                  color: "#3b82f6",
                  cursor: "pointer",
                  fontSize: "14px"
                }}
              >
                清除全部
              </button>
            )}
          </div>

          <div
            style={{
              maxHeight: "520px",
              overflowY: "auto"
            }}
          >
            {notifications.length === 0 ? (
              <div
                style={{
                  padding: "40px 20px",
                  textAlign: "center",
                  color: "#6b7280"
                }}
              >
                暂无通知
              </div>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  style={{
                    padding: "12px 16px",
                    borderBottom: "1px solid #f3f4f6",
                    borderLeft: `3px solid ${getTypeColor(notification.type)}`
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: "4px"
                    }}
                  >
                    <span
                      style={{
                        fontSize: "13px",
                        fontWeight: "600",
                        color: getTypeColor(notification.type)
                      }}
                    >
                      {getTypeLabel(notification.type)}
                    </span>
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#9ca3af"
                      }}
                    >
                      {new Date(notification.timestamp).toLocaleTimeString("zh-CN")}
                    </span>
                  </div>
                  <div style={{ fontSize: "14px", color: "#374151" }}>
                    {JSON.stringify(notification.data)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
