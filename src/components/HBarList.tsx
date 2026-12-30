import type { ReactNode } from 'react';
import { useTooltip } from './Tooltip';

export interface HBarItem {
  key: string;
  label: ReactNode;
  value: number;
  target?: number;
  valueText: string;
  deltaText?: string;
  deltaClass?: string;
  tip: { title: string; rows: [string, string][] };
}

interface Props {
  items: HBarItem[];
  min?: number;
  max?: number;
  head?: [string, string, string];
  onItem?: (key: string) => void;
}

/** Horizontal bars on a shared axis that starts at `min`. Gold tick = target. */
export function HBarList({ items, min = 0, max = 100, head, onItem }: Props) {
  const setTip = useTooltip();
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
  return (
    <div className="hbars">
      {head && (
        <div className="hbars-head">
          <span>{head[0]}</span>
          <span />
          <span>{head[1]}</span>
          <span>{head[2]}</span>
        </div>
      )}
      {items.map((it) => (
        <div
          className={`hbar ${onItem ? 'click' : ''}`}
          key={it.key}
          role={onItem ? 'button' : undefined}
          tabIndex={onItem ? 0 : undefined}
          onClick={() => onItem?.(it.key)}
          onKeyDown={(e) => onItem && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onItem(it.key))}
          onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, ...it.tip })}
          onMouseLeave={() => setTip(null)}
        >
          <span className="lbl">{it.label}</span>
          <span className="track">
            <span className="fill" style={{ width: pos(it.value) }} />
            {it.target != null && <span className="tick" style={{ left: `calc(${pos(it.target)} - 1px)` }} />}
          </span>
          <span className="v num">{it.valueText}</span>
          <span className={`d num ${it.deltaClass ?? ''}`}>{it.deltaText ?? ''}</span>
        </div>
      ))}
    </div>
  );
}
