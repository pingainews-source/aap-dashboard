export type PlatformKey = 'chatgpt' | 'gemini' | 'aio' | 'aimode' | 'claude';
export type RunKey = 'nov25' | 'dec16' | 'dec27';

export interface PromptRow {
  id: string;
  code: string;
  category: string;
  type: 'Fact' | 'Opinion' | string;
  priority: 'Very High' | 'High' | 'Medium' | string;
  prompt: string;
  language: 'English' | 'Hindi' | 'Hinglish' | 'Punjabi' | string;
  nov25: number | null;
  exp45: number | null;
  dec16: number | null;
  dec27: number | null;
  platforms: Record<PlatformKey, number | null>;
  pairedWith: string;
  exp90: number | null;
  artOwnPlanned: number | null;
  art3pPlanned: number | null;
  artOwnPub: number | null;
  art3pPub: number | null;
  /** Question rows only: the language versions it groups, and the sheet's "left" counts. */
  /** 24 Nov benchmark per platform (All Prompts – 27 Dec tab, columns Q–U). */
  bench24?: Record<PlatformKey, number | null> | null;
  members?: string[];
  ownLeft?: number | null;
  tpLeft?: number | null;
  sheetRow?: number;
}

export interface PlatBenchRow { name: string; n: number; avg: number; scores: Record<PlatformKey, number | null>; bench: Record<PlatformKey, number | null> }

export interface Snapshot {
  meta: {
    title: string;
    source: string;
    snapshotDate: string;
    runs: { key: RunKey; label: string; date: string }[];
    platforms: { key: PlatformKey; label: string }[];
    benchmark?: { source: string; versions: number; questions: number; languages: number; byPriority: Record<string, number>; rows: { id: string; language: string; priority: string }[]; run27: number };
    sheet?: { platformBench: { topics: PlatBenchRow[]; languages: PlatBenchRow[]; source: string }; chartData: unknown };
    benchmark9?: {
      source: string;
      note: string;
      overall: Bench9Row;
      priority: Bench9Row[];
      category: Bench9Row[];
      groups: string[];
      groupScores: { id: string; category: string; priority: string; prompt: string; dec27: number }[];
    };
  };
  prompts: PromptRow[];
  /** One row per question (4 language versions averaged), copied from the Published Grouped Prompt tab. */
  questions: PromptRow[];
  content?: Content;
  citations?: Citations;
  negative?: Negative;
}

export interface Bench9Row { name: string; n: number; avg25: number; expected: number; avg9: number; avg16: number }

export interface Article { blog: string; language: string; link: string; outlet: string; date: string | null }
export interface Blog {
  id: string;
  title: string;
  prompts: string[];
  own: { links: string[]; languages?: string[]; goLive?: string | null; status?: string } | null;
  third: { links: string[]; languages?: string[]; goLive?: string | null; status?: string; followUp?: string; note?: string; priority?: string } | null;
}
export interface Content {
  source: string;
  blogs: Blog[];
  articles: Article[];
  social: { reddit: number; quora: number; links: { platform: string; link: string }[] };
}

export interface CitationItem {
  q: string;
  rule: 'consistent' | 'relaxed';
  blog: string;
  dates: string[];
  outlets: string[];
  shots: { date: string; file: string; outlets: string[] }[];
}
export interface Citations { source: string; captureDates: string[]; items: CitationItem[] }

export interface NegArticle { date: string; title: string; outlet: string; link: string | null; party: string; type: string; tone: number; why: string; themes: string[] }
export interface Negative {
  summary: {
    period: string; scored: number; negative: number; favouringRivals: number;
    byCombo: [string, number][]; byPartyIncl: [string, number][]; byType: [string, number][]; notes: string[]; source: string;
  };
  themes: string[];
  articles: NegArticle[];
  gallery: { file: string; outlet: string; headline: string; date: string | null }[];
}
