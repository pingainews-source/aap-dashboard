import { useWidth } from '../hooks/useWidth';
import { useTooltip } from './Tooltip';
import { fmt } from '../lib/metrics';

export interface RunSeries { key: string; label: string; color: string }
export interface GroupDatum {
  name: string;
  n: number;
  values: Record<string, number | null>; // by series key
  exp45: number;
  exp90: number;
  note?: Record<string, string>; // extra tooltip line per series
}

const H = 260;
const PAD = { t: 20, r: 12, b: 40, l: 36 };

/**
 * Grouped columns per run (oldest → newest, light ramp gets brighter),
 * with the 45-day target (solid gold) and 90-day goal (dashed gold) drawn across each group.
 */
export function RunsByGroupChart({ groups, series, max = 80, unitLabel }: { groups: GroupDatum[]; series: RunSeries[]; max?: number; unitLabel?: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const setTip = useTooltip();
  const innerW = w - PAD.l - PAD.r;
  const gw = innerW / groups.length;
  const gpad = Math.min(28, gw * 0.18);
  const gap = 2;
  const bw = Math.max(6, (gw - gpad * 2 - gap * (series.length - 1)) / series.length);
  const y = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const ticks = [];
  for (let v = 0; v <= max; v += 20) ticks.push(v);
  const last = series[series.length - 1].key;

  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={H} role="img" aria-label="Average score by priority for each run, with 45-day and 90-day benchmarks">
        {ticks.map((v) => (
          <g key={v}>
            <line className="gridline" x1={PAD.l} x2={w - PAD.r} y1={y(v)} y2={y(v)} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="num">{v}</text>
          </g>
        ))}
        {groups.map((g, gi) => {
          const gx = PAD.l + gi * gw;
          const x0 = gx + gpad;
          const x1 = gx + gw - gpad;
          return (
            <g key={g.name}>
              {series.map((s, si) => {
                const v = g.values[s.key];
                if (v == null || !Number.isFinite(v)) return null;
                const x = x0 + si * (bw + gap);
                const top = y(v);
                const h = y(0) - top;
                const r = Math.min(4, bw / 2, h);
                return (
                  <g key={s.key}>
                    <path
                      d={`M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${y(0)} Z`}
                      fill={s.color}
                      onMouseMove={(e) =>
                        setTip({
                          x: e.clientX,
                          y: e.clientY,
                          title: `${g.name} · ${s.label}`,
                          rows: [
                            ['Average score', fmt(v)],
                            ['45-day target', fmt(g.exp45)],
                            ['90-day goal', fmt(g.exp90)],
                            ...(g.note?.[s.key] ? [['', g.note[s.key]] as [string, string]] : []),
                          ],
                        })
                      }
                      onMouseLeave={() => setTip(null)}
                    />
                    {s.key === last && (
                      <text x={x + bw / 2} y={top - 6} textAnchor="middle" className="num" style={{ fill: 'var(--text-1)', fontWeight: 500 }}>{fmt(v)}</text>
                    )}
                  </g>
                );
              })}
              <line x1={x0 - 6} x2={x1 + 6} y1={y(g.exp45)} y2={y(g.exp45)} stroke="var(--target)" strokeWidth={2} />
              <line x1={x0 - 6} x2={x1 + 6} y1={y(g.exp90)} y2={y(g.exp90)} stroke="var(--target)" strokeWidth={2} strokeDasharray="5 3" opacity={0.75} />
              <text x={gx + gw / 2} y={H - 20} textAnchor="middle" style={{ fill: 'var(--text-1)' }}>{g.name}</text>
              <text x={gx + gw / 2} y={H - 6} textAnchor="middle" className="num">{g.n} {unitLabel ?? 'versions'}</text>
            </g>
          );
        })}
        <line x1={PAD.l} x2={w - PAD.r} y1={y(0)} y2={y(0)} stroke="var(--border)" />
      </svg>
      <div className="legend">
        {series.map((s) => (
          <span key={s.key}><i className="swatch" style={{ background: s.color, height: 10, width: 10, borderRadius: 2 }} />{s.label}</span>
        ))}
        <span><i className="swatch" style={{ background: 'var(--target)' }} />45-day target</span>
        <span style={{ color: 'var(--target)' }}><i className="swatch dash" /><span className="muted">90-day goal</span></span>
      </div>
    </div>
  );
}
