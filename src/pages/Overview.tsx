import { useMemo, useState } from 'react';
import type { PromptRow, Snapshot } from '../lib/types';
import { bands, bySegment, deltaClass, fmt, fmtDelta, fmtPct, headline, scored } from '../lib/metrics';
import { Meter } from '../components/Kpi';
import { TrendChart } from '../components/TrendChart';
import { HBarList } from '../components/HBarList';
import { RunsByGroupChart, type GroupDatum } from '../components/RunsByGroupChart';
import { Benchmark9, cohortNow } from '../components/Benchmark9';
import { ProgrammePanel } from '../components/ProgrammePanel';
import { PriorityBreakdown } from '../components/PriorityBreakdown';
import { Segmented } from '../components/Segmented';
import { SortTh } from '../components/SortTh';
import { useTooltip } from '../components/Tooltip';
import { useSort } from '../hooks/useSort';
import { contentSummary } from '../lib/content';
import { useFilters, activeCount, unitWord, PLATFORMS, type View } from '../state/filters';
import { pickPlatBench } from '../lib/sheet';

const LANG_SHORT: Record<string, string> = { English: 'EN', Hindi: 'HI', Hinglish: 'HG', Punjabi: 'PA' };
type CatSort = 'avg27' | 'pct' | 'changeNov' | 'name';
type MoverRow = { row: PromptRow; change: number };

export function Overview({ data, rows, view: lvl }: { data: Snapshot; rows: PromptRow[]; view: View }) {
  const { meta } = data;
  const q = lvl.rows;
  const U = lvl.unit;
  const { f, go } = useFilters();
  const plat = PLATFORMS.find((p) => p.id === f.platform);
  const base = useMemo(() => ({ ...f }), [f]);
  const filtered = activeCount(f) > 0;
  const h = useMemo(() => headline(q), [q]);
  // Each piece counted once: own-site posts and unique third-party articles behind the prompts in view (same as the Content screen)
  const pub = useMemo(() => {
    const c = data.content ? contentSummary(data.content, rows, f.language) : null;
    return { own: c?.own ?? 0, third: c?.arts ?? 0 };
  }, [data.content, rows, f.language]);
  const b9 = meta.benchmark9;
  const showB9 = !filtered && !!b9;
  const byPriority = useMemo<GroupDatum[]>(() => {
    return ['Very High', 'High', 'Medium']
      .map((p): GroupDatum | null => {
        const g = bySegment(q, (r) => r.priority).find((x) => x.name === p);
        if (!g) return null;
        const b = b9?.priority.find((x) => x.name === p);
        return {
          name: p,
          n: g.n,
          values: { nov25: g.avg25, dec9: showB9 && b ? b.avg9 : null, dec16: g.avg16, dec27: g.avg27 },
          exp45: g.exp45,
          exp90: g.exp90,
          note: b ? { dec9: `9 Dec benchmark: ${b.n} grouped prompts` } : undefined,
        };
      })
      .filter((x): x is GroupDatum => x != null);
  }, [q, b9, showB9]);
  const pb = useMemo(() => pickPlatBench(meta.sheet?.platformBench, f), [meta.sheet, f]);
  const plats = useMemo(
    () => (pb ? meta.platforms.map((p) => ({ key: p.key, avg: pb.row.scores[p.key] ?? NaN, bench: pb.row.bench[p.key] ?? NaN })).filter((p) => Number.isFinite(p.avg)).sort((a, b) => b.avg - a.avg) : []),
    [pb, meta.platforms],
  );
  const [catSort, setCatSort] = useState<CatSort>('avg27');
  const cats = useMemo(() => {
    // change since 25 Nov, as in the sheet: 27 Dec average minus 25 Nov average of the same scored questions
    const c = bySegment(q, (r) => r.category).map((x) => ({ ...x, changeNov: x.avg27 - x.avg25 }));
    return catSort === 'name' ? c.sort((a, b) => a.name.localeCompare(b.name)) : c.sort((a, b) => ((b[catSort] as number) || -1e9) - ((a[catSort] as number) || -1e9));
  }, [q, catSort]);
  const band = useMemo(() => bands(q), [q]);
  const [dir, setDir] = useState<'up' | 'down'>('up');
  const [view, setView] = useState<'overall' | 'priority'>(() => { try { return (localStorage.getItem('aap-ov-view') as 'overall' | 'priority') || 'overall'; } catch { return 'overall'; } });
  const pickView = (v: 'overall' | 'priority') => { setView(v); try { localStorage.setItem('aap-ov-view', v); } catch { /* ignore */ } };
  const moverRows = useMemo<MoverRow[]>(() => {
    const both = scored(q).filter((r) => r.nov25 != null).map((r) => ({ row: r, change: r.dec27! - r.nov25! }));
    both.sort((a, b) => (dir === 'up' ? b.change - a.change : a.change - b.change));
    return both.slice(0, 8);
  }, [q, dir]);
  const mAcc = useMemo(
    () => ({
      prompt: (m: MoverRow) => m.row.prompt,
      nov25: (m: MoverRow) => m.row.nov25,
      dec27: (m: MoverRow) => m.row.dec27,
      change: (m: MoverRow) => m.change,
    }),
    [],
  );
  const mv = useSort(moverRows, mAcc, { k: 'change', desc: true });
  const setTip = useTooltip();
  const platLabel = (k: string) => meta.platforms.find((p) => p.key === k)?.label ?? k;
  const change16 = h.lfl.dec27 - h.lfl.dec16;
  const trendOk = h.lfl.n > 0;

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Overview</span>
        <span className="chip">27 Dec run</span>
        {filtered && <span className="chip">Filtered view</span>}
        {plat && <span className="chip">{plat.label} only</span>}
      </div>

      <header className="headline">
        <h1>
          {plat ? `On ${plat.label}, ${activeCount(f) > 1 ? 'this selection averages' : 'published prompts average'}` : filtered ? 'This selection averages' : 'Published prompts average'} {fmt(h.avg27)}, {fmtPct(h.pctOf45, 1)} of the 45-day target
        </h1>
        <p>
          {plat ? (
            <>{h.n} {unitWord(U, h.n)} scored on {plat.label} on 27 Dec. 25 Nov and 16 Dec weren't scored per platform, so changes over time show only for all platforms together.</>
          ) : (
            <>
              {h.n} {unitWord(U, h.n)}{U === 'questions' ? ' (each the average of its 4 language versions)' : ''}{filtered ? ' in this selection' : ''}, scored on 5 AI platforms.
              {' '}Up {fmt(h.sinceNov)} points since 25 Nov; {Math.abs(change16) < 1.5 ? 'growth has levelled off since 16 Dec' : change16 > 0 ? `still rising since 16 Dec (${fmtDelta(change16)})` : `down ${fmt(-change16)} since 16 Dec`}.
            </>
          )}
        </p>
      </header>

      <div className="view-switch">
        <span className="kpi-label">View</span>
        <Segmented label="Overview breakdown" value={view} onChange={pickView} options={[{ id: 'overall', label: 'Overall' }, { id: 'priority', label: 'By priority' }]} />
      </div>

      {view === 'priority' ? <PriorityBreakdown data={data} rows={rows} qrows={q} unit={U} /> : (
        <>
      <ProgrammePanel data={data} rows={rows} compact />

      <section className="grid kpis" aria-label="Headline figures">
        <div className="card kpi hero">
          <div className="kpi-label">Average score, 27 Dec</div>
          <div className="hero-body">
            <div className="kpi-value num">{fmt(h.avg27)}</div>
            <div className="kpi-ctx num" style={{ textAlign: 'right' }}>
              {!plat && (
                <>
                  <span className={deltaClass(h.sinceNov)}>{fmtDelta(h.sinceNov)}</span> since 25 Nov
                  <br />
                </>
              )}
              target {fmt(h.exp45)} · {fmtPct(h.pctOf45, 1)} achieved
            </div>
          </div>
          <Meter value={h.avg27} target={h.exp45} />
        </div>
        <button className="card kpi kpi-btn" onClick={() => go('explorer', { ...base, status: 'below' }, { k: 'pct', desc: false })}>
          <div className="kpi-label">At or above 45-day target</div>
          <div className="kpi-value num">{fmtPct(h.atOrAbove45 / h.n)}</div>
          <div className="kpi-ctx num">{h.atOrAbove45} of {h.n} {unitWord(U, h.n)}</div>
        </button>
        <button className="card kpi kpi-btn" onClick={() => go('explorer', { ...base, status: 'below90' }, { k: 'pct', desc: false })}>
          <div className="kpi-label">At or above 90-day target</div>
          <div className="kpi-value num">{fmtPct(h.atOrAbove90 / h.n90)}</div>
          <div className="kpi-ctx num">{h.atOrAbove90} of {h.n90} {unitWord(U, h.n90)}</div>
        </button>
        <button className="card kpi kpi-btn" onClick={() => go('content', base)}>
          <div className="kpi-label">Content published</div>
          <div className="kpi-value num">{pub.own + pub.third}</div>
          <div className="kpi-ctx num">{pub.own} own site + {pub.third} third party</div>
        </button>
      </section>

        </>
      )}


      <section className="card">
        <div className="card-h">
          <h2>By priority</h2>

        </div>
        <RunsByGroupChart
          unitLabel={unitWord(U)}
          groups={byPriority}
          series={[
            { key: 'nov25', label: '25 Nov', color: '#1757ac' },
            { key: 'dec16', label: '16 Dec', color: '#338ced' },
            { key: 'dec27', label: '27 Dec', color: '#84b9f3' },
          ]}
        />
      </section>

      <section className="grid row-2">
        {!plat && (
        <div className="card">
          <div className="card-h">
            <h2>Average score by run</h2>
          </div>
          {trendOk ? (
            <TrendChart
              points={meta.runs.map((r) => ({ label: r.label, date: r.date, value: h.lfl[r.key] }))}
              targets={[
                { label: '45-day target', value: h.lfl.exp45 },
                { label: '90-day goal', value: h.lfl.exp90, dashed: true },
              ]}
              extra={showB9 && b9 ? [{
                label: '17 prompts tracked since 9 Dec',
                color: '#e76624',
                points: [
                  { label: '25 Nov', date: '2026-11-25', value: cohortNow(b9, data.questions).avg25 },
                  { label: '9 Dec', date: '2026-12-09', value: b9.overall.avg9 },
                  { label: '16 Dec', date: '2026-12-16', value: cohortNow(b9, data.questions).avg16 },
                  { label: '27 Dec', date: '2026-12-27', value: cohortNow(b9, data.questions).avg27 },
                ],
              }] : []}
              yMin={Math.min(40, Math.floor((Math.min(h.lfl.nov25, h.lfl.exp45) - 5) / 10) * 10)}
              yMax={Math.max(70, Math.ceil((Math.max(h.lfl.dec27, h.lfl.exp90) + 5) / 10) * 10)}
            />
          ) : (
            <p className="muted">No version in this selection was scored in all three runs.</p>
          )}
          <div className="legend">
            <span><i className="swatch" style={{ background: 'var(--accent)' }} />All published prompts ({h.lfl.n} {unitWord(U, h.lfl.n)})</span>
            {showB9 && <span><i className="swatch" style={{ background: '#e76624' }} />17 prompts tracked since 9 Dec</span>}
            <span><i className="swatch" style={{ background: 'var(--target)' }} />45-day target</span>
            <span style={{ color: 'var(--target)' }}><i className="swatch dash" /><span className="muted">90-day goal</span></span>
          </div>
        </div>
        )}

        <div className="card" style={plat ? { gridColumn: '1 / -1' } : undefined}>
          <div className="card-h">
            <h2>Score by AI platform</h2>
          </div>
          <HBarList
            min={40}
            max={75}
            head={['Platform', 'Score', 'vs 24 Nov']}
            onItem={() => go('platforms', base)}
            items={plats.map((p) => ({
              key: p.key,
              label: platLabel(p.key),
              value: p.avg,
              target: p.bench,
              valueText: fmt(p.avg),
              deltaText: fmtDelta(p.avg - p.bench),
              deltaClass: deltaClass(p.avg - p.bench),
              tip: { title: platLabel(p.key), rows: [['Average score, 27 Dec', fmt(p.avg)], ['24 Nov benchmark', fmt(p.bench)], ['Change', fmtDelta(p.avg - p.bench)]] },
            }))}
          />
        </div>
      </section>

      {b9 && !plat && <Benchmark9 b={b9} questions={data.questions} />}

      <section className="card" aria-label="Distribution against target">
        <div className="card-h">
          <h2>How far each {U === 'questions' ? 'question' : 'prompt version'} is from its own 45-day target</h2>
        </div>
        <div className="bands">
          {band.filter((b) => b.n > 0).map((b) => (
            <div
              key={b.label}
              style={{ flex: b.n, background: b.color }}
              onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: b.label, rows: [[U === 'questions' ? 'Questions' : 'Prompt versions', String(b.n)], ['Share', fmtPct(b.share)]] })}
              onMouseLeave={() => setTip(null)}
            >
              {b.share > 0.06 ? fmtPct(b.share) : ''}
            </div>
          ))}
        </div>
        <div className="band-legend">
          {band.map((b) => (
            <div key={b.label}>
              <span className="muted"><i className="swatch" style={{ background: b.color, height: 8, width: 8, borderRadius: 2, marginRight: 6 }} />{b.label}</span>
              <b className="num">{b.n}</b>
            </div>
          ))}
        </div>
      </section>

      <section className="grid row-2b">
        <div className="card" style={plat ? { gridColumn: '1 / -1' } : undefined}>
          <div className="card-h">
            <h2>Categories</h2>
            <Segmented
              label="Sort categories"
              value={catSort}
              onChange={setCatSort}
              options={[{ id: 'avg27', label: 'Score' }, { id: 'pct', label: '% target' }, { id: 'changeNov', label: 'Δ 25 Nov' }, { id: 'name', label: 'A–Z' }]}
            />
          </div>
          <HBarList
            min={40}
            max={80}
            head={['Category', catSort === 'pct' ? '% target' : 'Score', 'Δ']}
            onItem={(k) => go('explorer', { ...base, category: k }, { k: 'pct', desc: false })}
            items={cats.map((c) => ({
              key: c.name,
              label: <>{c.name}<small className="num">{c.n}</small></>,
              value: c.avg27,
              target: c.exp45,
              valueText: catSort === 'pct' ? fmtPct(c.pct, 1) : fmt(c.avg27),
              deltaText: fmtDelta(c.changeNov),
              deltaClass: deltaClass(c.changeNov),
              tip: {
                title: c.name,
                rows: [[U === 'questions' ? 'Questions' : 'Prompt versions', String(c.n)], ['Average score', fmt(c.avg27)], ['45-day target', fmt(c.exp45)], ['% of target', fmtPct(c.pct, 1)], ['Change since 25 Nov', fmtDelta(c.changeNov)], ['', 'Click to open prompts']],
              },
            }))}
          />
        </div>

        {!plat && (
        <div className="card">
          <div className="card-h">
            <h2>Biggest movers since 25 Nov</h2>
            <Segmented label="Direction" value={dir} onChange={setDir} options={[{ id: 'up', label: 'Biggest' }, { id: 'down', label: 'Smallest' }]} />
          </div>
          {mv.sorted.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <SortTh k="prompt" label="Prompt" sort={mv.sort} onSort={mv.toggle} num={false} text />
                    <SortTh k="nov25" label="25 Nov" sort={mv.sort} onSort={mv.toggle} />
                    <SortTh k="dec27" label="27 Dec" sort={mv.sort} onSort={mv.toggle} />
                    <SortTh k="change" label="Change" sort={mv.sort} onSort={mv.toggle} />
                  </tr>
                </thead>
                <tbody>
                  {mv.sorted.map(({ row, change }) => (
                    <tr key={row.id + row.category}>
                      <td className="prompt-cell">
                        <div title={row.prompt}>{row.prompt}</div>
                        <small><span className="mono">{row.id}</span>{U === 'versions' ? ` · ${LANG_SHORT[row.language] ?? row.language}` : ''} · {row.category}</small>
                      </td>
                      <td className="n num">{fmt(row.nov25!)}</td>
                      <td className="n num">{fmt(row.dec27!)}</td>
                      <td className={`n num ${deltaClass(change)}`}>{fmtDelta(change)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">No prompts with a 25 Nov score in this selection.</p>
          )}
          <button className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => go('explorer', base, { k: 'dec27', desc: dir === 'up' })}>
            All prompts in the explorer →
          </button>
        </div>
        )}
      </section>

    </>
  );
}
