import { useState } from 'react';
import { type Position, payoffAtExpiry, payoffToday } from '../lib/options';
import { fmtNum, inr, t } from '../i18n';
import { useWidth } from './useWidth';

interface Props {
  pos: Position;
  range: [number, number];
  breakevens: number[];
  height?: number;
}

export function PayoffChart({ pos, range, breakevens, height = 280 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const N = 120;
  const [lo, hi] = range;
  const xs = Array.from({ length: N + 1 }, (_, k) => lo + ((hi - lo) * k) / N);
  const exp = xs.map((p) => payoffAtExpiry(pos, p));
  const today = pos.daysToExpiry > 0 ? xs.map((p) => payoffToday(pos, p)) : null;
  const all = [...exp, ...(today ?? []), 0];
  let mn = Math.min(...all);
  let mx = Math.max(...all);
  const pad = (mx - mn) * 0.08 || 1;
  mn -= pad;
  mx += pad;
  const padL = 6;
  const padR = 64;
  const plotW = Math.max(60, width - padL - padR);
  const top = 8;
  const plotH = height - 30;
  const X = (p: number) => padL + ((p - lo) / (hi - lo)) * plotW;
  const Y = (v: number) => top + ((mx - v) / (mx - mn)) * (plotH - top);
  const line = (vals: number[]) => vals.map((v, k) => `${k ? 'L' : 'M'}${X(xs[k]).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const area = (sign: 1 | -1) =>
    `M${X(lo)},${Y(0)}` + exp.map((v, k) => `L${X(xs[k]).toFixed(1)},${Y(sign > 0 ? Math.max(v, 0) : Math.min(v, 0)).toFixed(1)}`).join('') + `L${X(hi)},${Y(0)}Z`;
  const yTicks = [mn + pad, 0, mx - pad].filter((v, i, a) => a.indexOf(v) === i);
  const xTicks = Array.from({ length: 4 }, (_, k) => lo + ((hi - lo) * k) / 3);

  const pick = (clientX: number, r: DOMRect) => {
    const k = Math.round(((clientX - r.left - padL) / plotW) * N);
    setHover(Math.min(Math.max(k, 0), N));
  };

  const hp = hover != null ? lo + ((hi - lo) * hover) / N : null;
  const hv = hp != null ? payoffAtExpiry(pos, hp) : null;
  const ht = hp != null && today ? payoffToday(pos, hp) : null;

  return (
    <figure className="chart" ref={ref}>
      <div className="chart-legend">
        <span><i className="sw" style={{ background: 'var(--accent)' }} />{t('payoff.legend.expiry')}</span>
        {today && <span><i className="sw dashed" style={{ background: 'var(--entry)' }} />{t('payoff.legend.today')}</span>}
      </div>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={t('payoff.aria')}
        onPointerDown={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
      >
        <path d={area(1)} className="pay-area profit" />
        <path d={area(-1)} className="pay-area loss" />
        {yTicks.map((v, k) => (
          <g key={k}>
            <line x1={padL} x2={padL + plotW} y1={Y(v)} y2={Y(v)} className={v === 0 ? 'zero' : 'grid'} />
            <text x={padL + plotW + 4} y={Y(v) + 4} className="axis">{fmtNum(v, 0)}</text>
          </g>
        ))}
        {xTicks.map((p, k) => (
          <text key={k} x={Math.min(X(p), padL + plotW - 34)} y={height - 6} className="axis">{fmtNum(p, 0)}</text>
        ))}
        <line x1={X(pos.spot)} x2={X(pos.spot)} y1={top} y2={plotH} className="spot" />
        <text x={Math.min(X(pos.spot) + 4, padL + plotW - 40)} y={top + 12} className="axis strong">{t('payoff.spot')}</text>
        {breakevens.filter((b) => b > lo && b < hi).map((b, k) => (
          <circle key={k} cx={X(b)} cy={Y(0)} r={4} className="be" />
        ))}
        <path d={line(exp)} className="pay-line" />
        {today && <path d={line(today)} className="pay-today" />}
        {hover != null && <line x1={X(hp!)} x2={X(hp!)} y1={top} y2={plotH} className="crosshair" />}
      </svg>
      {hp != null && hv != null && (
        <div className={`chart-tip ${hover! > N / 2 ? 'left' : 'right'}`} role="status">
          <div className="tip-date">{t('payoff.tip.at', { price: hp })}</div>
          <div className="tip-text">{t(hv >= 0 ? 'payoff.tip.profit' : 'payoff.tip.loss', { amt: Math.abs(hv) })}</div>
          {ht != null && <div className="tip-text muted">{t('payoff.tip.today', { amt: ht })}</div>}
        </div>
      )}
      <p className="chart-hint">{t('payoff.hint')}</p>
    </figure>
  );
}

export function EquityChart({ points, start }: { points: { ts: number; value: number }[]; start: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = 160;
  if (points.length < 2) return null;
  const vals = points.map((p) => p.value);
  const mn = Math.min(...vals, start);
  const mx = Math.max(...vals, start);
  const padR = 70;
  const W = Math.max(60, width - padR);
  const X = (i: number) => (i / (points.length - 1)) * W;
  const Y = (v: number) => 8 + ((mx - v) / (mx - mn || 1)) * (height - 24);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.value).toFixed(1)}`).join('');
  return (
    <figure className="chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={t('bt.equityAria')}>
        <line x1={0} x2={W} y1={Y(start)} y2={Y(start)} className="zero" />
        <path d={d} className="pay-line" />
        <text x={W + 4} y={Y(mx) + 10} className="axis">{inr(mx)}</text>
        <text x={W + 4} y={Y(mn)} className="axis">{inr(mn)}</text>
      </svg>
    </figure>
  );
}
