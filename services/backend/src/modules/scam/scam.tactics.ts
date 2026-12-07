import type { RiskLevel, ScamAssessment } from "../../common/types";

interface TacticRule {
  scamType: string;
  keywords: string[];
  elderAdvice: string;
  familyAdvice: string;
}

const TACTIC_RULES: TacticRule[] = [
  {
    scamType: "冒充公检法",
    keywords: ["公检法", "公安", "警察", "涉案", "安全账户", "洗钱", "逮捕", "通缉", "拘留", "配合调查"],
    elderAdvice: "公检法机关不会电话办案，更没有安全账户。请直接挂断，不要转账。",
    familyAdvice: "疑似冒充公检法诈骗，请立即电话联系老人确认其未转账，必要时报警。"
  },
  {
    scamType: "冒充客服退款",
    keywords: ["客服", "退款", "赔偿", "关闭会员", "自动扣费", "订单异常", "注销账户"],
    elderAdvice: "正规客服不会让你转账、共享屏幕或报验证码。请挂断后通过官方 App 核实。",
    familyAdvice: "疑似冒充客服诈骗，请提醒老人不要屏幕共享，检查是否已泄露验证码。"
  },
  {
    scamType: "虚假投资理财",
    keywords: ["投资", "理财", "稳赚", "高收益", "内部消息", "导师", "荐股", "充值"],
    elderAdvice: "号称稳赚不赔的投资都是骗局。请不要充值，先和家人商量。",
    familyAdvice: "疑似虚假投资诈骗，请了解老人是否已下载理财 App 或转账，必要时报警。"
  },
  {
    scamType: "冒充亲属求助",
    keywords: ["出事了", "出车祸", "急需", "手术费", "应急", "新号码", "别告诉", "我是你儿子", "我是你孙子"],
    elderAdvice: "自称家人借钱但不让告诉其他人的，先挂断，拨打家人常用号码核实。",
    familyAdvice: "疑似冒充亲属诈骗，请立即用常用号码与老人通话确认，防止 AI 拟声冒充。"
  },
  {
    scamType: "保健品会销",
    keywords: ["免费讲座", "免费体检", "送鸡蛋", "保健品", "专家", "理疗", "名额有限"],
    elderAdvice: "免费讲座和礼品往往是推销陷阱。请先和家人说一声再决定去不去。",
    familyAdvice: "疑似保健品会销接触，请关注老人近期是否参加讲座或购买高价保健品。"
  },
  {
    scamType: "中奖诈骗",
    keywords: ["中奖", "奖金", "领奖", "个人所得税", "手续费", "公证"],
    elderAdvice: "中奖要先交钱的都是骗局。请不要点链接、不要转账。",
    familyAdvice: "疑似中奖诈骗，请提醒老人凡是先缴费的领奖均为诈骗。"
  },
  {
    scamType: "钓鱼链接",
    keywords: ["医保异常", "养老金补贴", "补贴发放", "账户冻结", "补录", "点击链接", "认证"],
    elderAdvice: "医保社保问题请到社区或官方窗口核实，不要点短信链接、不要填银行卡。",
    familyAdvice: "疑似钓鱼链接诈骗，请检查老人是否已填写身份证或银行卡信息。"
  }
];

const PRESSURE_WORDS = ["别告诉家人", "别告诉", "不要告诉", "保密", "立即操作", "马上操作", "否则", "限时", "逾期", "今天必须"];

const LINK_REGEX = /(https?:\/\/|www\.)[^\s]{1,}|[a-z0-9-]{2,}\.(cn|com|net|top|xyz|vip)\b/i;

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 80) return "L4";
  if (score >= 60) return "L3";
  if (score >= 35) return "L2";
  return "L1";
}

export function assessScamContentLocally(content: string): ScamAssessment {
  const tactics: string[] = [];
  let bestRule: TacticRule | null = null;
  let bestHits = 0;

  for (const rule of TACTIC_RULES) {
    const hits = rule.keywords.filter((keyword) => content.includes(keyword));
    if (hits.length > bestHits) {
      bestRule = rule;
      bestHits = hits.length;
    }
    if (hits.length > 0) {
      tactics.push(`出现“${rule.scamType}”类话术词：${hits.slice(0, 3).join("、")}`);
    }
  }

  const pressureHits = PRESSURE_WORDS.filter((word) => content.includes(word));
  if (pressureHits.length > 0) {
    tactics.push(`出现催促或保密要求：${pressureHits.slice(0, 3).join("、")}`);
  }

  const hasLink = LINK_REGEX.test(content);
  if (hasLink) {
    tactics.push("内容中包含链接，需警惕钓鱼网站");
  }

  let score: number;
  if (bestRule && bestHits > 0) {
    score = 30 + bestHits * 10 + pressureHits.length * 8 + (hasLink ? 10 : 0);
  } else {
    score = 8 + pressureHits.length * 8 + (hasLink ? 12 : 0);
  }
  score = Math.max(5, Math.min(100, score));

  const level = scoreToRiskLevel(score);
  const scamType = bestRule && bestHits > 0 ? bestRule.scamType : "未见明显诈骗特征";
  const isClean = !bestRule && pressureHits.length === 0 && !hasLink;

  return {
    score,
    level,
    scamType,
    tactics: tactics.length > 0 ? tactics : ["未发现明显危险信号"],
    explanation: isClean
      ? "未命中常见诈骗话术、链接或催促保密特征，风险较低。"
      : `共命中 ${tactics.length} 类危险信号，综合评定为 ${level}（${score} 分）。`,
    elderAdvice: bestRule?.elderAdvice ?? "看起来风险不高，但涉及钱、验证码和链接的事，先和家人说一句更稳妥。",
    familyAdvice: bestRule?.familyAdvice ?? "暂未发现明确诈骗特征，建议家属保持常规关注。"
  };
}
