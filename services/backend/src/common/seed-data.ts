import { hashPassword } from "./auth";
import { DEFAULT_CHAIN_CONFIG } from "../modules/scam/chain-types";
import type { MemoryStoreState } from "./types";

const adminSeedPassword = process.env.ADMIN_SEED_PASSWORD?.trim();
const familySeedPassword = process.env.FAMILY_SEED_PASSWORD?.trim();

export const seedState: MemoryStoreState = {
  users: [
    {
      id: "user-admin-001",
      username: "admin",
      passwordHash: (adminSeedPassword ? hashPassword(adminSeedPassword) : ""),
      displayName: "Demo user",
      role: "admin",
      elderIds: ["elder-001", "elder-002"],
      active: true
    },
    {
      id: "user-family-001",
      username: "family",
      passwordHash: (familySeedPassword ? hashPassword(familySeedPassword) : ""),
      displayName: "Demo user",
      role: "family",
      elderIds: ["elder-001"],
      active: true
    }
  ],
  sessions: [],
  elders: [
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
      ]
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
      emergencyContacts: [{ name: "Demo record", relation: "女儿", phone: "" }]
    }
  ],
  devices: [
    {
      id: "device-001",
      name: "Demo record",
      type: "C6c",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T10:12:00+08:00",
      capabilities: ["live-stream", "snapshot", "gait-analysis"]
    },
    {
      id: "device-001b",
      name: "Demo record",
      type: "H6c",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-30T10:20:00+08:00",
      capabilities: ["live-stream", "snapshot", "stranger-detection"]
    },
    {
      id: "device-002",
      name: "Demo record",
      type: "FallRadarVoice",
      serial: "",
      location: "Demo site",
      status: "warning",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T10:10:00+08:00",
      capabilities: ["fall-detection", "voice-prompt"]
    },
    {
      id: "device-003",
      name: "Demo record",
      type: "T10C",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T10:11:00+08:00",
      capabilities: ["water-detection"]
    },
    {
      id: "device-004",
      name: "Demo record",
      type: "SleepPartnerEP",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T06:40:00+08:00",
      capabilities: ["sleep-report", "leave-bed-event"]
    },
    {
      id: "device-005",
      name: "Demo record",
      type: "A3Gateway",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T10:13:00+08:00",
      capabilities: ["sub-device-management"]
    },
    {
      id: "device-006",
      name: "Demo record",
      type: "WBP1",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-18T08:30:00+08:00",
      capabilities: ["manual-bp-upload"]
    },
    {
      id: "device-007",
      name: "Demo record",
      type: "T21",
      serial: "",
      location: "Demo site",
      status: "online",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-19T10:09:00+08:00",
      capabilities: ["presence-detection"]
    },
    {
      id: "device-008",
      name: "Demo record",
      type: "T3C",
      serial: "",
      location: "Demo site",
      status: "offline",
      elderId: "elder-001",
      note: "Demo device",
      lastSeenAt: "2026-07-17T22:00:00+08:00",
      capabilities: ["manual-sos"]
    }
  ],
  alerts: [
    {
      id: "alert-2401",
      level: "L4",
      type: "fall",
      elderId: "elder-001",
      title: "卧室雷达检测到跌倒，20 秒内未收到应答",
      summary: "系统已自动触发电话提醒，建议立刻联系老人确认情况，必要时安排上门查看。",
      actionHint: "优先电话确认，再决定是否联系邻里或急救。",
      occurredAt: "2026-07-19T08:46:00+08:00",
      status: "open",
      sourceDeviceIds: ["device-002"]
    },
    {
      id: "alert-2402",
      level: "L3",
      type: "psychology",
      elderId: "elder-002",
      title: "深睡时长下降，晨间血压偏高",
      summary: "睡眠伴侣和血压记录出现联动异常，建议今天完成一次视频沟通并记录状态。",
      actionHint: "主动沟通，关注近期情绪和作息变化。",
      occurredAt: "2026-07-19T07:30:00+08:00",
      status: "open",
      sourceDeviceIds: ["device-004"]
    },
    {
      id: "alert-2403",
      level: "L2",
      type: "scam",
      elderId: "elder-001",
      title: "存在陌生号码长时通话记录",
      summary: "当前尚未形成完整诈骗链，系统继续保持观察，并建议家属进行轻提醒。",
      actionHint: "确认通话对象，提醒不要透露验证码和银行卡信息。",
      occurredAt: "2026-07-18T16:12:00+08:00",
      status: "acked",
      ackByUserId: "user-family-001",
      ackAt: "2026-07-18T16:35:00+08:00",
      sourceDeviceIds: []
    }
  ],
  rules: [
    {
      id: "rule-001",
      name: "Demo record",
      scope: "跌倒检测雷达（语音版）",
      value: "65 / 100",
      note: "Demo device",
      updatedAt: "2026-07-16T12:00:00+08:00"
    },
    {
      id: "rule-002",
      name: "Demo record",
      scope: "睡眠伴侣 EP",
      value: "8 分钟",
      note: "Demo device",
      updatedAt: "2026-07-16T12:05:00+08:00"
    },
    {
      id: "rule-003",
      name: "Demo record",
      scope: "全局",
      value: "L3 站内信+短信，L4 电话+站内信",
      note: "Demo device",
      updatedAt: "2026-07-16T12:10:00+08:00"
    }
  ],
  auditEntries: [
    {
      id: "audit-001",
      type: "seed",
      detail: "初始化内存数据完成。",
      createdAt: "2026-07-19T00:00:00+08:00"
    }
  ],
  psychologyConversations: [],
  sleepVitals: [],
  scamAnalyses: [],
  homeSafetyReports: [],
  scamEvents: [],
  chainConfig: DEFAULT_CHAIN_CONFIG,
  confirmationRequests: [],
  elderRiskProfiles: [],
  contactEntries: [],
  familyFaces: [],
  visionSourceDeviceId: null,
  wt901Telemetry: [],
  wt901Connections: [],
  evidenceRecipientKeys: [],
  riskPolicy: {
    version: 1,
    updatedAt: "2026-08-31T00:00:00.000Z",
    updatedBy: "system",
    weights: { fall: 0.45, psychology: 0.25, scam: 0.3 },
    thresholds: { l2: 35, l3: 60, l4: 80 },
    alertUpgrade: { fallL3RequiresEvidence: true, minimumConsecutiveSignals: 2 }
  }
};
