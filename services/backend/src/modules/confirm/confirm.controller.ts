import { json, type RouteDefinition } from "../../common/http";
import type { ConfirmationRequest } from "../../common/types";
import { ConfirmService } from "./confirm.service";

export function createConfirmRoutes(confirmService: ConfirmService): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/confirm/requests",
      description: "List confirmation requests, optionally filtered by elderId and status",
      handler: ({ query }) => {
        const elderId = query.get("elderId") || undefined;
        const status = query.get("status") as ConfirmationRequest["status"] | null;
        const requests = confirmService.listRequests({
          elderId,
          status: status || undefined
        });
        return json({ items: requests });
      }
    },
    {
      method: "POST",
      path: "/confirm/requests",
      description: "Create a new confirmation request",
      handler: ({ body }) => {
        const request = confirmService.createRequest(body as any);
        return json({ item: request }, 201);
      }
    },
    {
      method: "GET",
      path: "/confirm/requests/:id",
      description: "Get a single confirmation request by ID",
      handler: ({ params }) => {
        const request = confirmService.getRequest(params.id);
        if (!request) {
          return json({ error: "Confirmation request not found" }, 404);
        }
        return json({ item: request });
      }
    },
    {
      method: "POST",
      path: "/confirm/requests/:id/respond",
      description: "Respond to a confirmation request with confirmed or false_positive",
      handler: ({ params, body }) => {
        const { status, respondedBy, responseNote } = (body ?? {}) as {
          status?: string;
          respondedBy?: string;
          responseNote?: string;
        };

        if (!status || !["confirmed", "false_positive"].includes(status)) {
          return json({ error: "status must be 'confirmed' or 'false_positive'" }, 400);
        }

        if (!respondedBy) {
          return json({ error: "respondedBy is required" }, 400);
        }

        const updated = confirmService.respondToRequest(
          params.id,
          status as "confirmed" | "false_positive",
          respondedBy,
          responseNote
        );

        if (!updated) {
          return json({ error: "Confirmation request not found" }, 404);
        }

        return json({ item: updated });
      }
    }
  ];
}
