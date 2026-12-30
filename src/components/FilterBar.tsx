import { useEffect, useMemo, useRef } from 'react';
import type { PromptRow } from '../lib/types';
import { STATUS, PLATFORMS, useFilters, activeCount, type Filters } from '../state/filters';

const PRI: Record<string, number> = { 'Very High': 0, High: 1, Medium: 2 };
const LANGS = ['English', 'Hindi', 'Hinglish', 'Punjabi'];

/** One filter bar shared by every screen. */
export function FilterBar({ all, shown, total, qShown = null, qTotal = 0 }: { all: PromptRow[]; shown: number; total: number; qShown?: number | null; qTotal?: number }) {
  const { f, set, reset } = useFilters();
  const ref = useRef<HTMLInputElement>(null);
  const opts = useMemo(() => {
    const u = (fn: (r: PromptRow) => string) => [...new Set(all.map(fn))];
    return {
      category: u((r) => r.category).sort(),
      priority: u((r) => r.priority).sort((a, b) => (PRI[a] ?? 9) - (PRI[b] ?? 9)),
      type: u((r) => r.type).sort(),
    };
  }, [all]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.matches?.('input,select,textarea');
      if (e.key === '/' && !typing) { e.preventDefault(); ref.current?.focus(); }
      if (e.key === 'Escape' && e.target === ref.current) ref.current?.blur();
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);

  const select = (k: keyof Filters, placeholder: string, list: { id: string; label: string }[]) => (
    <select className={`filter ${f[k] ? 'on' : ''}`} id={`f-${k}`} aria-label={placeholder} value={f[k]} onChange={(e) => set({ [k]: e.target.value })}>
      <option value="">{placeholder}</option>
      {list.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </select>
  );
  const as = (l: string[]) => l.map((x) => ({ id: x, label: x }));
  const n = activeCount(f);
  const label = (k: keyof Filters) => (k === 'status' ? STATUS.find((s) => s.id === f.status)?.label : k === 'q' ? `“${f.q}”` : k === 'platform' ? PLATFORMS.find((p) => p.id === f.platform)?.label : f[k]);

  return (
    <div className="filterbar">
      <div className="toolbar">
        <label className="search">
          <input ref={ref} id="f-q" type="search" placeholder="Search prompts, IDs, categories" value={f.q} onChange={(e) => set({ q: e.target.value })} aria-label="Search prompts" />
          <kbd>/</kbd>
        </label>
        {select('category', 'All categories', as(opts.category))}
        {select('language', 'All languages', as(LANGS))}
        {select('priority', 'All priorities', as(opts.priority))}
        {select('type', 'Fact & opinion', as(opts.type))}
        {select('status', 'Any status', STATUS)}
        {select('platform', 'All AI platforms', PLATFORMS)}
        <span className="count num">{qShown != null ? (qShown === qTotal ? `${qTotal} questions · ` : `${qShown} of ${qTotal} questions · `) : ''}{shown === total ? `${total} prompt versions` : `${shown} of ${total} prompt versions`}</span>
      </div>
      {n > 0 && (
        <div className="chips">
          {(Object.keys(f) as (keyof Filters)[]).filter((k) => f[k]).map((k) => (
            <button key={k} className="chip-x" onClick={() => set({ [k]: '' })} aria-label={`Remove filter ${label(k)}`}>
              {label(k)} <span aria-hidden>×</span>
            </button>
          ))}
          <button className="linkbtn" onClick={reset}>Reset filters</button>
        </div>
      )}
    </div>
  );
}

export function EmptyState() {
  const { reset } = useFilters();
  return (
    <div className="card empty">
      <p>No prompt versions match these filters.</p>
      <button className="linkbtn" onClick={reset}>Reset filters</button>
    </div>
  );
}
