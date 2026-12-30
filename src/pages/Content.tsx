import { Fragment, useMemo, useState } from 'react';
import type { Blog, PromptRow, Snapshot } from '../lib/types';
import { deltaClass, fmt, fmtDelta, mean } from '../lib/metrics';
import { fmtDate, indexContent, languagesLeft } from '../lib/content';
import { Kpi } from '../components/Kpi';
import { ProgrammePanel } from '../components/ProgrammePanel';
import { PublishTimeline } from '../components/PublishTimeline';
import { SortTh } from '../components/SortTh';
import { Segmented } from '../components/Segmented';
import { useSort } from '../hooks/useSort';
import { useFilters } from '../state/filters';

const LANGS = ['English', 'Hindi', 'Punjabi'];
const SHORT: Record<string, string> = { English: 'EN', Hindi: 'HI', Punjabi: 'PA', Hinglish: 'HG' };

interface BlogRow {
  b: Blog;
  versions: PromptRow[];
  priority: string;
  ownLive: string | null;
  tp: Record<string, number>;
  tpTotal: number;
  left: string[];
  status: string;
  avg27: number;
  d16: number;
  first3p: string | null;
}

export function Content({ data, rows }: { data: Snapshot; rows: PromptRow[] }) {
  const c = data.content!;
  const ix = useMemo(() => indexContent(c), [c]);
  const { f, go } = useFilters();
  const scoredRows = useMemo(() => rows.filter((r) => r.dec27 != null), [rows]);
  const inSet = useMemo(() => new Set(rows.map((r) => r.id)), [rows]);

  // Blogs that cover at least one prompt version in the current selection
  const blogRows = useMemo<BlogRow[]>(() => {
    return c.blogs
      .filter((b) => b.prompts.some((p) => inSet.has(p)))
      .map((b) => {
        const versions = scoredRows.filter((r) => b.prompts.includes(r.id));
        const arts = ix.articlesByBlog.get(b.id) ?? [];
        const tp = Object.fromEntries(LANGS.map((l) => [l, arts.filter((a) => a.language === l).length]));
        const both = versions.filter((r) => r.nov25 != null);
        const dated = arts.map((a) => a.date).filter((d): d is string => !!d).sort();
        return {
          b,
          versions,
          priority: b.third?.priority || versions[0]?.priority || '',
          ownLive: b.own && (b.own.status ?? '').toLowerCase() === 'published' ? b.own.goLive ?? null : null,
          tp,
          tpTotal: arts.length,
          left: languagesLeft(b, ix),
          status: b.third?.status ?? '–',
          avg27: mean(versions.map((r) => r.dec27!)),
          d16: both.length ? mean(both.map((r) => r.dec27! - r.nov25!)) : NaN,
          first3p: dated[0] ?? null,
        };
      });
  }, [c, ix, inSet, scoredRows]);

  const blogIds = useMemo(() => new Set(blogRows.map((r) => r.b.id)), [blogRows]);
  const langFilter = f.language;
  const articles = useMemo(
    () => c.articles.filter((a) => blogIds.has(a.blog) && (!langFilter || a.language === langFilter)),
    [c, blogIds, langFilter],
  );
  const ownPosts = blogRows.reduce((s, r) => s + (r.ownLive ? (r.b.own?.languages ?? []).filter((l) => !langFilter || l === langFilter).length : 0), 0);
  const tpLeft = rows.filter((r) => (r.art3pPlanned ?? 0) > 0 && (r.art3pPub ?? 0) === 0).length;
  const pending = blogRows.filter((r) => r.status !== 'Published' || r.left.length > 0);

  // Timeline
  const start = '2026-11-25', end = '2026-12-29';
  const days = useMemo(() => {
    const m = new Map<string, { date: string; third: number; own: number }>();
    for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
      const d = new Date(t).toISOString().slice(0, 10);
      m.set(d, { date: d, third: 0, own: 0 });
    }
    for (const a of articles) if (a.date && m.has(a.date)) m.get(a.date)!.third++;
    for (const r of blogRows) if (r.ownLive && m.has(r.ownLive)) m.get(r.ownLive)!.own += (r.b.own?.languages ?? []).filter((l) => !langFilter || l === langFilter).length;
    return [...m.values()];
  }, [articles, blogRows, langFilter]);
  const byRun = useMemo(() => {
    const before16 = articles.filter((a) => a.date && a.date <= '2026-12-16').length;
    const win = articles.filter((a) => a.date && a.date > '2026-12-16' && a.date <= '2026-12-27').length;
    return { before16, win, after: articles.filter((a) => a.date && a.date > '2026-12-27').length };
  }, [articles]);


  // Blog table
  const [open, setOpen] = useState<string | null>(null);
  const bAcc = useMemo(
    () => ({
      id: (r: BlogRow) => r.b.id,
      title: (r: BlogRow) => r.b.title,
      n: (r: BlogRow) => r.versions.length,
      own: (r: BlogRow) => r.ownLive,
      English: (r: BlogRow) => r.tp.English,
      Hindi: (r: BlogRow) => r.tp.Hindi,
      Punjabi: (r: BlogRow) => r.tp.Punjabi,
      tp: (r: BlogRow) => r.tpTotal,
      left: (r: BlogRow) => r.left.length,
      status: (r: BlogRow) => r.status,
      avg27: (r: BlogRow) => r.avg27,
      d16: (r: BlogRow) => r.d16,
    }),
    [],
  );
  const bs = useSort(blogRows, bAcc, { k: 'tp', desc: true });
  const pAcc = useMemo(() => ({ id: (r: BlogRow) => r.b.id, title: (r: BlogRow) => r.b.title, status: (r: BlogRow) => r.status, left: (r: BlogRow) => r.left.length, go: (r: BlogRow) => r.b.third?.goLive ?? null, priority: (r: BlogRow) => ({ 'Very High': 0, High: 1, Medium: 2 } as Record<string, number>)[r.priority] ?? 9 }), []);
  const ps = useSort(pending, pAcc, { k: 'priority', desc: false });

  // Article list
  const [showAll, setShowAll] = useState(false);
  const titleOf = useMemo(() => Object.fromEntries(c.blogs.map((b) => [b.id, b.title])), [c]);
  const aAcc = useMemo(() => ({ date: (a: (typeof articles)[number]) => a.date, language: (a: (typeof articles)[number]) => a.language, outlet: (a: (typeof articles)[number]) => a.outlet, blog: (a: (typeof articles)[number]) => titleOf[a.blog] }), [titleOf]);
  const as = useSort(articles, aAcc, { k: 'date', desc: true });
  const [outletView, setOutletView] = useState<'list' | 'outlets'>('list');
  const outlets = useMemo(() => {
    const m = new Map<string, number>();
    articles.forEach((a) => m.set(a.outlet, (m.get(a.outlet) ?? 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [articles]);

  const ib = (k: string, l: string, num = true, text = false) => <SortTh k={k} label={l} sort={bs.sort} onSort={bs.toggle} num={num} text={text} />;

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>Content</span>
        <span className="chip">Tracker synced 30 Dec</span>
      </div>
      <header className="headline">
        <h1>{articles.length} third-party articles and {ownPosts} own-site posts are live; {tpLeft} language versions still need a third-party article</h1>
        <p>
          {blogRows.length} blogs · {byRun.before16} articles before the 16 Dec run · {byRun.win} between 16 and 27 Dec
        </p>
      </header>

      <ProgrammePanel data={data} rows={rows} compact />

      <section className="grid kpis" aria-label="Content figures">
        <Kpi label="Unique third-party articles" value={articles.length} context={`${new Set(articles.map((a) => a.outlet)).size} outlets · EN ${articles.filter((a) => a.language === 'English').length} · HI ${articles.filter((a) => a.language === 'Hindi').length} · PA ${articles.filter((a) => a.language === 'Punjabi').length}`} />
        <Kpi label="Own-site posts" value={ownPosts} context={`${blogRows.filter((r) => r.ownLive).length} blogs on aamaadmiparty.org`} />
        <button className="card kpi kpi-btn" onClick={() => go('explorer', { ...f, status: 'uncovered' }, { k: 'priority', desc: false })}>
          <div className="kpi-label">Third-party language versions left</div>
          <div className="kpi-value num">{tpLeft}</div>
          <div className="kpi-ctx">{pending.length} blogs not fully published →</div>
        </button>
        <Kpi label="Reddit and Quora posts" value={c.social.reddit + c.social.quora} context={`Reddit ${c.social.reddit} · Quora ${c.social.quora}`} />
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Publications per day vs scoring runs</h2>
        </div>
        <PublishTimeline days={days} start={start} end={end} />
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Blogs: coverage and scores</h2>
        </div>
        <div className="scroll">
          <table className="data blogs">
            <thead>
              <tr>
                {ib('id', 'Blog', false, true)}
                {ib('title', 'Working title', false, true)}
                {ib('n', 'Versions')}
                {ib('own', 'Own site live')}
                {ib('English', 'EN')}
                {ib('Hindi', 'HI')}
                {ib('Punjabi', 'PA')}
                {ib('tp', '3P total')}
                {ib('left', 'Left')}
                {ib('status', '3P status', false, true)}
                {ib('avg27', '27 Dec')}
                {ib('d16', 'Δ 25 Nov')}
              </tr>
            </thead>
            <tbody>
              {bs.sorted.map((r) => (
                <Fragment key={r.b.id}>
                  <tr aria-expanded={open === r.b.id} onClick={() => setOpen(open === r.b.id ? null : r.b.id)}>
                    <td className="mono faint">{r.b.id}</td>
                    <td className="prompt-cell"><div title={r.b.title}>{r.b.title}</div><small>{r.priority}</small></td>
                    <td className="n num">{r.versions.length}</td>
                    <td className="n num muted">{fmtDate(r.ownLive)}</td>
                    {LANGS.map((l) => <td key={l} className={`n num ${r.tp[l] ? '' : 'faint'}`}>{r.tp[l] || '–'}</td>)}
                    <td className="n num" style={{ fontWeight: 500 }}>{r.tpTotal}</td>
                    <td className={`n num ${r.left.length ? 'warn' : 'faint'}`}>{r.left.length ? r.left.map((l) => SHORT[l]).join(' ') : '–'}</td>
                    <td><span className={`status s-${r.status.replace(/\s+/g, '-').toLowerCase()}`}>{r.status}</span></td>
                    <td className="n num">{fmt(r.avg27)}</td>
                    <td className={`n num ${deltaClass(r.d16)}`}>{fmtDelta(r.d16)}</td>
                  </tr>
                  {open === r.b.id && (
                    <tr className="expand">
                      <td colSpan={12}>
                        <BlogDetail r={r} ix={ix} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Pipeline: blogs not fully published</h2>
        </div>
        {pending.length ? (
          <div className="scroll">
            <table className="data">
              <thead>
                <tr>
                  <SortTh k="priority" label="Priority" sort={ps.sort} onSort={ps.toggle} num={false} />
                  <SortTh k="id" label="Blog" sort={ps.sort} onSort={ps.toggle} num={false} text />
                  <SortTh k="title" label="Working title" sort={ps.sort} onSort={ps.toggle} num={false} text />
                  <SortTh k="status" label="Status" sort={ps.sort} onSort={ps.toggle} num={false} text />
                  <SortTh k="left" label="Languages left" sort={ps.sort} onSort={ps.toggle} />
                  <SortTh k="go" label="Planned go-live" sort={ps.sort} onSort={ps.toggle} />
                  <th>Latest note</th>
                </tr>
              </thead>
              <tbody>
                {ps.sorted.map((r) => (
                  <tr key={r.b.id}>
                    <td className="muted">{r.priority}</td>
                    <td className="mono faint">{r.b.id}</td>
                    <td className="prompt-cell"><div title={r.b.title}>{r.b.title}</div></td>
                    <td><span className={`status s-${r.status.replace(/\s+/g, '-').toLowerCase()}`}>{r.status}</span></td>
                    <td className="n num">{r.left.map((l) => SHORT[l]).join(' ') || '–'}</td>
                    <td className="n num muted">{fmtDate(r.b.third?.goLive)}</td>
                    <td className="muted" style={{ maxWidth: 260 }}>{r.b.third?.followUp || '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">Every blog in this view is fully published.</p>}
      </section>

      <section className="card">
        <div className="card-h">
          <h2>Third-party articles</h2>
          <Segmented label="View" value={outletView} onChange={setOutletView} options={[{ id: 'list', label: 'Articles' }, { id: 'outlets', label: 'By outlet' }]} />
        </div>
        {outletView === 'list' ? (
          <>
            <div className="scroll">
              <table className="data">
                <thead>
                  <tr>
                    <SortTh k="date" label="Published" sort={as.sort} onSort={as.toggle} num={false} />
                    <SortTh k="language" label="Language" sort={as.sort} onSort={as.toggle} num={false} text />
                    <SortTh k="outlet" label="Outlet" sort={as.sort} onSort={as.toggle} num={false} text />
                    <SortTh k="blog" label="Blog" sort={as.sort} onSort={as.toggle} num={false} text />
                    <th>Link</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAll ? as.sorted : as.sorted.slice(0, 15)).map((a, i) => (
                    <tr key={a.link + i}>
                      <td className="num muted" style={{ whiteSpace: 'nowrap' }}>{fmtDate(a.date)}</td>
                      <td>{a.language}</td>
                      <td>{a.outlet}</td>
                      <td className="prompt-cell"><div>{titleOf[a.blog]}</div></td>
                      <td><a className="ext" href={a.link} target="_blank" rel="noopener noreferrer">Open ↗</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {articles.length > 15 && <div className="more"><button className="linkbtn" onClick={() => setShowAll(!showAll)}>{showAll ? 'Show latest 15' : `Show all ${articles.length}`}</button></div>}
          </>
        ) : (
          <div className="outlets">
            {outlets.map(([o, n]) => (
              <div key={o} className="hbar">
                <span className="lbl">{o}</span>
                <span className="track"><span className="fill" style={{ width: `${(n / outlets[0][1]) * 100}%` }} /></span>
                <span className="v num">{n}</span>
                <span />
              </div>
            ))}
          </div>
        )}
      </section>

      <details className="card social">
        <summary><h2 style={{ display: 'inline' }}>Reddit and Quora posts ({c.social.links.length} links)</h2></summary>
        <ul>
          {c.social.links.map((s, i) => (
            <li key={s.link + i}><span className="muted">{s.platform}</span> <a className="ext" href={s.link} target="_blank" rel="noopener noreferrer">{s.link}</a></li>
          ))}
        </ul>
      </details>

    </>
  );
}

function BlogDetail({ r, ix }: { r: BlogRow; ix: ReturnType<typeof indexContent> }) {
  const arts = (ix.articlesByBlog.get(r.b.id) ?? []).slice().sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  return (
    <div className="blog-detail">
      <div>
        <div className="kpi-label">Prompt versions</div>
        <ul>
          {r.versions.map((v) => (
            <li key={v.id + v.category}><span className="mono faint">{v.id}</span> {SHORT[v.language]} · {fmt(v.dec27!)} <span className={deltaClass((v.dec27 ?? 0) - (v.nov25 ?? v.dec27 ?? 0))}>{v.nov25 != null ? fmtDelta(v.dec27! - v.nov25) : ''}</span> <span className="muted">{v.prompt}</span></li>
          ))}
        </ul>
      </div>
      <div>
        <div className="kpi-label">Own-site posts {r.ownLive ? `(live ${fmtDate(r.ownLive)})` : ''}</div>
        <ul>{(r.b.own?.links ?? []).map((l) => <li key={l}><a className="ext" href={l} target="_blank" rel="noopener noreferrer">{decodeURIComponent(l).replace(/^https?:\/\/(www\.)?/, '').slice(0, 70)}</a></li>)}</ul>
        <div className="kpi-label" style={{ marginTop: 8 }}>Third-party articles ({arts.length})</div>
        <ul>{arts.map((a, i) => <li key={a.link + i}><span className="muted num">{fmtDate(a.date)} · {SHORT[a.language]}</span> <a className="ext" href={a.link} target="_blank" rel="noopener noreferrer">{a.outlet}</a></li>)}</ul>
      </div>
    </div>
  );
}
