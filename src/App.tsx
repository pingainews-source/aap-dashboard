import { useEffect, useMemo } from 'react';
import { useSnapshot } from './hooks/useSnapshot';
import { useHashRoute } from './hooks/useHashRoute';
import { Sidebar, PAGES } from './components/Sidebar';
import { FilterBar, EmptyState } from './components/FilterBar';
import { Overview } from './pages/Overview';
import { Segments } from './pages/Segments';
import { Platforms } from './pages/Platforms';
import { Explorer } from './pages/Explorer';
import { Content } from './pages/Content';
import { Citations } from './pages/Citations';
import { NegativeCoverage } from './pages/NegativeCoverage';
import { useFiltered, useView } from './state/filters';
import type { PromptRow } from './lib/types';

const NONE: PromptRow[] = [];

export default function App() {
  const route = useHashRoute('overview');
  const { data, isLoading, error } = useSnapshot();
  const page = PAGES.find((p) => p.id === route && p.ready) ? route : 'overview';
  useEffect(() => { scrollTo(0, 0); }, [page]);
  const all = data?.prompts ?? NONE;
  const rows = useFiltered(all);
  const view = useView(data?.questions ?? NONE, rows);
  const total = useMemo(() => all.filter((r) => r.dec27 != null).length, [all]);
  const shown = useMemo(() => rows.filter((r) => r.dec27 != null).length, [rows]);
  const qTotal = useMemo(() => (data?.questions ?? NONE).filter((r) => r.dec27 != null).length, [data]);
  const qShown = useMemo(() => (view.unit === 'questions' ? view.rows.filter((r) => r.dec27 != null).length : null), [view]);

  return (
    <div className="shell">
      <Sidebar route={page} snapshotLabel={data ? `27 Dec run · ${data.meta.snapshotDate}` : '…'} />
      <main className="main">
        {isLoading && <p className="muted">Loading data…</p>}
        {error && <p className="down">Could not load the data snapshot: {String((error as Error).message)}</p>}
        {data && <FilterBar all={all} shown={shown} total={total} qShown={['overview', 'segments'].includes(page) ? qShown : null} qTotal={qTotal} />}
        {data && shown === 0 && page !== 'explorer' && <EmptyState />}
        {data && shown > 0 && page === 'overview' && <Overview data={data} rows={rows} view={view} />}
        {data && shown > 0 && page === 'segments' && <Segments rows={rows} view={view} />}
        {data && shown > 0 && page === 'platforms' && <Platforms data={data} rows={rows} />}
        {data && page === 'explorer' && <Explorer data={data} rows={rows} />}
        {data && shown > 0 && page === 'content' && data.content && <Content data={data} rows={rows} />}
        {data && page === 'citations' && data.citations && <Citations data={data} rows={rows} />}
        {data && page === 'negative' && data.negative && <NegativeCoverage data={data} rows={rows} />}
      </main>
    </div>
  );
}
