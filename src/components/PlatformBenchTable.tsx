import type { Snapshot } from '../lib/types';
import { deltaClass, fmt, fmtDelta } from '../lib/metrics';
import { seq } from '../lib/color';

/** The sheet's Platform Benchmark tab, shown as it is: 27 Dec score per platform, with its 24 Nov benchmark. */
export function PlatformBenchTable({ data, highlight, cmp = 'nov' }: { data: Snapshot; highlight?: string; cmp?: string }) {
  const pb = data.meta.sheet?.platformBench;
  if (!pb) return null;
  const plats = data.meta.platforms;
  const block = (title: string, rows: typeof pb.topics) => (
    <>
      <tr className="grp"><td colSpan={3 + plats.length}>{title}</td></tr>
      {rows.map((r) => (
        <tr key={title + r.name} className={highlight === r.name ? 'hl' : ''}>
          <td className="name">{r.name}</td>
          <td className="n num muted">{r.n}</td>
          <td className="n num" style={{ fontWeight: 500 }}>{fmt(r.avg)}</td>
          {plats.map((p) => {
            const v = r.scores[p.key];
            const b = r.bench[p.key];
            const c = v != null ? seq(v, 45, 75) : null;
            return (
              <td key={p.key} className="n num" title={b != null ? `24 Nov benchmark ${fmt(b)}` : ''}>
                <span className="pc" style={c ? { background: c.bg, color: c.fg } : undefined}>{v != null ? fmt(v) : '–'}</span>
                {cmp === 'nov' && v != null && b != null && <small className={deltaClass(v - b)} style={{ display: 'block' }}>{fmtDelta(v - b)} vs 24 Nov</small>}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
  return (
    <section className="card">
      <div className="card-h">
        <h2>Score by platform, as on the sheet</h2>
        <span className="note">All {pb.topics[0]?.n} prompt versions in the 27 Dec run{cmp === 'nov' ? ' · small figure = change since 24 Nov' : ' · targets exist only for published prompts, below'}</span>
      </div>
      <div className="scroll">
        <table className="data pri-table">
          <thead>
            <tr>
              <th>Topic</th>
              <th className="n">Prompts</th>
              <th className="n">Avg score</th>
              {plats.map((p) => <th key={p.key} className="n">{p.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {block('By topic', pb.topics)}
            {block('By language', pb.languages)}
          </tbody>
        </table>
      </div>
      <p className="src">From the sheet's Platform Benchmark tab, copied as it is. It covers every prompt version in the 27 Dec run, published or not, so it doesn't change with the filters.</p>
    </section>
  );
}
