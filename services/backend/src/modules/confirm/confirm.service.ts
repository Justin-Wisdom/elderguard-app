import { memoryStore } from "../../common/memory-store";
import type { ConfirmationRequest } from "../../common/types";
import { webSocketManager } from "../../websocket/ScamWebSocket";

export class ConfirmService {
  createRequest(data: Omit<ConfirmationRequest, "id" | "status" | "createdAt">): ConfirmationRequest {
    const request: ConfirmationRequest = {
      id: `confirm-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      ...data,
      status: "pending",
      createdAt: new Date().toISOString()
    };
    memoryStore.addConfirmationRequest(request);
    memoryStore.pushAudit("confirm.create", `Created confirmation request ${request.id} for elder ${request.elderId}`);

    // Broadcast new confirmation request via WebSocket
    webSocketManager.broadcast({
      type: "confirmation",
      data: {
        action: "created",
        requestId: request.id,
        elderId: request.elderId,
        scamType: request.scamType,
        summary: request.summary
      },
      timestamp: new Date().toISOString()
    });
    webSocketManager.broadcast({
      type: "stats_update",
      data: {
        reason: "confirmation",
        elderId: request.elderId
      },
      timestamp: new Date().toISOString()
    });

    return request;
  }

  listRequests(filter?: { elderId?: string; status?: ConfirmationRequest["status"] }): ConfirmationRequest[] {
    return memoryStore.getConfirmationRequests(filter);
  }

  getRequest(id: string): ConfirmationRequest | undefined {
    return memoryStore.getConfirmationRequest(id);
  }

  respondToRequest(
    id: string,
    status: "confirmed" | "false_positive",
    respondedBy: string,
    responseNote?: string
  ): ConfirmationRequest | undefined {
    const updated = memoryStore.updateConfirmationRequest(id, {
      status,
      respondedAt: new Date().toISOString(),
      respondedBy,
      responseNote
    });
    if (updated) {
      memoryStore.pushAudit("confirm.respond", `User ${respondedBy} responded to confirmation ${id} with status ${status}`);

      // Broadcast confirmation response via WebSocket
      webSocketManager.broadcast({
        type: "confirmation",
        data: {
          action: "responded",
          requestId: id,
          status,
          respondedBy,
          elderId: updated.elderId
        },
        timestamp: new Date().toISOString()
      });
      webSocketManager.broadcast({
        type: "stats_update",
        data: {
          reason: "confirmation",
          elderId: updated.elderId
        },
        timestamp: new Date().toISOString()
      });
    }
    return updated;
  }
}
