/** Strategy definitions (data only) and signal evaluation. */
import type { Bar } from './types';
import { atr, avgVolume, ema, priorHighest, priorLowest, rsi, sma } from './indicators';

export type EntryRule =
  | { kind: 'breakoutHigh'; lookback: number }
  | { kind: 'breakdownLow'; lookback: number }
  | { kind: 'closeAboveSma'; period: number }
  | { kind: 'emaCross'; fast: number; slow: number }
  | { kind: 'rsiCrossUp'; period: number; level: number }
  | { kind: 'rsiCrossDown'; period: number; level: number };

export type Filter =
  | { kind: 'volumeAbove'; mult: number; lookback: number }
  | { kind: 'trendSma'; period: number }
  | { kind: 'rsiBetween'; period: number; min: number; max: number }
  /** stock's return over `lookback` candles beats the index's (needs the NIFTY candles) */
  | { kind: 'relStrength'; lookback: number }
  /** the index itself closes above its SMA (long) or below it (short) */
  | { kind: 'marketTrend'; period: number };

export type StopRule = { kind: 'atr'; mult: number; period: number } | { kind: 'percent'; pct: number };
export type TargetRule = { kind: 'rMultiple'; r: number } | { kind: 'percent'; pct: number };

export interface Strategy {
  id: string;
  name: string;
  direction: 'long' | 'short';
  entry: EntryRule;
  filters: Filter[];
  stop: StopRule;
  target: TargetRule;
  maxHoldBars: number;
}

export interface Costs {
  capital: number;
  riskPct: number; // % of capital risked per trade
  brokeragePerOrder: number; // ₹ per executed order
  chargesPct: number; // STT + exchange + GST etc., % of turnover per side
  slippagePct: number; // % of price per side
}

export const DEFAULT_COSTS: Costs = {
  capital: 100000,
  riskPct: 1,
  brokeragePerOrder: 20,
  chargesPct: 0.05,
  slippagePct: 0.05,
};

export const STRATEGY_TEMPLATES: Strategy[] = [
  {
    id: 'tpl-breakout20',
    name: 'tpl.breakout20',
    direction: 'long',
    entry: { kind: 'breakoutHigh', lookback: 20 },
    filters: [{ kind: 'volumeAbove', mult: 1.5, lookback: 20 }],
    stop: { kind: 'atr', mult: 1.5, period: 14 },
    target: { kind: 'rMultiple', r: 2 },
    maxHoldBars: 15,
  },
  {
    id: 'tpl-emaCross',
    name: 'tpl.emaCross',
    direction: 'long',
    entry: { kind: 'emaCross', fast: 9, slow: 21 },
    filters: [{ kind: 'trendSma', period: 50 }],
    stop: { kind: 'atr', mult: 2, period: 14 },
    target: { kind: 'rMultiple', r: 2 },
    maxHoldBars: 20,
  },
  {
    id: 'tpl-rsiPullback',
    name: 'tpl.rsiPullback',
    direction: 'long',
    entry: { kind: 'rsiCrossUp', period: 14, level: 40 },
    filters: [{ kind: 'trendSma', period: 50 }],
    stop: { kind: 'percent', pct: 3 },
    target: { kind: 'percent', pct: 6 },
    maxHoldBars: 10,
  },
  {
    id: 'tpl-breakdown',
    name: 'tpl.breakdown',
    direction: 'short',
    entry: { kind: 'breakdownLow', lookback: 20 },
    filters: [],
    stop: { kind: 'atr', mult: 1.5, period: 14 },
    target: { kind: 'rMultiple', r: 2 },
    maxHoldBars: 10,
  },
];

/** Pre-computes indicator series and returns a per-bar signal function. `bench` = index candles (NIFTY 50). */
export function makeSignal(strategy: Strategy, bars: Bar[], bench?: Bar[]): (i: number) => boolean {
  const closes = bars.map((b) => b.close);
  const benchAt = bench ? new Map(bench.map((b, k) => [b.ts, k])) : null;
  const benchCloses = bench?.map((b) => b.close) ?? [];
  const cache = new Map<string, (number | null)[]>();
  const get = (k: string, f: () => (number | null)[]) => {
    if (!cache.has(k)) cache.set(k, f());
    return cache.get(k)!;
  };
  const e = strategy.entry;
  const entryOk = (i: number): boolean => {
    if (i < 1) return false;
    switch (e.kind) {
      case 'breakoutHigh': {
        const h = priorHighest(bars, i, e.lookback);
        return h != null && bars[i].close > h;
      }
      case 'breakdownLow': {
        const l = priorLowest(bars, i, e.lookback);
        return l != null && bars[i].close < l;
      }
      case 'closeAboveSma': {
        const s = get(`sma${e.period}`, () => sma(closes, e.period));
        return s[i] != null && s[i - 1] != null && bars[i].close > s[i]! && bars[i - 1].close <= s[i - 1]!;
      }
      case 'emaCross': {
        const f = get(`ema${e.fast}`, () => ema(closes, e.fast));
        const s = get(`ema${e.slow}`, () => ema(closes, e.slow));
        return [f[i], s[i], f[i - 1], s[i - 1]].every((x) => x != null) && f[i]! > s[i]! && f[i - 1]! <= s[i - 1]!;
      }
      case 'rsiCrossUp': {
        const r = get(`rsi${e.period}`, () => rsi(closes, e.period));
        return r[i] != null && r[i - 1] != null && r[i - 1]! < e.level && r[i]! >= e.level;
      }
      case 'rsiCrossDown': {
        const r = get(`rsi${e.period}`, () => rsi(closes, e.period));
        return r[i] != null && r[i - 1] != null && r[i - 1]! > e.level && r[i]! <= e.level;
      }
    }
  };
  const filterOk = (i: number) =>
    strategy.filters.every((f) => {
      switch (f.kind) {
        case 'volumeAbove': {
          const av = avgVolume(bars, i, f.lookback);
          return av != null && bars[i].volume != null && bars[i].volume! >= f.mult * av;
        }
        case 'trendSma': {
          const s = get(`sma${f.period}`, () => sma(closes, f.period));
          return s[i] != null && (strategy.direction === 'long' ? bars[i].close > s[i]! : bars[i].close < s[i]!);
        }
        case 'rsiBetween': {
          const r = get(`rsi${f.period}`, () => rsi(closes, f.period));
          return r[i] != null && r[i]! >= f.min && r[i]! <= f.max;
        }
        case 'relStrength': {
          // without the index we cannot tell, so the filter does not pass
          const k = benchAt?.get(bars[i].ts);
          if (k == null || k < f.lookback || i < f.lookback) return false;
          const mine = bars[i].close / bars[i - f.lookback].close;
          const idx = benchCloses[k] / benchCloses[k - f.lookback];
          return strategy.direction === 'long' ? mine > idx : mine < idx;
        }
        case 'marketTrend': {
          const k = benchAt?.get(bars[i].ts);
          if (k == null) return false;
          const s = get(`bsma${f.period}`, () => sma(benchCloses, f.period))[k];
          return s != null && (strategy.direction === 'long' ? benchCloses[k] > s : benchCloses[k] < s);
        }
      }
    });
  return (i) => entryOk(i) && filterOk(i);
}

export function stopDistance(strategy: Strategy, bars: Bar[], i: number, price: number): number | null {
  if (strategy.stop.kind === 'percent') return (price * strategy.stop.pct) / 100;
  const a = atr(bars, strategy.stop.period)[i];
  return a == null ? null : a * strategy.stop.mult;
}

/** Bars needed before the first possible signal. */
export function warmup(strategy: Strategy): number {
  const e = strategy.entry;
  const n = [
    'lookback' in e ? e.lookback : 0,
    'period' in e ? e.period + 1 : 0,
    'slow' in e ? e.slow : 0,
    ...strategy.filters.map((f) => ('lookback' in f ? f.lookback : f.period + 1)),
    strategy.stop.kind === 'atr' ? strategy.stop.period + 1 : 0,
  ];
  return Math.max(...n);
}
