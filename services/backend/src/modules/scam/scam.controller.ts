import { json, rawSent, type RouteDefinition } from "../../common/http";
import type { RiskLevel, ScamAnalysisRecord } from "../../common/types";
import type { AuthPrincipal } from "../../common/auth";
import { exportToCSV, exportToExcel, generateExportFilename } from "../../common/export.utils";
import { ScamService } from "./scam.service";

export function createScamRoutes(scamService: ScamService): RouteDefinition[] {
  return [
    {
      method: "POST",
      path: "/scam/analyze",
      access: "device-or-authenticated",
      description: "Analyze suspicious content and return a scam risk assessment",
      handler: async ({ body }) => json({ item: await scamService.analyze((body ?? {}) as never) }, 201)
    },
    // Export routes MUST come before /:id to avoid shadowing
    {
      method: "GET",
      path: "/scam/analyses/export/csv",
      description: "Export scam analysis records as CSV",
      handler: async ({ query, res, user }) => {
        const records = getFilteredRecords(query, scamService, user);
        const csv = exportToCSV(records);
        const filename = generateExportFilename("scam_analyses", "csv");

        res.writeHead(200, {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": String(Buffer.byteLength(csv))
        });
        res.end(csv);
        return rawSent();
      }
    },
    {
      method: "GET",
      path: "/scam/analyses/export/excel",
      description: "Export scam analysis records as Excel",
      handler: async ({ query, res, user }) => {
        const records = getFilteredRecords(query, scamService, user);
        const buffer = await exportToExcel(records, "Scam Analyses");
        const filename = generateExportFilename("scam_analyses", "xlsx");

        res.writeHead(200, {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Content-Length": String(buffer.length)
        });
        res.end(buffer);
        return rawSent();
      }
    },
    {
      method: "GET",
      path: "/scam/analyses",
      access: "authenticated",
      description: "List scam analysis records",
      handler: ({ query, user }) =>
        json({
          items: scamService.listAnalyses({
            elderId: query.get("elderId") ?? undefined,
            level: (query.get("level") as RiskLevel | null) ?? undefined,
            limit: query.get("limit") ? Number(query.get("limit")) : undefined
          }, user)
        })
    },
    {
      method: "GET",
      path: "/scam/analyses/:id",
      access: "authenticated",
      description: "Get one scam analysis record",
      handler: ({ params, user }) => json({ item: scamService.getAnalysis(params.id, user) })
    }
  ];
}

function getFilteredRecords(query: URLSearchParams, scamService: ScamService, user?: AuthPrincipal): ScamAnalysisRecord[] {
  return scamService.listAnalyses({
    elderId: query.get("elderId") ?? undefined,
    level: (query.get("level") as RiskLevel | null) ?? undefined,
    limit: query.get("limit") ? Number(query.get("limit")) : undefined
  }, user);
}
