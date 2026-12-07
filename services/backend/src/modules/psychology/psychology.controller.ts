import { json, type RouteDefinition } from "../../common/http";
import { PsychologyService } from "./psychology.service";

export function createPsychologyRoutes(psychologyService: PsychologyService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/psychology/conversations",
      description: "List psychology conversation summaries",
      handler: ({ query }) =>
        json({
          items: psychologyService.listConversations({
            elderId: query.get("elderId") ?? undefined,
            limit: query.get("limit") ? Number(query.get("limit")) : undefined
          })
        })
    },
    {
      method: "POST",
      path: "/psychology/chat",
      access: "device",
      description: "Chat with the psychology companion and get a mental-health analysis",
      handler: async ({ body }) =>
        json({ item: await psychologyService.chat((body ?? {}) as never) }, 201)
    },
    {
      method: "DELETE",
      path: "/psychology/conversations/:id",
      description: "Delete psychology conversation summary",
      handler: ({ params }) => json({ item: psychologyService.deleteConversation(params.id) })
    }
  ];
}
