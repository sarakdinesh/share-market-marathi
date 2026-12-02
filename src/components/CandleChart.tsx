import { useMemo, useState } from 'react';
import type { Bar, Msg } from '../lib/types';
import { sma, vwap } from '../lib/indicators';
import { fmtDate, fmtDateTime, fmtNum, inr, t } from '../i18n';
import { istDayKey } from '../lib/time';
import { useWidth } from './useWidth';
import { tm } from './Msg';

export interface Line {
  price: number;
  label: Msg | string;
  tone: 'entry' | 'stop' | 'target' | 'ref';
}
export interface Note {
  ts: number;
  price: number;
  label: Msg | string;
  tone: 'good' | 'bad' | 'info';
}

interface Props {
  bars: Bar[];
  intraday: boolean;
  lines?: Line[];
  notes?: Note[];
  showVwap?: boolean;
  smaPeriod?: number;
  height?: number;
  title?: string;
  /** bars before this index are used only to compute indicators */
  startIndex?: number;
  /** shade candles [from, to] (indices into the visible bars), e.g. a candlestick pattern */
  highlight?: [number, number];
  /** small picture mode: no dates on the x-axis and no usage hint */
  compact?: boolean;
}

const toneVar: Record<string, string> = {
  entry: 'var(--entry)',
  stop: 'var(--loss)',
  target: 'var(--gain)',
  ref: 'var(--muted)',
  good: 'var(--gain)',
  bad: 'var(--loss)',
  info: 'var(--accent)',
};

const lbl = (l: Msg | string) => (typeof l === 'string' ? l : tm(l));

export function CandleChart({ bars: all, intraday, lines = [], notes = [], showVwap, smaPeriod, height = 300, title, startIndex = 0, highlight, compact }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const vw = useMemo(() => (showVwap ? vwap(all) : null), [all, showVwap]);
  const ma = useMemo(() => (smaPeriod ? sma(all.map((b) => b.close), smaPeriod) : null), [all, smaPeriod]);
  const bars = all.slice(startIndex);
  const hasVol = bars.some((b) => b.volume != null);

  const padR = 62;
  const padL = 6;
  const priceH = hasVol ? height * 0.72 : height - 22;
  const volTop = priceH + 8;
  const volH = height - volTop - 20;
  const plotW = Math.max(60, width - padL - padR);
  const step = plotW / Math.max(bars.length, 1);
  const bw = Math.max(1.5, Math.min(12, step * 0.7));

  const prices = [
    ...bars.flatMap((b) => [b.high, b.low]),
    ...lines.map((l) => l.price),
    ...(vw ? (vw.slice(startIndex).filter((x) => x != null) as number[]) : []),
  ];
  let lo = Math.min(...prices);
  let hi = Math.max(...prices);
  const padP = (hi - lo) * 0.06 || hi * 0.01;
  lo -= padP;
  hi += padP;
  const y = (p: number) => 6 + ((hi - p) / (hi - lo)) * (priceH - 12);
  const x = (i: number) => padL + step * i + step / 2;
  const maxV = Math.max(1, ...bars.map((b) => b.volume ?? 0));

  const ticks = 4;
  const yTicks = Array.from({ length: ticks + 1 }, (_, k) => lo + ((hi - lo) * k) / ticks);

  // X labels: day boundaries (intraday) or ~5 evenly spaced dates.
  const xLabels: { i: number; text: string }[] = [];
  if (intraday) {
    bars.forEach((b, i) => {
      if (i === 0 || istDayKey(b.ts) !== istDayKey(bars[i - 1].ts)) xLabels.push({ i, text: fmtDate(b.ts) });
    });
  } else {
    const n = Math.min(4, bars.length);
    for (let k = 0; k < n; k++) {
      const i = Math.round(((bars.length - 1) * k) / Math.max(n - 1, 1));
      xLabels.push({ i, text: fmtDate(bars[i].ts) });
    }
  }

  const path = (series: (number | null)[] | null) => {
    if (!series) return '';
    let d = '';
    series.slice(startIndex).forEach((v, i) => {
      if (v == null) return;
      d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    });
    return d;
  };

  const noteIdx = notes.map((n) => ({ ...n, i: bars.findIndex((b) => b.ts === n.ts) })).filter((n) => n.i >= 0);

  const onMove = (clientX: number, rect: DOMRect) => {
    const i = Math.floor((clientX - rect.left - padL) / step);
    // Touching the price axis on the right shows the latest candle.
    setHover(bars.length ? Math.min(Math.max(i, 0), bars.length - 1) : null);
  };

  const hb = hover != null ? bars[hover] : null;
  const hvw = hover != null && vw ? vw[hover + startIndex] : null;

  return (
    <figure className="chart" ref={ref}>
      {title && <figcaption className="chart-title">{title}</figcaption>}
      <div className="chart-legend">
        <span><i className="sw" style={{ background: 'var(--gain)' }} />Price</span>
        {hasVol && <span><i className="sw" style={{ background: 'var(--vol)' }} />Volume</span>}
        {showVwap && <span><i className="sw" style={{ background: 'var(--vwap)' }} />VWAP</span>}
        {smaPeriod && <span><i className="sw" style={{ background: 'var(--sma)' }} />SMA {smaPeriod}</span>}
      </div>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={t('chart.aria')}
        onPointerDown={(e) => onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerMove={(e) => onMove(e.clientX, e.currentTarget.getBoundingClientRect())}
        // On touch screens keep the tooltip after the finger lifts; only a real mouse leaving hides it.
        onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(null)}
      >
        {yTicks.map((p, k) => (
          <g key={k}>
            <line x1={padL} x2={padL + plotW} y1={y(p)} y2={y(p)} className="grid" />
            <text x={padL + plotW + 4} y={y(p) + 4} className="axis">{fmtNum(p, hi > 2000 ? 0 : 2)}</text>
          </g>
        ))}
        {highlight && (
          <rect
            x={x(highlight[0]) - step / 2}
            y={2}
            width={step * (highlight[1] - highlight[0] + 1)}
            height={priceH - 4}
            className="highlight"
            rx={6}
          />
        )}
        {!compact && xLabels.map((l) => (
          <text key={l.i} x={Math.min(x(l.i), padL + plotW - 30)} y={height - 4} className="axis" textAnchor="start">{l.text}</text>
        ))}
        {hasVol &&
          bars.map((b, i) => {
            const h = ((b.volume ?? 0) / maxV) * volH;
            return <rect key={`v${i}`} x={x(i) - bw / 2} y={volTop + volH - h} width={bw} height={h} className={b.close >= b.open ? 'vol up' : 'vol down'} />;
          })}
        {bars.map((b, i) => {
          const up = b.close >= b.open;
          const top = y(Math.max(b.open, b.close));
          const bh = Math.max(1, Math.abs(y(b.open) - y(b.close)));
          return (
            <g key={i} className={up ? 'candle up' : 'candle down'}>
              <line x1={x(i)} x2={x(i)} y1={y(b.high)} y2={y(b.low)} />
              <rect x={x(i) - bw / 2} y={top} width={bw} height={bh} />
            </g>
          );
        })}
        {ma && <path d={path(ma)} className="ind sma" />}
        {vw && <path d={path(vw)} className="ind vwap" />}
        {lines.map((l, k) => (
          <g key={`l${k}`}>
            <line x1={padL} x2={padL + plotW} y1={y(l.price)} y2={y(l.price)} stroke={toneVar[l.tone]} strokeDasharray="5 4" strokeWidth={1.3} />
            <text x={padL + 4} y={y(l.price) - 4} className="line-label" fill={toneVar[l.tone]}>{lbl(l.label)}</text>
          </g>
        ))}
        {noteIdx.map((n, k) => (
          <g key={`n${k}`}>
            <circle cx={x(n.i)} cy={y(n.price)} r={9} fill={toneVar[n.tone]} opacity={0.9} />
            <text x={x(n.i)} y={y(n.price) + 4} className="note-num" textAnchor="middle">{k + 1}</text>
          </g>
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={0} y2={height - 18} className="crosshair" />}
      </svg>
      {hb && (
        <div className={`chart-tip ${hover! > bars.length / 2 ? 'left' : 'right'}`} role="status">
          <div className="tip-date">{intraday ? fmtDateTime(hb.ts) : fmtDate(hb.ts)}</div>
          <div className="tip-grid">
            <span>Open</span><b>{inr(hb.open)}</b>
            <span>High</span><b>{inr(hb.high)}</b>
            <span>Low</span><b>{inr(hb.low)}</b>
            <span>Close</span><b>{inr(hb.close)}</b>
            {hb.volume != null && (<><span>Volume</span><b>{fmtNum(hb.volume, 0)}</b></>)}
            {hvw != null && (<><span>VWAP</span><b>{inr(hvw)}</b></>)}
          </div>
          <div className="tip-text">
            {t(hb.close >= hb.open ? 'chart.tip.green' : 'chart.tip.red', { diff: Math.abs(hb.close - hb.open) })}
          </div>
        </div>
      )}
      {noteIdx.length > 0 && (
        <ol className="chart-notes">
          {noteIdx.map((n, k) => (
            <li key={k} className={`tone-${n.tone}`}>
              <span className="note-badge">{k + 1}</span>
              {lbl(n.label)}
            </li>
          ))}
        </ol>
      )}
      {!compact && <p className="chart-hint">{t('chart.hint')}</p>}
    </figure>
  );
}
