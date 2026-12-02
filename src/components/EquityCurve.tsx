import { fmtNum, inr, t } from '../i18n';

/** Small line of a running total (₹ profit/loss, or R) after each closed trade. */
export function EquityCurve({ points, unit = 'inr', label }: { points: { value: number }[]; unit?: 'inr' | 'R'; label?: string }) {
  if (points.length < 2) return <p className="small muted">{t('pr.curve.empty')}</p>;
  const vals = [0, ...points.map((p) => p.value)];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const W = 320;
  const H = 110;
  const pad = 6;
  const x = (i: number) => pad + (i / (vals.length - 1)) * (W - 2 * pad);
  const y = (v: number) => (max === min ? H / 2 : pad + ((max - v) / (max - min)) * (H - 2 * pad));
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = vals[vals.length - 1];
  return (
    <figure className="equity">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label ?? t('pr.curve.aria')}>
        <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} className="zero" />
        <path d={d} className={last >= 0 ? 'line gain' : 'line loss'} />
      </svg>
      <figcaption className={`small ${last >= 0 ? 'gain' : 'loss'}`}>{unit === 'R' ? `${fmtNum(last, 2)}R` : inr(last)}</figcaption>
    </figure>
  );
}
