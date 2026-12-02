import type { Bar } from './types';
import { istDayKey } from './time';

export type Series = (number | null)[];

export function sma(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function ema(values: number[], period: number): Series {
  const out: Series = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder's RSI. */
export function rsi(closes: number[], period = 14): Series {
  const out: Series = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const ch = closes[i] - closes[i - 1];
    if (ch >= 0) gain += ch;
    else loss -= ch;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < closes.length; i++) {
    const ch = closes[i] - closes[i - 1];
    gain = (gain * (period - 1) + Math.max(ch, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-ch, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

/** Wilder's ATR. */
export function atr(bars: Bar[], period = 14): Series {
  const out: Series = new Array(bars.length).fill(null);
  if (bars.length <= period) return out;
  const tr = bars.map((b, i) =>
    i === 0
      ? b.high - b.low
      : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close)),
  );
  let prev = tr.slice(1, period + 1).reduce((a, b) => a + b, 0) / period;
  out[period] = prev;
  for (let i = period + 1; i < bars.length; i++) {
    prev = (prev * (period - 1) + tr[i]) / period;
    out[i] = prev;
  }
  return out;
}

/** Intraday VWAP, reset at the start of each IST session. Needs volume. */
export function vwap(bars: Bar[]): Series {
  const out: Series = new Array(bars.length).fill(null);
  let day = '';
  let pv = 0;
  let vol = 0;
  bars.forEach((b, i) => {
    const k = istDayKey(b.ts);
    if (k !== day) {
      day = k;
      pv = 0;
      vol = 0;
    }
    const v = b.volume ?? 0;
    pv += ((b.high + b.low + b.close) / 3) * v;
    vol += v;
    out[i] = vol > 0 ? pv / vol : null;
  });
  return out;
}

/** Highest high of the `period` bars before index i (excluding i). */
export function priorHighest(bars: Bar[], i: number, period: number): number | null {
  if (i < period) return null;
  let h = -Infinity;
  for (let j = i - period; j < i; j++) h = Math.max(h, bars[j].high);
  return h;
}

export function priorLowest(bars: Bar[], i: number, period: number): number | null {
  if (i < period) return null;
  let l = Infinity;
  for (let j = i - period; j < i; j++) l = Math.min(l, bars[j].low);
  return l;
}

export function avgVolume(bars: Bar[], i: number, period: number): number | null {
  if (i < period) return null;
  let s = 0;
  for (let j = i - period; j < i; j++) {
    if (bars[j].volume == null) return null;
    s += bars[j].volume!;
  }
  return s / period;
}

/** Group intraday bars into IST sessions, preserving order. */
export function groupBySession(bars: Bar[]): { day: string; bars: Bar[] }[] {
  const out: { day: string; bars: Bar[] }[] = [];
  for (const b of bars) {
    const k = istDayKey(b.ts);
    const last = out[out.length - 1];
    if (last && last.day === k) last.bars.push(b);
    else out.push({ day: k, bars: [b] });
  }
  return out;
}

/** Aggregate intraday bars into daily OHLCV bars (one per IST session). */
export function toDaily(bars: Bar[]): Bar[] {
  return groupBySession(bars).map(({ bars: s }) => ({
    ts: s[0].ts,
    open: s[0].open,
    high: Math.max(...s.map((b) => b.high)),
    low: Math.min(...s.map((b) => b.low)),
    close: s[s.length - 1].close,
    volume: s.every((b) => b.volume != null) ? s.reduce((a, b) => a + (b.volume ?? 0), 0) : undefined,
    oi: s[s.length - 1].oi,
  }));
}
