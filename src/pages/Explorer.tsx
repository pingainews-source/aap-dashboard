import { useEffect, useMemo, useState } from 'react';
import type { PromptRow, Snapshot } from '../lib/types';
import { deltaClass, fmt, fmtDelta, fmtPct } from '../lib/metrics';
import { div, seq } from '../lib/color';
import { Sparkline } from '../components/Sparkline';
import { HBarList } from '../components/HBarList';
import { TrendChart } from '../components/TrendChart';
import { SortTh } from '../components/SortTh';
import { useSort } from '../hooks/useSort';
import { useFilters } from '../state/filters';
import { indexContent, fmtDate } from '../lib/content';

const LANG_SHORT: Record<string, string> = { English: 'EN', Hindi: 'HI', Hinglish: 'HG', Punjabi: 'PA' };
const PRI: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2 };
const uid = (r: PromptRow) => `${r.id}|${r.category}|${r.language}`;

interface Row extends PromptRow { pct: number; change: number | null; gap90: number | null; spread: number | null; uid: string; family: string }

export function Explorer({ data, rows: filtered }: { data: Snapshot; rows: PromptRow[] }) {
  const { meta } = data;
  const keys = meta.platforms.map((p) => p.key);
  const label = (k: string) => meta.platforms.find((p) => p.key === k)?.label ?? k;
  const short: Record<string, string> = { chatgpt: 'GPT', gemini: 'Gem', aio: 'AIO', aimode: 'AI M', claude: 'Cla' };
  const { explorerSort, setExplorerSort, f } = useFilters();

  // Language versions of one prompt sit together in the sheet; a new family starts at each English row.
  const all: Row[] = useMemo(() => {
    let fam = 0;
    let prevLang = '';
    return data.prompts
      .filter((r) => r.dec27 != null)
      .map((r) => {
        if (r.language === 'English' || r.language === prevLang) fam++;
        prevLang = r.language;
        const pv = keys.map((k) => r.platforms[k]).filter((v): v is number => v != null);
        return {
          ...r,
          pct: r.dec27! / r.exp45!,
          change: r.dec16 != null ? r.dec27! - r.dec16 : null,
          gap90: r.exp90 != null ? r.exp90 - r.dec27! : null,
          spread: pv.length === keys.length ? Math.max(...pv) - Math.min(...pv) : null,
          uid: uid(r),
          family: `${r.category}#${fam}`,
        };
      });
  }, [data.prompts]); // eslint-disable-line react-hooks/exhaustive-deps

  const allowed = useMemo(() => new Set(filtered.map(uid)), [filtered]);
  const base = useMemo(() => all.filter((r) => allowed.has(r.uid)), [all, allowed]);
  const acc = useMemo(() => {
    const a: Record<string, (r: Row) => number | string | null> = {
      id: (r) => parseInt(r.id.replace(/\D/g, ''), 10),
      prompt: (r) => r.prompt,
      priority: (r) => PRI[r.priority] ?? 9,
      dec27: (r) => r.dec27,
      exp45: (r) => r.exp45,
      pct: (r) => r.pct,
      change: (r) => r.change,
      gap90: (r) => r.gap90,
      spread: (r) => r.spread,
      own: (r) => r.artOwnPub,
      tp: (r) => r.art3pPub,
    };
    keys.forEach((k) => (a[k] = (r) => r.platforms[k]));
    return a;
  }, [keys]);
  const { sorted: rows, sort, toggle } = useSort(base, acc, explorerSort, [explorerSort, setExplorerSort]);
  const [sel, setSel] = useState<string | null>(null);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.matches?.('input,select,textarea');
      if (typing) return;
      if (e.key === 'Escape') { setSel(null); return; }
      if (!rows.length) return;
      if (e.key === 'j' || e.key === 'k') {
        const i = rows.findIndex((r) => r.uid === sel);
        const next = e.key === 'j' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
        setSel(rows[next].uid);
        document.getElementById(`row-${next}`)?.scrollIntoView({ block: 'nearest' });
      }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [rows, sel]);

  const selected = all.find((r) => r.uid === sel) ?? null;
  const th = (k: string, text: string, num = true, title?: string) => <SortTh k={k} label={text} sort={sort} onSort={toggle} num={num} text={k === 'prompt'} title={title} />;
  const sortLabel: Record<string, string> = { pct: '% of target', change: 'change since 16 Dec', gap90: 'gap to 90-day goal', spread: 'platform gap', dec27: '27 Dec score', exp45: 'target', priority: 'priority', id: 'ID', prompt: 'prompt' };

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Prompt explorer</span>
        <span className="chip">27 Dec run</span>
        <span className="chip">Sorted by {sortLabel[sort.k] ?? label(sort.k)} {sort.desc ? '↓' : '↑'}</span>
      </div>

      <div className="explorer">
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  {th('id', 'ID', false)}
                  {th('prompt', 'Prompt', false)}
                  {th('priority', 'Priority', false)}
                  <th>Trend</th>
                  {th('dec27', '27 Dec')}
                  {th('exp45', 'Target')}
                  {th('pct', '% target')}
                  {th('change', 'Δ 16 Dec')}
                  {th('gap90', 'To 90-day', true, 'Points still needed to reach the 90-day goal')}
                  {keys.map((k) => <SortTh key={k} k={k} label={short[k]} sort={sort} onSort={toggle} title={label(k)} />)}
                  {th('spread', 'Gap', true, 'Highest minus lowest platform score')}
                  {th('own', 'Own', true, 'Own-site posts in this language')}
                  {th('tp', '3P', true, 'Third-party articles in this language')}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const p = div(r.pct);
                  return (
                    <tr key={r.uid} id={`row-${i}`} aria-selected={r.uid === sel} onClick={() => setSel(r.uid === sel ? null : r.uid)}>
                      <td className="mono faint">{r.id}</td>
                      <td className="prompt-cell">
                        <div title={r.prompt}>{r.prompt}</div>
                        <small>{LANG_SHORT[r.language]} · {r.category} · {r.type}</small>
                      </td>
                      <td className="muted" style={{ whiteSpace: 'nowrap' }}>{r.priority}</td>
                      <td><Sparkline values={[r.nov25, r.dec16, r.dec27]} target={r.exp45} width={56} height={22} /></td>
                      <td className="n num" style={{ fontWeight: 500 }}>{fmt(r.dec27!)}</td>
                      <td className="n num muted">{fmt(r.exp45!, 0)}</td>
                      <td className="n num"><span className="pc" style={{ background: p.bg, color: p.fg }}>{fmtPct(r.pct)}</span></td>
                      <td className={`n num ${r.change == null ? 'faint' : deltaClass(r.change)}`}>{r.change == null ? '–' : fmtDelta(r.change)}</td>
                      <td className={`n num ${r.gap90 == null ? 'faint' : r.gap90 > 0 ? '' : 'up'}`}>{r.gap90 == null ? '–' : r.gap90 > 0 ? fmt(r.gap90) : 'met'}</td>
                      {keys.map((k) => {
                        const v = r.platforms[k];
                        const c = v == null ? null : seq(v, 45, 75);
                        return (
                          <td key={k} className="n num">
                            {c ? <span className="pc" style={{ background: c.bg, color: c.fg }}>{fmt(v!, 0)}</span> : <span className="faint">–</span>}
                          </td>
                        );
                      })}
                      <td className="n num muted">{r.spread == null ? '–' : fmt(r.spread, 0)}</td>
                      <td className={`n num ${r.artOwnPub ? '' : 'faint'}`}>{r.artOwnPub || '–'}</td>
                      <td className={`n num ${r.art3pPub ? '' : (r.art3pPlanned ? 'warn' : 'faint')}`}>{r.art3pPub || (r.art3pPlanned ? '0' : '–')}</td>
                    </tr>
                  );
                })}
                {!rows.length && (
                  <tr><td colSpan={12 + keys.length} className="muted" style={{ padding: 24 }}>No prompts match {Object.values(f).some(Boolean) ? 'these filters' : ''}.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selected && <Detail row={selected} all={all} meta={meta} content={data.content} onPick={setSel} onClose={() => setSel(null)} />}
      </div>
      <p className="foot">
        Click a row for detail; <kbd>J</kbd>/<kbd>K</kbd> move, <kbd>Esc</kbd> closes. Platform columns: GPT = ChatGPT, Gem = Gemini, AIO = Google AI Overview, AI M = Google AI Mode, Cla = Claude.
        "To 90-day" = points still needed for the 90-day goal. "Gap" = highest minus lowest platform score. "Own" and "3P" = own-site posts and third-party articles in the version's language; an amber 0 means planned but not yet published.
      </p>
    </>
  );
}

function Detail({ row, all, meta, content, onPick, onClose }: {
  row: Row;
  content?: Snapshot['content'];
  all: Row[];
  meta: Snapshot['meta'];
  onPick: (uid: string) => void;
  onClose: () => void;
}) {
  const siblings = all.filter((r) => r.family === row.family && r.uid !== row.uid);
  const points = meta.runs
    .map((run) => ({ label: run.label, date: run.date, value: row[run.key] as number | null }))
    .filter((p): p is { label: string; date: string; value: number } => p.value != null);
  const plats = meta.platforms.map((p) => ({ ...p, v: row.platforms[p.key] }));
  const art = [row.artOwnPlanned, row.art3pPlanned, row.artOwnPub, row.art3pPub];
  const cov = useMemo(() => {
    if (!content) return null;
    const ix = indexContent(content);
    return { arts: ix.articles(row).slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')), own: ix.blogs(row).filter((b) => b.own), ownLive: ix.ownLive(row) };
  }, [content, row]);

  return (
    <aside className="card detail" aria-label="Prompt detail">
      <div className="card-h" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <h3>{row.prompt}</h3>
        <button className="close" onClick={onClose} aria-label="Close detail">×</button>
      </div>
      <div className="tags">
        <span className="mono">{row.id}</span>
        <span>{row.language}</span>
        <span>{row.category}</span>
        <span>{row.type}</span>
        <span>{row.priority} priority</span>
      </div>
      <div className="kv">
        <div><span>27 Dec</span><b className="num">{fmt(row.dec27!)}</b></div>
        <div><span>45-day target</span><b className="num">{fmt(row.exp45!, 0)}</b></div>
        <div><span>% of target</span><b className="num">{fmtPct(row.pct)}</b></div>
        <div><span>25 Nov</span><b className="num muted">{fmt(row.nov25 ?? NaN, 0)}</b></div>
        <div><span>16 Dec</span><b className="num muted">{row.dec16 == null ? '–' : fmt(row.dec16, 0)}</b></div>
        <div><span>90-day goal</span><b className="num muted">{row.exp90 == null ? '–' : fmt(row.exp90, 0)}</b></div>
      </div>
      {points.length > 1 && (
        <TrendChart
          points={points}
          targets={[
            { label: '45-day', value: row.exp45! },
            ...(row.exp90 != null ? [{ label: '90-day', value: row.exp90, dashed: true }] : []),
          ]}
          yMin={30}
          yMax={90}
        />
      )}
      <div>
        <div className="kpi-label" style={{ marginBottom: 6 }}>By platform, 27 Dec</div>
        <HBarList
          min={30}
          max={90}
          items={plats.map((p) => ({
            key: p.key,
            label: p.label,
            value: p.v ?? 0,
            target: row.exp45!,
            valueText: p.v == null ? '–' : fmt(p.v),
            deltaText: p.v == null ? '' : fmtDelta(p.v - row.exp45!),
            deltaClass: p.v == null ? '' : deltaClass(p.v - row.exp45!),
            tip: { title: p.label, rows: [['Score', p.v == null ? 'Not scored' : fmt(p.v)], ['45-day target', fmt(row.exp45!, 0)]] },
          }))}
        />
      </div>
      {siblings.length > 0 && (
        <div>
          <div className="kpi-label" style={{ marginBottom: 6 }}>Other language versions</div>
          <table>
            <tbody>
              {siblings.map((s) => (
                <tr key={s.uid} style={{ cursor: 'pointer' }} onClick={() => onPick(s.uid)}>
                  <td>{s.language}</td>
                  <td className="n num">{fmt(s.dec27!)}</td>
                  <td className="n num"><span className="pc" style={{ background: div(s.pct).bg, color: div(s.pct).fg }}>{fmtPct(s.pct)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {cov && (cov.arts.length > 0 || cov.own.length > 0) && (
        <div>
          <div className="kpi-label" style={{ marginBottom: 4 }}>Content in {row.language}</div>
          {cov.ownLive && <div className="foot">Own-site post live {fmtDate(cov.ownLive)}</div>}
          <ul className="cov-links">
            {cov.arts.map((a, i) => (
              <li key={a.link + i}><span className="muted num">{fmtDate(a.date)}</span> <a className="ext" href={a.link} target="_blank" rel="noopener noreferrer">{a.outlet}</a></li>
            ))}
          </ul>
        </div>
      )}
      <div className="foot">
        {row.pairedWith && <div>Published together with <span className="mono">{row.pairedWith}</span></div>}
        {art.some((a) => a != null) && (
          <div className="num">
            Own site: {art[2] ?? 0} published / {art[0] ?? 0} planned · third party: {art[3] ?? 0} published / {art[1] ?? 0} planned
          </div>
        )}
        <div>AAP Test code <span className="mono">{row.code}</span></div>
      </div>
    </aside>
  );
}
