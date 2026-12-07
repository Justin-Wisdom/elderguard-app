import ExcelJS from "exceljs";
import type { ScamAnalysisRecord } from "./types";

/**
 * Convert scam analysis records to CSV format
 */
export function exportToCSV(records: ScamAnalysisRecord[]): string {
  const headers = [
    "ID",
    "Elder ID",
    "Channel",
    "Content",
    "Risk Level",
    "Risk Score",
    "Scam Type",
    "Explanation",
    "Tactics",
    "Alert ID",
    "Model",
    "Used Fallback",
    "Created At"
  ];

  const rows = records.map(record => [
    record.id,
    record.elderId,
    record.channel,
    `"${(record.content || record.contentDigest || "").replace(/"/g, '""')}"`,
    record.assessment.level,
    record.assessment.score.toString(),
    record.assessment.scamType,
    `"${(record.assessment.explanation || "").replace(/"/g, '""')}"`,
    `"${record.assessment.tactics.join("; ").replace(/"/g, '""')}"`,
    record.alertId || "",
    record.model.name,
    record.model.usedFallback ? "Yes" : "No",
    record.createdAt
  ]);

  return [headers.join(","), ...rows.map(row => row.join(","))].join("\n");
}

/**
 * Convert scam analysis records to Excel format
 */
export async function exportToExcel(
  records: ScamAnalysisRecord[],
  worksheetName: string = "Scam Analysis"
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(worksheetName);

  // Define columns
  worksheet.columns = [
    { header: "ID", key: "id", width: 20 },
    { header: "Elder ID", key: "elderId", width: 15 },
    { header: "Channel", key: "channel", width: 12 },
    { header: "Content", key: "content", width: 50 },
    { header: "Risk Level", key: "riskLevel", width: 12 },
    { header: "Risk Score", key: "riskScore", width: 12 },
    { header: "Scam Type", key: "scamType", width: 20 },
    { header: "Explanation", key: "explanation", width: 50 },
    { header: "Tactics", key: "tactics", width: 40 },
    { header: "Alert ID", key: "alertId", width: 20 },
    { header: "Model", key: "model", width: 20 },
    { header: "Used Fallback", key: "usedFallback", width: 15 },
    { header: "Created At", key: "createdAt", width: 25 }
  ];

  // Style header row
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE0E0E0" }
  };

  // Add data rows
  records.forEach(record => {
    worksheet.addRow({
      id: record.id,
      elderId: record.elderId,
      channel: record.channel,
      content: record.content || record.contentDigest || "",
      riskLevel: record.assessment.level,
      riskScore: record.assessment.score,
      scamType: record.assessment.scamType,
      explanation: record.assessment.explanation || "",
      tactics: record.assessment.tactics.join("; "),
      alertId: record.alertId || "",
      model: record.model.name,
      usedFallback: record.model.usedFallback ? "Yes" : "No",
      createdAt: record.createdAt
    });
  });

  // Apply risk level color coding
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header

    const riskLevelCell = row.getCell("riskLevel");
    const riskLevel = riskLevelCell.value as string;

    if (riskLevel === "L4") {
      riskLevelCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFF0000" }
      };
      riskLevelCell.font = { color: { argb: "FFFFFFFF" } };
    } else if (riskLevel === "L3") {
      riskLevelCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFA500" }
      };
    } else if (riskLevel === "L2") {
      riskLevelCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFF00" }
      };
    }
  });

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/**
 * Generate filename with timestamp
 */
export function generateExportFilename(prefix: string, format: "csv" | "xlsx"): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${prefix}_${timestamp}.${format}`;
}
