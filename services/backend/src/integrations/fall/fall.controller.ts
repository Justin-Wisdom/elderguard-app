import { json, type RouteContext, type RouteDefinition } from "../../common/http";
import { FallIntegrationService } from "./fall.service";
import type { LlmProfileStore } from "../../common/llm-profiles";

export function createFallRoutes(fallService: FallIntegrationService, llmProfiles?: LlmProfileStore): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/fall/overview",
      description: "Get fall monitor overview from the fall service",
      handler: async ({ user }) => json({ item: await fallService.getOverview(user?.role === "admin") })
    },
    ...(llmProfiles ? [{
      method: "POST" as const,
      path: "/fall/events/:id/report",
      description: "Generate a multimodal fall report from skeleton evidence and WT901 telemetry",
      handler: async ({ params }: RouteContext) => json({ item: await fallService.generateMultimodalReport(params.id, llmProfiles) })
    }] : [])
  ];
}
