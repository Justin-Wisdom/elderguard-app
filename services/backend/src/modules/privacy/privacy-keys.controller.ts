import { appConfig } from "../../app.config";
import { HttpError, json, rawSent, type RouteDefinition } from "../../common/http";
import { PrivacyKeysService } from "./privacy-keys.service";
import { FallIntegrationService } from "../../integrations/fall/fall.service";

export function createPrivacyKeyRoutes(service: PrivacyKeysService, fallService: FallIntegrationService): RouteDefinition[] {
  return [
    {
      method: "POST", path: "/privacy/evidence-keys", access: "authenticated", description: "Register an Android-held public key for encrypted evidence",
      handler: ({ user, body }) => json({ item: service.register(user!, (body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "GET", path: "/privacy/elders/:elderId/evidence-keys", access: "authenticated", description: "List authorized encrypted evidence recipients",
      handler: ({ user, params, query }) => json({ items: service.listForUser(user!, params.elderId, query.get("includeRevoked") === "true") })
    },
    {
      method: "DELETE", path: "/privacy/evidence-keys/:id", access: "authenticated", description: "Revoke a recipient from future encrypted evidence",
      handler: ({ user, params }) => { service.revoke(user!, params.id); return rawSent(); }
    },
    {
      method: "GET", path: "/privacy/elders/:elderId/evidence/:eventId", access: "authenticated", description: "Download encrypted event evidence for local family-side decryption",
      handler: async ({ user, params, query, res }) => {
        service.requireElderAccess(user!, params.elderId);
        const requestedKeyId = String(query.get("recipientKeyId") ?? "").trim();
        const key = service.listOwnedKeys(user!, params.elderId).find((item) =>
          item.ownerUserId === user!.id && (!requestedKeyId || item.id === requestedKeyId)
        );
        if (!key) throw new HttpError(403, "Register this device public key before opening encrypted evidence");
        const asset = await fallService.downloadEncryptedEvidence(params.eventId, key.id);
        res.writeHead(200, {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename=\"${asset.filename}\"`,
          "Content-Length": String(asset.content.byteLength),
          "X-ElderGuard-Wrapped-Key": asset.wrappedKeyBase64,
          "X-ElderGuard-Evidence-Format": asset.format,
          "Cache-Control": "no-store"
        });
        res.end(Buffer.from(asset.content));
        return rawSent();
      }
    },
    {
      method: "GET", path: "/privacy/edge/elders/:elderId/recipients", access: "public", description: "Edge-only public keys for event data-key wrapping",
      handler: ({ req, params }) => { requireEdgeToken(req); return json({ items: service.listForEdge(params.elderId) }); }
    }
  ];
}

function requireEdgeToken(req: import("node:http").IncomingMessage) {
  if (!appConfig.edgeIngestToken) throw new HttpError(503, "Edge recipient access is not configured");
  if (req.headers["x-elderguard-edge-token"] !== appConfig.edgeIngestToken) {
    throw new HttpError(401, "Invalid edge token");
  }
}
