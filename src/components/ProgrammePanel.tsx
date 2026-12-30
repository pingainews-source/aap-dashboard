import { useMemo } from 'react';
import type { PromptRow, Snapshot } from '../lib/types';
import { benchCount, programmeCoverage, type Coverage } from '../lib/metrics';
import { applyFilters, useFilters } from '../state/filters';

function Bar({ c, label }: { c: Coverage; label: string }) {
  const pct = (n: number) => (c.planned ? (n / c.planned) * 100 : 0);
  return (
    <div className="pp-cov">
      <div className="pp-cov-h"><b>{label}</b><span className="faint num">{c.planned} questions planned · {c.vPub} of {c.vPlanned} language versions published</span></div>
      <div className="pp-bar" role="img" aria-label={`${label}: ${c.allPub} of ${c.planned} fully published, ${c.anyPub} with at least one`}>
        <span className="all" style={{ width: `${pct(c.allPub)}%` }} />
        <span className="any" style={{ width: `${pct(c.anyPub - c.allPub)}%` }} />
      </div>
      <div className="pp-legend num">
        <span><i className="all" />All planned languages published <b>{c.allPub}</b></span>
        <span><i className="any" />Some languages published <b>{c.anyPub - c.allPub}</b></span>
        <span><i className="none" />Nothing yet <b>{c.planned - c.anyPub}</b></span>
      </div>
    </div>
  );
}

/** Programme funnel: benchmarked → picked for content → own site / third party coverage. */
export function ProgrammePanel({ data, rows, compact = false }: { data: Snapshot; rows: PromptRow[]; compact?: boolean }) {
  const { f, go } = useFilters();
  const b = data.meta.benchmark;
  const cov = programmeCoverage(data.prompts, rows);
  const filtered = Object.values(f).some(Boolean);
  const bc = b ? benchCount(b.rows, f) : null;
  const fromBench = bc ? cov.list.filter((fam) => fam.some((r) => bc.ids.has(r.id))).length : 0;
  const catFiltered = !!f.category;
  const art = useMemo(() => {
    const qs = f.language || f.status ? null : applyFilters(data.questions ?? [], f);
    const sum = (xs: PromptRow[], k: keyof PromptRow) => xs.reduce((t, r) => t + (Number(r[k]) || 0), 0);
    if (qs) return { own: sum(qs, 'artOwnPub'), third: sum(qs, 'art3pPub'), ownLeft: sum(qs, 'ownLeft'), thirdLeft: sum(qs, 'tpLeft'), note: '' };
    return null;
  }, [data.questions, f]);
  return (
    <section className="card pp" aria-label="Programme at a glance">
      <div className="card-h">
        <h2>Programme at a glance</h2>
        {!compact && <span className="note">{filtered ? 'Benchmark count follows the priority and language filters; coverage follows all filters' : 'Questions = one prompt in all its languages'}</span>}
      </div>
      <div className="pp-funnel">
        {b && bc && (
          <div className="pp-step">
            <span className="kpi-label">{compact ? 'Questions benchmarked' : 'Questions benchmarked'}{f.priority ? `, ${f.priority}` : ''}{f.language ? `, ${f.language}` : ''}</span>
            <b className="num">{catFiltered ? '–' : bc.questions}</b>
            <span className="faint">
              {catFiltered
                ? 'The benchmark has no category column, so this count cannot follow the category filter'
                : compact ? `× ${bc.languages} language${bc.languages > 1 ? 's' : ''} = ${bc.versions} prompt versions` : `${bc.questions} × ${bc.languages} language${bc.languages > 1 ? 's' : ''} = ${bc.versions} prompt versions (24 Nov baseline)`}
            </span>
          </div>
        )}
        <div className="pp-arrow" aria-hidden>→</div>
        <div className="pp-step">
          <span className="kpi-label">{compact ? 'Picked for content' : 'Questions picked for content'}</span>
          <b className="num">{cov.families}</b>
          <span className="faint">
            {compact
              ? `${fromBench} from the benchmark${cov.families > fromBench ? ` + ${cov.families - fromBench} added` : ''}`
              : <>{cov.families} × 4 languages = {cov.versions} prompt versions
            {bc && !catFiltered && !f.q && !f.status && bc.questions > 0 ? ` · ${fromBench} of the ${bc.questions} benchmarked (${Math.round((fromBench / bc.questions) * 100)}%)${cov.families > fromBench ? `, ${cov.families - fromBench} added from the AAP Test list` : ''}` : ''}</>}
          </span>
        </div>
        <div className="pp-arrow" aria-hidden>→</div>
        <div className="pp-step">
          <span className="kpi-label">{compact ? 'Own site' : 'Own site, fully published'}</span>
          <b className="num">{cov.own.allPub}<small>/{cov.own.planned}</small></b>
          <span className="faint">{compact ? 'every planned language live' : 'questions with every planned language live'}</span>
        </div>
        <div className="pp-step">
          <span className="kpi-label">{compact ? 'Third party' : 'Third party, at least one article'}</span>
          <b className="num">{cov.third.anyPub}<small>/{cov.third.planned}</small></b>
          <span className="faint">{compact ? `at least one article · ${cov.third.allPub} in every language` : `${cov.third.allPub} with every planned language`}</span>
        </div>
      </div>
      {!compact && (
        <>
      <div className="pp-bars">
        <Bar c={cov.own} label="Own website (aamaadmiparty.org)" />
        <Bar c={cov.third} label="Third-party publications" />
      </div>
      {art && (
        <div className="pp-sheet">
          <span className="kpi-label">Article counts as on the sheet{art.note}</span>
          <span><b className="num">{art.own}</b> own-site articles</span>
          <span><b className="num">{art.third}</b> third-party articles</span>
          <span><b className="num">{art.ownLeft}</b> own-site language versions left</span>
          <span><b className="num warn">{art.thirdLeft}</b> third-party language versions left</span>
          <span className="src">Summary – Grouped Prompts, columns L–O (from Published Individual Prompt, columns W–X). One article can cover several prompts, so these count prompt–article pairs.</span>
        </div>
      )}
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <p className="foot">
          {cov.both} questions have both own-site and third-party coverage. Hinglish versions have no planned content, so a question counts as fully published when its English, Hindi and Punjabi versions are.
          {b ? ` The 27 Dec run scored ${b.run27} prompt versions.` : ''}
        </p>
        <button className="linkbtn" onClick={() => go('explorer', { ...f, status: 'uncovered' }, { k: 'priority', desc: false })}>Versions still without a third-party article →</button>
      </div>
        </>
      )}
    </section>
  );
}
