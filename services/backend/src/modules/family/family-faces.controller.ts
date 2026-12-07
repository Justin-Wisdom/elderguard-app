import { HttpError, json, type RouteDefinition } from "../../common/http";
import { FamilyFacesService } from "./family-faces.service";

export function createFamilyFacesRoutes(service: FamilyFacesService): RouteDefinition[] {
  return [
    { method: "GET", path: "/family/faces", description: "List trusted household faces", handler: ({ query }) => json({ items: service.listFaces(query.get("elderId") ?? undefined) }) },
    {
      method: "POST", path: "/family/faces", description: "Register a trusted face with the stranger-recognition service",
      handler: async ({ body }) => {
        const input = (body ?? {}) as { elderId?: string; name?: string; relation?: string; photoBase64?: string };
        if (!input.elderId || !input.name || !input.relation || !input.photoBase64) throw new HttpError(400, "elderId, name, relation and photoBase64 are required");
        return json({ item: await service.registerFace(input as Required<typeof input>) }, 201);
      }
    },
    {
      method: "DELETE", path: "/family/faces/:id", description: "Delete a trusted face",
      handler: async ({ params }) => {
        if (!await service.deleteFace(params.id)) throw new HttpError(404, "Trusted face not found");
        return json({ item: { id: params.id, deleted: true } });
      }
    }
  ];
}
