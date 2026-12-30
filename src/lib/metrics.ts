import type { PlatformKey, PromptRow } from './types';

export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const vals = (rows: PromptRow[], f: (r: PromptRow) => number | null) =>
  rows.map(f).filter((v): v is number => v != null);

/** Rows scored in the 27 Dec run — the base used by the sheet's Summary tab. */
export const scored = (rows: PromptRow[]) => rows.filter((r) => r.dec27 != null);
/** Rows scored in all three runs — used for like-for-like trend lines. */
export const likeForLike = (rows: PromptRow[]) =>
  rows.filter((r) => r.dec27 != null && r.dec16 != null && r.nov25 != null);

export interface Headline {
  n: number;
  avg27: number;
  avg25: number;
  exp45: number;
  exp90: number;
  pctOf45: number;
  pctOf90: number;
  atOrAbove45: number;
  atOrAbove90: number;
  /** Scored rows that have a 90-day target (starred prompts have none). */
  n90: number;
  sinceNov: number;
  lfl: { n: number; nov25: number; dec16: number; dec27: number; exp45: number; exp90: number };
}

export function headline(rows: PromptRow[]): Headline {
  const s = scored(rows);
  const avg27 = mean(vals(s, (r) => r.dec27));
  const avg25 = mean(vals(s, (r) => r.nov25));
  const exp45 = mean(vals(s, (r) => r.exp45));
  const exp90 = mean(vals(s, (r) => r.exp90));
  const l = likeForLike(rows);
  const w90 = s.filter((r) => r.exp90 != null);
  return {
    n: s.length,
    avg27,
    avg25,
    exp45,
    exp90,
    pctOf45: avg27 / exp45,
    // like the sheet: 27 Dec average over rows that have a 90-day target, divided by their average target
    pctOf90: mean(vals(w90, (r) => r.dec27)) / exp90,
    n90: w90.length,
    atOrAbove45: s.filter((r) => r.exp45 != null && r.dec27! >= r.exp45).length,
    atOrAbove90: s.filter((r) => r.exp90 != null && r.dec27! >= r.exp90).length,
    sinceNov: avg27 - avg25,
    lfl: {
      n: l.length,
      nov25: mean(vals(l, (r) => r.nov25)),
      dec16: mean(vals(l, (r) => r.dec16)),
      dec27: mean(vals(l, (r) => r.dec27)),
      exp45: mean(vals(l, (r) => r.exp45)),
      exp90: mean(vals(l, (r) => r.exp90)),
    },
  };
}

export function platformAverages(rows: PromptRow[], keys: PlatformKey[]) {
  const s = scored(rows);
  return keys.map((k) => {
    const v = vals(s, (r) => r.platforms[k]);
    return { key: k, n: v.length, avg: mean(v) };
  });
}

export interface SegmentStat {
  name: string;
  n: number;
  avg25: number;
  avg16: number; // on rows also scored on 16 Dec
  avg27: number;
  exp45: number;
  exp90: number;
  pct: number;
  pct90: number;
  atTarget: number;
  change16: number; // like-for-like on rows with both runs
  rows: PromptRow[];
}

export function bySegment(rows: PromptRow[], key: (r: PromptRow) => string): SegmentStat[] {
  const groups = new Map<string, PromptRow[]>();
  for (const r of scored(rows)) {
    const k = key(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return [...groups].map(([name, g]) => {
    const both = g.filter((r) => r.dec16 != null);
    const avg27 = mean(vals(g, (r) => r.dec27));
    const exp45 = mean(vals(g, (r) => r.exp45));
    const exp90 = mean(vals(g, (r) => r.exp90));
    return {
      name,
      n: g.length,
      avg25: mean(vals(g, (r) => r.nov25)),
      avg16: mean(vals(both, (r) => r.dec16)),
      avg27,
      exp45,
      exp90,
      pct: avg27 / exp45,
      pct90: mean(vals(g.filter((r) => r.exp90 != null), (r) => r.dec27)) / exp90,
      atTarget: g.filter((r) => r.exp45 != null && r.dec27! >= r.exp45).length,
      change16: both.length ? mean(vals(both, (r) => r.dec27)) - mean(vals(both, (r) => r.dec16)) : NaN,
      rows: g,
    };
  });
}

export const BANDS = [
  { label: 'Below 80%', lo: 0, hi: 0.8, color: '#a23b38' },
  { label: '80–90%', lo: 0.8, hi: 0.9, color: 'var(--danger)' },
  { label: '90–100%', lo: 0.9, hi: 1, color: 'var(--warning)' },
  { label: '100–110%', lo: 1, hi: 1.1, color: '#7fb6e8' },
  { label: '110–120%', lo: 1.1, hi: 1.2, color: '#4f9be6' },
  { label: '120% +', lo: 1.2, hi: Infinity, color: '#2f7fd0' },
];

export function bands(rows: PromptRow[]) {
  const s = scored(rows).filter((r) => r.exp45);
  return BANDS.map((b) => {
    const n = s.filter((r) => {
      const p = r.dec27! / r.exp45!;
      return p >= b.lo && p < b.hi;
    }).length;
    return { ...b, n, share: n / s.length };
  });
}

export function movers(rows: PromptRow[], k = 5) {
  const both = scored(rows)
    .filter((r) => r.dec16 != null)
    .map((r) => ({ row: r, change: r.dec27! - r.dec16! }));
  const sorted = [...both].sort((a, b) => b.change - a.change);
  return { up: sorted.slice(0, k), down: sorted.slice(-k).reverse() };
}

/** Round half away from zero, as Google Sheets displays numbers (toFixed rounds 52.15 down to 52.1). */
const round = (v: number, d: number) => {
  const p = 10 ** d;
  return (Math.sign(v) * Math.round(Math.abs(v) * p + 1e-7)) / p;
};
export const fmt = (v: number, d = 1) => (Number.isFinite(v) ? round(v, d).toFixed(d) : '–');
export const fmtPct = (v: number, d = 0) => (Number.isFinite(v) ? `${round(v * 100, d).toFixed(d)}%` : '–');
export const fmtDelta = (v: number, d = 1) => {
  if (!Number.isFinite(v)) return '–';
  const r = round(v, d);
  return `${r > 0 ? '+' : r < 0 ? '−' : '±'}${Math.abs(r).toFixed(d)}`;
};
export const deltaClass = (v: number, eps = 0.05) => (v > eps ? 'up' : v < -eps ? 'down' : 'flat');

/** Average of f over rows grouped by two keys (for heatmaps). */
export function matrix(
  rows: PromptRow[],
  rowKey: (r: PromptRow) => string,
  colKeys: string[],
  cell: (rows: PromptRow[], col: string) => { value: number; n: number },
  colOf?: (r: PromptRow) => string,
) {
  const groups = new Map<string, PromptRow[]>();
  for (const r of rows) {
    const k = rowKey(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(r);
  }
  return [...groups].map(([name, g]) => ({
    name,
    cells: colKeys.map((c) => cell(colOf ? g.filter((r) => colOf(r) === c) : g, c)),
  }));
}

export const avgOf = (rows: PromptRow[], f: (r: PromptRow) => number | null) => {
  const v = rows.map(f).filter((x): x is number => x != null);
  return { value: mean(v), n: v.length };
};

/** Mean of a ratio computed from row-level averages: avg(score)/avg(target). */
export const pctOf45 = (rows: PromptRow[]) => {
  const s = rows.filter((r) => r.dec27 != null && r.exp45 != null);
  return { value: mean(s.map((r) => r.dec27!)) / mean(s.map((r) => r.exp45!)), n: s.length };
};

/** Version IDs belonging to grouped prompt IDs (a group "Q380" = Q380–Q383, one per language). */
export function groupMembers(groups: string[]) {
  const out = new Map<string, string>();
  for (const g of groups) {
    const n = parseInt(g.slice(1), 10);
    for (let i = 0; i < 4; i++) out.set(`Q${n + i}`, g);
  }
  return out;
}

/** Mean over grouped prompts: average each group's versions first, then average the groups (matches the sheet). */
export function groupedMean(rows: PromptRow[], members: Map<string, string>, f: (r: PromptRow) => number | null) {
  const by = new Map<string, number[]>();
  for (const r of rows) {
    const g = members.get(r.id);
    const v = f(r);
    if (!g || v == null) continue;
    if (!by.has(g)) by.set(g, []);
    by.get(g)!.push(v);
  }
  const avgs = [...by.values()].map((v) => mean(v));
  return { value: mean(avgs), n: avgs.length };
}

/** Prompt families = the 4 language versions of one question, in sheet order (4 rows each). */
export function familyIndex(all: PromptRow[]) {
  const m = new Map<string, number>();
  all.slice(0, Math.floor(all.length / 4) * 4).forEach((r, i) => {
    const k = `${r.id}|${r.category}`;
    if (!m.has(k)) m.set(k, Math.floor(i / 4));
  });
  return m;
}

export interface Coverage { planned: number; anyPub: number; allPub: number; vPlanned: number; vPub: number }

/** Publication coverage for the question families that have at least one version in `rows`. */
export function programmeCoverage(all: PromptRow[], rows: PromptRow[]) {
  const fi = familyIndex(all);
  const fams = new Map<number, PromptRow[]>();
  all.forEach((r) => {
    const i = fi.get(`${r.id}|${r.category}`);
    if (i == null) return;
    if (!fams.has(i)) fams.set(i, []);
    if (fams.get(i)!.length < 4) fams.get(i)!.push(r);
  });
  const keep = new Set(rows.map((r) => fi.get(`${r.id}|${r.category}`)).filter((x): x is number => x != null));
  const list = [...fams.entries()].filter(([i]) => keep.has(i)).map(([, f]) => f);
  const cov = (p: keyof PromptRow, q: keyof PromptRow): Coverage => {
    const has = (r: PromptRow, k: keyof PromptRow) => ((r[k] as number | null) ?? 0) > 0;
    const planned = list.filter((f) => f.some((r) => has(r, p)));
    return {
      planned: planned.length,
      anyPub: planned.filter((f) => f.some((r) => has(r, q))).length,
      allPub: planned.filter((f) => f.filter((r) => has(r, p)).every((r) => has(r, q))).length,
      vPlanned: list.flat().filter((r) => has(r, p)).length,
      vPub: list.flat().filter((r) => has(r, p) && has(r, q)).length,
    };
  };
  return {
    list,
    families: list.length,
    versions: list.flat().length,
    own: cov('artOwnPlanned', 'artOwnPub'),
    third: cov('art3pPlanned', 'art3pPub'),
    both: list.filter((f) => f.some((r) => (r.artOwnPub ?? 0) > 0) && f.some((r) => (r.art3pPub ?? 0) > 0)).length,
  };
}

/** Benchmarked prompts matching a priority/language selection. The benchmark tab has no category column. */
export function benchCount(rows: { id: string; language: string; priority: string }[], f: { priority?: string; language?: string }) {
  const r = rows.filter((x) => (!f.priority || x.priority === f.priority) && (!f.language || x.language === f.language));
  const langs = f.language ? 1 : new Set(rows.map((x) => x.language)).size;
  return { versions: r.length, questions: Math.round(r.length / langs), languages: langs, ids: new Set(r.map((x) => x.id)) };
}
