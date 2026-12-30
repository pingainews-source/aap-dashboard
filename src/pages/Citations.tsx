import { useEffect, useMemo, useState } from 'react';
import type { CitationItem, PromptRow, Snapshot } from '../lib/types';
import { deltaClass, fmt, fmtDelta, fmtPct } from '../lib/metrics';
import { fmtDate, indexContent } from '../lib/content';
import { Sparkline } from '../components/Sparkline';
import { Segmented } from '../components/Segmented';
import { useFilters } from '../state/filters';
import { explain } from '../lib/explain';

const SHORT: Record<string, string> = { English: 'EN', Hindi: 'HI', Hinglish: 'HG', Punjabi: 'PA' };
const LANG_ORDER: Record<string, number> = { English: 0, Hindi: 1, Hinglish: 2, Punjabi: 3 };

interface Version { row: PromptRow; item: CitationItem; gain: number }
interface Family { key: string; blog: string; title: string; category: string; priority: string; versions: Version[]; gain: number; relaxed: boolean }

export function Citations({ data, rows }: { data: Snapshot; rows: PromptRow[] }) {
  const cit = data.citations!;
  const { go, f } = useFilters();
  const ix = useMemo(() => (data.content ? indexContent(data.content) : null), [data.content]);
  const blogTitle = useMemo(() => Object.fromEntries((data.content?.blogs ?? []).map((b) => [b.id, b.title])), [data.content]);
  const allowed = useMemo(() => new Set(rows.map((r) => r.id)), [rows]);
  const byId = useMemo(() => {
    const m = new Map<string, PromptRow>();
    for (const r of data.prompts) if (!m.has(r.id)) m.set(r.id, r);
    return m;
  }, [data.prompts]);
  const [sort, setSort] = useState<'gain' | 'priority' | 'cited'>('gain');
  const [zoom, setZoom] = useState<{ src: string; caption: string } | null>(null);

  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && setZoom(null);
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);

  // Group cited versions into prompt families (same blog + category), then by category.
  const byCategory = useMemo(() => {
    const fams = new Map<string, Family>();
    for (const item of cit.items) {
      const row = byId.get(item.q);
      if (!row || !allowed.has(item.q)) continue;
      const key = `${row.category}|${item.blog}`;
      if (!fams.has(key)) fams.set(key, { key, blog: item.blog, title: blogTitle[item.blog] ?? item.blog, category: row.category, priority: row.priority, versions: [], gain: 0, relaxed: false });
      const fam = fams.get(key)!;
      fam.versions.push({ row, item, gain: row.dec27! - row.nov25! });
      if (item.rule === 'relaxed') fam.relaxed = true;
    }
    const PRI: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2 };
    const list = [...fams.values()].map((fm) => ({
      ...fm,
      versions: fm.versions.sort((a, b) => (LANG_ORDER[a.row.language] ?? 9) - (LANG_ORDER[b.row.language] ?? 9)),
      gain: Math.max(...fm.versions.map((v) => v.gain)),
    }));
    const first = (fm: Family) => fm.versions.map((v) => v.item.dates[0]).sort()[0];
    const cats = new Map<string, Family[]>();
    for (const fm of list) {
      if (!cats.has(fm.category)) cats.set(fm.category, []);
      cats.get(fm.category)!.push(fm);
    }
    for (const l of cats.values())
      l.sort((a, b) =>
        sort === 'gain' ? b.gain - a.gain :
        sort === 'priority' ? (PRI[a.priority] ?? 9) - (PRI[b.priority] ?? 9) || b.gain - a.gain :
        first(a).localeCompare(first(b)) || b.gain - a.gain,
      );
    return [...cats.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [cit, byId, allowed, blogTitle, sort]);

  const nVersions = byCategory.reduce((s, [, fams]) => s + fams.reduce((t, fm) => t + fm.versions.filter((v) => v.item.rule === 'consistent').length, 0), 0);
  const nRelaxed = byCategory.reduce((s, [, fams]) => s + fams.reduce((t, fm) => t + fm.versions.filter((v) => v.item.rule === 'relaxed').length, 0), 0);
  const nShots = byCategory.reduce((s, [, fams]) => s + fams.reduce((t, fm) => t + fm.versions.reduce((u, v) => u + v.item.shots.length, 0), 0), 0);
  const relaxedCats = byCategory.filter(([, fams]) => fams.every((fm) => fm.relaxed)).map(([c]) => c);

  return (
    <>
      <div className="crumbs">
        <span>AI visibility</span><span>/</span><span>AI citations</span>
        <span className="chip">ChatGPT screenshots, 6–28 Dec</span>
      </div>
      <header className="headline">
        <h1>{nVersions} prompt versions grew in every run, and ChatGPT cites our content in its answers to them</h1>
        <p>
          Each card links a prompt's score trend (25 Nov → 16 Dec → 27 Dec) to screenshots of ChatGPT answers where a published article is cited, outlined in red.
          {' '}{byCategory.length} categories, {nShots} screenshots.{nRelaxed ? ` ${nRelaxed} category with no steady riser shows its best available example instead.` : ''} Click a screenshot to enlarge it.
        </p>
      </header>

      <HowItWorks families={byCategory.flatMap(([, fams]) => fams)} content={data.content} captures={cit.captureDates.length} />

      <div className="toolbar cat-nav">
        {byCategory.map(([c, fams]) => (
          <a key={c} href={`#citations`} onClick={(e) => { e.preventDefault(); document.getElementById(`cat-${c.replace(/\W+/g, '-')}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="chip-x">
            {c} <span className="faint num">{fams.reduce((t, fm) => t + fm.versions.length, 0)}</span>
          </a>
        ))}
        <span className="count"><Segmented label="Sort prompts" value={sort} onChange={setSort} options={[{ id: 'gain', label: 'Biggest gain' }, { id: 'priority', label: 'Priority' }, { id: 'cited', label: 'First cited' }]} /></span>
      </div>

      {!byCategory.length && <div className="card empty"><p>No cited prompt versions match these filters.</p></div>}

      {byCategory.map(([cat, fams]) => (
        <section key={cat} id={`cat-${cat.replace(/\W+/g, '-')}`} className="cit-cat">
          <h2 className="cit-cat-h">{cat}{relaxedCats.includes(cat) && <span className="status s-sent-to-client" title="No prompt version in this category grew in every run">best available example</span>}</h2>
          {fams.map((fm) => (
            <article key={fm.key} className="card cit-card">
              <div className="card-h">
                <div>
                  <h3 className="cit-title">{fm.title}</h3>
                  <div className="tags"><span className="mono">{fm.blog}</span><span>{fm.priority} priority</span><span>{fm.versions.length} language version{fm.versions.length > 1 ? 's' : ''} cited</span></div>
                </div>
                <button className="linkbtn" onClick={() => go('explorer', { ...f, category: fm.category, q: '' }, { k: 'pct', desc: false })}>Open in explorer →</button>
              </div>
              {fm.relaxed && (
                <p className="foot warn-note">No prompt in {fm.category} rose in all three runs; this is the version with the largest overall gain since 25 Nov that has a citation screenshot.</p>
              )}
              {fm.versions.map(({ row, item }) => {
                const arts = ix ? ix.articles(row) : [];
                return (
                  <div key={row.id} className="cit-version">
                    <div className="cit-meta">
                      <div className="cit-prompt">
                        <span className="mono faint">{row.id}</span> <span className="lang">{SHORT[row.language]}</span>
                        <div className="cit-q">{row.prompt}</div>
                      </div>
                      <div className="cit-scores">
                        <Sparkline values={[row.nov25, row.dec16, row.dec27]} target={row.exp45} width={90} height={30} />
                        <div className="num">
                          <span className="faint">{fmt(row.nov25!)} → {fmt(row.dec16!)} →</span> <b>{fmt(row.dec27!)}</b>
                          <div><span className={deltaClass(row.dec27! - row.nov25!)}>{fmtDelta(row.dec27! - row.nov25!)}</span> <span className="faint">since 25 Nov · {fmtPct(row.dec27! / row.exp45!)} of target · ChatGPT {row.platforms.chatgpt == null ? '–' : fmt(row.platforms.chatgpt)}</span></div>
                        </div>
                      </div>
                      <div className="cit-timeline" aria-label="Dates ChatGPT cited our content">
                        {cit.captureDates.map((d) => (
                          <span key={d} className={item.dates.includes(d) ? 'on' : ''} title={item.dates.includes(d) ? `Cited in the ${fmtDate(d)} screenshot set` : `No screenshot on ${fmtDate(d)}`}>
                            <i />{fmtDate(d)}
                          </span>
                        ))}
                      </div>
                      <WhyBox row={row} item={item} content={data.content} captures={cit.captureDates.length} articlesInLang={arts.length} />
                    </div>
                    <div className="cit-shots">
                      {item.shots.map((s) => (
                        <figure key={s.file}>
                          <button className="shot" onClick={() => setZoom({ src: s.file, caption: `${row.id} · ${row.language} · ${fmtDate(s.date)} · cited: ${s.outlets.join(', ')}` })}>
                            <img src={s.file} alt={`ChatGPT answer to ${row.id} on ${fmtDate(s.date)} citing ${s.outlets.join(', ')}`} loading="lazy" />
                          </button>
                          <figcaption className="num">{fmtDate(s.date)} · {s.outlets.join(', ')}</figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                );
              })}
            </article>
          ))}
        </section>
      ))}

      <footer className="foot">
        Selection: prompt versions whose overall score rose from 25 Nov to 16 Dec and again to 27 Dec, and that appear in at least one citation screenshot. Each card shows the earliest screenshot from 6 or 9 Dec where one exists, plus the most recent one.
        {' '}Source: {cit.source}.
      </footer>

      {zoom && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="Screenshot" onClick={() => setZoom(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={zoom.src} alt={zoom.caption} />
            <figcaption>{zoom.caption} <button className="close" onClick={() => setZoom(null)} aria-label="Close">×</button></figcaption>
          </figure>
        </div>
      )}
    </>
  );
}

function WhyBox({ row, item, content, captures, articlesInLang }: { row: PromptRow; item: CitationItem; content: Snapshot['content']; captures: number; articlesInLang: number }) {
  const e = explain(row, item, content, captures);
  return (
    <div className="why">
      <div className="why-h">Why it improved</div>
      <p className="why-sum">{e.summary}</p>
      <ol className="why-steps">
        <li>
          <b>Content went live.</b>{' '}
          {e.sources.map((s, i) => (
            <span key={s.outlet + i}>
              {i > 0 && '; '}
              {s.link ? <a className="ext" href={s.link} target="_blank" rel="noopener noreferrer">{s.outlet}</a> : s.outlet}
              {s.tracked ? ` (${s.language ?? ''}${s.date ? `, ${fmtDate(s.date)}` : ''})` : ' (not listed in the content tracker)'}
            </span>
          ))}.
          {articlesInLang > 0 && ` ${articlesInLang} third-party article${articlesInLang > 1 ? 's' : ''} in ${row.language} in total.`}
          {e.crossLanguage && ` No ${row.language} article is cited; ChatGPT draws on the ${e.crossLanguage} piece for this ${row.language} question.`}
        </li>
        <li>
          <b>ChatGPT picked it up.</b> First seen in the {fmtDate(e.firstCited)} screenshots
          {e.lag != null && e.lag >= 0 ? `, ${e.lag === 0 ? 'the same day it went live' : `${e.lag} day${e.lag > 1 ? 's' : ''} after it went live`}` : ''}; cited on {e.citedDays} of {captures} capture days, most recently {fmtDate(e.lastCited)}.
        </li>
        <li>
          <b>The score followed.</b> {fmt(row.nov25!)} on 25 Nov → {fmt(row.dec16!)} on 16 Dec (<span className={deltaClass(e.d1)}>{fmtDelta(e.d1)}</span>) → {fmt(row.dec27!)} on 27 Dec (<span className={deltaClass(e.d2)}>{fmtDelta(e.d2)}</span>)
          {row.platforms.chatgpt != null && `; ChatGPT alone scores it ${fmt(row.platforms.chatgpt)}`}.
        </li>
      </ol>
    </div>
  );
}

function HowItWorks({ families, content, captures }: { families: Family[]; content: Snapshot['content']; captures: number }) {
  const vs = families.flatMap((f) => f.versions);
  if (!vs.length) return null;
  const ex = vs.map((v) => explain(v.row, v.item, content, captures));
  const lags = ex.map((e) => e.lag).filter((l): l is number => l != null && l >= 0).sort((a, b) => a - b);
  const median = lags.length ? lags[Math.floor(lags.length / 2)] : null;
  const ownShare = ex.filter((e) => e.sources.some((s) => s.own)).length / ex.length;
  const d1 = vs.reduce((s, v) => s + (v.row.dec16! - v.row.nov25!), 0) / vs.length;
  const d2 = vs.reduce((s, v) => s + (v.row.dec27! - v.row.dec16!), 0) / vs.length;
  const cross = ex.filter((e) => e.crossLanguage).length;
  return (
    <section className="card how">
      <h2>How the scores improved</h2>
      <div className="how-steps">
        <div><span className="num step">1</span><b>We published</b><p>Before 25 Nov none of this content existed. From 1 Dec, own-site posts and third-party articles went live for each topic, in English, Hindi and Punjabi.</p></div>
        <div><span className="num step">2</span><b>ChatGPT started citing it</b><p>{median != null ? `Typically ${median} days after an article went live, ChatGPT began listing it as a source for these questions. ` : ''}{Math.round(ownShare * 100)}% of these answers cite our own aamaadmiparty.org posts{cross ? `; ${cross} cite an article written in a different language from the question` : ''}.</p></div>
        <div><span className="num step">3</span><b>Answers shifted, scores rose</b><p>When a placed article is a source, the answer reflects its facts and framing. Across these {vs.length} versions the score rose {d1.toFixed(1)} points on average from 25 Nov to 16 Dec, and another {d2.toFixed(1)} by 27 Dec.</p></div>
      </div>
      <p className="foot">The screenshots show the cited source; the score measures how favourable the full answer is. Citation and score rising together is strong evidence that the content is shaping answers, though other news over the same weeks also plays a part.</p>
    </section>
  );
}
