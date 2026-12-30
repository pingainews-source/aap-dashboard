import type { SortState } from '../hooks/useSort';

export function SortTh({ k, label, sort, onSort, num = true, text = false, title }: {
  k: string;
  label: string;
  sort: SortState;
  onSort: (k: string, text?: boolean) => void;
  num?: boolean;
  text?: boolean;
  title?: string;
}) {
  const on = sort.k === k;
  return (
    <th
      className={`sort ${num ? 'n' : ''}`}
      aria-sort={on ? (sort.desc ? 'descending' : 'ascending') : 'none'}
      title={title}
    >
      <button className="th-btn" onClick={() => onSort(k, text)}>
        {label}
        <span className="arrow" aria-hidden>{on ? (sort.desc ? '↓' : '↑') : '↕'}</span>
      </button>
    </th>
  );
}
