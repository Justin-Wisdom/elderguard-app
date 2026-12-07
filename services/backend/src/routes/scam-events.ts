import { json, type RouteDefinition } from "../common/http";
import { memoryStore } from "../common/memory-store";
import { AlertsService } from "../modules/alerts/alerts.service";
import type { ChainConfig, CreateScamEventInput } from "../modules/scam/chain-types";
import { detectScamChain } from "../modules/scam/chain-detector";
import { ScamEventLogger } from "../modules/scam/event-logger";
import { buildScamStats } from "../modules/scam/scam-stats";
import { webSocketManager } from "../websocket/ScamWebSocket";

export function createScamEventRoutes(
  scamEventLogger: ScamEventLogger,
  alertsService: AlertsService
): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/scam/events",
      description: "Get all scam events with optional filters and pagination",
      handler: ({ query }) => {
        const allEvents = scamEventLogger.getAllEvents();

        // Filters
        const typeFilter = query.get("type");
        const levelFilter = query.get("level");
        const startDateFilter = query.get("startDate");
        const endDateFilter = query.get("endDate");

        let filtered = allEvents;

        if (typeFilter) {
          filtered = filtered.filter(e => e.type === typeFilter);
        }

        if (levelFilter) {
          filtered = filtered.filter(e => e.metadata?.riskLevel === levelFilter);
        }

        if (startDateFilter) {
          const start = new Date(startDateFilter);
          filtered = filtered.filter(e => new Date(e.timestamp) >= start);
        }

        if (endDateFilter) {
          const end = new Date(endDateFilter);
          end.setHours(23, 59, 59, 999);
          filtered = filtered.filter(e => new Date(e.timestamp) <= end);
        }

        // Pagination
        const page = parseInt(query.get("page") || "1");
        const pageSize = parseInt(query.get("pageSize") || "20");
        const total = filtered.length;
        const startIndex = (page - 1) * pageSize;
        const endIndex = startIndex + pageSize;
        const items = filtered.slice(startIndex, endIndex);

        return json({
          total,
          page,
          pageSize,
          items
        });
      }
    },
    {
      method: "GET",
      path: "/scam/stats",
      description: "Get scam statistics for dashboard",
      handler: () => {
        const state = memoryStore.snapshot();
        return json(buildScamStats({
          events: scamEventLogger.getAllEvents(),
          alerts: state.alerts,
          confirmations: state.confirmationRequests
        }));
      }
    },
    {
      method: "POST",
      path: "/scam/events",
      description: "Log a scam event for chain detection",
      handler: async ({ body }) => {
        const input = (body ?? {}) as Partial<CreateScamEventInput>;

        if (!input.elderId) {
          throw new Error("elderId is required");
        }
        if (!input.type) {
          throw new Error("type is required");
        }

        const transition = scamEventLogger.logAndDetect({
          elderId: input.elderId,
          type: input.type,
          source: input.source ?? "manual",
          metadata: input.metadata ?? {}
        });
        const event = transition.event;

        // A stranger visit is a safety alert in its own right; it does not
        // need to wait for the scam-chain threshold before reaching the UI.
        const strangerAlert = alertsService.ensureStrangerAlert(event);

        webSocketManager.broadcast({
          type: "scam_event",
          data: {
            id: event.id,
            elderId: event.elderId,
            type: event.type,
            weight: event.weight,
            timestamp: event.timestamp
          },
          timestamp: new Date().toISOString()
        });

        let chainAlertId: string | null = null;
        if (transition.triggeredNow) {
          const chainAlert = alertsService.create({
            elderId: event.elderId,
            type: "scam",
            level: transition.after.level === "L4" ? "L4" : "L3",
            title: "Scam event chain detected",
            summary:
              `Detected a chain of ${transition.after.events.length} events ` +
              `with total score ${transition.after.totalScore}`,
            actionHint: "提醒暂停转账，立即联系家属核实。",
            occurredAt: new Date().toISOString(),
            sourceDeviceIds: []
          });
          chainAlertId = chainAlert.id;
          webSocketManager.broadcast({
            type: "chain_alert",
            data: {
              alertId: chainAlert.id,
              elderId: event.elderId,
              level: transition.after.level,
              totalScore: transition.after.totalScore,
              eventIds: transition.after.events.map((item) => item.id)
            },
            timestamp: new Date().toISOString()
          });
        }

        webSocketManager.broadcast({
          type: "stats_update",
          data: {
            elderId: event.elderId,
            reason: "scam_event"
          },
          timestamp: new Date().toISOString()
        });

        return json({
          event,
          chainResult: transition.after,
          chainAlertId,
          alertId: strangerAlert?.id ?? null
        }, 201);
      }
    },
    {
      method: "GET",
      path: "/scam/events/:elderId",
      description: "Get scam events logged for a specific elder",
      handler: ({ params }) => {
        const { elderId } = params;
        const events = scamEventLogger.getEventsByElder(elderId);
        return json({ elderId, eventCount: events.length, events });
      }
    },
    {
      method: "GET",
      path: "/scam/chain/:elderId",
      description: "Get event chain visualization data for an elder",
      handler: ({ params }) => {
        const { elderId } = params;
        const events = scamEventLogger.getEventsByElder(elderId);
        const config = scamEventLogger.getConfigForElder(elderId);
        const chainResult = detectScamChain(events, config);

        // Build timeline data with cumulative scores
        const timeline = events
          .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
          .map((event, index) => {
            const cumulativeScore = events
              .slice(0, index + 1)
              .reduce((sum, e) => sum + e.weight, 0);

            return {
              ...event,
              index: index + 1,
              cumulativeScore,
              timeLabel: new Date(event.timestamp).toLocaleString('zh-CN')
            };
          });

        return json({
          elderId,
          config,
          chainResult: {
            hasChain: chainResult.hasChain,
            totalScore: chainResult.totalScore,
            level: chainResult.level,
            eventCount: chainResult.events.length
          },
          timeline,
          threshold: config.threshold,
          windowHours: config.windowHours
        });
      }
    },
    {
      method: "GET",
      path: "/scam/config",
      description: "Get current scam chain detection configuration",
      handler: () => {
        const config = scamEventLogger.getConfig();
        return json({ config });
      }
    },
    {
      method: "PUT",
      path: "/scam/config",
      description: "Update scam chain detection configuration",
      handler: async ({ body }) => {
        const config = (body ?? {}) as Partial<ChainConfig>;
        const updatedConfig = scamEventLogger.updateConfig(config as ChainConfig);
        return json({
          message: "Chain config updated successfully",
          config: updatedConfig
        });
      }
    }
  ];
}
