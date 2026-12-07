import { rules } from "../services/mockData";

export function RulesPage() {
  return (
    <section className="card">
      <h3 className="section-title">策略配置</h3>
      <div className="rules-list">
        {rules.map((rule) => (
          <div key={rule.name} className="list-item">
            <div>
              <strong>{rule.name}</strong>
              <p>{rule.scope}</p>
            </div>
            <div>
              <strong>{rule.value}</strong>
              <span>{rule.note}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
