/** Tiny single-colour trend line across runs. Nulls are skipped. */
export function Sparkline({ values, width = 64, height = 24, min = 30, max = 85, target }: {
  values: (number | null)[];
  width?: number;
  height?: number;
  min?: number;
  max?: number;
  target?: number | null;
}) {
  const pts = values
    .map((v, i) => (v == null ? null : [2 + (i / (values.length - 1)) * (width - 4), 2 + (1 - (v - min) / (max - min)) * (height - 4)]))
    .filter((p): p is number[] => p != null);
  const ty = target != null ? 2 + (1 - (target - min) / (max - min)) * (height - 4) : null;
  return (
    <svg width={width} height={height} aria-hidden style={{ display: 'block' }}>
      {ty != null && <line x1={0} x2={width} y1={ty} y2={ty} stroke="var(--target)" strokeOpacity={0.6} strokeDasharray="2 2" />}
      {pts.length > 1 && <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth={1.5} strokeLinejoin="round" />}
      {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.5} fill="var(--accent)" />}
    </svg>
  );
}
