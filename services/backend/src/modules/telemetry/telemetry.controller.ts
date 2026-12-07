import { json, type RouteDefinition } from "../../common/http";
import { TelemetryService } from "./telemetry.service";

export function createTelemetryRoutes(telemetryService: TelemetryService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/telemetry/wt901/latest",
      description: "Get latest WT901 telemetry sample",
      handler: ({ query }) =>
        json({
          item: telemetryService.getLatestWt901Telemetry(query.get("elderId") ?? undefined)
        })
    },
    {
      method: "GET",
      path: "/telemetry/wt901/history",
      description: "List WT901 telemetry samples",
      handler: ({ query }) =>
        json({
          items: telemetryService.listWt901Telemetry({
            elderId: query.get("elderId") ?? undefined,
            limit: Number(query.get("limit") ?? 20)
          })
        })
    },
    {
      method: "GET",
      path: "/telemetry/wt901/connections",
      description: "List WT901 connection states",
      handler: ({ query }) =>
        json({
          items: telemetryService.listWt901Connections({
            elderId: query.get("elderId") ?? undefined
          })
        })
    },
    {
      method: "POST",
      path: "/telemetry/wt901/ingest",
      access: "device",
      description: "Ingest WT901 telemetry sample",
      handler: async ({ body }) => json({ item: await telemetryService.ingestWt901Telemetry((body ?? {}) as never) }, 201)
    },
    {
      method: "POST",
      path: "/telemetry/wt901/ingest-batch",
      access: "device",
      description: "Ingest a short ordered batch of WT901 telemetry samples",
      handler: async ({ body }) => {
        const samples = (body as { samples?: unknown } | undefined)?.samples;
        return json({ item: await telemetryService.ingestWt901TelemetryBatch(samples as never[]) }, 201);
      }
    },
    {
      method: "POST",
      path: "/telemetry/wt901/connection",
      access: "device",
      description: "Update WT901 connection state",
      handler: ({ body }) => json({ item: telemetryService.updateWt901Connection((body ?? {}) as never) })
    }
  ];
}
