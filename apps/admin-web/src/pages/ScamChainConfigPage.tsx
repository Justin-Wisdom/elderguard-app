import { useEffect, useState } from "react";
import { fetchJson } from "../services/backendApi";

interface ScamChainConfig {
  threshold: number;
  windowHours: number;
  weights: {
    unknown_call: number;
    open_bank_app: number;
    verification_hit_l2: number;
    verification_hit_l3: number;
    verification_hit_l4: number;
  };
}

const DEFAULT_CONFIG: ScamChainConfig = {
  threshold: 60,
  windowHours: 24,
  weights: {
    unknown_call: 10,
    open_bank_app: 20,
    verification_hit_l2: 30,
    verification_hit_l3: 50,
    verification_hit_l4: 80
  }
};

const WEIGHT_LABELS: Record<keyof ScamChainConfig["weights"], string> = {
  unknown_call: "未知来电 (unknown_call)",
  open_bank_app: "打开银行 App (open_bank_app)",
  verification_hit_l2: "L2 核查命中 (verification_hit_l2)",
  verification_hit_l3: "L3 核查命中 (verification_hit_l3)",
  verification_hit_l4: "L4 核查命中 (verification_hit_l4)"
};

export function ScamChainConfigPage() {
  const [config, setConfig] = useState<ScamChainConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetchJson<{ item: ScamChainConfig }>("/scam/config")
      .then((res) => {
        setConfig(res.data.item ?? DEFAULT_CONFIG);
      })
      .catch(() => {
        setConfig(DEFAULT_CONFIG);
      })
      .finally(() => setLoading(false));
  }, []);

  function handleTopLevelChange(field: "threshold" | "windowHours", raw: string) {
    const value = Number(raw);
    if (!Number.isNaN(value)) {
      setConfig((prev) => ({ ...prev, [field]: value }));
    }
  }

  function handleWeightChange(key: keyof ScamChainConfig["weights"], raw: string) {
    const value = Number(raw);
    if (!Number.isNaN(value)) {
      setConfig((prev) => ({
        ...prev,
        weights: { ...prev.weights, [key]: value }
      }));
    }
  }

  async function handleSave() {
    setSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);
    try {
      await fetchJson<{ item: unknown }>("/scam/config", {
        method: "PUT",
        body: JSON.stringify(config)
      });
      setSuccessMsg("配置已更新");
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch {
      setErrorMsg("保存失败，请检查后端连接后重试。");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section className="card">
        <h3 className="section-title">链检测配置</h3>
        <p>加载中...</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h3 className="section-title">链检测参数</h3>

      <div className="form-field">
        <label>触发阈值（threshold）</label>
        <input
          type="number"
          value={config.threshold}
          min={0}
          max={200}
          onChange={(e) => handleTopLevelChange("threshold", e.target.value)}
        />
        <span className="field-hint">累计权重超过此值时触发预警，默认 60</span>
      </div>

      <div className="form-field">
        <label>时间窗口（windowHours）</label>
        <input
          type="number"
          value={config.windowHours}
          min={1}
          max={168}
          onChange={(e) => handleTopLevelChange("windowHours", e.target.value)}
        />
        <span className="field-hint">滑动窗口小时数，默认 24</span>
      </div>

      <h3 className="section-title" style={{ marginTop: "1.5rem" }}>事件权重</h3>

      {(Object.keys(WEIGHT_LABELS) as Array<keyof ScamChainConfig["weights"]>).map((key) => (
        <div className="form-field" key={key}>
          <label>{WEIGHT_LABELS[key]}</label>
          <input
            type="number"
            value={config.weights[key]}
            min={0}
            max={200}
            onChange={(e) => handleWeightChange(key, e.target.value)}
          />
        </div>
      ))}

      {successMsg && (
        <div className="status-badge status-online" style={{ marginBottom: "0.75rem" }}>
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="status-badge status-warning" style={{ marginBottom: "0.75rem" }}>
          {errorMsg}
        </div>
      )}

      <button
        className="primary-button"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? "保存中..." : "保存配置"}
      </button>
    </section>
  );
}
