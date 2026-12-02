/**
 * Candlestick pattern detection (pure logic). Names match the glossary terms exactly.
 * Thresholds follow common textbook definitions; a pattern is only a hint and needs confirmation.
 */
import type { Bar } from './types';

export type PatternId =
  | 'morningStar'
  | 'eveningStar'
  | 'threeWhiteSoldiers'
  | 'threeBlackCrows'
  | 'bullishEngulfing'
  | 'bearishEngulfing'
  | 'piercingLine'
  | 'darkCloudCover'
  | 'bullishHarami'
  | 'bearishHarami'
  | 'tweezerBottom'
  | 'tweezerTop'
  | 'hammer'
  | 'hangingMan'
  | 'invertedHammer'
  | 'shootingStar'
  | 'marubozu'
  | 'doji'
  | 'spinningTop';

export type PatternBias = 'bullish' | 'bearish' | 'neutral';

export interface PatternInfo {
  term: string; // glossary term
  candles: 1 | 2 | 3;
}

export const PATTERNS: Record<PatternId, PatternInfo> = {
  morningStar: { term: 'Morning Star', candles: 3 },
  eveningStar: { term: 'Evening Star', candles: 3 },
  threeWhiteSoldiers: { term: 'Three White Soldiers', candles: 3 },
  threeBlackCrows: { term: 'Three Black Crows', candles: 3 },
  bullishEngulfing: { term: 'Bullish Engulfing', candles: 2 },
  bearishEngulfing: { term: 'Bearish Engulfing', candles: 2 },
  piercingLine: { term: 'Piercing Line', candles: 2 },
  darkCloudCover: { term: 'Dark Cloud Cover', candles: 2 },
  bullishHarami: { term: 'Bullish Harami', candles: 2 },
  bearishHarami: { term: 'Bearish Harami', candles: 2 },
  tweezerBottom: { term: 'Tweezer Bottom', candles: 2 },
  tweezerTop: { term: 'Tweezer Top', candles: 2 },
  hammer: { term: 'Hammer', candles: 1 },
  hangingMan: { term: 'Hanging Man', candles: 1 },
  invertedHammer: { term: 'Inverted Hammer', candles: 1 },
  shootingStar: { term: 'Shooting Star', candles: 1 },
  marubozu: { term: 'Marubozu', candles: 1 },
  doji: { term: 'Doji', candles: 1 },
  spinningTop: { term: 'Spinning Top', candles: 1 },
};

export interface DetectedPattern {
  id: PatternId;
  bias: PatternBias;
  /** index of the first candle of the pattern */
  start: number;
  end: number;
}

const body = (b: Bar) => Math.abs(b.close - b.open);
const range = (b: Bar) => b.high - b.low;
const upper = (b: Bar) => b.high - Math.max(b.open, b.close);
const lower = (b: Bar) => Math.min(b.open, b.close) - b.low;
const green = (b: Bar) => b.close > b.open;
const red = (b: Bar) => b.close < b.open;
const mid = (b: Bar) => (b.open + b.close) / 2;
const bodyTop = (b: Bar) => Math.max(b.open, b.close);
const bodyBot = (b: Bar) => Math.min(b.open, b.close);

/** Trend before index s: compares the close just before the pattern with the close ~5 candles earlier. */
export function priorTrend(bars: Bar[], s: number): 'up' | 'down' | 'flat' {
  if (s < 3) return 'flat';
  const a = bars[Math.max(0, s - 6)].close;
  const b = bars[s - 1].close;
  const ch = (b - a) / a;
  if (ch <= -0.01) return 'down';
  if (ch >= 0.01) return 'up';
  return 'flat';
}

/** Patterns that END at index i, strongest (most candles) first. */
export function detectPatterns(bars: Bar[], i = bars.length - 1): DetectedPattern[] {
  const out: DetectedPattern[] = [];
  if (i < 0 || i >= bars.length) return out;
  const c = bars[i];
  const add = (id: PatternId, bias: PatternBias, len: number) => out.push({ id, bias, start: i - len + 1, end: i });

  // three-candle
  if (i >= 2) {
    const a = bars[i - 2];
    const b = bars[i - 1];
    const trend = priorTrend(bars, i - 2);
    if (red(a) && body(a) >= 0.5 * range(a) && body(b) <= 0.35 * body(a) && green(c) && c.close > mid(a) && trend !== 'up')
      add('morningStar', 'bullish', 3);
    if (green(a) && body(a) >= 0.5 * range(a) && body(b) <= 0.35 * body(a) && red(c) && c.close < mid(a) && trend !== 'down')
      add('eveningStar', 'bearish', 3);
    const soldiers = [a, b, c].every((x) => green(x) && body(x) >= 0.5 * range(x) && upper(x) <= 0.35 * body(x));
    if (soldiers && b.close > a.close && c.close > b.close && b.open >= a.open && c.open >= b.open && b.open <= a.close && c.open <= b.close)
      add('threeWhiteSoldiers', 'bullish', 3);
    const crows = [a, b, c].every((x) => red(x) && body(x) >= 0.5 * range(x) && lower(x) <= 0.35 * body(x));
    if (crows && b.close < a.close && c.close < b.close && b.open <= a.open && c.open <= b.open && b.open >= a.close && c.open >= b.close)
      add('threeBlackCrows', 'bearish', 3);
  }

  // two-candle
  if (i >= 1) {
    const p = bars[i - 1];
    const trend = priorTrend(bars, i - 1);
    const tol = c.close * 0.0015;
    if (red(p) && green(c) && c.open <= p.close && c.close >= p.open && body(c) > body(p)) add('bullishEngulfing', 'bullish', 2);
    else if (green(p) && red(c) && c.open >= p.close && c.close <= p.open && body(c) > body(p)) add('bearishEngulfing', 'bearish', 2);
    if (red(p) && body(p) >= 0.5 * range(p) && green(c) && c.open < p.close && c.close > mid(p) && c.close < p.open) add('piercingLine', 'bullish', 2);
    if (green(p) && body(p) >= 0.5 * range(p) && red(c) && c.open > p.close && c.close < mid(p) && c.close > p.open) add('darkCloudCover', 'bearish', 2);
    if (red(p) && body(p) >= 0.5 * range(p) && green(c) && bodyTop(c) <= p.open && bodyBot(c) >= p.close && body(c) <= 0.6 * body(p)) add('bullishHarami', 'bullish', 2);
    if (green(p) && body(p) >= 0.5 * range(p) && red(c) && bodyTop(c) <= p.close && bodyBot(c) >= p.open && body(c) <= 0.6 * body(p)) add('bearishHarami', 'bearish', 2);
    if (red(p) && green(c) && Math.abs(p.low - c.low) <= tol && trend === 'down') add('tweezerBottom', 'bullish', 2);
    if (green(p) && red(c) && Math.abs(p.high - c.high) <= tol && trend === 'up') add('tweezerTop', 'bearish', 2);
  }

  // single-candle
  const r = range(c);
  if (r > 0) {
    const bd = body(c);
    const trend = priorTrend(bars, i);
    const smallTop = upper(c) <= Math.max(bd * 0.5, r * 0.1);
    const smallBottom = lower(c) <= Math.max(bd * 0.5, r * 0.1);
    if (bd <= 0.1 * r) add('doji', 'neutral', 1);
    else if (bd >= 0.9 * r) add('marubozu', green(c) ? 'bullish' : 'bearish', 1);
    else if (lower(c) >= 2 * bd && smallTop) {
      if (trend === 'down') add('hammer', 'bullish', 1);
      else if (trend === 'up') add('hangingMan', 'bearish', 1);
    } else if (upper(c) >= 2 * bd && smallBottom) {
      if (trend === 'down') add('invertedHammer', 'bullish', 1);
      else if (trend === 'up') add('shootingStar', 'bearish', 1);
    } else if (bd <= 0.3 * r && upper(c) >= 0.25 * r && lower(c) >= 0.25 * r) add('spinningTop', 'neutral', 1);
  }
  return out;
}
