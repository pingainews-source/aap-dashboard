export const PAGES = [
  { id: 'overview', label: 'Overview', ready: true },
  { id: 'platforms', label: 'Platforms', ready: true },
  { id: 'explorer', label: 'Prompt explorer', ready: true },
  { id: 'content', label: 'Content', ready: true },
  { id: 'negative', label: 'Negative coverage', ready: true },
];

export function Sidebar({ route, snapshotLabel }: { route: string; snapshotLabel: string }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden>AI</div>
        <div>
          <div className="brand-name">AI visibility</div>
          <div className="brand-sub">Punjab 2027 · AAP</div>
        </div>
      </div>
      <nav className="nav" aria-label="Main navigation">
        {PAGES.map((p) => (
          <a
            key={p.id}
            href={`#${p.id}`}
            aria-current={route === p.id ? 'page' : undefined}
            aria-disabled={!p.ready || undefined}
          >
            {p.label}
            {!p.ready && <span className="soon">next</span>}
          </a>
        ))}
      </nav>
      <div className="side-foot">
        <span>Data snapshot</span>
        <span className="mono">{snapshotLabel}</span>
      </div>
    </aside>
  );
}
