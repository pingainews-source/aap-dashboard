import { useMemo, useState } from 'react';
import type { PromptRow } from '../lib/types';
import { avgOf, bySegment, deltaClass, fmt, fmtDelta, fmtPct, matrix, pctOf45, type SegmentStat } from '../lib/metrics';
import { div, seq } from '../lib/color';
import { Heatmap, HeatLegend } from '../components/Heatmap';
import { Sparkline } from '../components/Sparkline';
import { Segmented } from '../components/Segmented';
import { SortTh } from '../components/SortTh';
import { useSort } from '../hooks/useSort';
import { sheetTab, unitWord, useFilters, type Filters, type View } from '../state/filters';

type Cut = 'priority' | 'category' | 'language' | 'type';
const CUTS: { id: Cut; label: string; key: (r: PromptRow) => string; field: keyof Filters }[] = [
  { id: 'priority', label: 'Priority', key: (r) => r.priority, field: 'priority' },
  { id: 'category', label: 'Category', key: (r) => r.category, field: 'category' },
  { id: 'language', label: 'Language', key: (r) => r.language, field: 'language' },
  { id: 'type', label: 'Fact / opinion', key: (r) => r.type, field: 'type' },
];
const ORDER: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2, English: 0, Hindi: 1, Hinglish: 2, Punjabi: 3, Fact: 0, Opinion: 1 };
const order = (n: string) => ORDER[n] ?? 9;
const LANGS = ['English', 'Hindi', 'Hinglish', 'Punjabi'];

const ACC: Record<string, (s: SegmentStat) => number | string> = {
  name: (s) => String(order(s.name)).padStart(2, '0') + s.name,
  n: (s) => s.n,
  avg25: (s) => s.avg25,
  avg16: (s) => s.avg16,
  avg27: (s) => s.avg27,
  exp45: (s) => s.exp45,
  pct: (s) => s.pct,
  at: (s) => s.atTarget / s.n,
  change16: (s) => s.change16,
  exp90: (s) => s.exp90,
  pct90: (s) => s.pct90,
};

export function Segments({ rows, view }: { rows: PromptRow[]; view: View }) {
  const { f, go } = useFilters();
  const base = useMemo(() => ({ ...f }), [f]);
  const [cut, setCut] = useState<Cut>('priority');
  const [heatRows, setHeatRows] = useState<Exclude<Cut, 'language'>>('category');
  const [heatMetric, setHeatMetric] = useState<'pct' | 'score'>('pct');

  const cutDef = CUTS.find((c) => c.id === cut)!;
  // Language only exists per version; every other cut is per question, like the sheet's grouped tab.
  const unit = cut === 'language' ? 'versions' : view.unit;
  const base_rows = cut === 'language' ? rows : view.rows;
  const stats = useMemo(() => bySegment(base_rows, cutDef.key), [base_rows, cutDef]);
  const { sorted, sort, toggle } = useSort(stats, ACC, { k: 'pct', desc: true });

  const best = [...stats].sort((a, b) => b.pct - a.pct)[0];
  const worst = [...stats].sort((a, b) => a.pct - b.pct)[0];

  const scoredRows = useMemo(() => rows.filter((r) => r.dec27 != null), [rows]);
  const heatDef = CUTS.find((c) => c.id === heatRows)!;
  const heat = useMemo(
    () => matrix(scoredRows, heatDef.key, LANGS, (g) => (heatMetric === 'pct' ? pctOf45(g) : avgOf(g, (r) => r.dec27)), (r) => r.language),
    [scoredRows, heatDef, heatMetric],
  );

  const th = (k: string, label: string, num = true) => <SortTh k={k} label={label} sort={sort} onSort={toggle} num={num} text={k === 'name'} />;

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Segments</span>
        <span className="chip">27 Dec run</span>
      </div>
      <header className="headline">
        <h1>
          {stats.length > 1
            ? `By ${cutDef.label.toLowerCase()}: ${best.name} leads at ${fmtPct(best.pct, 1)} of target, ${worst.name} trails at ${fmtPct(worst.pct, 1)}`
            : `${cutDef.label}: ${best?.name ?? '–'} at ${fmtPct(best?.pct ?? NaN, 1)} of target`}
        </h1>
        <p>
          {stats.every((s) => s.pct >= 1) ? 'Every segment in this cut is above its 45-day target.' : `${stats.filter((s) => s.pct < 1).length} segment(s) in this cut are below target.`}
          {' '}Switch the cut below, sort any column, or click a heatmap cell to open those prompts.
        </p>
      </header>

      <section className="card">
        <div className="card-h">
          <h2>Segment scorecard</h2>
          <Segmented label="Cut by" value={cut} options={CUTS} onChange={setCut} />
        </div>
        <div className="scroll">
          <table className="data">
            <thead>
              <tr>
                {th('name', 'Segment', false)}
                {th('n', unit === 'questions' ? 'Questions' : 'Versions')}
                <th>Trend</th>
                {th('avg25', '25 Nov')}
                {th('avg16', '16 Dec')}
                {th('avg27', '27 Dec')}
                {th('exp45', '45-day target')}
                {th('pct', '% of target')}
                {th('at', 'At target')}
                {th('change16', 'Δ since 16 Dec')}
                {th('exp90', '90-day goal')}
                {th('pct90', '% of goal')}
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.name} onClick={() => go('explorer', { ...base, [cutDef.field]: s.name }, { k: 'pct', desc: false })} title="Open these prompts">
                  <td className="name">{s.name}</td>
                  <td className="n num">{s.n}</td>
                  <td><Sparkline values={[s.avg25, s.avg16, s.avg27]} target={s.exp45} min={40} max={75} /></td>
                  <td className="n num muted">{fmt(s.avg25)}</td>
                  <td className="n num muted">{fmt(s.avg16)}</td>
                  <td className="n num" style={{ fontWeight: 500 }}>{fmt(s.avg27)}</td>
                  <td className="n num muted">{fmt(s.exp45)}</td>
                  <td className="n num"><span className="pc" style={{ background: div(s.pct).bg, color: div(s.pct).fg }}>{fmtPct(s.pct, 1)}</span></td>
                  <td className="n num muted">{s.atTarget}/{s.n}</td>
                  <td className={`n num ${deltaClass(s.change16)}`}>{fmtDelta(s.change16)}</td>
                  <td className="n num muted">{fmt(s.exp90)}</td>
                  <td className="n num">{fmtPct(s.pct90, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="foot">
          Click a row to open its prompts. Each row averages {unitWord(unit)}{unit === 'questions' ? ' (each the average of its 4 language versions)' : ''}. 16 Dec and Δ use only {unitWord(unit)} also scored on 16 Dec. % of target = segment average score ÷ segment average target.
          Sparkline: 25 Nov → 16 Dec → 27 Dec, dashed gold = 45-day target.
        </p>
        <p className="src">From the sheet's {sheetTab(unit)} tab, {cut === 'category' ? 'section 2' : 'section 1'}{cut === 'language' ? ' (the language cut exists only per version)' : ''}.{unit === 'questions' ? ' The grouped tab has no 90-day % column; the dashboard works it out the same way as % of target.' : ''}</p>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>{heatDef.label} × language</h2>
          <div className="toolbar">
            <Segmented
              label="Rows"
              value={heatRows}
              options={CUTS.filter((c) => c.id !== 'language') as { id: Exclude<Cut, 'language'>; label: string }[]}
              onChange={setHeatRows}
            />
            <Segmented label="Metric" value={heatMetric} options={[{ id: 'pct', label: '% of target' }, { id: 'score', label: 'Score' }]} onChange={setHeatMetric} />
          </div>
        </div>
        <Heatmap
          rows={heat}
          cols={LANGS}
          rowHead={heatDef.label}
          rowOrder={order}
          fill={(v) => (heatMetric === 'pct' ? div(v) : seq(v, 45, 75))}
          format={(v) => (heatMetric === 'pct' ? fmtPct(v) : fmt(v))}
          onCell={(r, c) => go('explorer', { ...base, [heatDef.field]: r, language: c }, { k: 'pct', desc: false })}
          tipRows={(_r, _c, cell) => [[heatMetric === 'pct' ? '% of 45-day target' : 'Average score', heatMetric === 'pct' ? fmtPct(cell.value, 1) : fmt(cell.value)], ['Prompt versions', String(cell.n)]]}
        />
        <div className="toolbar" style={{ justifyContent: 'space-between' }}>
          {heatMetric === 'pct' ? (
            <HeatLegend stops={['#c0504d', '#2a313c', '#3d8fe0']} labels={['75%', '100% = target', '125%+']} />
          ) : (
            <HeatLegend stops={['#18202c', '#1b4a80', '#2f7fd0', '#84b9f3']} labels={['45', '60', '75+']} />
          )}
          <p className="foot">Click a column header to sort rows. Click a cell to open its prompts. Per language version, worked out by the dashboard; the sheet has no category × language table.</p>
        </div>
      </section>
    </>
  );
}
