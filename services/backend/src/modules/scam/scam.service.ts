import { HttpError } from "../../common/http";
import { LlmProfileStore, type ResolvedLlmConfig } from "../../common/llm-profiles";
import { memoryStore } from "../../common/memory-store";
import type {
  AlertRecord,
  RiskLevel,
  ScamAnalysisRecord,
  ScamAnalyzeInput,
  ScamAssessment,
  ScamChannel
} from "../../common/types";
import { RiskService } from "../risk/risk.service";
import { ConfirmService } from "../confirm/confirm.service";
import { assessScamContentLocally, scoreToRiskLevel } from "./scam.tactics";
import { redactSensitiveText, toPrivacyDigest } from "../../common/privacy";
import type { AuthPrincipal } from "../../common/auth";
import type { DatabaseStore } from "../../database/database";

const MAX_CONTENT_LENGTH = 4000;
const DEFAULT_ELDER_ID = "elder-001";
const SUPPORTED_CHANNELS: ScamChannel[] = ["sms", "call", "chat", "other"];

export class ScamService {
  constructor(
    private readonly riskService: RiskService,
    private readonly llmProfiles: LlmProfileStore,
    private readonly confirmService: ConfirmService,
    private readonly databaseStore?: DatabaseStore
  ) {}

  listAnalyses(filters?: { elderId?: string; level?: RiskLevel; limit?: number }, principal?: AuthPrincipal) {
    const elderId = this.authorizedElderId(filters?.elderId, principal);
    const state = memoryStore.snapshot();
    const items = state.scamAnalyses.filter((item) => {
      if (elderId && item.elderId !== elderId) {
        return false;
      }
      if (filters?.level && item.assessment.level !== filters.level) {
        return false;
      }
      return true;
    });

    return items.slice(0, filters?.limit ?? 20).map((item) => {
      const elder = state.elders.find((record) => record.id === item.elderId);
      return {
        ...item,
        elderName: elder?.name ?? item.elderId
      };
    });
  }

  getAnalysis(id: string, principal?: AuthPrincipal) {
    const found = memoryStore.snapshot().scamAnalyses.find((item) => item.id === id);
    if (!found) {
      throw new HttpError(404, `Scam analysis not found: ${id}`);
    }
    this.authorizedElderId(found.elderId, principal);
    return found;
  }

  private authorizedElderId(requestedElderId: string | undefined, principal?: AuthPrincipal) {
    if (!principal || principal.role === "admin") {
      return requestedElderId;
    }
    const elderId = requestedElderId || principal.elderIds[0];
    if (!elderId || !principal.elderIds.includes(elderId)) {
      throw new HttpError(403, "Family account is not authorized for this elder");
    }
    return elderId;
  }

  async analyze(input: ScamAnalyzeInput) {
    const rawContent = input.content?.trim() ?? "";
    if (!rawContent) {
      throw new HttpError(400, "content is required");
    }

    const channel: ScamChannel = input.channel && SUPPORTED_CHANNELS.includes(input.channel) ? input.channel : "other";
    const elderId = input.elderId?.trim() || DEFAULT_ELDER_ID;
    const elder = memoryStore.snapshot().elders.find((item) => item.id === elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }

    const truncated = rawContent.length > MAX_CONTENT_LENGTH;
    const analyzedContent = truncated ? rawContent.slice(0, MAX_CONTENT_LENGTH) : rawContent;
    const privacySafeContent = redactSensitiveText(analyzedContent);

    const localAssessment = assessScamContentLocally(analyzedContent);
    const llm = this.llmProfiles.resolveFor("scam");
    const llmAssessment = llm ? await this.tryCallExternalModel(llm, privacySafeContent, channel) : null;
    const assessment = llmAssessment ?? localAssessment;
    const usedFallback = !llmAssessment;

    let alertCreated: AlertRecord | null = null;
    if (assessment.level === "L3" || assessment.level === "L4") {
      try {
        alertCreated = this.riskService.ingestEvent({
          elderId,
          type: "scam",
          level: assessment.level,
          title: `核验发现疑似${assessment.scamType}风险`,
          summary: `${assessment.explanation}；家属建议：${assessment.familyAdvice}`,
          sourceDeviceIds: []
        }).alert;
      } catch (error) {
        console.error("[scam] failed to create alert from analysis", error);
      }
    }

    const record = memoryStore.pushScamAnalysis({
      elderId,
      channel,
      senderNumberMasked: this.maskNumber(input.senderNumber),
      contentDigest: toPrivacyDigest(analyzedContent),
      // Raw scam messages are used only for this request's local assessment.
      content: null,
      truncated,
      assessment,
      alertId: alertCreated?.id ?? null,
      model: {
        name: usedFallback ? "rule-based-fallback" : llm?.model ?? "unknown",
        usedFallback
      },
      createdAt: new Date().toISOString()
    });
    await this.databaseStore?.recordScamAnalysis(record);

    memoryStore.pushAudit(
      "scam.analyze",
      `Scam analysis ${record.id} for ${elder.name}: ${assessment.level} (${assessment.score}), type=${assessment.scamType}.`
    );

    // 如果是 L3 或 L4，创建家属确认请求
    if (record.assessment.level === "L3" || record.assessment.level === "L4") {
      try {
        // 查出该老人最近 5 条 scamEvents，拼成 eventTimeline
        const recentEvents = memoryStore
          .snapshot()
          .scamEvents.filter((e) => e.elderId === record.elderId)
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
          .slice(0, 5);

        const eventTypeDescriptions: Record<string, string> = {
          unknown_call: "接到陌生来电",
          open_bank_app: "打开银行类应用",
          verification_hit: "触发风险验证",
          download_unknown_app: "下载不明应用",
          screen_share_detected: "检测到屏幕共享",
          open_transfer_page: "打开转账页面",
          call_forwarding_set: "设置了呼叫转移",
          identity_info_leaked: "身份信息疑似泄露"
        };

        const eventTimeline = recentEvents.map((e) => ({
          type: e.type,
          timestamp: e.timestamp,
          weight: e.weight,
          description: eventTypeDescriptions[e.type] ?? `行为事件：${e.type}`
        }));

        // 根据 scamType 生成模板化建议话术
        const scriptMap: Record<string, string> = {
          冒充公检法:
            `建议先不要提"被骗了"，可以问老人"你在和谁通话？对方说了什么要求？"然后温和地说"这件事我帮你核实一下，先暂停操作"。`,
          冒充客服退款:
            "可以平静地问：'有人联系你说要退款吗？对方让你操作手机了吗？'如有，请说'不用着急，退款我来帮你处理，先别按对方说的做'。",
          虚假投资理财:
            "建议以关心口吻询问：'最近有人给你推荐什么投资项目吗？'如有，说'这种项目我帮你查一查，咱们一起看看靠不靠谱，先别转钱'。",
          冒充亲属求助:
            "先核实：'你刚才和谁联系了？'如提到亲属需要转钱，立刻致电该亲属本人核实，绝对不要直接转账。",
          保健品会销:
            "可以问：'最近有没有参加什么健康讲座或者购买保健品？'如有，说'这类产品我帮你了解一下，先不要付款或签合同'。",
          中奖诈骗:
            "告诉老人：'正规中奖不会要求先交费，对方让你转钱肯定是诈骗，先不要理会，我来帮你处理'。",
          钓鱼链接:
            "请告诉老人：'不要点陌生链接，也不要输入任何密码或验证码，先把手机交给我看一看'。",
          AI拟声冒充:
            "先致电被冒充的亲属本人核实情况，同时告知老人：'现在有一种技术能模仿声音，我们先确认一下再说'，切勿转账。"
        };

        const suggestedFamilyScript =
          scriptMap[record.assessment.scamType] ??
          "建议先不要让老人进行任何转账或操作，温和询问事情经过后，陪同老人一起核实对方身份，如有疑问请拨打110。";

        this.confirmService.createRequest({
          elderId: record.elderId,
          scamEventId: record.id,
          riskLevel: record.assessment.level,
          scamType: record.assessment.scamType,
          summary: record.assessment.explanation,
          details: {
            content: record.contentDigest,
            channel: record.channel,
            senderNumber: record.senderNumberMasked || undefined,
            detectionTime: record.createdAt
          },
          eventTimeline,
          suggestedFamilyScript,
          elderAdvice: record.assessment.elderAdvice
        });
      } catch (error) {
        console.error("[scam] failed to create confirmation request", error);
      }
    }

    return { ...record, alertCreated };
  }

  private maskNumber(senderNumber?: string): string | null {
    const digits = senderNumber?.replace(/[^\d+]/g, "") ?? "";
    if (!digits) {
      return null;
    }
    if (digits.length <= 4) {
      return "***";
    }
    const head = digits.slice(0, Math.min(3, digits.length - 4));
    const tail = digits.slice(-4);
    return `${head}****${tail}`;
  }

  private async tryCallExternalModel(
    llm: ResolvedLlmConfig,
    content: string,
    channel: ScamChannel
  ): Promise<ScamAssessment | null> {
    try {
      const response = await fetch(`${llm.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${llm.apiKey}`
        },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          model: llm.model,
          temperature: llm.temperature,
          max_tokens: llm.maxTokens,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                '你是面向居家老人的反诈风险分析助手。请务必返回合法的 json 对象，不要输出 json 以外的任何说明文字。分析老人提交的可疑短信、通话转写或聊天记录，识别是否为诈骗及其话术类型。输出 JSON 格式：{"score":0到100的整数,"scamType":"话术类型","tactics":["命中的危险信号，大白话"],"explanation":"给系统和家属看的判断说明","elderAdvice":"给老人看的大白话建议，简短可执行，语气温和","familyAdvice":"给家属看的处置建议"}。scamType 从以下取值：冒充公检法、冒充客服退款、虚假投资理财、冒充亲属求助、保健品会销、中奖诈骗、钓鱼链接、AI拟声冒充、未见明显诈骗特征。判断要点：冒充权威机构、紧急求助、转账汇款、索要验证码、安全账户、要求保密、陌生链接、诱导屏幕共享或远程控制、AI拟声换脸冒充亲属等都是高危信号；明显正常的日常信息给低分。'
            },
            {
              role: "user",
              content: `渠道：${channel}。待分析内容：${content}`
            }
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

      const parsed = this.extractJson(raw) as Partial<ScamAssessment> | null;
      if (typeof parsed?.score !== "number" || !parsed.scamType) {
        return null;
      }

      const score = Math.max(0, Math.min(100, Math.round(parsed.score)));
      return {
        score,
        level: scoreToRiskLevel(score),
        scamType: String(parsed.scamType),
        tactics:
          Array.isArray(parsed.tactics) && parsed.tactics.length > 0
            ? parsed.tactics.map(String)
            : ["大模型判定存在风险信号"],
        explanation: typeof parsed.explanation === "string" ? parsed.explanation : "大模型语义分析完成。",
        elderAdvice: typeof parsed.elderAdvice === "string" ? parsed.elderAdvice : "请先不要操作，和家人确认后再决定。",
        familyAdvice: typeof parsed.familyAdvice === "string" ? parsed.familyAdvice : "建议家属尽快联系老人核实。"
      };
    } catch {
      return null;
    }
  }

  private extractJson(rawContent: string) {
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
