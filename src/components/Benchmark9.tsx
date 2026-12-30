import { useMemo, useState } from 'react';
import type { PromptRow, Snapshot } from '../lib/types';
import { bySegment, deltaClass, fmt, fmtDelta, fmtPct, mean } from '../lib/metrics';
import { useSort } from '../hooks/useSort';
import { SortTh } from './SortTh';
import { Segmented } from './Segmented';
import { Sparkline } from './Sparkline';

type B9 = NonNullable<Snapshot['meta']['benchmark9']>;
interface Row { name: string; n: number; n9: number; avg25: number; avg9: number; avg16: number; avg27: number; expected: number; pct: number; d916: number; d927: number }

const num = (v: number) => (Number.isFinite(v) ? v : -1e9);
const ACC: Record<string, (r: Row) => number | string> = {
  name: (r) => r.name,
  n: (r) => r.n,
  n9: (r) => r.n9,
  avg25: (r) => r.avg25,
  avg9: (r) => num(r.avg9),
  avg16: (r) => r.avg16,
  avg27: (r) => r.avg27,
  expected: (r) => r.expected,
  pct: (r) => r.pct,
  d916: (r) => num(r.d916),
  d927: (r) => num(r.d927),
};

type G = B9['groupScores'][number];
/** 27 Dec average of the 9 Dec prompt set, from the sheet's grouped (4-language) averages. */
export function cohort27(b: B9, pick?: (g: G) => boolean) {
  return mean(b.groupScores.filter((g) => !pick || pick(g)).map((g) => g.dec27));
}

/** 25 Nov, 16 Dec, 27 Dec and target for the 9 Dec prompt set, from the current sheet's grouped tab. */
export function cohortNow(b: B9, questions: PromptRow[], pick?: (q: PromptRow) => boolean) {
  const set = new Set(b.groups);
  const qs = questions.filter((q) => set.has(q.id) && (!pick || pick(q)));
  const m = (k: 'nov25' | 'dec16' | 'dec27' | 'exp45') => mean(qs.map((q) => q[k]).filter((v): v is number => v != null));
  return { n: qs.length, avg25: m('nov25'), avg16: m('dec16'), avg27: m('dec27'), expected: m('exp45') };
}

/**
 * The prompts tracked since 9 Dec. 25 Nov, 9 Dec and 16 Dec come from the 16 Dec analysis sheet as published;
 * 27 Dec is computed from the current sheet for the same 17 prompts. Page filters don't apply.
 */
const PRI_ORDER: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2 };

/**
 * Every category (or priority) with the sheet's own figures for 25 Nov, 16 Dec, 27 Dec and the target, plus the
 * 9 Dec score where that run covered it ("–" otherwise). Change since 9 Dec compares only the questions scored on 9 Dec.
 */
export function Benchmark9({ b, questions }: { b: B9; questions: PromptRow[] }) {
  const [cut, setCut] = useState<'priority' | 'category'>('category');
  const rows = useMemo<Row[]>(() => {
    const key = (r: PromptRow) => (cut === 'priority' ? r.priority : r.category);
    const nine = cut === 'priority' ? b.priority : b.category;
    return bySegment(questions, key).map((s) => {
      const r9 = nine.find((x) => x.name === s.name);
      const c = cohortNow(b, questions, (q) => key(q) === s.name);
      return {
        name: s.name,
        n: s.n,
        n9: c.n,
        avg25: s.avg25,
        avg9: r9 ? r9.avg9 : NaN,
        avg16: s.avg16,
        avg27: s.avg27,
        expected: s.exp45,
        pct: s.pct,
        d916: r9 && c.n ? c.avg16 - r9.avg9 : NaN,
        d927: r9 && c.n ? c.avg27 - r9.avg9 : NaN,
      };
    });
  }, [b, cut, questions]);
  const { sorted, sort, toggle } = useSort(rows, ACC, cut === 'priority' ? { k: 'name', desc: false } : { k: 'pct', desc: true });
  const ordered = cut === 'priority' && sort.k === 'name' ? [...sorted].sort((x, y) => (PRI_ORDER[x.name] ?? 9) - (PRI_ORDER[y.name] ?? 9)) : sorted;
  const all = useMemo(() => bySegment(questions, () => 'All')[0], [questions]);
  const now = useMemo(() => cohortNow(b, questions), [b, questions]);
  const th = (k: string, l: string, num = true, title?: string) => <SortTh k={k} label={l} sort={sort} onSort={toggle} num={num} text={k === 'name'} title={title} />;
  const dash = <span className="faint">–</span>;

  return (
    <section className="card">
      <div className="card-h">
        <h2>Score per run, including the 9 Dec check</h2>
        <Segmented label="Cut" value={cut} onChange={setCut} options={[{ id: 'category', label: 'Category' }, { id: 'priority', label: 'Priority' }]} />
      </div>
      <div className="b9-head">
        <div><span className="kpi-label">25 Nov</span><b className="num muted">{fmt(all.avg25)}</b></div>
        <div><span className="kpi-label">9 Dec</span><b className="num">{fmt(b.overall.avg9)}</b></div>
        <div><span className="kpi-label">16 Dec</span><b className="num">{fmt(all.avg16)}</b></div>
        <div><span className="kpi-label">27 Dec</span><b className="num">{fmt(all.avg27)}</b></div>
        <div><span className="kpi-label">45-day target</span><b className="num muted">{fmt(all.exp45)}</b></div>
        <div><span className="kpi-label">Since 9 Dec</span><b className={`num ${deltaClass(now.avg27 - b.overall.avg9)}`}>{fmtDelta(now.avg27 - b.overall.avg9)}</b></div>
      </div>
      <div className="scroll">
        <table className="data">
          <thead>
            <tr>
              {th('name', cut === 'priority' ? 'Priority' : 'Category', false)}
              {th('n', 'Questions')}
              {th('n9', 'Run on 9 Dec', true, 'Questions in this row that were scored on 9 Dec')}
              <th>Trend</th>
              {th('avg25', '25 Nov')}
              {th('avg9', '9 Dec')}
              {th('avg16', '16 Dec')}
              {th('avg27', '27 Dec')}
              {th('expected', '45D target')}
              {th('pct', '% achieved')}
              {th('d916', 'Δ 9→16 Dec', true, 'Only the questions scored on 9 Dec')}
              {th('d927', 'Δ 9→27 Dec', true, 'Only the questions scored on 9 Dec')}
            </tr>
          </thead>
          <tbody>
            {ordered.map((r) => (
              <tr key={r.name}>
                <td className="name">{r.name}</td>
                <td className="n num">{r.n}</td>
                <td className="n num muted">{r.n9 ? `${r.n9} of ${r.n}` : dash}</td>
                <td><Sparkline values={[r.avg25, r.avg16, r.avg27]} target={r.expected} min={40} max={75} /></td>
                <td className="n num muted">{fmt(r.avg25)}</td>
                <td className="n num">{Number.isFinite(r.avg9) ? fmt(r.avg9) : dash}</td>
                <td className="n num">{fmt(r.avg16)}</td>
                <td className="n num" style={{ fontWeight: 500 }}>{fmt(r.avg27)}</td>
                <td className="n num muted">{fmt(r.expected)}</td>
                <td className="n num">{fmtPct(r.pct, 1)}</td>
                <td className={`n num ${Number.isFinite(r.d916) ? deltaClass(r.d916) : ''}`}>{Number.isFinite(r.d916) ? fmtDelta(r.d916) : dash}</td>
                <td className={`n num ${Number.isFinite(r.d927) ? deltaClass(r.d927) : ''}`}>{Number.isFinite(r.d927) ? fmtDelta(r.d927) : dash}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
