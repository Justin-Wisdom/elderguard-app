import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { appConfig } from "../app.config";
import { HttpError } from "./http";

export type LlmModule = "psychology" | "scam" | "vision" | "report";

export interface LlmProfile {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
  apiKeyEnv: string;
  temperature: number;
  maxTokens: number;
  purpose: string;
}

export interface LlmProfileInput {
  name?: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  apiKeyEnv?: string;
  temperature?: number;
  maxTokens?: number;
  purpose?: string;
  clearApiKey?: boolean;
}

export interface LlmProfilePreset {
  id: string;
  name: string;
  model: string;
  baseUrl: string;
  apiKeyEnv: string;
  description: string;
}

export const LLM_PROFILE_PRESETS: LlmProfilePreset[] = [
  { id: "deepseek", name: "DeepSeek", model: "deepseek-chat", baseUrl: "https://api.deepseek.com", apiKeyEnv: "DEEPSEEK_API_KEY", description: "DeepSeek 官方接口" },
  { id: "deepseek-reasoner", name: "DeepSeek 推理模型", model: "deepseek-reasoner", baseUrl: "https://api.deepseek.com", apiKeyEnv: "DEEPSEEK_API_KEY", description: "强推理，适合诈骗话术鉴别" },
  { id: "qwen", name: "通义千问", model: "qwen-plus", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", apiKeyEnv: "DASHSCOPE_API_KEY", description: "阿里云百炼 OpenAI 兼容接口" },
  { id: "ezviz-qwen-vision", name: "萤石 Token Switch · Qwen 视觉", model: "qwen3.7-max", baseUrl: "https://openai.ezviz.com/v1", apiKeyEnv: "EZTOKEN_SWITCH_API_KEY", description: "萤石统一大模型网关，支持骨架图视觉理解" },
  { id: "kimi", name: "Kimi", model: "kimi-k2.5", baseUrl: "https://api.moonshot.cn/v1", apiKeyEnv: "MOONSHOT_API_KEY", description: "Moonshot OpenAI 兼容接口" },
  { id: "openrouter", name: "OpenRouter", model: "openai/gpt-5.2", baseUrl: "https://openrouter.ai/api/v1", apiKeyEnv: "OPENROUTER_API_KEY", description: "一个 Key 切换多家模型" },
  { id: "custom", name: "自定义网关", model: "", baseUrl: "", apiKeyEnv: "CUSTOM_LLM_API_KEY", description: "接入任意 OpenAI 兼容服务" }
];

interface LlmProfileStoreData {
  version: 1;
  activeProfileId: string;
  moduleProfiles: Partial<Record<LlmModule, string>>;
  profiles: LlmProfile[];
}

export interface ResolvedLlmConfig {
  profileId: string;
  profileName: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxTokens: number;
}

const SUPPORTED_MODULES: LlmModule[] = ["psychology", "scam", "vision", "report"];

class SessionApiKeyStore {
  private readonly keys = new Map<string, string>();

  set(profileId: string, apiKey: string): void {
    if (!profileId.trim() || !apiKey.trim()) {
      throw new HttpError(400, "profile id and api key are required");
    }
    this.keys.set(profileId.trim(), apiKey.trim());
  }

  get(profileId: string, envFallback = ""): string {
    return this.keys.get(profileId) ?? (envFallback ? process.env[envFallback] ?? "" : "");
  }

  has(profileId: string, envFallback = ""): boolean {
    return Boolean(this.get(profileId, envFallback));
  }

  clear(profileId: string): void {
    this.keys.delete(profileId);
  }
}

export class LlmProfileStore {
  private readonly filePath: string;
  private readonly sessionKeys = new SessionApiKeyStore();

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.resolve(process.cwd(), "data", "llm-profiles.json");
  }

  bootstrap(): void {
    if (existsSync(this.filePath)) {
      this.ensureEzvizVisionProfile();
      this.ensureQwenReportProfile();
      return;
    }
    const data: LlmProfileStoreData = { version: 1, activeProfileId: "", moduleProfiles: {}, profiles: [] };
    if (appConfig.psychologyLlmApiKey) {
      data.profiles.push({
        id: "env-deepseek",
        name: "DeepSeek（环境变量）",
        baseUrl: appConfig.psychologyLlmBaseUrl,
        model: appConfig.psychologyLlmModel,
        apiKeyEnv: "PSYCHOLOGY_LLM_API_KEY",
        temperature: 0.3,
        maxTokens: 1200,
        purpose: "启动时由 PSYCHOLOGY_LLM_* 环境变量播种"
      });
      data.activeProfileId = "env-deepseek";
    }
    if (appConfig.ezTokenSwitchApiKey) {
      data.profiles.push(this.createEzvizVisionProfile());
      data.moduleProfiles.vision = "env-ezviz-qwen-vision";
      if (!data.activeProfileId) data.activeProfileId = "env-ezviz-qwen-vision";
    }
    if (appConfig.qwenReportApiKey) {
      data.profiles.push(this.createQwenReportProfile());
      data.moduleProfiles.report = "env-qwen-report";
      if (!data.activeProfileId) data.activeProfileId = "env-qwen-report";
    }
    this.save(data);
  }

  list() {
    const data = this.loadData();
    return {
      activeProfileId: data.activeProfileId,
      moduleProfiles: data.moduleProfiles,
      items: data.profiles.map((profile) => ({
        ...profile,
        active: profile.id === data.activeProfileId,
        modules: SUPPORTED_MODULES.filter((moduleName) => data.moduleProfiles[moduleName] === profile.id),
        apiKeyPresent: this.sessionKeys.has(profile.id, profile.apiKeyEnv)
      }))
    };
  }

  get(id: string): LlmProfile {
    const profile = this.loadData().profiles.find((item) => item.id === id);
    if (!profile) {
      throw new HttpError(404, `LLM profile not found: ${id}`);
    }
    return profile;
  }

  create(input: LlmProfileInput): LlmProfile {
    const name = input.name?.trim() ?? "";
    const baseUrl = (input.baseUrl ?? "").trim().replace(/\/$/, "");
    const model = input.model?.trim() ?? "";
    if (!name || !baseUrl || !model) {
      throw new HttpError(400, "name, baseUrl and model are required");
    }
    if (!/^https?:\/\//.test(baseUrl)) {
      throw new HttpError(400, "baseUrl must start with http:// or https://");
    }
    const data = this.loadData();
    const profile: LlmProfile = {
      id: `llm-${Math.random().toString(36).slice(2, 10)}`,
      name,
      baseUrl,
      model,
      apiKeyEnv: input.apiKeyEnv?.trim() ?? "",
      temperature: typeof input.temperature === "number" ? input.temperature : 0.3,
      maxTokens: typeof input.maxTokens === "number" ? input.maxTokens : 1200,
      purpose: input.purpose?.trim() ?? ""
    };
    data.profiles.push(profile);
    if (!data.activeProfileId) {
      data.activeProfileId = profile.id;
    }
    this.save(data);
    if (input.apiKey?.trim()) {
      this.sessionKeys.set(profile.id, input.apiKey);
    }
    return profile;
  }

  update(id: string, input: LlmProfileInput): LlmProfile {
    const data = this.loadData();
    const index = data.profiles.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new HttpError(404, `LLM profile not found: ${id}`);
    }
    const current = data.profiles[index];
    const next: LlmProfile = {
      ...current,
      name: input.name?.trim() || current.name,
      baseUrl: input.baseUrl?.trim() ? input.baseUrl.trim().replace(/\/$/, "") : current.baseUrl,
      model: input.model?.trim() || current.model,
      apiKeyEnv: input.apiKeyEnv !== undefined ? (input.apiKeyEnv ?? "").trim() : current.apiKeyEnv,
      temperature: typeof input.temperature === "number" ? input.temperature : current.temperature,
      maxTokens: typeof input.maxTokens === "number" ? input.maxTokens : current.maxTokens,
      purpose: input.purpose !== undefined ? (input.purpose ?? "").trim() : current.purpose
    };
    if (!/^https?:\/\//.test(next.baseUrl)) {
      throw new HttpError(400, "baseUrl must start with http:// or https://");
    }
    data.profiles[index] = next;
    this.save(data);
    if (input.clearApiKey === true) {
      this.sessionKeys.clear(id);
    }
    if (input.apiKey?.trim()) {
      this.sessionKeys.set(id, input.apiKey);
    }
    return next;
  }

  activate(id: string): LlmProfile {
    const data = this.loadData();
    const profile = data.profiles.find((item) => item.id === id);
    if (!profile) {
      throw new HttpError(404, `LLM profile not found: ${id}`);
    }
    data.activeProfileId = id;
    this.save(data);
    return profile;
  }

  assign(id: string, moduleName: LlmModule | null): void {
    const data = this.loadData();
    if (!data.profiles.some((item) => item.id === id)) {
      throw new HttpError(404, `LLM profile not found: ${id}`);
    }
    if (moduleName === null) {
      for (const key of SUPPORTED_MODULES) {
        if (data.moduleProfiles[key] === id) {
          delete data.moduleProfiles[key];
        }
      }
    } else {
      if (!SUPPORTED_MODULES.includes(moduleName)) {
        throw new HttpError(400, `module must be one of: ${SUPPORTED_MODULES.join(", ")}`);
      }
      data.moduleProfiles[moduleName] = id;
    }
    this.save(data);
  }

  delete(id: string): void {
    const data = this.loadData();
    if (data.activeProfileId === id) {
      throw new HttpError(409, "The active LLM profile cannot be deleted");
    }
    if (SUPPORTED_MODULES.some((moduleName) => data.moduleProfiles[moduleName] === id)) {
      throw new HttpError(409, "The LLM profile is assigned to a module and cannot be deleted");
    }
    const remaining = data.profiles.filter((item) => item.id !== id);
    if (remaining.length === data.profiles.length) {
      throw new HttpError(404, `LLM profile not found: ${id}`);
    }
    data.profiles = remaining;
    this.save(data);
    this.sessionKeys.clear(id);
  }

  resolveFor(moduleName: LlmModule): ResolvedLlmConfig | null {
    const data = this.loadData();
    const assigned = data.moduleProfiles[moduleName];
    const profile =
      data.profiles.find((item) => item.id === assigned) ??
      data.profiles.find((item) => item.id === data.activeProfileId);
    if (!profile) {
      return null;
    }
    const apiKey = this.sessionKeys.get(profile.id, profile.apiKeyEnv);
    if (!apiKey || !profile.baseUrl || !profile.model) {
      return null;
    }
    return {
      profileId: profile.id,
      profileName: profile.name,
      baseUrl: profile.baseUrl,
      model: profile.model,
      apiKey,
      temperature: profile.temperature,
      maxTokens: profile.maxTokens
    };
  }

  resolveForTest(id: string): ResolvedLlmConfig {
    const profile = this.get(id);
    const apiKey = this.sessionKeys.get(profile.id, profile.apiKeyEnv);
    if (!apiKey) {
      throw new HttpError(400, `No API key configured for profile: ${profile.name}`);
    }
    return {
      profileId: profile.id,
      profileName: profile.name,
      baseUrl: profile.baseUrl,
      model: profile.model,
      apiKey,
      temperature: profile.temperature,
      maxTokens: profile.maxTokens
    };
  }

  private loadData(): LlmProfileStoreData {
    this.bootstrap();
    try {
      const raw = JSON.parse(readFileSync(this.filePath, "utf-8")) as Partial<LlmProfileStoreData>;
      return {
        version: 1,
        activeProfileId: typeof raw.activeProfileId === "string" ? raw.activeProfileId : "",
        moduleProfiles: raw.moduleProfiles ?? {},
        profiles: Array.isArray(raw.profiles) ? (raw.profiles as LlmProfile[]) : []
      };
    } catch {
      return { version: 1, activeProfileId: "", moduleProfiles: {}, profiles: [] };
    }
  }

  private save(data: LlmProfileStoreData): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.tmp`;
    writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf-8");
    renameSync(tempPath, this.filePath);
  }

  private createEzvizVisionProfile(): LlmProfile {
    return {
      id: "env-ezviz-qwen-vision",
      name: "萤石 Token Switch · Qwen 视觉（环境变量）",
      baseUrl: appConfig.ezTokenSwitchBaseUrl,
      model: appConfig.ezTokenSwitchModel,
      apiKeyEnv: "EZTOKEN_SWITCH_API_KEY",
      temperature: 0.1,
      maxTokens: 1200,
      purpose: "启动时由 EZTOKEN_SWITCH_* 环境变量播种，供跌倒多模态报告使用"
    };
  }

  private ensureEzvizVisionProfile(): void {
    if (!appConfig.ezTokenSwitchApiKey) return;
    try {
      const data = JSON.parse(readFileSync(this.filePath, "utf-8")) as Partial<LlmProfileStoreData>;
      const profiles = Array.isArray(data.profiles) ? (data.profiles as LlmProfile[]) : [];
      if (profiles.some((profile) => profile.id === "env-ezviz-qwen-vision")) return;
      const next: LlmProfileStoreData = {
        version: 1,
        activeProfileId: typeof data.activeProfileId === "string" ? data.activeProfileId : "",
        moduleProfiles: data.moduleProfiles ?? {},
        profiles: [...profiles, this.createEzvizVisionProfile()]
      };
      if (!next.moduleProfiles.vision) next.moduleProfiles.vision = "env-ezviz-qwen-vision";
      if (!next.activeProfileId) next.activeProfileId = "env-ezviz-qwen-vision";
      this.save(next);
    } catch {
      // A malformed profile file is handled by loadData; do not hide startup errors here.
    }
  }

  private createQwenReportProfile(): LlmProfile {
    return {
      id: "env-qwen-report",
      name: "通义千问 · 居家安全报告（环境变量）",
      baseUrl: appConfig.qwenReportBaseUrl,
      model: appConfig.qwenReportModel,
      apiKeyEnv: appConfig.qwenReportApiKeyEnv,
      temperature: 0.2,
      maxTokens: 2400,
      purpose: "启动时由 QWEN_REPORT_* 或 DASHSCOPE_API_KEY 环境变量播种，供三类风险综合报告使用"
    };
  }

  private ensureQwenReportProfile(): void {
    if (!appConfig.qwenReportApiKey) return;
    try {
      const data = JSON.parse(readFileSync(this.filePath, "utf-8")) as Partial<LlmProfileStoreData>;
      const profiles = Array.isArray(data.profiles) ? (data.profiles as LlmProfile[]) : [];
      const next: LlmProfileStoreData = {
        version: 1,
        activeProfileId: typeof data.activeProfileId === "string" ? data.activeProfileId : "",
        moduleProfiles: data.moduleProfiles ?? {},
        profiles
      };
      if (!profiles.some((profile) => profile.id === "env-qwen-report")) {
        next.profiles.push(this.createQwenReportProfile());
      }
      if (!next.moduleProfiles.report) next.moduleProfiles.report = "env-qwen-report";
      if (next.profiles.length !== profiles.length || next.moduleProfiles.report === "env-qwen-report") {
        this.save(next);
      }
    } catch {
      // Keep startup resilient; loadData will surface a usable empty profile set.
    }
  }
}
