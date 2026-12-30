import type { ReactNode } from 'react';
import type { PromptRow, Snapshot } from '../lib/types';
import { benchCount, deltaClass, fmt, fmtDelta, fmtPct, headline, programmeCoverage } from '../lib/metrics';
import { div } from '../lib/color';
import { useFilters, type Unit } from '../state/filters';

const PRIORITIES = ['Very High', 'High', 'Medium'];

interface Col { key: string; label: string; rows: PromptRow[]; qrows: PromptRow[]; priority?: string }

/** Every headline number, one column per priority plus the total. Follows the other filters. */
export function PriorityBreakdown({ data, rows, qrows, unit }: { data: Snapshot; rows: PromptRow[]; qrows: PromptRow[]; unit: Unit }) {
  const { f, set, go } = useFilters();
  const b = data.meta.benchmark;
  const present = PRIORITIES.filter((p) => !f.priority || f.priority === p);
  const cols: Col[] = [
    ...present.map((p) => ({ key: p, label: p, rows: rows.filter((r) => r.priority === p), qrows: qrows.filter((r) => r.priority === p), priority: p })),
    ...(present.length > 1 ? [{ key: 'all', label: 'All priorities', rows, qrows }] : []),
  ];
  const stats = cols.map((c) => {
    const h = headline(c.qrows);
    const cov = programmeCoverage(data.prompts, c.rows);
    const bc = b ? benchCount(b.rows, { priority: c.priority ?? (f.priority || undefined), language: f.language || undefined }) : null;
    return { c, h, cov, bench: bc?.questions ?? null, d16: h.lfl.dec27 - h.lfl.dec16 };
  });
  const catFiltered = !!f.category;

  const row = (label: string, cell: (s: (typeof stats)[number]) => ReactNode, note?: string) => (
    <tr>
      <td className="name">{label}{note && <div className="faint" style={{ fontSize: 11 }}>{note}</div>}</td>
      {stats.map((s) => <td key={s.c.key} className={`n num ${s.c.key === 'all' ? 'total' : ''}`}>{cell(s)}</td>)}
    </tr>
  );
  const pctCell = (v: number) => {
    const c = div(v);
    return <span className="pc" style={{ background: c.bg, color: c.fg }}>{fmtPct(v, 1)}</span>;
  };

  return (
    <section className="card">
      <div className="card-h">
        <h2>By priority</h2>
      </div>
      <div className="scroll">
        <table className="data pri-table">
          <thead>
            <tr>
              <th />
              {stats.map((s) => (
                <th key={s.c.key} className={`n ${s.c.key === 'all' ? 'total' : ''}`}>
                  {s.c.priority ? <button className="th-btn pri-btn" onClick={() => set({ priority: f.priority === s.c.priority ? '' : s.c.priority! })}>{s.c.label}</button> : s.c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="grp"><td colSpan={stats.length + 1}>Programme</td></tr>
            {row('Questions benchmarked', (s) => (catFiltered || s.bench == null ? '–' : s.bench))}
            {row('Questions picked for content', (s) => s.cov.families)}
            {row('Own site, fully published', (s) => `${s.cov.own.allPub} / ${s.cov.own.planned}`)}
            {row('Third party, at least one article', (s) => `${s.cov.third.anyPub} / ${s.cov.third.planned}`)}
            {row('Third party, every planned language', (s) => `${s.cov.third.allPub} / ${s.cov.third.planned}`)}
            {row('Third-party language versions published', (s) => `${s.cov.third.vPub} / ${s.cov.third.vPlanned}`)}
            <tr className="grp"><td colSpan={stats.length + 1}>Scores, 27 Dec run</td></tr>
            {row(unit === 'questions' ? 'Questions scored' : 'Prompt versions scored', (s) => s.h.n)}
            {row('Average 25 Nov', (s) => fmt(s.h.avg25))}
            {row('Average 16 Dec', (s) => fmt(s.h.lfl.dec16))}
            {row('Average 27 Dec', (s) => <b>{fmt(s.h.avg27)}</b>)}
            {row('45-day target', (s) => fmt(s.h.exp45))}
            {row('% of 45-day target', (s) => pctCell(s.h.pctOf45))}
            {row('Gap vs target (pts)', (s) => <span className={deltaClass(s.h.avg27 - s.h.exp45)}>{fmtDelta(s.h.avg27 - s.h.exp45)}</span>)}
            {row('At or above target', (s) => (
              <button className="linkbtn" onClick={() => go('explorer', { ...f, priority: s.c.priority ?? f.priority, status: 'below' }, { k: 'pct', desc: false })} title="Open the misses">
                {fmtPct(s.h.atOrAbove45 / s.h.n)} <span className="faint">({s.h.atOrAbove45}/{s.h.n})</span>
              </button>
            ))}
            {row('Change since 25 Nov', (s) => <span className={deltaClass(s.h.sinceNov)}>{fmtDelta(s.h.sinceNov)}</span>)}
            {row('Change since 16 Dec', (s) => <span className={deltaClass(s.d16)}>{fmtDelta(s.d16)}</span>)}
            {row('At or above 90-day target', (s) => (
              <button className="linkbtn" onClick={() => go('explorer', { ...f, priority: s.c.priority ?? f.priority, status: 'below90' }, { k: 'pct', desc: false })} title="Open the misses">
                {fmtPct(s.h.atOrAbove90 / s.h.n90)} <span className="faint">({s.h.atOrAbove90}/{s.h.n90})</span>
              </button>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
