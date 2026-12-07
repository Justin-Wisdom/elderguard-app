import { fetchJson } from "./backendApi";
import type { LlmProfile, LlmProfilePreset } from "../types/admin";

interface LlmProfileListData {
  activeProfileId: string;
  moduleProfiles: Record<string, string>;
  items: LlmProfile[];
}

export async function listProfiles(): Promise<LlmProfileListData> {
  const result = await fetchJson<LlmProfileListData>("/llm/profiles");
  return result.data;
}

export async function listPresets(): Promise<LlmProfilePreset[]> {
  const result = await fetchJson<{ items: LlmProfilePreset[] }>("/llm/presets");
  return result.data.items;
}

export async function createProfile(data: {
  name: string;
  baseUrl: string;
  model: string;
  apiKey?: string;
  apiKeyEnv?: string;
  temperature?: number;
  maxTokens?: number;
  purpose?: string;
}): Promise<LlmProfile> {
  const result = await fetchJson<{ item: LlmProfile }>("/llm/profiles", {
    method: "POST",
    body: JSON.stringify(data),
  });
  return result.data.item;
}

export async function updateProfile(
  id: string,
  data: Partial<{
    name: string;
    baseUrl: string;
    model: string;
    apiKey?: string;
    apiKeyEnv?: string;
    temperature?: number;
    maxTokens?: number;
    purpose?: string;
    clearApiKey?: boolean;
  }>
): Promise<LlmProfile> {
  const result = await fetchJson<{ item: LlmProfile }>(`/llm/profiles/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
  return result.data.item;
}

export async function deleteProfile(id: string): Promise<void> {
  await fetchJson<{ deleted: boolean }>(`/llm/profiles/${id}`, {
    method: "DELETE",
  });
}

export async function activateProfile(id: string): Promise<LlmProfile> {
  const result = await fetchJson<{ item: LlmProfile }>(`/llm/profiles/${id}/activate`, {
    method: "POST",
  });
  return result.data.item;
}

export async function assignProfile(
  id: string,
  module: string | null
): Promise<void> {
  await fetchJson<unknown>(`/llm/profiles/${id}/assign`, {
    method: "POST",
    body: JSON.stringify({ module }),
  });
}

export async function testProfile(
  id: string
): Promise<{
  ok: boolean;
  latencyMs: number;
  model?: string;
  reply?: string;
  detail?: string;
}> {
  const result = await fetchJson<{
    ok: boolean;
    latencyMs: number;
    model?: string;
    reply?: string;
    detail?: string;
  }>(`/llm/profiles/${id}/test`, {
    method: "POST",
  });
  return result.data;
}

export interface ModelInfo {
  id: string;
  owned_by: string;
}

export async function fetchProfileModels(
  baseUrl: string,
  apiKey: string
): Promise<{
  ok: boolean;
  models: ModelInfo[];
  count: number;
  detail?: string;
}> {
  const result = await fetchJson<{
    models: ModelInfo[];
    count: number;
  }>(`/llm/models/discover`, {
    method: "POST",
    body: JSON.stringify({ baseUrl, apiKey })
  });
  return {
    ok: true,
    models: result.data.models,
    count: result.data.count
  };
}
