import { json, type RouteDefinition } from "../../common/http";
import { FaceSecurityService } from "./face-security.service";

export function createFaceSecurityRoutes(faceSecurityService: FaceSecurityService): RouteDefinition[] {
  return [
    {
      method: "POST",
      path: "/face-security/analyze",
      access: "device-or-authenticated",
      description: "Analyze an elder-selected photo or a management-submitted face image",
      handler: async ({ body }) =>
        json({ item: await faceSecurityService.analyze((body ?? {}) as { imageBase64?: unknown }) })
    }
  ];
}
