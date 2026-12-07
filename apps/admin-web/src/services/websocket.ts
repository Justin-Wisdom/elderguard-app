import { BACKEND_BASE_URL } from "./backendApi";

export interface WebSocketNotification {
  type: "scam_event" | "chain_alert" | "confirmation" | "stats_update";
  data: Record<string, unknown>;
  timestamp: string;
}

type NotificationCallback = (notification: WebSocketNotification) => void;

class WebSocketClient {
  private ws: WebSocket | null = null;
  private callbacks: Set<NotificationCallback> = new Set();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private url: string = "";

  connect(): void {
    const backendUrl = new URL(BACKEND_BASE_URL);
    backendUrl.protocol = backendUrl.protocol === "https:" ? "wss:" : "ws:";
    backendUrl.pathname = "/ws";
    backendUrl.search = "";
    backendUrl.hash = "";
    this.url = backendUrl.toString();

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log("[WebSocket] Connected");
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const notification = JSON.parse(event.data) as WebSocketNotification;
          this.callbacks.forEach((callback) => callback(notification));
        } catch (error) {
          console.error("[WebSocket] Failed to parse message:", error);
        }
      };

      this.ws.onclose = () => {
        console.log("[WebSocket] Disconnected");
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error("[WebSocket] Error:", error);
      };
    } catch (error) {
      console.error("[WebSocket] Failed to connect:", error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;

    this.reconnectTimer = setTimeout(() => {
      console.log("[WebSocket] Attempting reconnect...");
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  subscribe(callback: NotificationCallback): () => void {
    this.callbacks.add(callback);
    return () => {
      this.callbacks.delete(callback);
    };
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.callbacks.clear();
  }
}

export const wsClient = new WebSocketClient();
