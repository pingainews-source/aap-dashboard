import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { PromptRow } from '../lib/types';

export interface Filters {
  q: string;
  category: string;
  language: string;
  priority: string;
  type: string;
  status: string;
  /** AI platform: '' = all platforms (the overall score). */
  platform: string;
}
export const EMPTY: Filters = { q: '', category: '', language: '', priority: '', type: '', status: '', platform: '' };

export const PLATFORMS = [
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'aio', label: 'Google AI Overview' },
  { id: 'aimode', label: 'Google AI Mode' },
  { id: 'claude', label: 'Claude' },
];

/**
 * With a platform chosen, the 27 Dec score becomes that platform's 27 Dec score (Published Individual Prompt,
 * columns N–R; a question's is the average of its language versions). Earlier runs were not scored per
 * platform, so 25 Nov and 16 Dec are left empty rather than compared with the all-platform figures.
 */
export function onPlatform(rows: PromptRow[], platform: string): PromptRow[] {
  if (!platform) return rows;
  const k = platform as keyof PromptRow['platforms'];
  return rows.map((r) => ({ ...r, dec27: r.platforms?.[k] ?? null, nov25: null, dec16: null }));
}

export const STATUS = [
  { id: 'below', label: 'Below 45-day target', test: (r: PromptRow) => r.dec27 != null && r.exp45 != null && r.dec27 < r.exp45 },
  { id: 'above', label: 'At or above target', test: (r: PromptRow) => r.dec27 != null && r.exp45 != null && r.dec27 >= r.exp45 },
  { id: 'dropped', label: 'Dropped since 16 Dec', test: (r: PromptRow) => r.dec16 != null && r.dec27 != null && r.dec27 < r.dec16 },
  { id: 'gained', label: 'Gained since 16 Dec', test: (r: PromptRow) => r.dec16 != null && r.dec27 != null && r.dec27 > r.dec16 },
  { id: 'covered', label: 'Has third-party articles', test: (r: PromptRow) => (r.art3pPub ?? 0) > 0 },
  { id: 'uncovered', label: 'Planned, no third-party article yet', test: (r: PromptRow) => (r.art3pPlanned ?? 0) > 0 && (r.art3pPub ?? 0) === 0 },
  { id: 'below90', label: 'Below 90-day goal', test: (r: PromptRow) => r.dec27 != null && r.exp90 != null && r.dec27 < r.exp90 },
];

export type ExplorerSort = { k: string; desc: boolean };

interface Ctx {
  f: Filters;
  set: (patch: Partial<Filters>) => void;
  reset: () => void;
  explorerSort: ExplorerSort;
  setExplorerSort: (s: ExplorerSort) => void;
  /** Apply filters (optionally replacing them) and jump to a screen. */
  go: (route: string, patch?: Partial<Filters>, sort?: ExplorerSort) => void;
}

const C = createContext<Ctx | null>(null);
const KEY = 'aap-dash-filters-v1';

function load(): Filters {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v ? { ...EMPTY, ...v } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function FilterProvider({ children }: { children: ReactNode }) {
  const [f, setF] = useState<Filters>(load);
  const [explorerSort, setExplorerSort] = useState<ExplorerSort>({ k: 'pct', desc: false });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* storage unavailable */ }
  }, [f]);
  const value = useMemo<Ctx>(
    () => ({
      f,
      set: (patch) => setF((old) => ({ ...old, ...patch })),
      reset: () => setF(EMPTY),
      explorerSort,
      setExplorerSort,
      go: (route, patch, sort) => {
        if (patch) setF((old) => ({ ...EMPTY, platform: old.platform, ...patch }));
        if (sort) setExplorerSort(sort);
        location.hash = route;
      },
    }),
    [f, explorerSort],
  );
  return <C.Provider value={value}>{children}</C.Provider>;
}

export const useFilters = () => useContext(C)!;

export function applyFilters(all: PromptRow[], f: Filters) {
  const rows = onPlatform(all, f.platform);
  const needle = f.q.trim().toLowerCase();
  const st = STATUS.find((s) => s.id === f.status);
  return rows.filter(
    (r) =>
      (!needle || r.prompt.toLowerCase().includes(needle) || r.id.toLowerCase().includes(needle) || r.code.toLowerCase().includes(needle) || r.category.toLowerCase().includes(needle)) &&
      (!f.category || r.category === f.category) &&
      (!f.language || r.language === f.language) &&
      (!f.priority || r.priority === f.priority) &&
      (!f.type || r.type === f.type) &&
      (!st || st.test(r)),
  );
}

export function useFiltered(rows: PromptRow[]) {
  const { f } = useFilters();
  return useMemo(() => applyFilters(rows, f), [rows, f]);
}

export const activeCount = (f: Filters) => (Object.keys(f) as (keyof Filters)[]).filter((k) => f[k]).length;

export type Unit = 'questions' | 'versions';
export interface View { unit: Unit; rows: PromptRow[]; versions: PromptRow[]; reason?: string }

/**
 * Score figures are shown per question (the 4 language versions averaged), matching the sheet's
 * Summary – Grouped Prompts tab. A language or status filter only makes sense per version, so those
 * switch the view to language versions (Summary – Individual Prompts).
 */
export function useView(questions: PromptRow[], versions: PromptRow[]): View {
  const { f } = useFilters();
  return useMemo(() => {
    if (f.language) return { unit: 'versions', rows: versions, versions, reason: 'a language is selected' };
    if (f.status) return { unit: 'versions', rows: versions, versions, reason: 'a status filter is on' };
    return { unit: 'questions', rows: applyFilters(questions, f), versions };
  }, [questions, versions, f]);
}

export const unitWord = (u: Unit, n?: number) => (u === 'questions' ? (n === 1 ? 'question' : 'questions') : n === 1 ? 'prompt version' : 'prompt versions');
export const sheetTab = (u: Unit) => (u === 'questions' ? 'Summary – Grouped Prompts' : 'Summary – Individual Prompts');
