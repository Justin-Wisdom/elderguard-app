import type {
  AlertSummary,
  CameraPreviewConfig,
  DeviceSummary,
  ElderProfile,
  KpiCard,
  NavItem,
  NavSection,
  PsychologyConversationSummary,
  RiskBreakdown,
  RuleSummary,
  ScamAnalysisSummary
} from "../types/admin";

export const navigationSections: NavSection[] = [
  {
    title: "总览",
    items: [
      { key: "dashboard", title: "运营总览", description: "三条主线总态势" }
    ]
  },
  {
    title: "风险分析",
    items: [
      { key: "fall", title: "跌倒分析", description: "算法服务与跌倒事件" },
      { key: "psychology", title: "心理分析", description: "对话分析与心理风险" },
      { key: "scam", title: "反诈核验", description: "话术识别与核验记录" }
    ]
  },
  {
    title: "处置中心",
    items: [
      { key: "alerts", title: "预警中心", description: "正式预警与闭环处置" }
    ]
  },
  {
    title: "基础管理",
    items: [
      { key: "elders", title: "老人档案", description: "画像、联系人与摘要" },
      { key: "devices", title: "设备管理", description: "设备状态与接入信息" }
    ]
  },
  {
    title: "系统配置",
    items: [
      { key: "rules", title: "策略配置", description: "阈值与通知规则" },
      { key: "profile", title: "管理员", description: "账号范围与操作记录" }
    ]
  }
];

export const appSummary = {
  pilotHomes: 2,
  totalElders: 2,
  onlineDeviceRate: "91%",
  unresolvedHighPriority: 2
};

export const dashboardKpis: KpiCard[] = [
  { title: "综合安全指数", value: "82", note: "Demo device" },
  { title: "高优先级事件", value: "2", note: "Demo device" },
  { title: "设备在线率", value: "91%", note: "Demo device" },
  { title: "心理分析条数", value: "6", note: "Demo device" }
];

export const riskBreakdown: RiskBreakdown[] = [
  { label: "跌倒风险", score: 74 },
  { label: "心理风险", score: 46 },
  { label: "诈骗风险", score: 31 }
];

export const elders: ElderProfile[] = [
  {
    id: "elder-001",
    name: "Demo record",
    age: 78,
    gender: "female",
    livingType: "独居",
    address: "Demo location",
    tags: [],
    latestSummary: "Synthetic demo summary",
    emergencyContacts: [
      { name: "Demo record", relation: "女儿", phone: "" },
      { name: "Demo record", relation: "社区", phone: "" }
    ],
    deviceCount: 6,
    recentAlertCount: 2
  },
  {
    id: "elder-002",
    name: "Demo record",
    age: 74,
    gender: "male",
    livingType: "与配偶同住",
    address: "Demo location",
    tags: [],
    latestSummary: "Synthetic demo summary",
    emergencyContacts: [{ name: "Demo record", relation: "女儿", phone: "" }],
    deviceCount: 2,
    recentAlertCount: 1
  }
];

export const devices: DeviceSummary[] = [
  {
    id: "device-001",
    name: "Demo record",
    type: "Camera",
    serial: "",
    location: "Demo site",
    status: "online",
    note: "Demo device",
    elderId: "elder-001",
    elderName: "王秀兰",
    lastSeenAt: "2026-07-19 10:12",
    capabilities: ["live-stream", "snapshot", "stranger-detection"]
  },
  {
    id: "device-004",
    name: "Demo record",
    type: "Sleep",
    serial: "",
    location: "Demo site",
    status: "online",
    note: "Demo device",
    elderId: "elder-001",
    elderName: "王秀兰",
    lastSeenAt: "2026-07-19 06:40",
    capabilities: ["sleep-report", "leave-bed-event"]
  },
  {
    id: "device-002",
    name: "Demo record",
    type: "Radar",
    serial: "",
    location: "Demo site",
    status: "warning",
    note: "Demo device",
    elderId: "elder-001",
    elderName: "王秀兰",
    lastSeenAt: "2026-07-19 10:10",
    capabilities: ["fall-detection", "voice-prompt"]
  }
];

export const cameraPreviewConfig: CameraPreviewConfig = {
  deviceName: "客厅 C6c 摄像机",
  accessToken: "",
  url: "",
  template: "pcLive"
};

export const alerts: AlertSummary[] = [
  {
    id: "alert-2401",
    level: "L4",
    type: "fall",
    elderId: "elder-001",
    elder: "王秀兰",
    title: "卧室雷达检测到跌倒，20 秒内未收到应答",
    time: "2026-07-19 08:46",
    summary: "卧室雷达检测到跌倒并触发语音询问，20 秒内无回应。",
    action: "优先电话确认，再决定是否联系邻里或急救。",
    status: "open",
    sourceDeviceIds: ["device-002"]
  },
  {
    id: "alert-2402",
    level: "L3",
    type: "psychology",
    elderId: "elder-002",
    elder: "李国平",
    title: "深睡时长下降，晨间血压偏高",
    time: "2026-07-19 07:30",
    summary: "深睡时长下降，晨间血压高于近 7 日均值。",
    action: "主动沟通，关注近期情绪和作息变化。",
    status: "open",
    sourceDeviceIds: ["device-004"]
  },
  {
    id: "alert-2403",
    level: "L2",
    type: "scam",
    elderId: "elder-001",
    elder: "王秀兰",
    title: "存在陌生号码长时通话记录",
    time: "2026-07-18 16:12",
    summary: "存在陌生号码长通话记录，但尚未形成完整诈骗链。",
    action: "确认通话对象，提醒不要透露验证码和银行卡信息。",
    status: "acked",
    sourceDeviceIds: [],
    ackByUserId: "user-family-001",
    ackAt: "2026-07-18 16:35"
  }
];

export const psychologyConversations: PsychologyConversationSummary[] = [
  {
    id: "psy-001",
    elderName: "王秀兰",
    riskLevel: "L2",
    score: 51,
    mood: "anxious",
    familySummary: "老人提到最近睡眠不稳、夜间有些害怕，建议家属今晚主动联系。",
    elderSummary: "今天主要聊到睡眠不好和一个人待着会紧张。",
    keywords: ["睡眠不好", "害怕", "一个人"],
    followUpFocus: "今晚完成一次电话或视频陪伴。",
    createdAt: "2026-07-19 19:20",
    userMessage: "最近晚上睡得不太好，一个人待着有点害怕。",
    modelProvider: "external-openai-compatible",
    modelName: "deepseek-v4-flash",
    usedFallback: false
  },
  {
    id: "psy-002",
    elderName: "李国平",
    riskLevel: "L3",
    score: 74,
    mood: "low",
    familySummary: "老人表达持续低落和不愿出门，建议家属尽快陪聊，并准备必要干预。",
    elderSummary: "最近提到不太想出门，也不太想和别人说话。",
    keywords: ["低落", "不想出门", "社交减少"],
    followUpFocus: "24 小时内完成一次主动回访。",
    createdAt: "2026-07-19 18:52",
    userMessage: "最近不太想出门，也不太想和别人说话。",
    modelProvider: "external-openai-compatible",
    modelName: "deepseek-v4-flash",
    usedFallback: false,
    alertId: "alert-2402"
  }
];

export const rules: RuleSummary[] = [
  {
    id: "rule-001",
    name: "Demo record",
    scope: "跌倒雷达",
    value: "65 / 100",
    note: "Demo device",
    updatedAt: "2026-07-16 12:00"
  },
  {
    id: "rule-002",
    name: "Demo record",
    scope: "睡眠伴侣 EP",
    value: "8 分钟",
    note: "Demo device",
    updatedAt: "2026-07-16 12:05"
  },
  {
    id: "rule-003",
    name: "Demo record",
    scope: "全局",
    value: "L3 站内信+短信，L4 电话+站内信",
    note: "Demo device",
    updatedAt: "2026-07-16 12:10"
  }
];

export const scamAnalyses: ScamAnalysisSummary[] = [
  {
    id: "scam-001",
    elderName: "王秀兰",
    channel: "call",
    senderNumberMasked: "170****4312",
    contentDigest: "陌生号码长时间通话，对方多次询问身份信息，并提醒不要告诉家属。",
    score: 42,
    level: "L2",
    scamType: "身份核验诱导",
    tactics: ["陌生号码长时通话", "询问身份信息", "要求不要告知家属"],
    explanation: "通话存在身份核验诱导和保密要求，但暂未出现转账、验证码或远程控制等高危动作。",
    elderAdvice: "先不要继续提供个人信息，也不要转账或告诉验证码；有疑问先问家人。",
    familyAdvice: "建议家属回拨核实通话对象，提醒老人后续遇到陌生来电先暂停并联系家属。",
    alertId: "alert-2403",
    modelName: "deepseek-v4-flash",
    usedFallback: false,
    createdAt: "2026-07-18 16:12"
  }
];
