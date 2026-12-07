import { json, type RouteDefinition } from "../../common/http";
import { AlertsService } from "./alerts.service";

export function createAlertsRoutes(alertsService: AlertsService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/alerts",
      description: "List alerts",
      handler: ({ query }) =>
        json({
          items: alertsService.list({
            elderId: query.get("elderId") ?? undefined,
            type: (query.get("type") as "fall" | "psychology" | "scam" | null) ?? undefined,
            level: (query.get("level") as "L1" | "L2" | "L3" | "L4" | null) ?? undefined,
            status: (query.get("status") as "open" | "acked" | "closed" | null) ?? undefined
          })
        })
    },
    {
      method: "GET",
      path: "/alerts/:id",
      description: "Get alert detail",
      handler: ({ params }) => json({ item: alertsService.getById(params.id) })
    },
    {
      method: "POST",
      path: "/alerts/:id/ack",
      description: "Acknowledge alert",
      handler: ({ params, body }) =>
        json({ item: alertsService.acknowledge(params.id, (body ?? {}) as Record<string, string>) })
    },
    {
      method: "DELETE",
      path: "/alerts/:id",
      description: "Delete alert",
      handler: ({ params }) => json({ item: alertsService.deleteById(params.id) })
    }
  ];
}
