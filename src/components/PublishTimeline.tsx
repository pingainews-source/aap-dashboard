import { useWidth } from '../hooks/useWidth';
import { useTooltip } from './Tooltip';
import { RUN_DATES, fmtDate } from '../lib/content';

interface Day { date: string; third: number; own: number }

const H = 220;
const PAD = { t: 28, r: 12, b: 28, l: 32 };
const DAY = 86400000;

/** Articles published per day, with the scoring runs marked as vertical lines. */
export function PublishTimeline({ days, start, end }: { days: Day[]; start: string; end: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const setTip = useTooltip();
  const t0 = Date.parse(start), t1 = Date.parse(end);
  const nDays = Math.round((t1 - t0) / DAY) + 1;
  const iw = w - PAD.l - PAD.r;
  const bw = Math.max(3, iw / nDays - 2);
  const x = (d: string) => PAD.l + ((Date.parse(d) - t0) / DAY) * (iw / nDays);
  const max = Math.max(4, ...days.map((d) => d.third + d.own));
  const top = Math.ceil(max / 4) * 4;
  const y = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
  const ticks = [0, top / 2, top];
  const weekTicks: string[] = [];
  for (let t = t0; t <= t1; t += 7 * DAY) weekTicks.push(new Date(t).toISOString().slice(0, 10));

  return (
    <div ref={ref}>
      <svg className="chart" width={w} height={H} role="img" aria-label="Articles published per day with scoring runs marked">
        {ticks.map((v) => (
          <g key={v}>
            <line className="gridline" x1={PAD.l} x2={w - PAD.r} y1={y(v)} y2={y(v)} />
            <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="num">{v}</text>
          </g>
        ))}
        {RUN_DATES.filter((r) => r.date >= start && r.date <= end).map((r) => (
          <g key={r.date}>
            <line x1={x(r.date) + bw / 2} x2={x(r.date) + bw / 2} y1={PAD.t - 12} y2={H - PAD.b} stroke="var(--target)" strokeDasharray="3 3" />
            <text x={x(r.date) + bw / 2} y={PAD.t - 16} textAnchor="middle" style={{ fill: 'var(--target)' }}>{r.label} run</text>
          </g>
        ))}
        {days.map((d) => {
          const own = d.own, third = d.third;
          const yThird = y(third), yOwn = y(third + own);
          return (
            <g key={d.date}
              onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, title: fmtDate(d.date), rows: [['Third-party articles', String(third)], ['Own-site posts', String(own)]] })}
              onMouseLeave={() => setTip(null)}>
              <rect x={x(d.date) - 2} y={PAD.t} width={bw + 4} height={H - PAD.t - PAD.b} fill="transparent" />
              {third > 0 && <rect x={x(d.date)} y={yThird} width={bw} height={y(0) - yThird} rx={Math.min(3, bw / 2)} fill="var(--accent)" />}
              {own > 0 && <rect x={x(d.date)} y={yOwn} width={bw} height={Math.max(0, yThird - yOwn - (third > 0 ? 2 : 0))} rx={Math.min(3, bw / 2)} fill="#00a888" />}
            </g>
          );
        })}
        <line x1={PAD.l} x2={w - PAD.r} y1={y(0)} y2={y(0)} stroke="var(--border)" />
        {weekTicks.map((d) => (
          <text key={d} x={x(d) + bw / 2} y={H - 8} textAnchor="middle">{fmtDate(d)}</text>
        ))}
      </svg>
      <div className="legend">
        <span><i className="swatch" style={{ background: 'var(--accent)', width: 10, height: 10, borderRadius: 2 }} />Third-party articles</span>
        <span><i className="swatch" style={{ background: '#00a888', width: 10, height: 10, borderRadius: 2 }} />Own-site posts</span>
        <span style={{ color: 'var(--target)' }}><i className="swatch dash" /><span className="muted">Scoring run</span></span>
      </div>
    </div>
  );
}
