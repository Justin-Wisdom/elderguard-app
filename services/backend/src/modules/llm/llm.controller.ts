import { json, HttpError, type RouteDefinition } from "../../common/http";
import { LLM_PROFILE_PRESETS, LlmProfileStore, type LlmModule } from "../../common/llm-profiles";
import { memoryStore } from "../../common/memory-store";

export function createLlmRoutes(llmProfiles: LlmProfileStore): RouteDefinition[] {
  return [
    {
      method: "GET",
      path: "/llm/profiles",
      description: "List LLM provider profiles (never includes API keys)",
      handler: () => json(llmProfiles.list())
    },
    {
      method: "GET",
      path: "/llm/presets",
      description: "List built-in LLM provider presets",
      handler: () => json({ items: LLM_PROFILE_PRESETS })
    },
    {
      method: "POST",
      path: "/llm/profiles",
      description: "Create an LLM provider profile; optional apiKey is kept in memory only",
      handler: ({ body }) => {
        const profile = llmProfiles.create((body ?? {}) as never);
        memoryStore.pushAudit("llm.profile.create", `LLM profile created: ${profile.name} (${profile.id}).`);
        return json({ item: profile }, 201);
      }
    },
    {
      method: "PUT",
      path: "/llm/profiles/:id",
      description: "Update an LLM provider profile",
      handler: ({ params, body }) => json({ item: llmProfiles.update(params.id, (body ?? {}) as never) })
    },
    {
      method: "POST",
      path: "/llm/profiles/:id/activate",
      description: "Activate an LLM provider profile (takes effect immediately, no restart)",
      handler: ({ params }) => {
        const profile = llmProfiles.activate(params.id);
        memoryStore.pushAudit("llm.profile.activate", `LLM profile activated: ${profile.name} (${profile.id}).`);
        return json({ item: profile });
      }
    },
    {
      method: "POST",
      path: "/llm/profiles/:id/assign",
      description: "Assign a profile to a module (psychology|scam|vision|report) or clear with module=null",
      handler: ({ params, body }) => {
        const moduleName = ((body ?? {}) as { module?: LlmModule | null }).module ?? null;
        llmProfiles.assign(params.id, moduleName);
        memoryStore.pushAudit("llm.profile.assign", `LLM profile ${params.id} assigned to ${moduleName ?? "(cleared)"}.`);
        return json(llmProfiles.list());
      }
    },
    {
      method: "DELETE",
      path: "/llm/profiles/:id",
      description: "Delete an LLM provider profile (active or assigned profiles are refused)",
      handler: ({ params }) => {
        llmProfiles.delete(params.id);
        memoryStore.pushAudit("llm.profile.delete", `LLM profile deleted: ${params.id}.`);
        return json({ deleted: true });
      }
    },
    {
      method: "POST",
      path: "/llm/profiles/:id/test",
      description: "Send a tiny live request to verify profile connectivity",
      handler: async ({ params }) => json(await testLlmProfile(llmProfiles, params.id))
    },
    {
      method: "POST",
      path: "/llm/models/discover",
      description: "Discover available models from a provider using baseUrl and apiKey",
      handler: async ({ body }) => {
        const { baseUrl, apiKey } = body as { baseUrl?: string; apiKey?: string };
        if (!baseUrl || !apiKey) {
          throw new HttpError(400, "baseUrl and apiKey are required");
        }

        try {
          const response = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
            method: "GET",
            headers: {
              "Authorization": `Bearer ${apiKey}`
            },
            signal: AbortSignal.timeout(15000)
          });

          if (!response.ok) {
            const errorText = await response.text().catch(() => "");
            throw new HttpError(response.status, `Provider API error: ${response.status} ${response.statusText}${errorText ? ` - ${errorText.slice(0, 200)}` : ""}`);
          }

          const data = await response.json() as { data?: Array<{ id: string; owned_by?: string }> };
          const models = (data.data ?? []).map((m) => ({
            id: m.id,
            owned_by: m.owned_by ?? ""
          }));

          return json({ models, count: models.length });
        } catch (error) {
          if (error instanceof HttpError) throw error;
          throw new HttpError(502, error instanceof Error ? error.message : "Failed to reach provider API");
        }
      }
    },
    {
      method: "GET",
      path: "/llm/profiles/:id/models",
      description: "Fetch available models for a saved profile",
      handler: async ({ params }) => json(await fetchProviderModels(llmProfiles, params.id))
    }
  ];
}

async function testLlmProfile(llmProfiles: LlmProfileStore, id: string) {
  const config = llmProfiles.resolveForTest(id);
  const startedAt = Date.now();
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({
        model: config.model,
        temperature: 0,
        max_tokens: 16,
        messages: [{ role: "user", content: "只回复两个字：正常" }]
      })
    });
    const latencyMs = Date.now() - startedAt;
    if (!response.ok) {
      return { ok: false, latencyMs, detail: `HTTP ${response.status}` };
    }
    const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return {
      ok: true,
      latencyMs,
      model: config.model,
      reply: payload.choices?.[0]?.message?.content?.trim() ?? ""
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - startedAt,
      detail: error instanceof Error ? error.message : String(error)
    };
  }
}

async function fetchProviderModels(llmProfiles: LlmProfileStore, id: string) {
  const config = llmProfiles.resolveForTest(id);
  try {
    const response = await fetch(`${config.baseUrl}/models`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${config.apiKey}`
      },
      signal: AbortSignal.timeout(10000)
    });

    if (!response.ok) {
      return {
        ok: false,
        models: [],
        detail: `HTTP ${response.status}: ${response.statusText}`
      };
    }

    const payload = (await response.json()) as {
      data?: Array<{ id: string; object?: string; created?: number; owned_by?: string }>
    };

    if (!payload.data || !Array.isArray(payload.data)) {
      return { ok: false, models: [], detail: "Invalid response format" };
    }

    const models = payload.data.map(m => ({
      id: m.id,
      owned_by: m.owned_by ?? "unknown"
    }));

    return {
      ok: true,
      models,
      count: models.length
    };
  } catch (error) {
    return {
      ok: false,
      models: [],
      detail: error instanceof Error ? error.message : String(error)
    };
  }
}
