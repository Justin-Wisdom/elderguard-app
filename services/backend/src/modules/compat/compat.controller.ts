import { HttpError, json, type RouteDefinition } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import { EzvizService } from "../../integrations/ezviz/ezviz.service";
import { AlertsService } from "../alerts/alerts.service";
import { AuthService } from "../auth/auth.service";
import { DevicesService } from "../devices/devices.service";
import { EldersService } from "../elders/elders.service";
import { RiskService } from "../risk/risk.service";
import { RulesService } from "../rules/rules.service";
import { TelemetryService } from "../telemetry/telemetry.service";
import { PsychologyService } from "../psychology/psychology.service";
import type { AuthPrincipal } from "../../common/auth";

export function createCompatRoutes(services: {
  alertsService: AlertsService;
  authService: AuthService;
  devicesService: DevicesService;
  eldersService: EldersService;
  ezvizService: EzvizService;
  riskService: RiskService;
  rulesService: RulesService;
  telemetryService: TelemetryService;
  psychologyService: PsychologyService;
}): RouteDefinition[] {
  const {
    alertsService,
    authService,
    devicesService,
    eldersService,
    ezvizService,
    riskService,
    rulesService,
    telemetryService,
    psychologyService
  } = services;

  return [
    {
      method: "GET",
      path: "/admin/profile",
      access: "admin",
      description: "Compatibility alias for admin profile",
      handler: ({ user }) => json({ item: authService.getAdminProfile(user) })
    },
    {
      method: "GET",
      path: "/admin/elders",
      access: "admin",
      description: "Compatibility alias for admin elder list",
      handler: () => json({ items: eldersService.list() })
    },
    {
      method: "GET",
      path: "/admin/elders/:id",
      access: "admin",
      description: "Compatibility alias for admin elder detail",
      handler: ({ params }) => json({ item: eldersService.getById(params.id) })
    },
    {
      method: "POST",
      path: "/admin/elders",
      access: "admin",
      description: "Compatibility alias for admin elder create",
      handler: ({ body }) => json({ item: eldersService.create((body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "PATCH",
      path: "/admin/elders/:id",
      access: "admin",
      description: "Compatibility alias for admin elder update",
      handler: ({ params, body }) =>
        json({ item: eldersService.update(params.id, (body ?? {}) as Record<string, unknown>) })
    },
    {
      method: "GET",
      path: "/admin/devices",
      access: "admin",
      description: "Compatibility alias for admin device list",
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
      path: "/admin/devices/:id",
      access: "admin",
      description: "Compatibility alias for admin device detail",
      handler: ({ params }) => json({ item: devicesService.getById(params.id) })
    },
    {
      method: "POST",
      path: "/admin/devices",
      access: "admin",
      description: "Compatibility alias for admin device create",
      handler: ({ body }) => json({ item: devicesService.create((body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "DELETE",
      path: "/admin/devices/:id",
      access: "admin",
      description: "Compatibility alias for admin device delete",
      handler: ({ params }) => json({ item: devicesService.remove(params.id) })
    },
    {
      method: "POST",
      path: "/admin/devices/bind",
      access: "admin",
      description: "Compatibility alias for admin device binding",
      handler: ({ body }) => json({ item: devicesService.bind((body ?? {}) as Record<string, string>) })
    },
    {
      method: "GET",
      path: "/admin/risk/dashboard",
      access: "admin",
      description: "Compatibility alias for admin risk dashboard",
      handler: () => json({ item: riskService.getDashboard() })
    },
    {
      method: "GET",
      path: "/admin/risk/elders/:id/summary",
      access: "admin",
      description: "Compatibility alias for admin elder risk summary",
      handler: ({ params }) => json({ item: riskService.getElderSummary(params.id) })
    },
    {
      method: "GET",
      path: "/admin/alerts",
      access: "admin",
      description: "Compatibility alias for admin alerts",
      handler: ({ query }) =>
        json({
          items: alertsService.list({
            elderId: query.get("elderId") ?? undefined,
            type: (query.get("type") as "fall" | "psychology" | "scam" | null) ?? undefined,
            level: (query.get("level") as "L1" | "L2" | "L3" | "L4" | null) ?? undefined,
            status: (query.get("status") as "open" | "acked" | "closed" | null) ?? undefined
          })
        })
    },
    {
      method: "GET",
      path: "/admin/alerts/:id",
      access: "admin",
      description: "Compatibility alias for admin alert detail",
      handler: ({ params }) => json({ item: alertsService.getById(params.id) })
    },
    {
      method: "GET",
      path: "/admin/rules",
      access: "admin",
      description: "Compatibility alias for admin rule list",
      handler: () => json({ items: rulesService.list() })
    },
    {
      method: "PATCH",
      path: "/admin/rules/:id",
      access: "admin",
      description: "Compatibility alias for admin rule update",
      handler: ({ params, body }) =>
        json({ item: rulesService.update(params.id, (body ?? {}) as Record<string, string>) })
    },
    {
      method: "GET",
      path: "/family/dashboard",
      access: "family",
      description: "Compatibility alias for family dashboard",
      handler: ({ query, user }) => {
        const elderId = requireFamilyElder(user!, query.get("elderId"));
        return json({ item: riskService.getElderSummary(elderId) });
      }
    },
    {
      method: "GET",
      path: "/family/alerts",
      access: "family",
      description: "Compatibility alias for family alerts",
      handler: ({ query, user }) => {
        const elderId = requireFamilyElder(user!, query.get("elderId"));
        return json({
          items: alertsService.list({
            elderId,
            type: (query.get("type") as "fall" | "psychology" | "scam" | null) ?? undefined,
            level: (query.get("level") as "L1" | "L2" | "L3" | "L4" | null) ?? undefined,
            status: (query.get("status") as "open" | "acked" | "closed" | null) ?? undefined
          })
        });
      }
    },
    {
      method: "GET",
      path: "/family/alerts/:id",
      access: "family",
      description: "Compatibility alias for family alert detail",
      handler: ({ params, user }) => {
        const item = alertsService.getById(params.id);
        requireFamilyElder(user!, item.elderId);
        return json({ item });
      }
    },
    {
      method: "POST",
      path: "/family/alerts/:id/ack",
      access: "family",
      description: "Compatibility alias for family alert acknowledgement",
      handler: ({ params, body, user }) => {
        const alert = alertsService.getById(params.id);
        requireFamilyElder(user!, alert.elderId);
        return json({ item: alertsService.acknowledge(params.id, (body ?? {}) as Record<string, string>) });
      }
    },
    {
      method: "GET",
      path: "/family/elders/:id/profile",
      access: "family",
      description: "Compatibility alias for family elder profile",
      handler: ({ params, user }) => {
        requireFamilyElder(user!, params.id);
        return json({ item: eldersService.getById(params.id) });
      }
    },
    {
      method: "GET",
      path: "/family/elders/:id/devices",
      access: "family",
      description: "Compatibility alias for family elder devices",
      handler: ({ params, user }) => {
        requireFamilyElder(user!, params.id);
        return json({ items: devicesService.list({ elderId: params.id }) });
      }
    },
    {
      method: "PATCH",
      path: "/family/elders/:elderId/devices/:deviceId",
      access: "family",
      description: "Family-scoped update of editable device metadata",
      handler: ({ params, user, body }) => {
        requireFamilyElder(user!, params.elderId);
        return json({
          item: devicesService.updateForElder(
            params.deviceId,
            params.elderId,
            (body ?? {}) as Record<string, unknown>
          )
        });
      }
    },
    {
      method: "POST",
      path: "/family/ezviz/access-token",
      access: "family",
      description: "Compatibility alias for family Ezviz access token",
      handler: async () => json({ item: await ezvizService.issueAccessToken() })
    },
    {
      method: "GET",
      path: "/family/cameras/:id/live",
      access: "family",
      description: "Compatibility alias for family camera live config",
      handler: async ({ params }) => json({ item: await ezvizService.getLiveStream(params.id) })
    },
    {
      method: "GET",
      path: "/family/psychology/conversations",
      access: "family",
      description: "Family-scoped psychology conversation summaries",
      handler: ({ query, user }) => {
        const elderId = requireFamilyElder(user!, query.get("elderId"));
        return json({
          items: psychologyService.listConversations({
            elderId,
            limit: query.get("limit") ? Number(query.get("limit")) : undefined
          })
        });
      }
    },
    {
      method: "POST",
      path: "/elder/reports/scam",
      description: "Compatibility alias for elder-side manual scam report",
      handler: ({ body }) => {
        const payload = (body ?? {}) as {
          elderId?: string;
          scenario?: string;
          summary?: string;
        };

        return json(
          {
            item: riskService.ingestEvent({
              elderId: payload.elderId ?? "elder-001",
              type: "scam",
              title: payload.scenario
                ? `老人端手动上报：${payload.scenario}`
                : "老人端手动上报可疑诈骗事件",
              summary: payload.summary ?? "老人端手动上报了一次可疑诈骗事件，请家属及时核实。",
              level: "L2"
            })
          },
          201
        );
      }
    },
    {
      method: "POST",
      path: "/elder/reports/sos",
      description: "Compatibility alias for elder-side SOS report",
      handler: ({ body }) => {
        const payload = (body ?? {}) as { elderId?: string; summary?: string };

        return json(
          {
            item: riskService.ingestEvent({
              elderId: payload.elderId ?? "elder-001",
              type: "scam",
              title: "老人端一键求助",
              summary: payload.summary ?? "老人端触发了一键求助，请家属或管理员立即回访。",
              level: "L4"
            })
          },
          201
        );
      }
    },
    {
      method: "POST",
      path: "/elder/data/device-signals",
      description: "Compatibility alias for elder-side device signal summary upload",
      handler: ({ body }) => {
        const payload = (body ?? {}) as {
          elderId?: string;
          summary?: string;
          riskType?: "fall" | "psychology" | "scam";
          level?: "L1" | "L2" | "L3" | "L4";
        };

        return json(
          {
            item: riskService.ingestEvent({
              elderId: payload.elderId ?? "elder-001",
              type: payload.riskType ?? "scam",
              title: "老人端行为摘要上传",
              summary: payload.summary ?? "老人端上传了一条行为信号摘要，等待后端进一步分析。",
              level: payload.level ?? "L1"
            })
          },
          201
        );
      }
    },
    {
      method: "POST",
      path: "/elder/data/blood-pressure",
      description: "Compatibility alias for elder-side blood pressure upload",
      handler: ({ body }) => {
        const payload = (body ?? {}) as {
          elderId?: string;
          systolic?: number;
          diastolic?: number;
          pulse?: number;
          measuredAt?: string;
        };

        const elderId = payload.elderId ?? "elder-001";
        const elder = memoryStore.snapshot().elders.find((item) => item.id === elderId);
        if (!elder) {
          throw new HttpError(404, `Elder not found: ${elderId}`);
        }

        const measuredAt = payload.measuredAt ?? new Date().toISOString();
        elder.latestSummary = `最新血压记录：${payload.systolic ?? "--"}/${payload.diastolic ?? "--"} mmHg`;
        memoryStore.pushAudit(
          "elder.bp-upload",
          `Stored blood pressure summary for ${elder.name}: ${payload.systolic ?? "--"}/${payload.diastolic ?? "--"} mmHg at ${measuredAt}.`
        );

        return json(
          {
            item: {
              elderId: elder.id,
              measuredAt,
              systolic: payload.systolic ?? null,
              diastolic: payload.diastolic ?? null,
              pulse: payload.pulse ?? null,
              accepted: true
            }
          },
          201
        );
      }
    },
    {
      method: "GET",
      path: "/elder/data/wt901/latest",
      description: "Compatibility alias for WT901 latest sample",
      handler: ({ query }) =>
        json({
          item: telemetryService.getLatestWt901Telemetry(query.get("elderId") ?? undefined)
        })
    },
      {
        method: "POST",
        path: "/elder/data/wt901",
        access: "public",
        description: "Compatibility alias for WT901 telemetry ingest",
        handler: async ({ body }) => json({ item: await telemetryService.ingestWt901Telemetry((body ?? {}) as never) }, 201)
      },
      {
        method: "POST",
        path: "/elder/data/wt901/batch",
        access: "public",
        description: "Compatibility alias for ordered WT901 telemetry batch ingest",
        handler: async ({ body }) => {
          const samples = (body as { samples?: unknown } | undefined)?.samples;
          return json({ item: await telemetryService.ingestWt901TelemetryBatch(samples as never[]) }, 201);
        }
      },
    {
      method: "POST",
      path: "/elder/data/wt901/connection",
      access: "public",
      description: "Compatibility alias for WT901 connection status",
      handler: ({ body }) => json({ item: telemetryService.updateWt901Connection((body ?? {}) as never) })
    },
    {
      method: "POST",
      path: "/ingest/device-events",
      description: "Compatibility alias for normalized device event ingest",
      handler: ({ body }) => json({ item: riskService.ingestEvent((body ?? {}) as never) }, 201)
    },
    {
      method: "POST",
      path: "/callbacks/ezviz/messages",
      description: "Compatibility alias for Ezviz callback endpoint",
      handler: ({ body }) => json({ item: ezvizService.handleMessageCallback((body ?? {}) as never) })
    }
  ];
}

function requireFamilyElder(user: AuthPrincipal, requestedElderId: string | null): string {
  const elderId = requestedElderId ?? user.elderIds[0];
  if (!elderId || !user.elderIds.includes(elderId)) {
    throw new HttpError(403, "Family user is not authorized for this elder");
  }
  return elderId;
}
