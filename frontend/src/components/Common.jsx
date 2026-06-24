export function PageHeader({ title, description, actions }) {
  return (
    <div className="border-b border-zinc-200 px-8 py-6 flex items-start justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl tracking-tight" data-testid="page-title">{title}</h1>
        {description && <p className="text-sm text-zinc-500 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status }) {
  const cls = `badge-${status || "draft"}`;
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${cls}`} data-testid={`status-${status}`}>{(status||"").replace(/_/g," ")}</span>;
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="border border-dashed border-zinc-300 rounded-md p-12 text-center" data-testid="empty-state">
      <h3 className="font-display text-lg mb-1">{title}</h3>
      {description && <p className="text-sm text-zinc-500 mb-4">{description}</p>}
      {action}
    </div>
  );
}
