import { useMemo } from 'react';
import type { Fill } from '../lib/color';
import { useTooltip } from './Tooltip';
import { useSort } from '../hooks/useSort';
import { SortTh } from './SortTh';

export interface HeatRow {
  name: string;
  cells: { value: number; n: number }[];
}

interface Props {
  rows: HeatRow[];
  cols: string[];
  fill: (v: number) => Fill;
  format: (v: number) => string;
  tipRows?: (row: string, col: string, cell: { value: number; n: number }) => [string, string][];
  rowHead?: string;
  onCell?: (row: string, col: string) => void;
  rowOrder?: (name: string) => number;
}

/** Table heatmap; every value printed so colour never carries meaning alone. Click a header to sort rows. */
export function Heatmap({ rows, cols, fill, format, tipRows, rowHead = '', onCell, rowOrder }: Props) {
  const setTip = useTooltip();
  const acc = useMemo(() => {
    const a: Record<string, (r: HeatRow) => number | string | null> = {
      name: (r) => (rowOrder ? String(rowOrder(r.name)).padStart(3, '0') : '') + r.name,
      avg: (r) => {
        const v = r.cells.filter((c) => c.n).map((c) => c.value);
        return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
      },
    };
    cols.forEach((_c, i) => (a[`c${i}`] = (r) => (r.cells[i].n ? r.cells[i].value : null)));
    return a;
  }, [cols, rowOrder]);
  const { sorted, sort, toggle } = useSort(rows, acc, { k: 'name', desc: false });

  return (
    <div className="scroll">
      <table className="heat">
        <thead>
          <tr>
            <SortTh k="name" label={rowHead} sort={sort} onSort={toggle} num={false} text />
            {cols.map((c, i) => (
              <SortTh key={c} k={`c${i}`} label={c} sort={sort} onSort={toggle} />
            ))}
            <SortTh k="avg" label="Row avg" sort={sort} onSort={toggle} />
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => {
            const avg = acc.avg(r) as number | null;
            return (
              <tr key={r.name}>
                <td className="name">{r.name}</td>
                {r.cells.map((c, i) => {
                  const f = fill(c.value);
                  return (
                    <td
                      key={cols[i]}
                      className={`n num cell ${onCell && c.n ? 'click' : ''}`}
                      style={{ background: c.n ? f.bg : 'transparent', color: c.n ? f.fg : 'var(--text-3)' }}
                      onClick={() => c.n && onCell?.(r.name, cols[i])}
                      onMouseMove={(e) =>
                        setTip({
                          x: e.clientX,
                          y: e.clientY,
                          title: `${r.name} · ${cols[i]}`,
                          rows: [...(tipRows ? tipRows(r.name, cols[i], c) : [['Value', format(c.value)], ['Prompt versions', String(c.n)]] as [string, string][]), ...(onCell && c.n ? [['', 'Click to open prompts'] as [string, string]] : [])],
                        })
                      }
                      onMouseLeave={() => setTip(null)}
                    >
                      {c.n ? format(c.value) : '–'}
                    </td>
                  );
                })}
                <td className="n num muted">{avg == null ? '–' : format(avg)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function HeatLegend({ stops, labels }: { stops: string[]; labels: string[] }) {
  return (
    <div className="heat-legend">
      <span className="ramp" style={{ background: `linear-gradient(90deg, ${stops.join(',')})` }} />
      <span className="ramp-labels num">
        {labels.map((l) => (
          <span key={l}>{l}</span>
        ))}
      </span>
    </div>
  );
}
