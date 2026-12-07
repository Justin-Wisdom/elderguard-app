import { json, type RouteDefinition } from "../../common/http";
import { EldersService } from "./elders.service";

export function createEldersRoutes(eldersService: EldersService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/elders",
      description: "List elder profiles",
      handler: () => json({ items: eldersService.list() })
    },
    {
      method: "GET",
      path: "/elders/:id",
      description: "Get elder detail",
      handler: ({ params }) => json({ item: eldersService.getById(params.id) })
    },
    {
      method: "POST",
      path: "/elders",
      description: "Create elder profile",
      handler: ({ body }) =>
        json({ item: eldersService.create((body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "PATCH",
      path: "/elders/:id",
      description: "Update elder profile",
      handler: ({ params, body }) =>
        json({ item: eldersService.update(params.id, (body ?? {}) as Record<string, unknown>) })
    }
  ];
}
