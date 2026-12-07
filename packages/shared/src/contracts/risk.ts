export type RiskLevel = "L1" | "L2" | "L3" | "L4";

export interface RiskEvent {
  id: string;
  type: "fall" | "psychology" | "scam";
  level: RiskLevel;
  occurredAt: string;
  summary: string;
}
