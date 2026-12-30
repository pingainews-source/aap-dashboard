import type { Blog, CitationItem, Content, PromptRow } from './types';
import { fmtDate } from './content';

const HOST: Record<string, string> = {
  'Hindustan Times': 'hindustantimes', Mint: 'livemint', 'India Today': 'indiatoday', 'Times of India': 'timesofindia',
  'New Indian Express': 'newindianexpress', Outlook: 'outlookindia', 'Economic Times': 'economictimes', 'Indian Express': 'indianexpress',
};
const OWN = 'aamaadmiparty.org';
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export interface Source { outlet: string; date: string | null; language: string | null; link: string | null; own: boolean; tracked: boolean }
export interface Explanation {
  sources: Source[];
  wentLive: string | null; // earliest tracked publish date among cited sources
  firstCited: string;
  lastCited: string;
  citedDays: number;
  lag: number | null; // days from going live to first citation
  crossLanguage: string | null; // language of the cited article when it differs from the prompt's
  d1: number; // 25 Nov -> 16 Dec
  d2: number; // 16 Dec -> 27 Dec
  summary: string;
}

/** Explain a cited prompt version's score rise: what went live, when ChatGPT cited it, how the score moved. */
export function explain(row: PromptRow, item: CitationItem, content: Content | undefined, _captureDays?: number): Explanation {
  const blog: Blog | undefined = content?.blogs.find((b) => b.id === item.blog);
  const arts = content?.articles.filter((a) => a.blog === item.blog) ?? [];
  const sources: Source[] = item.outlets.map((o) => {
    if (o === OWN) {
      const live = blog?.own?.goLive ?? null;
      return { outlet: 'aamaadmiparty.org post', date: live, language: row.language === 'Hinglish' ? 'English' : row.language, link: null, own: true, tracked: !!live };
    }
    const key = HOST[o];
    const m = key ? arts.filter((a) => a.outlet.includes(key)).sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9')) : [];
    const same = m.find((a) => a.language === row.language) ?? m[0];
    return { outlet: o, date: same?.date ?? null, language: same?.language ?? null, link: same?.link ?? null, own: false, tracked: !!same };
  });
  const dated = sources.map((s) => s.date).filter((d): d is string => !!d).sort();
  const wentLive = dated[0] ?? null;
  const firstCited = item.dates[0];
  const lastCited = item.dates[item.dates.length - 1];
  const lag = wentLive ? days(wentLive, firstCited) : null;
  const cross = sources.find((s) => !s.own && s.tracked && s.language && s.language !== row.language);
  const d1 = row.dec16! - row.nov25!;
  const d2 = row.dec27! - row.dec16!;
  const names = [...new Set(sources.map((s) => (s.own ? 'our own-site post' : s.outlet)))];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  const summary =
    `ChatGPT now answers this question using ${list}${wentLive ? `, live since ${fmtDate(wentLive)}` : ''}. ` +
    `The score was ${row.nov25!.toFixed(1)} on 25 Nov, before any campaign content, rose ${d1.toFixed(1)} points by 16 Dec as ChatGPT began citing it, ` +
    (d2 > 0 ? `and added ${d2.toFixed(1)} more by 27 Dec${lastCited >= '2026-12-23' ? ' as ChatGPT kept citing it' : ''}.` : `and held at ${row.dec27!.toFixed(1)} on 27 Dec.`);
  return { sources, wentLive, firstCited, lastCited, citedDays: item.dates.length, lag, crossLanguage: cross?.language ?? null, d1, d2, summary };
}

