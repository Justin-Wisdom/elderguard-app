import { json, type RouteDefinition } from "../../common/http";
import { DevicesService } from "./devices.service";

export function createDevicesRoutes(devicesService: DevicesService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/devices",
      description: "List devices",
      handler: ({ query }) =>
        json({
          items: devicesService.list({
            elderId: query.get("elderId") ?? undefined,
            status: query.get("status") ?? undefined
          })
        })
    },
    {
      method: "GET",
      path: "/devices/:id",
      description: "Get device detail",
      handler: ({ params }) => json({ item: devicesService.getById(params.id) })
    },
    {
      method: "POST",
      path: "/devices",
      description: "Create a device record",
      handler: ({ body }) => json({ item: devicesService.create((body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "DELETE",
      path: "/devices/:id",
      description: "Delete a device record without deleting historical alerts",
      handler: ({ params }) => json({ item: devicesService.remove(params.id) })
    },
    {
      method: "PATCH",
      path: "/devices/:id",
      description: "Update editable device metadata",
      handler: ({ params, body }) => json({ item: devicesService.update(params.id, (body ?? {}) as Record<string, unknown>) })
    },
    {
      method: "POST",
      path: "/devices/bind",
      description: "Bind device to elder",
      handler: ({ body }) => json({ item: devicesService.bind((body ?? {}) as Record<string, string>) })
    }
  ];
}
