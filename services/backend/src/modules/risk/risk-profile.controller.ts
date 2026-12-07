import { HttpError, json, type RouteDefinition } from "../../common/http";
import type { RiskProfileService } from "./risk-profile.service";

export function createRiskProfileRoutes(service: RiskProfileService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/risk/profile/:elderId",
      description: "获取老人个性化风险画像",
      handler: async (req) => {
        const elderId = (req.params as Record<string, string>)["elderId"];
        if (!elderId) {
          throw new HttpError(400, "elderId is required");
        }
        const profile = service.getProfile(elderId);
        return json({ item: profile ?? null });
      }
    },
    {
      method: "POST",
      path: "/risk/profile/:elderId/generate",
      description: "生成/刷新老人个性化风险画像（调用 LLM）",
      handler: async (req) => {
        const elderId = (req.params as Record<string, string>)["elderId"];
        if (!elderId) {
          throw new HttpError(400, "elderId is required");
        }
        const profile = await service.generateProfile(elderId);
        return json({ item: profile });
      }
    }
  ];
}
