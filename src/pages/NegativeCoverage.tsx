import { useEffect, useMemo, useState } from 'react';
import type { NegArticle, PromptRow, Snapshot } from '../lib/types';
import { bySegment, deltaClass, fmt, fmtDelta, fmtPct } from '../lib/metrics';
import { fmtDate } from '../lib/content';
import { Kpi } from '../components/Kpi';
import { Segmented } from '../components/Segmented';
import { SortTh } from '../components/SortTh';
import { useSort } from '../hooks/useSort';
import { useFilters } from '../state/filters';
import { useTooltip } from '../components/Tooltip';
import { useWidth } from '../hooks/useWidth';

// Party colours: fixed by entity, never by rank (categorical slots validated for the dark surface).
const PARTY_COLOR: Record<string, string> = { Congress: '#2bb3a0', BJP: '#e5822f', 'BJP / SAD': '#c9a227', SAD: '#b58cf5', 'BJP / Congress': '#8a96a8' };
const PARTIES = ['Congress', 'BJP', 'BJP / SAD', 'SAD', 'BJP / Congress'];
// Which prompt category each coverage topic speaks to.
const THEME_TO_CATEGORY: Record<string, string> = {
  Drugs: 'Drugs', 'Law and order': 'Law and Order', 'Power cuts': 'Power and Electricity', Women: 'Women voters',
  'Finances and debt': 'Financial Well-being', 'Civic polls and elections': 'Government Rating',
};

export function NegativeCoverage({ data, rows }: { data: Snapshot; rows: PromptRow[] }) {
  const neg = data.negative!;
  const S = neg.summary;
  const { f, go } = useFilters();
  const setTip = useTooltip();
  const [party, setParty] = useState<string>('all');
  const [theme, setTheme] = useState<string>('');
  const [zoom, setZoom] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (zoom == null) return;
      if (e.key === 'Escape') setZoom(null);
      if (e.key === 'ArrowRight') setZoom((z) => (z! + 1) % neg.gallery.length);
      if (e.key === 'ArrowLeft') setZoom((z) => (z! - 1 + neg.gallery.length) % neg.gallery.length);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [zoom, neg.gallery.length]);

  const q = f.q.trim().toLowerCase();
  const list = useMemo(
    () => neg.articles.filter((a) =>
      (party === 'all' || a.party === party) &&
      (!theme || a.themes.includes(theme)) &&
      (!q || `${a.title} ${a.outlet} ${a.why}`.toLowerCase().includes(q))),
    [neg.articles, party, theme, q],
  );
  const avgTone = list.length ? list.reduce((s, a) => s + a.tone, 0) / list.length : NaN;

  // Weekly counts by party
  const weeks = useMemo(() => {
    const start = Date.parse('2026-11-29');
    const out: { label: string; from: string; counts: Record<string, number> }[] = [];
    for (let i = 0; i < 5; i++) {
      const from = new Date(start + i * 7 * 86400000).toISOString().slice(0, 10);
      out.push({ label: fmtDate(from), from, counts: Object.fromEntries(PARTIES.map((p) => [p, 0])) });
    }
    for (const a of list) {
      const i = Math.min(4, Math.floor((Date.parse(a.date) - start) / (7 * 86400000)));
      if (i >= 0) out[i].counts[a.party] = (out[i].counts[a.party] ?? 0) + 1;
    }
    return out;
  }, [list]);

  const themeStats = useMemo(() => {
    const cats = bySegment(rows, (r) => r.category);
    return neg.themes
      .map((t) => {
        const arts = list.filter((a) => a.themes.includes(t));
        const cat = THEME_TO_CATEGORY[t];
        const seg = cat ? cats.find((c) => c.name === cat) : undefined;
        return { theme: t, n: arts.length, cat, seg };
      })
      .sort((a, b) => b.n - a.n);
  }, [neg.themes, list, rows]);
  const maxTheme = Math.max(1, ...themeStats.map((t) => t.n));

  const outlets = useMemo(() => {
    const m = new Map<string, number>();
    list.forEach((a) => m.set(a.outlet, (m.get(a.outlet) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10);
  }, [list]);

  const acc = useMemo(() => ({
    date: (a: NegArticle) => a.date, title: (a: NegArticle) => a.title, outlet: (a: NegArticle) => a.outlet,
    party: (a: NegArticle) => a.party, type: (a: NegArticle) => a.type, tone: (a: NegArticle) => a.tone,
  }), []);
  const sorted = useSort(list, acc, { k: 'date', desc: true });
  const shown = showAll ? sorted.sorted : sorted.sorted.slice(0, 20);
  const th = (k: string, l: string, num = false, text = true) => <SortTh k={k} label={l} sort={sorted.sort} onSort={sorted.toggle} num={num} text={text} />;
  const topCombo = S.byCombo[0];

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Negative coverage</span>
        <span className="chip">Media audit, {S.period}</span>
      </div>
      <header className="headline">
        <h1>{fmtPct(S.negative / S.scored)} of AAP news coverage in the last 30 days was negative; {S.favouringRivals} articles also favoured a rival, {topCombo[0]} most often</h1>
        <p>
          Of {S.scored} articles scored for tone toward AAP, {S.negative} were negative. {S.favouringRivals} of those ({fmtPct(S.favouringRivals / S.negative)}) portrayed another party favourably.
          This is the coverage AI answers can draw on, so it is the counter-narrative our content competes with.
        </p>
      </header>

      <section className="grid kpis" aria-label="Coverage figures">
        <Kpi label="Articles scored for AAP tone" value={S.scored} context={S.period} />
        <Kpi label="Negative toward AAP" value={fmtPct(S.negative / S.scored)} context={`${S.negative} of ${S.scored} articles`} />
        <Kpi label="Negative and favouring a rival" value={S.favouringRivals} context={`${fmtPct(S.favouringRivals / S.scored)} of all coverage · ${fmtPct(S.favouringRivals / S.negative)} of negative`} />
        <Kpi label="Average AAP tone, these articles" value={fmt(avgTone, 0)} unit="/ 100" context={`Below 50 = negative · ${list.length} articles in view`} />
      </section>

      <section className="card">
        <div className="card-h"><h2>From all coverage to rival-favouring attacks</h2><span className="note">Share of the {S.scored} scored articles</span></div>
        <div className="neg-funnel">
          {[
            { l: 'Scored', n: S.scored, c: 'var(--surface-2)' },
            { l: 'Negative toward AAP', n: S.negative, c: '#a8574f' },
            { l: 'Negative and favouring a rival', n: S.favouringRivals, c: 'var(--danger)' },
          ].map((s) => (
            <div key={s.l} className="neg-row">
              <span className="lbl">{s.l}</span>
              <span className="track"><span className="fill" style={{ width: `${(s.n / S.scored) * 100}%`, background: s.c, borderRadius: 3 }} /></span>
              <span className="v num">{s.n}</span>
              <span className="d num muted">{fmtPct(s.n / S.scored)}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="grid row-2b">
        <div className="card">
          <div className="card-h"><h2>Who the coverage favoured</h2><span className="note">{S.favouringRivals} distinct articles</span></div>
          <div className="hbars">
            {S.byCombo.map(([p, n]) => (
              <button key={p} className={`hbar click plain-row ${party === p ? 'sel' : ''}`} onClick={() => setParty(party === p ? 'all' : p)}>
                <span className="lbl"><i className="dot" style={{ background: PARTY_COLOR[p] }} />{p}</span>
                <span className="track"><span className="fill" style={{ width: `${(n / S.byCombo[0][1]) * 100}%`, background: PARTY_COLOR[p] }} /></span>
                <span className="v num">{n}</span>
                <span className="d num muted">{fmtPct(n / S.favouringRivals)}</span>
              </button>
            ))}
          </div>
          <p className="foot">
            Counting joint coverage for each party: BJP appears in {S.byPartyIncl[0][1]} articles, Congress in {S.byPartyIncl[1][1]}, SAD in {S.byPartyIncl[2][1]}.
            Click a party to filter the rest of the page.
          </p>
        </div>
        <div className="card">
          <div className="card-h"><h2>What kind of article</h2><span className="note">Most are opposition statements, reported</span></div>
          <div className="hbars">
            {S.byType.map(([t, n]) => (
              <div key={t} className="hbar">
                <span className="lbl">{t}</span>
                <span className="track"><span className="fill" style={{ width: `${(n / S.byType[0][1]) * 100}%`, background: '#a8574f' }} /></span>
                <span className="v num">{n}</span>
                <span className="d num muted">{fmtPct(n / S.favouringRivals)}</span>
              </div>
            ))}
          </div>
          <p className="foot">{fmtPct((S.byType[0][1] + S.byType[1][1]) / S.favouringRivals)} are statements by opposition leaders carried as news, not the outlet's own reporting or analysis.</p>
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Articles per week, by party favoured</h2>
          <span className="note">The week of 20 Dec includes the 26 Dec civic poll results; the last bar covers only 27–28 Dec</span>
        </div>
        <WeekBars weeks={weeks} setTip={setTip} />
        <div className="legend">{PARTIES.filter((p) => p !== 'BJP / Congress').map((p) => <span key={p}><i className="swatch" style={{ background: PARTY_COLOR[p], width: 10, height: 10, borderRadius: 2 }} />{p}</span>)}</div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Topics of the negative coverage, and how our prompts on that topic are doing</h2>
          <span className="note">Click a topic to filter the articles</span>
        </div>
        <table className="data">
          <thead><tr><th>Topic</th><th>Articles</th><th className="n">Count</th><th>Related prompt category</th><th className="n">27 Dec score</th><th className="n">% of target</th><th className="n">Δ since 16 Dec</th></tr></thead>
          <tbody>
            {themeStats.map((t) => (
              <tr key={t.theme} className={theme === t.theme ? 'sel' : ''} onClick={() => setTheme(theme === t.theme ? '' : t.theme)} style={{ cursor: 'pointer' }}>
                <td className="name">{t.theme}</td>
                <td style={{ minWidth: 140 }}><span className="inline-bar"><span style={{ width: `${(t.n / maxTheme) * 100}px`, background: '#a8574f' }} /></span></td>
                <td className="n num">{t.n}</td>
                <td>{t.cat ? <button className="linkbtn" onClick={(e) => { e.stopPropagation(); go('explorer', { ...f, category: t.cat! }, { k: 'pct', desc: false }); }}>{t.cat} →</button> : <span className="faint">–</span>}</td>
                <td className="n num">{t.seg ? fmt(t.seg.avg27) : '–'}</td>
                <td className="n num">{t.seg ? fmtPct(t.seg.pct) : '–'}</td>
                <td className={`n num ${t.seg ? deltaClass(t.seg.change16) : ''}`}>{t.seg ? fmtDelta(t.seg.change16) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="foot">Topics are tagged by keywords in each article's summary and rationale; an article can have more than one. "Civic polls and elections" is compared with the Government Rating prompts.</p>
      </section>

      <section className="grid row-2b">
        <div className="card">
          <div className="card-h"><h2>Outlets carrying the most</h2><span className="note">Top 10 in view</span></div>
          <div className="hbars">
            {outlets.map(([o, n]) => (
              <div key={o} className="hbar">
                <span className="lbl">{o}</span>
                <span className="track"><span className="fill" style={{ width: `${(n / outlets[0][1]) * 100}%`, background: '#a8574f' }} /></span>
                <span className="v num">{n}</span><span />
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-h"><h2>How to read these figures</h2></div>
          <ul className="foot notes">{S.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          <p className="foot">Source: {S.source}.</p>
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Examples</h2>
          <span className="note">{neg.gallery.length} headline screenshots · click to enlarge, arrow keys to move</span>
        </div>
        <div className="neg-gallery">
          {neg.gallery.map((g, i) => (
            <figure key={g.file}>
              <button className="shot" onClick={() => setZoom(i)}><img src={g.file} alt={`${g.outlet}: ${g.headline}`} loading="lazy" /></button>
              <figcaption><b>{g.outlet}</b>{g.date ? ` · ${fmtDate(g.date)}` : ''}<br />{g.headline}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>All {list.length} articles{party !== 'all' || theme ? ' (filtered)' : ''}</h2>
          <div className="toolbar">
            <Segmented label="Party" value={party} onChange={setParty} options={[{ id: 'all', label: 'All' }, ...PARTIES.slice(0, 4).map((p) => ({ id: p, label: p }))]} />
            {theme && <button className="chip-x" onClick={() => setTheme('')}>{theme} ×</button>}
          </div>
        </div>
        <div className="scroll">
          <table className="data">
            <thead>
              <tr>{th('date', 'Date', false, false)}{th('title', 'Article')}{th('outlet', 'Outlet')}{th('party', 'Favours')}{th('type', 'Type')}{th('tone', 'AAP tone', true, false)}<th>Why it counts as negative</th></tr>
            </thead>
            <tbody>
              {shown.map((a, i) => (
                <tr key={a.title + i}>
                  <td className="num muted" style={{ whiteSpace: 'nowrap' }}>{fmtDate(a.date)}</td>
                  <td className="prompt-cell">{a.link ? <a className="ext" href={a.link} target="_blank" rel="noopener noreferrer">{a.title}</a> : a.title}</td>
                  <td className="muted">{a.outlet}</td>
                  <td style={{ whiteSpace: 'nowrap' }}><i className="dot" style={{ background: PARTY_COLOR[a.party] }} />{a.party}</td>
                  <td className="muted">{a.type}</td>
                  <td className="n num down">{a.tone}</td>
                  <td className="muted" style={{ maxWidth: 340, fontSize: 12 }}>{a.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length > 20 && <div className="more"><button className="linkbtn" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show latest 20' : `Show all ${list.length}`}</button></div>}
        <p className="foot">The search box at the top also searches these articles.</p>
      </section>

      {zoom != null && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot" onClick={() => setZoom(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={neg.gallery[zoom].file} alt={neg.gallery[zoom].headline} />
            <figcaption>
              <span>{neg.gallery[zoom].outlet}{neg.gallery[zoom].date ? ` · ${fmtDate(neg.gallery[zoom].date)}` : ''} · {neg.gallery[zoom].headline}</span>
              <span>
                <button className="close" onClick={() => setZoom((zoom - 1 + neg.gallery.length) % neg.gallery.length)} aria-label="Previous">‹</button>
                <button className="close" onClick={() => setZoom((zoom + 1) % neg.gallery.length)} aria-label="Next">›</button>
                <button className="close" onClick={() => setZoom(null)} aria-label="Close">×</button>
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}

function WeekBars({ weeks, setTip }: { weeks: { label: string; counts: Record<string, number> }[]; setTip: ReturnType<typeof useTooltip> }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = 200, P = { t: 12, b: 26, l: 30, r: 8 };
  const max = Math.max(4, ...weeks.map((wk) => Object.values(wk.counts).reduce((a, b) => a + b, 0)));
  const top = Math.ceil(max / 10) * 10;
  const gw = (w - P.l - P.r) / weeks.length;
  const bw = Math.min(70, gw * 0.55);
  const y = (v: number) => P.t + (1 - v / top) * (H - P.t - P.b);
  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={H} role="img" aria-label="Negative articles per week by party favoured">
        {[0, top / 2, top].map((v) => <g key={v}><line className="gridline" x1={P.l} x2={w - P.r} y1={y(v)} y2={y(v)} /><text x={P.l - 6} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {weeks.map((wk, i) => {
          let acc = 0;
          const x = P.l + i * gw + (gw - bw) / 2;
          const total = Object.values(wk.counts).reduce((a, b) => a + b, 0);
          return (
            <g key={wk.label} onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: `Week of ${wk.label}`, rows: [...PARTIES.filter((p) => wk.counts[p]).map((p) => [p, String(wk.counts[p])] as [string, string]), ['Total', String(total)]] })} onMouseLeave={() => setTip(null)}>
              <rect x={x - 6} y={P.t} width={bw + 12} height={H - P.t - P.b} fill="transparent" />
              {PARTIES.map((p) => {
                const n = wk.counts[p] ?? 0;
                if (!n) return null;
                const y0 = y(acc), y1 = y(acc + n);
                acc += n;
                return <rect key={p} x={x} y={y1 + 1} width={bw} height={Math.max(0, y0 - y1 - 2)} fill={PARTY_COLOR[p]} rx={2} />;
              })}
              <text x={x + bw / 2} y={y(total) - 6} textAnchor="middle" style={{ fill: 'var(--text-1)', fontWeight: 500 }}>{total}</text>
              <text x={x + bw / 2} y={H - 8} textAnchor="middle">{wk.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
