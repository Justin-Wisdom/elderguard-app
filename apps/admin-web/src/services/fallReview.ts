import type { FallModelReview } from "../types/admin";

export interface ParsedFallReview {
  ok: boolean;
  category: string | null;
  confidenceText: string | null;
  explanation: string;
  action: string | null;
}

function formatConfidence(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const percent = value <= 1 ? value * 100 : value;
    return `${Math.round(percent)}%`;
  }
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  return null;
}

function extractJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return null;
  }
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function parseFallModelReview(raw: FallModelReview | null | undefined): ParsedFallReview | null {
  if (!raw || typeof raw.summary !== "string" || !raw.summary.trim()) {
    return null;
  }
  const summary = raw.summary.trim();
  const payload = extractJsonObject(summary);
  if (!payload) {
    return {
      ok: raw.ok === true,
      category: null,
      confidenceText: null,
      explanation: summary,
      action: null
    };
  }
  const category = typeof payload.category === "string" && payload.category.trim() ? payload.category.trim() : null;
  const explanation =
    typeof payload.explanation === "string" && payload.explanation.trim() ? payload.explanation.trim() : summary;
  const action = typeof payload.action === "string" && payload.action.trim() ? payload.action.trim() : null;
  return {
    ok: raw.ok === true,
    category,
    confidenceText: formatConfidence(payload.confidence),
    explanation,
    action
  };
}
