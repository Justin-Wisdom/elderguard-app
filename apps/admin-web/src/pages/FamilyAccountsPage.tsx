import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  createFamilyAccount,
  loadElders,
  loadFamilyAccounts,
  resetFamilyAccountPassword,
  updateFamilyAccount
} from "../services/backendApi";
import type { ElderProfile, FamilyAccountSummary } from "../types/admin";

type FormMode = "create" | "edit" | "password";

interface AccountForm {
  username: string;
  displayName: string;
  password: string;
  elderIds: string[];
  active: boolean;
}

const EMPTY_FORM: AccountForm = {
  username: "",
  displayName: "",
  password: "",
  elderIds: [],
  active: true
};

export function FamilyAccountsPage() {
  const [accounts, setAccounts] = useState<FamilyAccountSummary[]>([]);
  const [elders, setElders] = useState<ElderProfile[]>([]);
  const [mode, setMode] = useState<FormMode>("create");
  const [selected, setSelected] = useState<FamilyAccountSummary | null>(null);
  const [form, setForm] = useState<AccountForm>(EMPTY_FORM);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elderNames = useMemo(() => new Map(elders.map((elder) => [elder.id, elder.name])), [elders]);

  const refresh = async () => {
    setLoading(true);
    try {
      const [nextAccounts, nextElders] = await Promise.all([loadFamilyAccounts(), loadElders()]);
      setAccounts(nextAccounts);
      setElders(nextElders);
    } catch (cause) {
      console.error("Failed to load family account management data", cause);
      setError("账号数据加载失败，请确认管理员登录状态与后端服务。" );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, []);

  const openCreate = () => {
    setMode("create");
    setSelected(null);
    setForm({ ...EMPTY_FORM, elderIds: elders[0] ? [elders[0].id] : [] });
    setError(null);
    setOpen(true);
  };

  const openEdit = (account: FamilyAccountSummary) => {
    setMode("edit");
    setSelected(account);
    setForm({ username: account.username, displayName: account.displayName, password: "", elderIds: account.elderIds, active: account.active });
    setError(null);
    setOpen(true);
  };

  const openResetPassword = (account: FamilyAccountSummary) => {
    setMode("password");
    setSelected(account);
    setForm({ ...EMPTY_FORM, displayName: account.displayName, password: "", elderIds: account.elderIds, active: account.active });
    setError(null);
    setOpen(true);
  };

  const toggleElder = (elderId: string) => {
    setForm((current) => ({
      ...current,
      elderIds: current.elderIds.includes(elderId)
        ? current.elderIds.filter((id) => id !== elderId)
        : [...current.elderIds, elderId]
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (mode === "create") {
        await createFamilyAccount({
          username: form.username.trim(),
          displayName: form.displayName.trim(),
          password: form.password,
          elderIds: form.elderIds
        });
      } else if (mode === "edit" && selected) {
        await updateFamilyAccount(selected.id, {
          displayName: form.displayName.trim(),
          elderIds: form.elderIds,
          active: form.active
        });
      } else if (selected) {
        await resetFamilyAccountPassword(selected.id, form.password);
      }
      setOpen(false);
      await refresh();
    } catch (cause) {
      console.error("Failed to save family account", cause);
      setError("保存失败。账号需为 3-32 位英文、数字或 ._-；密码至少 8 位，并至少授权一位老人。" );
    } finally {
      setSaving(false);
    }
  };

  const activeCount = accounts.filter((account) => account.active).length;
  const sessionCount = accounts.reduce((sum, account) => sum + account.activeSessionCount, 0);

  return (
    <div className="grid gap-5">
      <div className="grid cols-3">
        <section className="card"><h3 className="section-title">家属账号</h3><div className="kpi-value">{accounts.length}</div><p className="kpi-footnote">可登录家属端的账号总数。</p></section>
        <section className="card"><h3 className="section-title">启用账号</h3><div className="kpi-value">{activeCount}</div><p className="kpi-footnote">禁用后将立即拒绝访问。</p></section>
        <section className="card"><h3 className="section-title">活跃会话</h3><div className="kpi-value">{sessionCount}</div><p className="kpi-footnote">授权或密码变更会撤销现有会话。</p></section>
      </div>

      <section className="card">
        <div className="panel-toolbar">
          <div><h3 className="section-title">账号与授权</h3><p className="kpi-footnote">为家属端设置登录账号、密码与可查看的老人范围。</p></div>
          <button type="button" className="primary-button" onClick={openCreate}>新增家属账号</button>
        </div>
        {error && !open ? <p className="form-error">{error}</p> : null}
        {loading ? <div className="empty-state"><strong>正在加载账号与授权信息</strong></div> : accounts.length === 0 ? <div className="empty-state"><strong>暂无家属账号</strong><p>请先新增账号并分配至少一位老人。</p></div> : (
          <div className="profile-list">
            {accounts.map((account) => (
              <div className="list-item" key={account.id}>
                <div><strong>{account.displayName} <span className={`tag ${account.active ? "success" : "danger"}`}>{account.active ? "已启用" : "已禁用"}</span></strong><p>账号 {account.username} · 已授权 {account.elderIds.map((id) => elderNames.get(id) ?? id).join("、")}</p></div>
                <div className="item-side"><span>{account.activeSessionCount} 个活跃会话</span><div className="mt-2 flex gap-2"><button type="button" className="secondary-button" onClick={() => openEdit(account)}>编辑授权</button><button type="button" className="secondary-button" onClick={() => openResetPassword(account)}>重置密码</button></div></div>
              </div>
            ))}
          </div>
        )}
      </section>

      {open ? (
        <section className="alert-modal-backdrop"><div className="form-modal">
          <div className="panel-toolbar"><div><div className="dashboard-kicker">FAMILY ACCESS</div><h3 className="section-title">{mode === "create" ? "新增家属账号" : mode === "edit" ? "编辑账号授权" : "重置登录密码"}</h3></div><button type="button" className="secondary-button" onClick={() => !saving && setOpen(false)}>关闭</button></div>
          <form className="elder-form" onSubmit={submit}>
            {mode !== "password" ? <div className="form-grid">
              <label className="form-field"><span>家属姓名</span><input value={form.displayName} onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))} placeholder="例如 李敏" /></label>
              {mode === "create" ? <label className="form-field"><span>登录账号</span><input value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} placeholder="3-32 位英文、数字或 ._-" autoComplete="off" /></label> : <div className="form-field"><span>登录账号</span><strong>{selected?.username}</strong></div>}
            </div> : <p className="kpi-footnote">正在为 {selected?.displayName}（{selected?.username}）设置新密码；其已登录的家属端会立即退出。</p>}
            {mode === "create" || mode === "password" ? <label className="form-field"><span>{mode === "password" ? "新密码" : "初始密码"}</span><input type="password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} placeholder="至少 8 位" autoComplete="new-password" /></label> : null}
            {mode !== "password" ? <><div className="form-section"><h4>授权查看老人</h4><div className="contact-list">{elders.map((elder) => <label key={elder.id} className="list-item"><span><input type="checkbox" checked={form.elderIds.includes(elder.id)} onChange={() => toggleElder(elder.id)} /> {elder.name}</span><span>{elder.id}</span></label>)}</div></div>{mode === "edit" ? <label className="list-item"><span><strong>账号状态</strong><p>禁用后该账号与现有登录会话都将失效。</p></span><input type="checkbox" checked={form.active} onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))} /></label> : null}</> : null}
            {error ? <p className="form-error">{error}</p> : null}
            <div className="form-actions"><button type="button" className="secondary-button" onClick={() => !saving && setOpen(false)}>取消</button><button type="submit" className="primary-button" disabled={saving}>{saving ? "保存中..." : mode === "create" ? "创建账号" : mode === "edit" ? "保存授权" : "确认重置密码"}</button></div>
          </form>
        </div></section>
      ) : null}
    </div>
  );
}
