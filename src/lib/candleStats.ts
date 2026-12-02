/**
 * "हा पॅटर्न खऱ्या शेअर्सवर कसा वागला?": find every Candlestick Pattern in the loaded daily data and measure
 * what the price did next. Entry is counted from the close of the candle after the pattern, the same day for
 * confirmed and unconfirmed cases, so the two groups can be compared fairly.
 */
import type { Bar, Dataset, MarketData } from './types';
import { detectPatterns, PATTERNS, type PatternBias, type PatternId } from './patterns';

export const HORIZON = 5;
export const MIN_CASES = 15;

export interface Example {
  symbol: string;
  bars: Bar[];
  /** index of the last pattern candle */
  end: number;
  start: number;
  /** close HORIZON candles after the pattern vs the pattern close, if known */
  after: number | null;
}

export interface Group {
  n: number;
  /** cases where the price moved the way the pattern hints */
  wins: number;
  /** average % move in the pattern's direction */
  avg: number;
}

export interface PatternStat {
  id: PatternId;
  bias: PatternBias;
  cases: number;
  confirmed: Group;
  unconfirmed: Group;
  /** for neutral patterns: how often the break was upward */
  upBreaks: number;
  /** seen both bullish and bearish (Marubozu can be green or red) */
  mixed: boolean;
  example: Example | null;
}

export interface CandleStats {
  symbols: number;
  /** share of all HORIZON-day windows that closed higher (the "coin toss" baseline) */
  baseUp: number;
  byId: Record<PatternId, PatternStat>;
}

export type Verdict = 'few' | 'edge' | 'coin';

const empty = (): Group => ({ n: 0, wins: 0, avg: 0 });

function add(g: Group, move: number) {
  g.avg = (g.avg * g.n + move) / (g.n + 1);
  g.n += 1;
  if (move > 0) g.wins += 1;
}

export const winRate = (g: Group) => (g.n ? (g.wins / g.n) * 100 : 0);

const daily = (data: MarketData): Dataset[] =>
  data.datasets.filter((d) => d.segment === 'EQ' && d.interval === '1d' && d.bars.length >= 30);

/** Did the candle after the pattern close beyond it? 1 = above the pattern high, -1 = below its low, 0 = neither. */
export function breakDir(bars: Bar[], start: number, end: number): -1 | 0 | 1 {
  const next = bars[end + 1];
  if (!next) return 0;
  let hi = -Infinity;
  let lo = Infinity;
  for (let k = start; k <= end; k++) {
    hi = Math.max(hi, bars[k].high);
    lo = Math.min(lo, bars[k].low);
  }
  if (next.close > hi) return 1;
  if (next.close < lo) return -1;
  return 0;
}

export function candleStats(data: MarketData, horizon = HORIZON): CandleStats {
  const sets = daily(data);
  const byId = {} as Record<PatternId, PatternStat>;
  for (const id of Object.keys(PATTERNS) as PatternId[])
    byId[id] = { id, bias: 'neutral', cases: 0, confirmed: empty(), unconfirmed: empty(), upBreaks: 0, mixed: false, example: null };
  let windows = 0;
  let ups = 0;

  for (const d of sets) {
    const b = d.bars;
    for (let i = 0; i + horizon < b.length; i++) {
      windows++;
      if (b[i + horizon].close > b[i].close) ups++;
    }
    for (let i = 6; i < b.length; i++) {
      for (const p of detectPatterns(b, i)) {
        const s = byId[p.id];
        if (s.cases && s.bias !== p.bias) s.mixed = true;
        s.bias = p.bias;
        const after = i + horizon < b.length ? (b[i + horizon].close / b[i].close - 1) * 100 : null;
        // keep the most recent example, preferring one where we can already see what happened next
        const ex = s.example;
        const better = !ex || (after != null && ex.after == null) || ((after != null) === (ex.after != null) && ex.bars[ex.end].ts < b[i].ts);
        if (better) s.example = { symbol: d.symbol, bars: b, start: p.start, end: i, after };
        const entry = i + 1;
        if (entry + horizon >= b.length) continue;
        const dir = breakDir(b, p.start, i);
        const raw = (b[entry + horizon].close / b[entry].close - 1) * 100;
        s.cases++;
        if (p.bias === 'neutral') {
          // no break means no trade; after a break, did the price keep going that way?
          if (dir !== 0) {
            if (dir === 1) s.upBreaks++;
            add(s.confirmed, raw * dir);
          }
          continue;
        }
        const want = p.bias === 'bullish' ? 1 : -1;
        add(dir === want ? s.confirmed : s.unconfirmed, raw * want);
      }
    }
  }
  return { symbols: sets.length, baseUp: windows ? (ups / windows) * 100 : 50, byId };
}

/** Honest one-word result: too few cases, a visible edge over the coin toss, or no real edge. */
export function verdictOf(s: PatternStat, baseUp: number): Verdict {
  const g = s.confirmed;
  if (g.n < MIN_CASES) return 'few';
  const base = s.mixed ? 50 : s.bias === 'bearish' ? 100 - baseUp : s.bias === 'bullish' ? baseUp : 50;
  return winRate(g) >= base + 5 && g.avg > 0 ? 'edge' : 'coin';
}
