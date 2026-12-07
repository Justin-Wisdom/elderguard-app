import { appConfig } from "../../app.config";
import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import { redactSensitiveText, toPrivacyDigest } from "../../common/privacy";
import type { RiskLevel } from "../../common/types";
import { RiskService } from "../risk/risk.service";
import type { DatabaseStore } from "../../database/database";

interface PsychologyChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface PsychologyChatInput {
  elderId?: string;
  message?: string;
  history?: PsychologyChatMessage[];
}

interface ConversationSummary {
  elderSummary: string;
  familySummary: string;
  keywords: string[];
  followUpFocus: string;
}

interface AssessmentResult {
  mood: "stable" | "low" | "anxious" | "lonely" | "urgent";
  riskLevel: RiskLevel;
  score: number;
  summary: string;
  signals: string[];
  suggestions: string[];
}

interface ModelResult {
  replyText: string;
  assessment: AssessmentResult;
  conversationSummary: ConversationSummary;
  model: string;
}

export class PsychologyService {
  constructor(private readonly riskService: RiskService, private readonly databaseStore?: DatabaseStore) {}

  listConversations(filters?: { elderId?: string; limit?: number }) {
    const state = memoryStore.snapshot();
    const items = state.psychologyConversations.filter((item) => {
      if (filters?.elderId && item.elderId !== filters.elderId) {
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

  deleteConversation(id: string) {
    const removed = memoryStore.removePsychologyConversation(id);
    if (!removed) {
      throw new HttpError(404, `Psychology conversation not found: ${id}`);
    }

    memoryStore.pushAudit("psychology.delete", `Deleted psychology conversation ${id}.`);
    return removed;
  }

  async chat(input: PsychologyChatInput) {
    const elderId = input.elderId?.trim();
    const message = input.message?.trim();
    const history = input.history ?? [];

    if (!elderId) {
      throw new HttpError(400, "elderId is required");
    }

    if (!message) {
      throw new HttpError(400, "message is required");
    }

    const elder = memoryStore.snapshot().elders.find((item) => item.id === elderId);
    if (!elder) {
      throw new HttpError(404, `Elder not found: ${elderId}`);
    }

    const localAssessment = this.assessMessage(message, history);
    const localSummary = this.buildConversationSummary(message, localAssessment);
    const privacySafeMessage = redactSensitiveText(message);
    const privacySafeHistory = history.map((item) => ({
      ...item,
      content: redactSensitiveText(item.content)
    }));
    const llmResult = await this.tryCallExternalModel(privacySafeMessage, privacySafeHistory);

    const replyText = llmResult?.replyText ?? this.buildFallbackReply(localAssessment);
    const assessment = llmResult?.assessment ?? localAssessment;
    const conversationSummary = llmResult?.conversationSummary ?? localSummary;
    const modelProvider = llmResult ? "external-openai-compatible" : "local-fallback";
    const modelName = llmResult?.model ?? "rule-based-fallback";
    const usedFallback = !llmResult;

    const safeConversationSummary = {
      ...conversationSummary,
      elderSummary: redactSensitiveText(conversationSummary.elderSummary),
      familySummary: redactSensitiveText(conversationSummary.familySummary),
      keywords: conversationSummary.keywords.map((item) => redactSensitiveText(item)),
      followUpFocus: redactSensitiveText(conversationSummary.followUpFocus)
    };

    elder.latestSummary = safeConversationSummary.familySummary;

    let alertCreated: ReturnType<RiskService["ingestEvent"]>["alert"] | null = null;
    if (assessment.riskLevel === "L3" || assessment.riskLevel === "L4") {
      alertCreated = this.riskService.ingestEvent({
        elderId,
        type: "psychology",
        level: assessment.riskLevel,
        title: "心理陪伴对话发现异常情绪信号",
        summary: `${redactSensitiveText(assessment.summary)}；家属摘要：${safeConversationSummary.familySummary}`,
        sourceDeviceIds: []
      }).alert;
    }

    const storedConversation = memoryStore.pushPsychologyConversation({
      elderId,
      // The app receives the full reply in this request; history keeps only redacted digests.
      userMessage: toPrivacyDigest(message, 160),
      assistantReply: toPrivacyDigest(replyText, 240),
      elderSummary: safeConversationSummary.elderSummary,
      familySummary: safeConversationSummary.familySummary,
      riskLevel: assessment.riskLevel,
      mood: assessment.mood,
      score: assessment.score,
      keywords: safeConversationSummary.keywords,
      followUpFocus: safeConversationSummary.followUpFocus,
      createdAt: new Date().toISOString(),
      modelProvider,
      modelName,
      usedFallback,
      alertId: alertCreated?.id
    });
    await this.databaseStore?.recordPsychology(storedConversation);

    memoryStore.pushAudit(
      "psychology.chat",
      `Psychology chat stored for ${elder.name} with level ${assessment.riskLevel}.`
    );

    return {
      elderId,
      elderName: elder.name,
      replyText,
      assessment,
      conversationSummary: safeConversationSummary,
      storedConversationId: storedConversation.id,
      alertCreated,
      model: {
        provider: modelProvider,
        model: modelName,
        usedFallback
      }
    };
  }

  private assessMessage(message: string, history: PsychologyChatMessage[]): AssessmentResult {
    const text = `${history.map((item) => item.content).join(" ")} ${message}`.trim();
    const signals: string[] = [];

    const urgentWords = ["不想活", "不想再活", "活着没意思", "结束生命", "自杀", "轻生"];
    const lowWords = ["不想出门", "没意思", "睡不好", "不开心", "难过", "没人说话", "孤单"];
    const anxiousWords = ["心慌", "害怕", "睡不着", "紧张", "焦虑", "总担心"];
    const lonelyWords = ["没人陪", "没人聊天", "想找人说话", "一个人", "没人来看我"];

    if (urgentWords.some((word) => text.includes(word))) {
      signals.push("出现极端消极或伤害自身相关表达");
      return {
        mood: "urgent",
        riskLevel: "L4",
        score: 92,
        summary: "检测到强烈的危险情绪信号，需要家属或专业人员立即介入。",
        signals,
        suggestions: ["立刻联系家属", "暂停独处并保持通话", "必要时联系 120 或当地心理危机干预资源"]
      };
    }

    if (lowWords.some((word) => text.includes(word))) {
      signals.push("出现情绪低落或兴趣下降表达");
    }
    if (anxiousWords.some((word) => text.includes(word))) {
      signals.push("出现焦虑、紧张或睡眠不安表述");
    }
    if (lonelyWords.some((word) => text.includes(word))) {
      signals.push("出现陪伴不足或社交退缩表达");
    }

    if (signals.length >= 3) {
      return {
        mood: "low",
        riskLevel: "L3",
        score: 74,
        summary: "对话中连续出现低落、焦虑与孤独相关信号，建议尽快由家属主动沟通并持续观察。",
        signals,
        suggestions: ["今天内联系家属", "安排一次线下陪伴或视频通话", "结合睡眠和活动量继续观察"]
      };
    }

    if (signals.length >= 2) {
      const hasAnxietySignal = signals.some(
        (item) => item.includes("焦虑") || item.includes("睡眠")
      );

      return {
        mood: hasAnxietySignal ? "anxious" : "lonely",
        riskLevel: "L2",
        score: 51,
        summary: "对话中出现一定的心理波动信号，建议加强陪伴并继续记录变化。",
        signals,
        suggestions: ["保持当天简短聊天", "鼓励联系熟悉亲友", "晚间关注睡眠和情绪变化"]
      };
    }

    if (signals.length === 1) {
      return {
        mood: "stable",
        riskLevel: "L1",
        score: 28,
        summary: "目前仅发现轻微信号，可持续陪伴并观察后续变化。",
        signals,
        suggestions: ["继续温和交流", "保持作息稳定", "明天再次简单询问状态"]
      };
    }

    return {
      mood: "stable",
      riskLevel: "L1",
      score: 18,
      summary: "当前对话整体平稳，暂未发现明显心理风险信号。",
      signals: ["本次对话未出现明显高风险关键词"],
      suggestions: ["继续保持交流", "可引导聊睡眠、饮食和今天活动情况", "按日记录情绪趋势"]
    };
  }

  private buildConversationSummary(
    message: string,
    assessment: AssessmentResult
  ): ConversationSummary {
    const keywords = this.extractKeywords(message, assessment.signals);

    return {
      elderSummary: `你刚才主要提到了${keywords.join("、")}，我会继续陪你聊这些感受。`,
      familySummary: `老人本轮倾诉主要涉及${keywords.join("、")}，当前判定为${assessment.riskLevel}，建议关注${assessment.suggestions[0] ?? "后续情绪变化"}。`,
      keywords,
      followUpFocus: assessment.suggestions[0] ?? "继续观察情绪变化"
    };
  }

  private buildFallbackReply(assessment: AssessmentResult) {
    const firstSuggestion = assessment.suggestions[0] ?? "先和家人聊一聊";

    switch (assessment.mood) {
      case "urgent":
        return `我注意到你现在很难受，这件事需要马上让家人知道。请先不要一个人扛着，先${firstSuggestion}。`;
      case "low":
        return `谢谢你愿意说出来。我听到你最近可能有些低落，我们先不用急着解决所有问题，可以先从${firstSuggestion}开始。`;
      case "anxious":
        return `我感受到你现在有些紧张。先慢一点，做几次深呼吸，然后${firstSuggestion}。`;
      case "lonely":
        return `一个人撑着会很累。你愿意开口已经很重要了，接下来我们先试着${firstSuggestion}。`;
      default:
        return "我在这里陪你聊。你也可以和我说说今天睡得怎么样、有没有出门、有没有想联系的人。";
    }
  }

  private async tryCallExternalModel(
    message: string,
    history: PsychologyChatMessage[]
  ): Promise<ModelResult | null> {
    if (!appConfig.psychologyLlmBaseUrl || !appConfig.psychologyLlmApiKey) {
      return null;
    }

    const response = await fetch(
      `${appConfig.psychologyLlmBaseUrl.replace(/\/$/, "")}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${appConfig.psychologyLlmApiKey}`
        },
        body: JSON.stringify({
          model: appConfig.psychologyLlmModel,
          temperature: 0.5,
          max_tokens: 1500,
          response_format: {
            type: "json_object"
          },
          messages: [
            {
              role: "system",
              content:
                '你是面向居家老人的心理陪伴助手。请务必返回合法的 json 对象，不要输出 json 以外的任何说明文字。你的任务分两部分：第一，用温和、简短、具陪伴感的中文直接回应老人；第二，生成供后端分析和家属端使用的结构化摘要。你必须输出 JSON，格式为 {"replyText":"...","assessment":{"mood":"stable|low|anxious|lonely|urgent","riskLevel":"L1|L2|L3|L4","score":0-100,"summary":"...","signals":["..."],"suggestions":["..."]},"conversationSummary":{"elderSummary":"...","familySummary":"...","keywords":["..."],"followUpFocus":"..."}}。replyText 是给老人看的温和回复；conversationSummary 是给系统和家属端的摘要；如果出现伤害自身、极端绝望或明显危险言论，riskLevel 必须至少为 L4。'
            },
            ...history.map((item) => ({
              role: item.role,
              content: item.content
            })),
            {
              role: "user",
              content: `本轮倾诉内容：${message}`
            }
          ]
        })
      }
    );

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      model?: string;
      choices?: Array<{
        message?: {
          content?: string;
        };
      }>;
    };

    const rawContent = payload.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      return null;
    }

    const parsed = this.extractJson(rawContent) as
      | {
          replyText?: string;
          assessment?: AssessmentResult;
          conversationSummary?: ConversationSummary;
        }
      | null;

    if (!parsed?.replyText || !parsed.assessment || !parsed.conversationSummary) {
      return null;
    }

    return {
      replyText: parsed.replyText,
      assessment: parsed.assessment,
      conversationSummary: parsed.conversationSummary,
      model: payload.model ?? appConfig.psychologyLlmModel
    };
  }

  private extractKeywords(message: string, signals: string[]) {
    const candidates = [
      "睡不好",
      "睡不着",
      "心慌",
      "焦虑",
      "害怕",
      "不想出门",
      "孤单",
      "没人聊天",
      "没人陪",
      "难过",
      "不开心"
    ].filter((item) => message.includes(item));

    if (candidates.length > 0) {
      return candidates.slice(0, 4);
    }

    return signals.length > 0 ? signals.slice(0, 3) : ["情绪状态", "日常感受"];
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
