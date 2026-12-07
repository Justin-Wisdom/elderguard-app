import { json, type RouteDefinition } from "../../common/http";
import { EzvizService } from "./ezviz.service";

export function createEzvizRoutes(ezvizService: EzvizService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/ezviz/capabilities",
      description: "Get Ezviz integration capability summary",
      handler: () => json({ item: ezvizService.getCapabilities() })
    },
    {
      method: "POST",
      path: "/ezviz/access-token",
      description: "Issue Ezviz access token",
      handler: async () => json({ item: await ezvizService.issueAccessToken() })
    },
    {
      method: "GET",
      path: "/ezviz/live/:deviceId",
      description: "Get Ezviz live preview config for device",
      handler: async ({ params }) => json({ item: await ezvizService.getLiveStream(params.deviceId) })
    },
    {
      method: "GET",
      path: "/ezviz/live-config",
      description: "Get Ezviz live preview config by query or environment defaults",
      handler: async ({ query }) =>
        json({
          item: await ezvizService.getLiveStreamConfig({
            serial: query.get("serial") ?? undefined,
            deviceName: query.get("deviceName") ?? undefined,
            channelNo: query.get("channelNo") ?? undefined,
            verifyCode: query.get("verifyCode") ?? undefined
          })
        })
    },
    {
      method: "POST",
      path: "/ezviz/messages/callback",
      access: "public",
      description: "Receive Ezviz callback payload",
      handler: ({ body }) => json({ item: ezvizService.handleMessageCallback((body ?? {}) as never) })
    }
  ];
}
