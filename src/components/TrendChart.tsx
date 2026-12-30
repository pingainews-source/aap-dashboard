import { useWidth } from '../hooks/useWidth';
import { useTooltip } from './Tooltip';
import { fmt } from '../lib/metrics';

export interface TrendPoint { label: string; date: string; value: number }
export interface ExtraLine { label: string; color: string; points: TrendPoint[] }
interface Props {
  points: TrendPoint[];
  extra?: ExtraLine[];
  targets: { label: string; value: number; dashed?: boolean; opacity?: number }[];
  yMin?: number;
  yMax?: number;
}

const H = 220;
const PAD = { t: 16, r: 92, b: 28, l: 32 };

export function TrendChart({ points, targets, yMin = 40, yMax = 70, extra = [] }: Props) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const setTip = useTooltip();
  const allDates = [...new Set([...points, ...extra.flatMap((e) => e.points)].map((p) => p.date))].sort();
  const t0 = Date.parse(allDates[0]);
  const t1 = Date.parse(allDates[allDates.length - 1]);
  const xLabels = allDates.map((d) => ({ date: d, label: [...points, ...extra.flatMap((e) => e.points)].find((p) => p.date === d)!.label }));
  const x = (d: string) => PAD.l + ((Date.parse(d) - t0) / (t1 - t0)) * (w - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b);
  const ticks = [];
  for (let v = yMin; v <= yMax; v += 10) ticks.push(v);

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.value)}`).join('');
  const area = `${line}L${x(points[points.length - 1].date)},${y(yMin)}L${x(points[0].date)},${y(yMin)}Z`;

  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={H} role="img" aria-label="Average score by run against targets">
        <defs>
          <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.15" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => (
          <g key={v}>
            <line className="gridline" x1={PAD.l} x2={w - PAD.r} y1={y(v)} y2={y(v)} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="num">{v}</text>
          </g>
        ))}
        {targets.map((t) => (
          <g key={t.label} opacity={t.opacity ?? 1}>
            <line x1={PAD.l} x2={w - PAD.r} y1={y(t.value)} y2={y(t.value)} stroke="var(--target)" strokeWidth={1.5} strokeDasharray={t.dashed ? '4 3' : undefined} />
            <text x={w - PAD.r + 8} y={y(t.value) + 4} style={{ fill: 'var(--text-2)' }} className="num">
              {t.label} {fmt(t.value)}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#trendFill)" />
        {extra.map((e) => (
          <g key={e.label}>
            <path d={e.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)},${y(p.value)}`).join('')} fill="none" stroke={e.color} strokeWidth={2} strokeLinejoin="round" />
            {e.points.map((p) => (
              <g key={p.date}>
                <circle cx={x(p.date)} cy={y(p.value)} r={4} fill={e.color} stroke="var(--surface-1)" strokeWidth={2} />
                <text x={x(p.date)} y={y(p.value) + 18} textAnchor="middle" className="num" style={{ fill: e.color, fontWeight: 500 }}>{fmt(p.value)}</text>
                <rect
                  x={x(p.date) - 14}
                  y={y(p.value) - 14}
                  width={28}
                  height={28}
                  fill="transparent"
                  onMouseMove={(ev) => setTip({ x: ev.clientX, y: ev.clientY, title: `${e.label} · ${p.label}`, rows: [['Average score', fmt(p.value)]] })}
                  onMouseLeave={() => setTip(null)}
                />
              </g>
            ))}
          </g>
        ))}
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" />
        {xLabels.map((l, i) => (
          <text key={l.date} x={x(l.date)} y={H - 8} textAnchor={i === 0 ? 'start' : i === xLabels.length - 1 ? 'end' : 'middle'}>{l.label}</text>
        ))}
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={x(p.date)} cy={y(p.value)} r={4.5} fill="var(--accent)" stroke="var(--surface-1)" strokeWidth={2} />
            <text x={x(p.date)} y={y(p.value) - 10} textAnchor={i === 0 ? 'start' : 'middle'} style={{ fill: 'var(--text-1)', fontWeight: 500 }} className="num">
              {fmt(p.value)}
            </text>
            <rect
              x={x(p.date) - 24}
              y={PAD.t}
              width={48}
              height={H - PAD.t - PAD.b}
              fill="transparent"
              onMouseMove={(e) =>
                setTip({
                  x: e.clientX,
                  y: e.clientY,
                  title: `${p.label} run`,
                  rows: [['Average score', fmt(p.value)], ...targets.map((t) => [t.label, fmt(t.value)] as [string, string])],
                })
              }
              onMouseLeave={() => setTip(null)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
