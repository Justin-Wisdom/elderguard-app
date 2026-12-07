import type { LlmProfileStore, ResolvedLlmConfig } from "../../common/llm-profiles";
import { memoryStore } from "../../common/memory-store";
import type { ElderRiskProfile } from "../../common/types";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export class RiskProfileService {
  constructor(private readonly llmProfiles: LlmProfileStore) {}

  async generateProfile(elderId: string): Promise<ElderRiskProfile> {
    const state = memoryStore.snapshot();
    const elder = state.elders.find((e) => e.id === elderId);
    if (!elder) {
      throw new Error(`Elder not found: ${elderId}`);
    }

    const cutoff = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();

    // 收集最近 30 天数据
    const scamAnalyses = state.scamAnalyses
      .filter((a) => a.elderId === elderId && a.createdAt >= cutoff)
      .slice(0, 20);

    const scamEvents = state.scamEvents
      .filter((e) => e.elderId === elderId && e.timestamp >= cutoff)
      .slice(0, 30);

    const alerts = state.alerts
      .filter((a) => a.elderId === elderId && a.type === "scam" && a.occurredAt >= cutoff)
      .slice(0, 10);

    const psychConvs = state.psychologyConversations
      .filter((c) => c.elderId === elderId && c.createdAt >= cutoff)
      .slice(0, 5)
      .map((c) => ({ riskLevel: c.riskLevel, mood: c.mood }));

    const llm = this.llmProfiles.resolveFor("scam");
    let profile: ElderRiskProfile | null = null;

    if (llm) {
      profile = await this.tryCallLlm(llm, elder, scamAnalyses, scamEvents, alerts, psychConvs);
    }

    if (!profile) {
      profile = this.buildRuleBasedProfile(elderId, elder.name, scamAnalyses, scamEvents, alerts);
    }

    memoryStore.upsertElderRiskProfile(profile);
    memoryStore.pushAudit(
      "risk.profile.generated",
      `Generated risk profile for ${elder.name} (${elderId}): sensitivityLevel=${profile.sensitivityLevel}, model=${profile.modelUsed}`
    );
    return profile;
  }

  getProfile(elderId: string): ElderRiskProfile | undefined {
    return memoryStore.getElderRiskProfile(elderId);
  }

  private async tryCallLlm(
    llm: ResolvedLlmConfig,
    elder: { id: string; name: string; age: number; livingType: string },
    scamAnalyses: Array<{ assessment: { level: string; scamType: string; score: number }; channel: string; createdAt: string }>,
    scamEvents: Array<{ type: string; weight: number; timestamp: string }>,
    alerts: Array<{ level: string; title: string; occurredAt: string }>,
    psychConvs: Array<{ riskLevel: string; mood: string }>
  ): Promise<ElderRiskProfile | null> {
    try {
      const dataSummary = JSON.stringify({
        elder: { name: elder.name, age: elder.age, livingType: elder.livingType },
        scamAnalyses: scamAnalyses.map((a) => ({
          level: a.assessment.level,
          scamType: a.assessment.scamType,
          score: a.assessment.score,
          channel: a.channel,
          at: a.createdAt
        })),
        scamEvents: scamEvents.map((e) => ({ type: e.type, weight: e.weight, at: e.timestamp })),
        scamAlerts: alerts.map((a) => ({ level: a.level, title: a.title, at: a.occurredAt })),
        psychConversations: psychConvs
      }, null, 0);

      const systemPrompt =
        "你是老年人诈骗风险分析专家。根据老人历史行为数据，生成个性化风险画像。" +
        "必须以合法 JSON 对象返回，不含任何说明文字。" +
        '格式：{"sensitivityLevel":1到5整数,"vulnerabilityFactors":["3到5条风险因素，每条15字以内"],' +
        '"recommendedThreshold":30到80之间的整数,"adjustedWeights":{},"summary":"100字以内中文摘要"}。' +
        "sensitivityLevel说明：1=低风险正常，2=轻度关注，3=中等风险，4=较高风险，5=极高风险需重点防护。" +
        "adjustedWeights只写需要调整的字段（可选：unknown_call,open_bank_app,verification_hit_l2,verification_hit_l3,verification_hit_l4），不调整的不写。";

      const response = await fetch(`${llm.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${llm.apiKey}`
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          model: llm.model,
          temperature: llm.temperature,
          max_tokens: llm.maxTokens,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `老人历史数据：${dataSummary}` }
          ]
        })
      });

      if (!response.ok) {
        return null;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = payload.choices?.[0]?.message?.content?.trim();
      if (!raw) {
        return null;
      }

      const parsed = this.extractJson(raw) as Partial<{
        sensitivityLevel: number;
        vulnerabilityFactors: string[];
        recommendedThreshold: number;
        adjustedWeights: Record<string, number>;
        summary: string;
      }> | null;

      if (!parsed || typeof parsed.sensitivityLevel !== "number") {
        return null;
      }

      const sensitivityLevel = Math.max(1, Math.min(5, Math.round(parsed.sensitivityLevel))) as 1 | 2 | 3 | 4 | 5;
      const recommendedThreshold = typeof parsed.recommendedThreshold === "number"
        ? Math.max(30, Math.min(80, Math.round(parsed.recommendedThreshold)))
        : 60;

      return {
        elderId: elder.id,
        sensitivityLevel,
        vulnerabilityFactors: Array.isArray(parsed.vulnerabilityFactors)
          ? parsed.vulnerabilityFactors.slice(0, 5).map(String)
          : ["LLM分析完成，暂无明显风险因素"],
        recommendedThreshold,
        adjustedWeights: (parsed.adjustedWeights && typeof parsed.adjustedWeights === "object")
          ? parsed.adjustedWeights
          : {},
        summary: typeof parsed.summary === "string" ? parsed.summary.slice(0, 200) : "LLM画像生成完成。",
        generatedAt: new Date().toISOString(),
        modelUsed: llm.model
      };
    } catch {
      return null;
    }
  }

  private buildRuleBasedProfile(
    elderId: string,
    elderName: string,
    scamAnalyses: Array<{ assessment: { level: string; score: number } }>,
    scamEvents: Array<{ weight: number }>,
    alerts: Array<{ level: string }>
  ): ElderRiskProfile {
    const l4Count = scamAnalyses.filter((a) => a.assessment.level === "L4").length;
    const l3Count = scamAnalyses.filter((a) => a.assessment.level === "L3").length;
    const avgScore = scamAnalyses.length > 0
      ? scamAnalyses.reduce((s, a) => s + a.assessment.score, 0) / scamAnalyses.length
      : 0;
    const totalEventWeight = scamEvents.reduce((s, e) => s + e.weight, 0);
    const hasHighAlert = alerts.some((a) => a.level === "L4");

    let sensitivityLevel: 1 | 2 | 3 | 4 | 5 = 1;
    const factors: string[] = [];

    if (l4Count >= 2 || hasHighAlert) {
      sensitivityLevel = 5;
      factors.push("多次检测到L4极高风险诈骗内容");
    } else if (l4Count === 1 || l3Count >= 3) {
      sensitivityLevel = 4;
      factors.push("检测到高级别诈骗风险记录");
    } else if (l3Count >= 1 || avgScore >= 50) {
      sensitivityLevel = 3;
      factors.push("存在中等诈骗风险分析记录");
    } else if (totalEventWeight >= 30 || scamEvents.length >= 3) {
      sensitivityLevel = 2;
      factors.push("行为链事件权重偏高");
    }

    if (scamEvents.length > 0) factors.push(`近30天行为链事件${scamEvents.length}次`);
    if (l3Count > 0 || l4Count > 0) factors.push(`高风险内容分析${l3Count + l4Count}次`);
    if (factors.length === 0) factors.push("近期无明显诈骗风险信号");

    const recommendedThreshold = sensitivityLevel >= 4 ? 45 : sensitivityLevel === 3 ? 55 : 60;

    return {
      elderId,
      sensitivityLevel,
      vulnerabilityFactors: factors.slice(0, 5),
      recommendedThreshold,
      adjustedWeights: {},
      summary: `${elderName}基于规则引擎生成的风险画像，敏感度${sensitivityLevel}级。${factors[0] ?? ""}`,
      generatedAt: new Date().toISOString(),
      modelUsed: "rule-based-fallback"
    };
  }

  private extractJson(rawContent: string): unknown {
    const startIndex = rawContent.indexOf("{");
    const endIndex = rawContent.lastIndexOf("}");
    if (startIndex < 0 || endIndex <= startIndex) {
      return null;
    }
    try {
      return JSON.parse(rawContent.slice(startIndex, endIndex + 1));
    } catch {
      return null;
    }
  }
}
