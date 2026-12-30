import { useMemo, useState } from 'react';

export type Accessor<T> = (row: T) => number | string | null | undefined;
export interface SortState { k: string; desc: boolean }

/** Sort rows by a named accessor. Nulls always sink to the bottom. */
export function useSort<T>(rows: T[], acc: Record<string, Accessor<T>>, initial: SortState, controlled?: [SortState, (s: SortState) => void]) {
  const local = useState<SortState>(initial);
  const [sort, setSort] = controlled ?? local;
  const sorted = useMemo(() => {
    const get = acc[sort.k];
    if (!get) return rows;
    return [...rows].sort((a, b) => {
      const x = get(a), y = get(b);
      const xn = x == null || (typeof x === 'number' && !Number.isFinite(x));
      const yn = y == null || (typeof y === 'number' && !Number.isFinite(y));
      if (xn || yn) return xn === yn ? 0 : xn ? 1 : -1;
      const c = typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number);
      return sort.desc ? -c : c;
    });
  }, [rows, acc, sort]);
  /** Click handler: same column flips, a new column starts in its natural direction. */
  const toggle = (k: string, textCol = false) => setSort({ k, desc: sort.k === k ? !sort.desc : !textCol });
  return { sorted, sort, toggle, setSort };
}
