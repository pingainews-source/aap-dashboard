import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  unit?: string;
  context?: ReactNode;
  children?: ReactNode;
}

export function Kpi({ label, value, unit, context, children }: Props) {
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value num">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {children}
      {context && <div className="kpi-ctx">{context}</div>}
    </div>
  );
}

/** Progress toward a value, with a gold tick at the target. */
export function Meter({ value, target, max = 100 }: { value: number; target: number; max?: number }) {
  return (
    <div className="meter" role="img" aria-label={`${value.toFixed(1)} against a target of ${target.toFixed(1)}`}>
      <span style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      <i style={{ left: `calc(${(target / max) * 100}% - 1px)` }} />
    </div>
  );
}
