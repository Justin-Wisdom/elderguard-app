import { useEffect, useMemo, useState } from "react";
import {
  createElder,
  loadElders,
  type ElderMutationInput,
  updateElder
} from "../services/backendApi";
import type { ElderContact, ElderProfile } from "../types/admin";

type FormMode = "create" | "edit";

interface ElderFormState {
  name: string;
  age: string;
  gender: "male" | "female";
  livingType: string;
  address: string;
  tagsText: string;
  latestSummary: string;
  emergencyContacts: ElderContact[];
}

const EMPTY_CONTACT: ElderContact = { name: "", relation: "", phone: "" };

function createEmptyForm(): ElderFormState {
  return {
    name: "",
    age: "",
    gender: "female",
    livingType: "独居",
    address: "",
    tagsText: "",
    latestSummary: "",
    emergencyContacts: [{ ...EMPTY_CONTACT }]
  };
}

function toFormState(elder: ElderProfile): ElderFormState {
  return {
    name: elder.name,
    age: String(elder.age),
    gender: elder.gender ?? "female",
    livingType: elder.livingType,
    address: elder.address ?? "",
    tagsText: elder.tags.join("，"),
    latestSummary: elder.latestSummary,
    emergencyContacts:
      elder.emergencyContacts && elder.emergencyContacts.length > 0
        ? elder.emergencyContacts.map((item) => ({ ...item }))
        : [{ ...EMPTY_CONTACT }]
  };
}

function genderLabel(gender?: "male" | "female") {
  return gender === "male" ? "男" : "女";
}

function buildPayload(form: ElderFormState): ElderMutationInput {
  return {
    name: form.name.trim(),
    age: Number(form.age),
    gender: form.gender,
    livingType: form.livingType.trim(),
    address: form.address.trim(),
    tags: form.tagsText
      .split(/[,，、\n]/)
      .map((item) => item.trim())
      .filter(Boolean),
    latestSummary: form.latestSummary.trim(),
    emergencyContacts: form.emergencyContacts
      .map((item) => ({
        name: item.name.trim(),
        relation: item.relation.trim(),
        phone: item.phone.trim()
      }))
      .filter((item) => item.name || item.relation || item.phone)
  };
}

export function EldersPage() {
  const [elders, setElders] = useState<ElderProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<FormMode>("create");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ElderFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      const items = await loadElders();
      setElders(items);
      setSelectedId((current) => current ?? items[0]?.id ?? null);
    } catch (err) {
      console.error("Failed to load elders", err);
      setError("老人档案加载失败，请检查后端服务是否正常。");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const selectedElder = useMemo(() => {
    if (elders.length === 0) {
      return null;
    }

    return elders.find((item) => item.id === selectedId) ?? elders[0];
  }, [elders, selectedId]);

  const stats = useMemo(() => {
    const livingAloneCount = elders.filter((item) => item.livingType.includes("独居")).length;
    const taggedCount = elders.filter((item) => item.tags.length > 0).length;
    const alertCount = elders.reduce((sum, item) => sum + (item.recentAlertCount ?? 0), 0);

    return {
      total: elders.length,
      livingAloneCount,
      taggedCount,
      alertCount
    };
  }, [elders]);

  const openCreate = () => {
    setMode("create");
    setForm(createEmptyForm());
    setError(null);
    setFormOpen(true);
  };

  const openEdit = (elder: ElderProfile) => {
    setMode("edit");
    setForm(toFormState(elder));
    setError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) {
      return;
    }
    setFormOpen(false);
  };

  const updateContact = (
    index: number,
    field: keyof ElderContact,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      emergencyContacts: current.emergencyContacts.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    }));
  };

  const addContact = () => {
    setForm((current) => ({
      ...current,
      emergencyContacts: [...current.emergencyContacts, { ...EMPTY_CONTACT }]
    }));
  };

  const removeContact = (index: number) => {
    setForm((current) => ({
      ...current,
      emergencyContacts:
        current.emergencyContacts.length <= 1
          ? [{ ...EMPTY_CONTACT }]
          : current.emergencyContacts.filter((_, itemIndex) => itemIndex !== index)
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const payload = buildPayload(form);
      const saved =
        mode === "create"
          ? await createElder(payload)
          : await updateElder(selectedElder!.id, payload);

      setFormOpen(false);
      await refresh();
      setSelectedId(saved.id);
    } catch (err) {
      console.error("Failed to save elder", err);
      setError("保存失败，请检查表单是否填写完整。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid">
      <div className="grid cols-4">
        <section className="card">
          <h3 className="section-title">档案总数</h3>
          <div className="kpi-value">{stats.total}</div>
          <p className="kpi-footnote">当前已建立画像的老人数量。</p>
        </section>
        <section className="card">
          <h3 className="section-title">独居老人</h3>
          <div className="kpi-value">{stats.livingAloneCount}</div>
          <p className="kpi-footnote">建议优先建立高频回访和预警链路。</p>
        </section>
        <section className="card">
          <h3 className="section-title">重点标签档案</h3>
          <div className="kpi-value">{stats.taggedCount}</div>
          <p className="kpi-footnote">已沉淀跌倒、心理或诈骗相关标签。</p>
        </section>
        <section className="card">
          <h3 className="section-title">近期待跟进预警</h3>
          <div className="kpi-value">{stats.alertCount}</div>
          <p className="kpi-footnote">来自关联设备或行为分析的近期风险。</p>
        </section>
      </div>

      <div className="elder-layout">
        <section className="card">
          <div className="panel-toolbar">
            <div>
              <h3 className="section-title">老人档案列表</h3>
              <p className="kpi-footnote">点击任一档案查看详情并继续编辑。</p>
            </div>
            <button type="button" className="primary-button" onClick={openCreate}>
              新增老人
            </button>
          </div>

          {loading ? (
            <div className="empty-state">
              <strong>正在加载老人档案</strong>
              <p>稍等片刻，系统正在从后端读取最新档案数据。</p>
            </div>
          ) : elders.length === 0 ? (
            <div className="empty-state">
              <strong>当前还没有老人档案</strong>
              <p>可以先新增一位老人，后续再逐步补齐设备和风险画像。</p>
            </div>
          ) : (
            <div className="elder-list">
              {elders.map((elder) => (
                <button
                  key={elder.id}
                  type="button"
                  className={`elder-list-item ${selectedElder?.id === elder.id ? "active" : ""}`}
                  onClick={() => setSelectedId(elder.id)}
                >
                  <div className="elder-list-head">
                    <strong>{elder.name}</strong>
                    <span>{elder.age} 岁</span>
                  </div>
                  <p>{elder.livingType}</p>
                  <div className="tag-row">
                    {elder.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="tag info">
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="panel-toolbar">
            <div>
              <h3 className="section-title">档案详情</h3>
              <p className="kpi-footnote">查看画像、联系人、近期摘要和设备关联情况。</p>
            </div>
            {selectedElder ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => openEdit(selectedElder)}
              >
                编辑档案
              </button>
            ) : null}
          </div>

          {!selectedElder ? (
            <div className="empty-state">
              <strong>尚未选择老人档案</strong>
              <p>左侧选择一个档案后，这里会显示完整资料。</p>
            </div>
          ) : (
            <div className="elder-detail">
              <div className="detail-hero">
                <div>
                  <h3>{selectedElder.name}</h3>
                  <p>
                    {genderLabel(selectedElder.gender)} · {selectedElder.age} 岁 · {selectedElder.livingType}
                  </p>
                  <div className="tag-row">
                    {selectedElder.tags.map((tag) => (
                      <span key={tag} className="tag info">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="detail-metrics">
                  <div className="detail-metric">
                    <span>关联设备</span>
                    <strong>{selectedElder.deviceCount ?? 0}</strong>
                  </div>
                  <div className="detail-metric">
                    <span>近期预警</span>
                    <strong>{selectedElder.recentAlertCount ?? 0}</strong>
                  </div>
                </div>
              </div>

              <div className="detail-grid">
                <div className="detail-block">
                  <span className="detail-label">居住地址</span>
                  <strong>{selectedElder.address || "未填写"}</strong>
                </div>
                <div className="detail-block">
                  <span className="detail-label">最新摘要</span>
                  <p>{selectedElder.latestSummary || "暂无摘要"}</p>
                </div>
              </div>

              <div className="detail-block">
                <span className="detail-label">紧急联系人</span>
                <div className="profile-list">
                  {(selectedElder.emergencyContacts ?? []).length === 0 ? (
                    <div className="list-item">
                      <div>
                        <strong>暂无紧急联系人</strong>
                        <p>建议至少配置 1 位家属或社区联系人。</p>
                      </div>
                    </div>
                  ) : (
                    (selectedElder.emergencyContacts ?? []).map((contact, index) => (
                      <div key={`${contact.phone}-${index}`} className="list-item">
                        <div>
                          <strong>{contact.name}</strong>
                          <p>{contact.relation}</p>
                        </div>
                        <div className="item-side">
                          <strong>{contact.phone}</strong>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {formOpen ? (
        <section className="alert-modal-backdrop">
          <div className="form-modal">
            <div className="panel-toolbar">
              <div>
                <div className="dashboard-kicker">{mode === "create" ? "新增档案" : "编辑档案"}</div>
                <h3 className="section-title">
                  {mode === "create" ? "创建新的老人档案" : "更新老人档案信息"}
                </h3>
              </div>
              <button type="button" className="secondary-button" onClick={closeForm}>
                关闭
              </button>
            </div>

            <form className="elder-form" onSubmit={handleSubmit}>
              <div className="form-grid">
                <label className="form-field">
                  <span>姓名</span>
                  <input
                    value={form.name}
                    onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                    placeholder="请输入老人姓名"
                  />
                </label>
                <label className="form-field">
                  <span>年龄</span>
                  <input
                    value={form.age}
                    onChange={(event) => setForm((current) => ({ ...current, age: event.target.value }))}
                    inputMode="numeric"
                    placeholder="例如 78"
                  />
                </label>
                <label className="form-field">
                  <span>性别</span>
                  <select
                    value={form.gender}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        gender: event.target.value as "male" | "female"
                      }))
                    }
                  >
                    <option value="female">女</option>
                    <option value="male">男</option>
                  </select>
                </label>
                <label className="form-field">
                  <span>居住方式</span>
                  <input
                    value={form.livingType}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, livingType: event.target.value }))
                    }
                    placeholder="独居 / 与配偶同住"
                  />
                </label>
              </div>

              <label className="form-field">
                <span>居住地址</span>
                <input
                  value={form.address}
                  onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))}
                  placeholder="请输入详细地址"
                />
              </label>

              <label className="form-field">
                <span>风险标签</span>
                <input
                  value={form.tagsText}
                  onChange={(event) => setForm((current) => ({ ...current, tagsText: event.target.value }))}
                  placeholder="多个标签用中文逗号分隔"
                />
              </label>

              <label className="form-field">
                <span>档案摘要</span>
                <textarea
                  value={form.latestSummary}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, latestSummary: event.target.value }))
                  }
                  rows={4}
                  placeholder="填写当前照护重点、近期风险或生活规律摘要"
                />
              </label>

              <div className="form-section">
                <div className="panel-toolbar">
                  <div>
                    <h4>紧急联系人</h4>
                    <p className="kpi-footnote">建议至少保留一位家属联系人。</p>
                  </div>
                  <button type="button" className="secondary-button" onClick={addContact}>
                    新增联系人
                  </button>
                </div>

                <div className="contact-list">
                  {form.emergencyContacts.map((contact, index) => (
                    <div key={`contact-${index}`} className="contact-card">
                      <div className="form-grid">
                        <label className="form-field">
                          <span>姓名</span>
                          <input
                            value={contact.name}
                            onChange={(event) => updateContact(index, "name", event.target.value)}
                            placeholder="联系人姓名"
                          />
                        </label>
                        <label className="form-field">
                          <span>关系</span>
                          <input
                            value={contact.relation}
                            onChange={(event) => updateContact(index, "relation", event.target.value)}
                            placeholder="女儿 / 儿子 / 社区"
                          />
                        </label>
                        <label className="form-field">
                          <span>电话</span>
                          <input
                            value={contact.phone}
                            onChange={(event) => updateContact(index, "phone", event.target.value)}
                            placeholder="138****0000"
                          />
                        </label>
                      </div>
                      <div className="contact-actions">
                        <button
                          type="button"
                          className="danger-button"
                          onClick={() => removeContact(index)}
                        >
                          删除联系人
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {error ? <p className="form-error">{error}</p> : null}

              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={closeForm}>
                  取消
                </button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "保存中..." : mode === "create" ? "确认新增" : "保存修改"}
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}
