import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "node:http";

export interface WebSocketNotification {
  type: "scam_event" | "chain_alert" | "confirmation" | "stats_update";
  data: Record<string, unknown>;
  timestamp: string;
}

class WebSocketManager {
  private wss: WebSocketServer | null = null;
  private clients: Set<WebSocket> = new Set();

  initialize(server: Server): void {
    this.wss = new WebSocketServer({ server });

    this.wss.on("connection", (ws) => {
      this.clients.add(ws);
      console.log(`[WebSocket] Client connected. Total clients: ${this.clients.size}`);

      ws.on("close", () => {
        this.clients.delete(ws);
        console.log(`[WebSocket] Client disconnected. Total clients: ${this.clients.size}`);
      });

      ws.on("error", (error) => {
        console.error("[WebSocket] Client error:", error);
        this.clients.delete(ws);
      });

      // Send welcome message
      ws.send(JSON.stringify({
        type: "connected",
        data: { message: "WebSocket connection established" },
        timestamp: new Date().toISOString()
      }));
    });

    console.log("[WebSocket] Server initialized");
  }

  broadcast(notification: WebSocketNotification): void {
    const message = JSON.stringify(notification);
    let sentCount = 0;

    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        sentCount++;
      }
    });

    if (sentCount > 0) {
      console.log(`[WebSocket] Broadcasted ${notification.type} to ${sentCount} clients`);
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }
}

export const webSocketManager = new WebSocketManager();
