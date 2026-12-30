import type { Article, Blog, Content, PromptRow } from './types';
import { mean } from './metrics';

export const RUN_DATES = [
  { label: '25 Nov', date: '2026-11-25' },
  { label: '9 Dec', date: '2026-12-09' },
  { label: '16 Dec', date: '2026-12-16' },
  { label: '27 Dec', date: '2026-12-27' },
];

/** Lookups between prompts, blogs and articles. A blog can cover several prompts. */
export function indexContent(c: Content) {
  const blogsByPrompt = new Map<string, Blog[]>();
  for (const b of c.blogs) for (const p of b.prompts) {
    if (!blogsByPrompt.has(p)) blogsByPrompt.set(p, []);
    blogsByPrompt.get(p)!.push(b);
  }
  const articlesByBlog = new Map<string, Article[]>();
  for (const a of c.articles) {
    if (!articlesByBlog.has(a.blog)) articlesByBlog.set(a.blog, []);
    articlesByBlog.get(a.blog)!.push(a);
  }
  const blogs = (r: PromptRow) => blogsByPrompt.get(r.id) ?? [];
  /** Third-party articles in this prompt version's own language. */
  const articles = (r: PromptRow) => blogs(r).flatMap((b) => (articlesByBlog.get(b.id) ?? []).filter((a) => a.language === r.language));
  /** Own-site go-live date for this version's language, if any. */
  const ownLive = (r: PromptRow) => {
    const b = blogs(r).find((x) => x.own && (x.own.languages ?? []).includes(r.language) && (x.own.status ?? '').toLowerCase() === 'published');
    return b?.own?.goLive ?? null;
  };
  return { blogsByPrompt, articlesByBlog, blogs, articles, ownLive };
}
export type ContentIndex = ReturnType<typeof indexContent>;

const BUCKETS = [
  { label: 'No articles', lo: 0, hi: 0 },
  { label: '1 article', lo: 1, hi: 1 },
  { label: '2–3 articles', lo: 2, hi: 3 },
  { label: '4 or more', lo: 4, hi: Infinity },
];

/** Score movement by third-party coverage. Only versions that were planned for third-party content. */
export function coverageImpact(rows: PromptRow[], ix: ContentIndex) {
  const s = rows.filter((r) => r.dec27 != null && r.nov25 != null && (r.art3pPlanned ?? 0) > 0);
  return BUCKETS.map((b) => {
    const g = s.filter((r) => {
      const n = ix.articles(r).length;
      return n >= b.lo && n <= b.hi;
    });
    const both = g.filter((r) => r.dec16 != null);
    return {
      label: b.label,
      n: g.length,
      sinceNov: mean(g.map((r) => r.dec27! - r.nov25!)),
      since16: mean(both.map((r) => r.dec27! - r.dec16!)),
      pct: mean(g.map((r) => r.dec27!)) / mean(g.map((r) => r.exp45!)),
    };
  });
}

/** Did versions that got new articles between two runs move more over that window? */
export function timingImpact(rows: PromptRow[], ix: ContentIndex, from: string, to: string, key0: 'nov25' | 'dec16', key1: 'dec16' | 'dec27') {
  const s = rows.filter((r) => r[key0] != null && r[key1] != null && (r.art3pPlanned ?? 0) > 0);
  const inWin = (r: PromptRow) => ix.articles(r).some((a) => a.date != null && a.date > from && a.date <= to);
  const yes = s.filter(inWin);
  const no = s.filter((r) => !inWin(r));
  const d = (g: PromptRow[]) => mean(g.map((r) => r[key1]! - r[key0]!));
  return { yes: { n: yes.length, d: d(yes) }, no: { n: no.length, d: d(no) } };
}

/** Third-party languages planned for a blog that have no article yet. */
export function languagesLeft(b: Blog, ix: ContentIndex) {
  const arts = ix.articlesByBlog.get(b.id) ?? [];
  return (b.third?.languages ?? []).filter((l) => !arts.some((a) => a.language === l));
}

export const fmtDate = (d: string | null | undefined) => {
  if (!d) return '–';
  const [, m, day] = d.split('-');
  return `${parseInt(day, 10)} ${['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(m, 10)]}`;
};

/** Totals for the blogs covering a set of prompt versions (used on the Overview). */
export function contentSummary(c: Content, rows: PromptRow[], language: string) {
  const ix = indexContent(c);
  const ids = new Set(rows.map((r) => r.id));
  const blogs = c.blogs.filter((b) => b.prompts.some((p) => ids.has(p)));
  const bset = new Set(blogs.map((b) => b.id));
  const arts = c.articles.filter((a) => bset.has(a.blog) && (!language || a.language === language));
  const own = blogs.reduce((s, b) => s + (b.own && (b.own.status ?? '').toLowerCase() === 'published' ? (b.own.languages ?? []).filter((l) => !language || l === language).length : 0), 0);
  const left = blogs.reduce((s, b) => s + languagesLeft(b, ix).filter((l) => !language || l === language).length, 0);
  const since16 = arts.filter((a) => a.date && a.date > '2026-12-16').length;
  return { blogs: blogs.length, arts: arts.length, own, left, since16, outlets: new Set(arts.map((a) => a.outlet)).size };
}
