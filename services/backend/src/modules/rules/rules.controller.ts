import { json, type RouteDefinition } from "../../common/http";
import { RulesService } from "./rules.service";

export function createRulesRoutes(rulesService: RulesService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/rules",
      description: "List strategy rules",
      handler: () => json({ items: rulesService.list() })
    },
    {
      method: "PATCH",
      path: "/rules/:id",
      description: "Update strategy rule",
      handler: ({ params, body }) =>
        json({ item: rulesService.update(params.id, (body ?? {}) as Record<string, string>) })
    }
  ];
}
