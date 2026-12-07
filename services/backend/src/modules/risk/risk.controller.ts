import { json, type RouteDefinition } from "../../common/http";
import { RiskService } from "./risk.service";

export function createRiskRoutes(riskService: RiskService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/risk/dashboard",
      description: "Get admin risk dashboard summary",
      handler: () => json({ item: riskService.getDashboard() })
    },
    {
      method: "GET",
      path: "/risk/elders/:id/summary",
      description: "Get per-elder risk summary",
      handler: ({ params }) => json({ item: riskService.getElderSummary(params.id) })
    },
    {
      method: "GET",
      path: "/risk/pipelines",
      description: "Get configured risk pipelines",
      handler: () => json({ item: riskService.getPipelines() })
    },
    {
      method: "GET",
      path: "/risk/policy",
      description: "Read versioned cross-domain risk policy",
      handler: () => json({ item: riskService.getPolicy() })
    },
    {
      method: "PATCH",
      path: "/risk/policy",
      access: "admin",
      description: "Version and audit cross-domain risk policy updates",
      handler: ({ body, user }) => json({ item: riskService.updatePolicy((body ?? {}) as never, user!.id) })
    },
    {
      method: "POST",
      path: "/risk/events/ingest",
      description: "Ingest normalized risk event",
      handler: ({ body }) => json({ item: riskService.ingestEvent((body ?? {}) as never) }, 201)
    }
  ];
}
