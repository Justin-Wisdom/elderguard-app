import { useCallback, useEffect, useMemo, useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import type { LlmProfile, LlmProfilePreset } from "../types/admin";
import {
  activateProfile,
  assignProfile,
  createProfile,
  deleteProfile,
  fetchProfileModels,
  listPresets,
  listProfiles,
  testProfile,
  updateProfile,
  type ModelInfo
} from "../services/llmProfileApi";

interface ProfileFormState {
  name: string;
  baseUrl: string;
  model: string;
  apiKey: string;
  apiKeyEnv: string;
  temperature: number;
  maxTokens: number;
  purpose: string;
}

const EMPTY_FORM: ProfileFormState = {
  name: "",
  baseUrl: "",
  model: "",
  apiKey: "",
  apiKeyEnv: "",
  temperature: 0.3,
  maxTokens: 1200,
  purpose: ""
};

type TestResult = {
  profileId: string;
  ok: boolean;
  latencyMs: number;
  model?: string;
  reply?: string;
  detail?: string;
};

export function LlmProfilesPage() {
  const [profiles, setProfiles] = useState<LlmProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState("");
  const [moduleProfiles, setModuleProfiles] = useState<Record<string, string>>({});
  const [presets, setPresets] = useState<LlmProfilePreset[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, TestResult>>({});
  const [availableModels, setAvailableModels] = useState<ModelInfo[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsError, setModelsError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<LlmProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await listProfiles();
      setProfiles(data.items);
      setActiveProfileId(data.activeProfileId);
      setModuleProfiles(data.moduleProfiles);
    } catch (err) {
      console.error("Failed to load LLM profiles", err);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const load = async () => {
      await refresh();
      try {
        const presetList = await listPresets();
        if (active) setPresets(presetList);
      } catch (err) {
        console.error("Failed to load presets", err);
      }
    };

    load();
    const timer = window.setInterval(refresh, 5000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [refresh]);

  const stats = useMemo(() => {
    const total = profiles.length;
    const withKey = profiles.filter((p) => p.apiKeyPresent).length;
    const assigned = Object.keys(moduleProfiles).length;
    return { total, withKey, assigned };
  }, [profiles, moduleProfiles]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setFormOpen(true);
  };

  const openCreateFromPreset = (preset: LlmProfilePreset) => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      name: preset.name,
      baseUrl: preset.baseUrl,
      model: preset.model,
      apiKeyEnv: preset.apiKeyEnv
    });
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (profile: LlmProfile) => {
    setEditingId(profile.id);
    setForm({
      name: profile.name,
      baseUrl: profile.baseUrl,
      model: profile.model,
      apiKey: "",
      apiKeyEnv: profile.apiKeyEnv,
      temperature: profile.temperature,
      maxTokens: profile.maxTokens,
      purpose: profile.purpose ?? ""
    });
    setError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        baseUrl: form.baseUrl,
        model: form.model,
        apiKeyEnv: form.apiKeyEnv,
        temperature: form.temperature,
        maxTokens: form.maxTokens,
        purpose: form.purpose
      };
      if (form.apiKey) {
        payload.apiKey = form.apiKey;
      }

      if (editingId) {
        await updateProfile(editingId, payload as any);
      } else {
        await createProfile(payload as any);
      }

      closeForm();
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setSaving(false);
    }
  };

  const handleFetchModels = async () => {
    if (!form.baseUrl || !form.apiKey) {
      setModelsError("请先填写 Base URL 和 API Key");
      return;
    }

    setLoadingModels(true);
    setModelsError(null);
    setAvailableModels([]);

    try {
      const result = await fetchProfileModels(form.baseUrl, form.apiKey);
      if (result.ok) {
        setAvailableModels(result.models);
        if (result.models.length === 0) {
          setModelsError("未找到可用模型");
        }
      } else {
        setModelsError(result.detail || "获取模型列表失败");
      }
    } catch (err) {
      setModelsError(err instanceof Error ? err.message : "获取模型列表失败");
    } finally {
      setLoadingModels(false);
    }
  };

  const handleSelectModel = (modelId: string) => {
    setForm((prev) => ({ ...prev, model: modelId }));
  };

  const handleDeleteClick = (profile: LlmProfile) => {
    setConfirmDelete(profile);
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;

    if (confirmDelete.active) {
      setConfirmDelete(null);
      return;
    }

    if (confirmDelete.modules.length > 0) {
      setConfirmDelete(null);
      return;
    }

    setDeleting(true);
    try {
      await deleteProfile(confirmDelete.id);
      await refresh();
      setConfirmDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteCancel = () => {
    setConfirmDelete(null);
  };

  const getDeleteMessage = (profile: LlmProfile) => {
    if (profile.active) {
      return "该档案是当前激活档案，无法删除。请先激活其他档案。";
    }
    if (profile.modules.length > 0) {
      return `该档案已分配给模块 ${profile.modules.join("、")}，无法删除。请先取消分配。`;
    }
    return `确定删除档案「${profile.name}」？此操作不可恢复。`;
  };

  const canDelete = confirmDelete && !confirmDelete.active && confirmDelete.modules.length === 0;

  const handleActivate = async (profile: LlmProfile) => {
    try {
      await activateProfile(profile.id);
      await refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "激活失败");
    }
  };

  const handleAssign = async (profile: LlmProfile, module: string | null) => {
    try {
      await assignProfile(profile.id, module);
      await refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "分配失败");
    }
  };

  const handleTest = async (profile: LlmProfile) => {
    setTestingId(profile.id);
    try {
      const result = await testProfile(profile.id);
      setTestResults((prev) => ({
        ...prev,
        [profile.id]: { profileId: profile.id, ...result }
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [profile.id]: {
          profileId: profile.id,
          ok: false,
          latencyMs: 0,
          detail: err instanceof Error ? err.message : "测试失败"
        }
      }));
    } finally {
      setTestingId(null);
    }
  };

  const getAssignedModule = (profileId: string): string | null => {
    for (const [mod, pid] of Object.entries(moduleProfiles)) {
      if (pid === profileId) return mod;
    }
    return null;
  };

  const moduleLabel = (mod: string) => {
    switch (mod) {
      case "psychology":
        return "心理陪聊";
      case "scam":
        return "诈骗分析";
      case "vision":
        return "跌倒视觉分析";
      case "report":
        return "居家安全报告";
      default:
        return mod;
    }
  };

  return (
    <div className="grid">
      <div className="grid cols-4">
        <section className="card">
          <h3 className="section-title">档案总数</h3>
          <div className="kpi-value">{stats.total}</div>
          <p className="kpi-footnote">已配置的 LLM 供应商档案数量。</p>
        </section>
        <section className="card">
          <h3 className="section-title">已配置密钥</h3>
          <div className="kpi-value">{stats.withKey}</div>
          <p className="kpi-footnote">拥有有效 API Key 的档案数量。</p>
        </section>
        <section className="card">
          <h3 className="section-title">模块分配</h3>
          <div className="kpi-value">{stats.assigned}</div>
          <p className="kpi-footnote">已分配专属档案的模块数量。</p>
        </section>
        <section className="card">
          <h3 className="section-title">激活档案</h3>
          <div className="kpi-value">
            {profiles.find((p) => p.id === activeProfileId)?.name ?? "无"}
          </div>
          <p className="kpi-footnote">未分配模块时使用此档案。</p>
        </section>
      </div>

      <section className="card">
        <div className="panel-toolbar">
          <div>
            <h3 className="section-title">供应商档案列表</h3>
            <p className="kpi-footnote">
              管理 LLM 供应商连接配置。API Key 仅存储在内存中，不会落盘。
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            {presets.length > 0 ? (
              <select
                className="secondary-button"
                style={{ padding: "8px 12px" }}
                value=""
                onChange={(e) => {
                  const preset = presets.find((p) => p.id === e.target.value);
                  if (preset) openCreateFromPreset(preset);
                  e.target.value = "";
                }}
              >
                <option value="">从预设创建…</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name} — {preset.description}
                  </option>
                ))}
              </select>
            ) : null}
            <button type="button" className="primary-button" onClick={openCreate}>
              新建档案
            </button>
          </div>
        </div>

        {profiles.length === 0 ? (
          <div className="empty-state">
            <strong>当前还没有 LLM 档案</strong>
            <p>点击「新建档案」或从预设创建，配置你的第一个 LLM 供应商。</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>名称</th>
                <th>模型</th>
                <th>基础 URL</th>
                <th>状态</th>
                <th>API Key</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile) => {
                const assignedMod = getAssignedModule(profile.id);
                const testResult = testResults[profile.id];
                return (
                  <tr key={profile.id}>
                    <td>
                      <strong>{profile.name}</strong>
                      {profile.purpose ? (
                        <p className="kpi-footnote">{profile.purpose}</p>
                      ) : null}
                    </td>
                    <td>
                      <span className="tag info">{profile.model}</span>
                    </td>
                    <td>
                      <span style={{ fontSize: "12px", wordBreak: "break-all" }}>
                        {profile.baseUrl}
                      </span>
                    </td>
                    <td>
                      <div className="tag-row">
                        {profile.active ? (
                          <span className="tag success">激活</span>
                        ) : null}
                        {assignedMod ? (
                          <span className="tag warning">
                            {moduleLabel(assignedMod)}
                          </span>
                        ) : null}
                        {testResult ? (
                          <span
                            className={`tag ${testResult.ok ? "success" : "danger"}`}
                          >
                            {testResult.ok
                              ? `${testResult.latencyMs}ms`
                              : "失败"}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      {profile.apiKeyPresent ? (
                        <span className="tag success">已配置</span>
                      ) : (
                        <span className="tag warning">未配置</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="secondary-button"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                          onClick={() => openEdit(profile)}
                        >
                          编辑
                        </button>
                        <button
                          type="button"
                          className="secondary-button"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                          disabled={testingId === profile.id}
                          onClick={() => handleTest(profile)}
                        >
                          {testingId === profile.id ? "测试中…" : "测试"}
                        </button>
                        {!profile.active ? (
                          <button
                            type="button"
                            className="secondary-button"
                            style={{ fontSize: "12px", padding: "4px 8px" }}
                            onClick={() => handleActivate(profile)}
                          >
                            激活
                          </button>
                        ) : null}
                        <select
                          className="secondary-button"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                          value={assignedMod ?? ""}
                          onChange={(e) =>
                            handleAssign(profile, e.target.value || null)
                          }
                        >
                          <option value="">分配模块…</option>
                          <option value="psychology">心理陪聊</option>
                          <option value="scam">诈骗分析</option>
                          <option value="vision">跌倒视觉分析</option>
                          <option value="report">居家安全报告</option>
                          {assignedMod ? <option value="">取消分配</option> : null}
                        </select>
                        <button
                          type="button"
                          className="danger-button"
                          style={{ fontSize: "12px", padding: "4px 8px" }}
                          disabled={profile.active || profile.modules.length > 0}
                          onClick={() => handleDeleteClick(profile)}
                          title={
                            profile.active
                              ? "激活中的档案不能删除"
                              : profile.modules.length > 0
                                ? "已分配模块的档案不能删除"
                                : ""
                          }
                        >
                          删除
                        </button>
                      </div>
                      {testResult && !testResult.ok && testResult.detail ? (
                        <p className="kpi-footnote" style={{ color: "#b91c1c", marginTop: "4px" }}>
                          {testResult.detail}
                        </p>
                      ) : null}
                      {testResult && testResult.ok ? (
                        <p className="kpi-footnote" style={{ marginTop: "4px" }}>
                          回复：{testResult.reply ?? "—"}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {formOpen ? (
        <section className="alert-modal-backdrop">
          <div className="form-modal">
            <div className="panel-toolbar">
              <div>
                <div className="dashboard-kicker">
                  {editingId ? "编辑档案" : "新建档案"}
                </div>
                <h3 className="section-title">
                  {editingId ? "修改 LLM 供应商配置" : "配置新的 LLM 供应商档案"}
                </h3>
              </div>
              <button type="button" className="secondary-button" onClick={closeForm}>
                关闭
              </button>
            </div>

            <form className="elder-form" onSubmit={handleSubmit}>
              <div className="form-grid">
                <label className="form-field">
                  <span>档案名称 *</span>
                  <input
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="例如：DeepSeek 生产环境"
                    required
                  />
                </label>
                <label className="form-field">
                  <span>基础 URL *</span>
                  <input
                    type="url"
                    value={form.baseUrl}
                    onChange={(e) => setForm((prev) => ({ ...prev, baseUrl: e.target.value }))}
                    placeholder="https://api.deepseek.com"
                    required
                  />
                </label>
              </div>

              <label className="form-field">
                <span>API Key *</span>
                <input
                  type="password"
                  value={form.apiKey}
                  onChange={(e) => setForm((prev) => ({ ...prev, apiKey: e.target.value }))}
                  placeholder="sk-..."
                  required
                />
              </label>

              <div className="form-field">
                <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "8px" }}>
                  <span style={{ fontWeight: "500" }}>模型选择 *</span>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ fontSize: "12px", padding: "4px 12px" }}
                    onClick={handleFetchModels}
                    disabled={loadingModels || !form.baseUrl || !form.apiKey}
                  >
                    {loadingModels ? "获取中..." : "自动获取模型列表"}
                  </button>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    value={form.model}
                    onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
                    placeholder="例如：deepseek-chat"
                    required
                    style={{ flex: 1 }}
                  />
                  {availableModels.length > 0 && (
                    <select
                      value={form.model}
                      onChange={(e) => handleSelectModel(e.target.value)}
                      style={{ minWidth: "200px" }}
                    >
                      <option value="">选择模型...</option>
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} {m.owned_by && `(${m.owned_by})`}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {modelsError && (
                  <p className="form-error" style={{ marginTop: "4px", fontSize: "12px" }}>
                    {modelsError}
                  </p>
                )}
                {availableModels.length > 0 && (
                  <p className="kpi-footnote" style={{ marginTop: "4px" }}>
                    找到 {availableModels.length} 个可用模型
                  </p>
                )}
              </div>

              <div className="form-grid">
                <label className="form-field">
                  <span>环境变量名（备用）</span>
                  <input
                    value={form.apiKeyEnv}
                    onChange={(e) => setForm((prev) => ({ ...prev, apiKeyEnv: e.target.value }))}
                    placeholder="DEEPSEEK_API_KEY"
                  />
                </label>
              </div>

              <div className="form-grid">
                <label className="form-field">
                  <span>Temperature</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="2"
                    value={form.temperature}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, temperature: Number(e.target.value) }))
                    }
                  />
                </label>
                <label className="form-field">
                  <span>Max Tokens</span>
                  <input
                    type="number"
                    min="1"
                    value={form.maxTokens}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, maxTokens: Number(e.target.value) }))
                    }
                  />
                </label>
              </div>

              <label className="form-field">
                <span>用途说明</span>
                <textarea
                  value={form.purpose}
                  onChange={(e) => setForm((prev) => ({ ...prev, purpose: e.target.value }))}
                  rows={2}
                  placeholder="简要说明此档案的用途"
                />
              </label>

              {error ? <p className="form-error">{error}</p> : null}

              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={closeForm}>
                  取消
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "保存中…" : editingId ? "保存修改" : "确认新建"}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmDelete !== null}
        title={confirmDelete ? (canDelete ? "确认删除" : "无法删除") : ""}
        message={confirmDelete ? getDeleteMessage(confirmDelete) : ""}
        confirmLabel={canDelete ? "删除" : "知道了"}
        cancelLabel={canDelete ? "取消" : ""}
        danger={canDelete ?? false}
        busy={deleting}
        onConfirm={canDelete ? handleDeleteConfirm : handleDeleteCancel}
        onCancel={handleDeleteCancel}
      />
    </div>
  );
}
