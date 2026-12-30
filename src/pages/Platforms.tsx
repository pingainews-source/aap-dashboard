import { useMemo, useState } from 'react';
import type { PlatformKey, PromptRow, Snapshot } from '../lib/types';
import { avgOf, fmt, fmtDelta, fmtPct, matrix, mean, platformAverages, scored } from '../lib/metrics';
import { seq } from '../lib/color';
import { Heatmap, HeatLegend } from '../components/Heatmap';
import { Segmented } from '../components/Segmented';
import { HBarList } from '../components/HBarList';
import { SortTh } from '../components/SortTh';
import { useSort } from '../hooks/useSort';
import { useFilters, type Filters } from '../state/filters';
import { PlatformBenchTable } from '../components/PlatformBenchTable';
import { pickPlatBench } from '../lib/sheet';

type Rows = 'category' | 'language' | 'priority' | 'type';
const ROWS: { id: Rows; label: string; key: (r: PromptRow) => string; field: keyof Filters }[] = [
  { id: 'category', label: 'Category', key: (r) => r.category, field: 'category' },
  { id: 'language', label: 'Language', key: (r) => r.language, field: 'language' },
  { id: 'priority', label: 'Priority', key: (r) => r.priority, field: 'priority' },
  { id: 'type', label: 'Fact / opinion', key: (r) => r.type, field: 'type' },
];
const ORDER: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2, English: 0, Hindi: 1, Hinglish: 2, Punjabi: 3, Fact: 0, Opinion: 1 };
const order = (n: string) => ORDER[n] ?? 9;

interface PStat { key: PlatformKey; n: number; avg: number; atTarget: number; lowestShare: number; vs: number; nBase: number }
type Cmp = 'nov' | 'dec16' | 'exp45' | 'exp90';
const CMP_LABEL: Record<Cmp, string> = { nov: '24 Nov', dec16: '16 Dec', exp45: '45-day target', exp90: '90-day target' };
interface Spread { r: PromptRow; spread: number; lo: PlatformKey; hi: PlatformKey }

export function Platforms({ data, rows: filtered }: { data: Snapshot; rows: PromptRow[] }) {
  const { meta } = data;
  const { f, go } = useFilters();
  const base = useMemo(() => ({ ...f }), [f]);
  const rows = useMemo(() => scored(filtered), [filtered]);
  const keys = useMemo(() => meta.platforms.map((p) => p.key), [meta.platforms]);
  const label = (k: string) => meta.platforms.find((p) => p.key === k)?.label ?? k;
  const [heatRows, setHeatRows] = useState<Rows>('category');
  const [showAll, setShowAll] = useState(false);
  const [cmp, setCmp] = useState<Cmp>(() => { try { return (localStorage.getItem('aap-plat-cmp') as Cmp) || 'nov'; } catch { return 'nov'; } });
  const pickCmp = (c: Cmp) => { setCmp(c); try { localStorage.setItem('aap-plat-cmp', c); } catch { /* ignore */ } };
  // the comparison value for one prompt version on one platform
  const baseOf = (r: PromptRow, k: PlatformKey): number | null => (cmp === 'nov' ? r.bench24?.[k] ?? null : cmp === 'exp45' ? r.exp45 : cmp === 'exp90' ? r.exp90 : null);

  const { list, complete } = useMemo(() => {
    const avgs = platformAverages(rows, keys).filter((a) => a.n > 0);
    const complete = rows.filter((r) => keys.every((k) => r.platforms[k] != null));
    const lowest: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
    for (const r of complete) {
      const min = Math.min(...keys.map((k) => r.platforms[k]!));
      const losers = keys.filter((k) => r.platforms[k] === min);
      for (const k of losers) lowest[k] += 1 / losers.length;
    }
    const list: PStat[] = avgs.map((a) => {
      // same versions on both sides: those with this platform's score and a comparison value
      const wt = rows.filter((r) => r.platforms[a.key] != null && baseOf(r, a.key) != null);
      const vs = mean(wt.map((r) => r.platforms[a.key]!)) - mean(wt.map((r) => baseOf(r, a.key)!));
      return { ...a, vs, nBase: wt.length, atTarget: wt.filter((r) => r.platforms[a.key]! >= baseOf(r, a.key)!).length / wt.length, lowestShare: complete.length ? lowest[a.key] / complete.length : NaN };
    });
    return { list, complete: complete.length };
  }, [rows, keys, cmp]); // eslint-disable-line react-hooks/exhaustive-deps

  const exp45 = mean(rows.map((r) => r.exp45!).filter((v) => v != null));
  const pAcc = useMemo(() => ({ name: (p: PStat) => label(p.key), avg: (p: PStat) => p.avg, vs: (p: PStat) => p.vs, at: (p: PStat) => p.atTarget, low: (p: PStat) => p.lowestShare, n: (p: PStat) => p.n }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const ps = useSort(list, pAcc, { k: 'avg', desc: true });
  const byAvg = [...list].sort((a, b) => b.avg - a.avg);
  const top = byAvg[0];
  const bottom = byAvg[byAvg.length - 1];

  const rowDef = ROWS.find((r) => r.id === heatRows)!;
  const heat = useMemo(() => matrix(rows, rowDef.key, keys, (g, k) => avgOf(g, (r) => r.platforms[k as PlatformKey])), [rows, rowDef, keys]);

  const spreads = useMemo<Spread[]>(
    () =>
      rows
        .filter((r) => keys.every((k) => r.platforms[k] != null))
        .map((r) => {
          const v = keys.map((k) => r.platforms[k]!);
          return { r, spread: Math.max(...v) - Math.min(...v), lo: keys[v.indexOf(Math.min(...v))], hi: keys[v.indexOf(Math.max(...v))] };
        }),
    [rows, keys],
  );
  const sAcc = useMemo(() => {
    const a: Record<string, (s: Spread) => number | string> = { prompt: (s) => s.r.prompt, spread: (s) => s.spread, dec27: (s) => s.r.dec27! };
    keys.forEach((k) => (a[k] = (s) => s.r.platforms[k]!));
    return a;
  }, [keys]);
  const ss = useSort(spreads, sAcc, { k: 'spread', desc: true });
  const shown = showAll ? ss.sorted : ss.sorted.slice(0, 10);

  const pbPick = pickPlatBench(meta.sheet?.platformBench, f);
  const pbAll = meta.sheet?.platformBench.topics.find((t) => t.name === 'All prompts');
  const pbRank = pbAll ? [...meta.platforms].sort((a, b) => (pbAll.scores[b.key] ?? 0) - (pbAll.scores[a.key] ?? 0)) : [];
  const sheetHead = pbAll ? (
    <header className="headline">
      <h1>{pbRank[0].label} scores highest ({fmt(pbAll.scores[pbRank[0].key]!)}); {pbRank[pbRank.length - 1].label} is lowest ({fmt(pbAll.scores[pbRank[pbRank.length - 1].key]!)})</h1>
      <p>All {pbAll.n} prompt versions in the 27 Dec run average {fmt(pbAll.avg)}, as on the sheet's Platform Benchmark tab. Every platform is up on its 24 Nov benchmark.</p>
    </header>
  ) : null;
  if (!list.length) return <p className="muted">No platform scores in this selection.</p>;

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Platforms</span>
        <span className="chip">27 Dec run</span>
      </div>
      {sheetHead}

      <div className="view-switch">
        <span className="kpi-label">Compare 27 Dec with</span>
        <Segmented label="Compare with" value={cmp} onChange={pickCmp} options={[
          { id: 'nov', label: '24 Nov' },
          { id: 'dec16', label: '16 Dec', disabled: true, title: '16 Dec was not scored per platform' },
          { id: 'exp45', label: '45-day target' },
          { id: 'exp90', label: '90-day target' },
        ]} />
      </div>

      <PlatformBenchTable data={data} highlight={pbPick?.row.name} cmp={cmp} />

      <h2 className="section-h">Published prompts only</h2>
      <p className="muted" style={{ margin: '-6px 0 4px' }}>
        The rest of this page looks only at the {rows.length} published prompt versions with a 27 Dec score, and follows the filters. These figures are worked out by the dashboard from Published Individual Prompt; the sheet has no platform summary for published prompts alone.
        {' '}Here {label(top.key)} scores highest ({fmt(top.avg)}){list.length > 1 ? ` and ${label(bottom.key)} lowest (${fmt(bottom.avg)})` : ''}.
      </p>

      <section className="grid row-2">
        <div className="card">
          <div className="card-h">
            <h2>Platform scorecard</h2>
            <span className="note num">{complete} versions scored on all five platforms</span>
          </div>
          <div className="scroll">
            <table className="data">
              <thead>
                <tr>
                  <SortTh k="name" label="Platform" sort={ps.sort} onSort={ps.toggle} num={false} text />
                  <SortTh k="avg" label="Average" sort={ps.sort} onSort={ps.toggle} />
                  <SortTh k="vs" label={`vs ${CMP_LABEL[cmp]}`} sort={ps.sort} onSort={ps.toggle} />
                  <SortTh k="at" label={cmp === 'nov' ? 'Above 24 Nov' : 'At target'} sort={ps.sort} onSort={ps.toggle} />
                  <SortTh k="low" label="Lowest for" sort={ps.sort} onSort={ps.toggle} title="Share of fully scored versions where this platform gave the lowest score" />
                  <SortTh k="n" label="Scored" sort={ps.sort} onSort={ps.toggle} />
                </tr>
              </thead>
              <tbody>
                {ps.sorted.map((p) => (
                  <tr key={p.key} onClick={() => go('explorer', base, { k: p.key, desc: false })} title="Open prompts, lowest scores first">
                    <td className="name">{label(p.key)}</td>
                    <td className="n num" style={{ fontWeight: 500 }}>{fmt(p.avg)}</td>
                    <td className={`n num ${p.vs >= 0 ? 'up' : 'down'}`}>{fmtDelta(p.vs)}</td>
                    <td className="n num">{fmtPct(p.atTarget)}</td>
                    <td className="n num">{fmtPct(p.lowestShare)}</td>
                    <td className="n num muted">{p.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="foot">"Lowest for" = share of fully scored versions where this platform gave the lowest score (ties split). Click a row to see its lowest-scoring prompts.</p>
        </div>
        <div className="card">
          <div className="card-h">
            <h2>Average score</h2>
            <span className="note">Gold tick = {CMP_LABEL[cmp]}</span>
          </div>
          <HBarList
            min={40}
            max={75}
            onItem={(k) => go('explorer', base, { k, desc: false })}
            items={byAvg.map((p) => ({
              key: p.key,
              label: label(p.key),
              value: p.avg,
              target: p.avg - p.vs,
              valueText: fmt(p.avg),
              deltaText: fmtPct(p.atTarget),
              tip: { title: label(p.key), rows: [['Average', fmt(p.avg)], [cmp === 'nov' ? 'Above 24 Nov' : 'At target', fmtPct(p.atTarget)], [`vs ${CMP_LABEL[cmp]}`, fmtDelta(p.vs)], ['Versions scored', String(p.n)]] },
            }))}
            head={['Platform', 'Score', cmp === 'nov' ? 'Above 24 Nov' : 'At target']}
          />
          <p className="foot">Axis starts at 40.</p>
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>{rowDef.label} × platform, average score</h2>
          <Segmented label="Rows" value={heatRows} options={ROWS} onChange={setHeatRows} />
        </div>
        <Heatmap
          rows={heat}
          cols={keys.map(label)}
          rowHead={rowDef.label}
          rowOrder={order}
          fill={(v) => seq(v, 45, 75)}
          format={(v) => fmt(v)}
          onCell={(r, c) => go('explorer', { ...base, [rowDef.field]: r }, { k: meta.platforms.find((p) => p.label === c)!.key, desc: false })}
          tipRows={(_r, _c, cell) => [['Average score', fmt(cell.value)], ['vs 45-day target', fmtDelta(cell.value - exp45)], ['Versions scored', String(cell.n)]]}
        />
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          <HeatLegend stops={['#18202c', '#1b4a80', '#2f7fd0', '#84b9f3']} labels={['45', '60', '75+']} />
          <p className="foot">Click a header to sort. Click a cell to open those prompts, lowest on that platform first.</p>
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Where platforms disagree most</h2>
          <span className="note num">{spreads.length} fully scored versions · sort any column</span>
        </div>
        <div className="scroll">
          <table className="data">
            <thead>
              <tr>
                <SortTh k="prompt" label="Prompt" sort={ss.sort} onSort={ss.toggle} num={false} text />
                {keys.map((k) => <SortTh key={k} k={k} label={label(k)} sort={ss.sort} onSort={ss.toggle} />)}
                <SortTh k="spread" label="Gap" sort={ss.sort} onSort={ss.toggle} />
              </tr>
            </thead>
            <tbody>
              {shown.map(({ r, spread: s, lo, hi }) => (
                <tr key={r.id + r.category}>
                  <td className="prompt-cell">
                    <div title={r.prompt}>{r.prompt}</div>
                    <small><span className="mono">{r.id}</span> · {r.language} · {r.category}</small>
                  </td>
                  {keys.map((k) => {
                    const v = r.platforms[k]!;
                    const c = seq(v, 45, 75);
                    return (
                      <td key={k} className="n num">
                        <span className="pc" style={{ background: c.bg, color: c.fg, outline: k === lo ? '1px solid var(--danger)' : k === hi ? '1px solid var(--success)' : undefined }}>{fmt(v)}</span>
                      </td>
                    );
                  })}
                  <td className="n num" style={{ fontWeight: 500 }}>{fmt(s)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {spreads.length > 10 && (
          <div className="more">
            <button className="linkbtn" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show top 10' : `Show all ${spreads.length}`}</button>
          </div>
        )}
        <p className="foot">Green outline = highest platform, red = lowest. Same colour scale as the heatmap.</p>
      </section>
    </>
  );
}
