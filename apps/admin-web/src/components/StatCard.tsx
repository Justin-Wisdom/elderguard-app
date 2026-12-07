interface StatCardProps {
  title: string;
  value: string;
  note: string;
}

export function StatCard({ title, value, note }: StatCardProps) {
  return (
    <section className="card soft">
      <div className="section-title">{title}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-footnote">{note}</div>
    </section>
  );
}
