import type { PlatBenchRow, Snapshot } from './types';
import type { Filters } from '../state/filters';

type PB = NonNullable<Snapshot['meta']['sheet']>['platformBench'];

/** The Platform Benchmark row that fits the current filters: a category's row, a language's row, or All prompts. */
export function pickPlatBench(pb: PB | undefined, f: Filters): { row: PlatBenchRow; note?: string } | null {
  if (!pb) return null;
  const all = pb.topics.find((t) => t.name === 'All prompts') ?? pb.topics[0];
  if (f.category && f.language) return { row: all, note: 'That tab has no category × language cut, so this shows all prompts.' };
  if (f.category) {
    const t = pb.topics.find((x) => x.name === f.category);
    return t ? { row: t } : { row: all, note: `That tab has no row for ${f.category}, so this shows all prompts.` };
  }
  if (f.language) {
    const l = pb.languages.find((x) => x.name === f.language);
    if (l) return { row: l };
  }
  const other = f.priority || f.type || f.status || f.q;
  return { row: all, note: other ? 'That tab has no priority, fact/opinion or status cut, so this shows all prompts.' : undefined };
}
