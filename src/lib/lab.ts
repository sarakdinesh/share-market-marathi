/**
 * Setup सुधारणा प्रयोगशाळा: try many small changes to the 20-day High Breakout on every stock, after costs,
 * and keep only a change that made money in BOTH halves of the year. Choosing on one half and checking on the
 * other is the simplest guard against picking a rule that only worked by luck.
 */
import type { Bar, Dataset, MarketData } from './types';
import { runBacktest } from './backtest';
import type { Costs, Filter, Strategy } from './strategy';

export type Side = 'long' | 'short';

export interface Variant {
  id: string;
  side: Side;
  stop: number;
  r: number;
  hold: number;
  volume: boolean;
  rs: boolean;
  market: boolean;
}

export interface Half {
  n: number;
  avgR: number;
  winRate: number;
}

export interface VariantResult {
  v: Variant;
  all: Half;
  h1: Half;
  h2: Half;
  robust: boolean;
}

export interface LabResult {
  symbols: number;
  splitTs: number;
  fromTs: number;
  toTs: number;
  baseline: VariantResult | null;
  /** robust variants, best first (by the weaker of the two halves) */
  robust: VariantResult[];
  tested: number;
  best: VariantResult | null;
}

export const MIN_HALF = 20;
const INDEX = ['NIFTY 50', 'NIFTY', 'DEMO 50'];

export const BASELINE: Variant = { id: 'long-s1.5-r2-h15', side: 'long', stop: 1.5, r: 2, hold: 15, volume: false, rs: false, market: false };

export const SHORT_BASELINE: Variant = { ...BASELINE, id: 'short-s1.5-r2-h10', side: 'short', hold: 10 };

export function variants(side: Side = 'long'): Variant[] {
  const out: Variant[] = [];
  for (const stop of [1.5, 2])
    for (const r of [2, 3])
      for (const hold of [10, 20])
        for (const volume of [false, true])
          for (const rs of [false, true])
            for (const market of [false, true])
              out.push({ side, id: `${side}-s${stop}-r${r}-h${hold}${volume ? '-v' : ''}${rs ? '-rs' : ''}${market ? '-m' : ''}`, stop, r, hold, volume, rs, market });
  return out;
}

export function toStrategy(v: Variant): Strategy {
  const filters: Filter[] = [];
  if (v.volume) filters.push({ kind: 'volumeAbove', mult: 1.5, lookback: 20 });
  if (v.rs) filters.push({ kind: 'relStrength', lookback: 63 });
  if (v.market) filters.push({ kind: 'marketTrend', period: 20 });
  return {
    id: `lab-${v.id}`,
    name: v.side === 'long' ? 'tpl.breakout20' : 'tpl.breakdown',
    direction: v.side,
    entry: v.side === 'long' ? { kind: 'breakoutHigh', lookback: 20 } : { kind: 'breakdownLow', lookback: 20 },
    filters,
    stop: { kind: 'atr', mult: v.stop, period: 14 },
    target: { kind: 'rMultiple', r: v.r },
    maxHoldBars: v.hold,
  };
}

export const indexBars = (data: MarketData): Bar[] | undefined =>
  data.datasets.find((d) => d.interval === '1d' && INDEX.includes(d.symbol.toUpperCase()))?.bars;

const stocks = (data: MarketData): Dataset[] => data.datasets.filter((d) => d.segment === 'EQ' && d.interval === '1d' && d.bars.length >= 60);

function half(rs: number[]): Half {
  return {
    n: rs.length,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    winRate: rs.length ? (rs.filter((x) => x > 0).length / rs.length) * 100 : 0,
  };
}

export function isRobust(h1: Half, h2: Half): boolean {
  return h1.n >= MIN_HALF && h2.n >= MIN_HALF && h1.avgR > 0 && h2.avgR > 0;
}

export function testVariant(v: Variant, sets: Dataset[], bench: Bar[] | undefined, costs: Costs, splitTs: number): VariantResult {
  const s = toStrategy(v);
  const a: number[] = [];
  const b: number[] = [];
  for (const d of sets) {
    for (const tr of runBacktest(s, d.bars, costs, bench).trades) {
      if (tr.reason === 'end') continue;
      (tr.entryTs < splitTs ? a : b).push(tr.rMultiple);
    }
  }
  const h1 = half(a);
  const h2 = half(b);
  return { v, all: half([...a, ...b]), h1, h2, robust: isRobust(h1, h2) };
}

export function runLab(data: MarketData, costs: Costs, side: Side = 'long', list: Variant[] = variants(side)): LabResult {
  const sets = stocks(data);
  const bench = indexBars(data);
  let fromTs = Infinity;
  let toTs = 0;
  for (const d of sets) {
    fromTs = Math.min(fromTs, d.bars[0].ts);
    toTs = Math.max(toTs, d.bars[d.bars.length - 1].ts);
  }
  if (!sets.length) return { symbols: 0, splitTs: 0, fromTs: 0, toTs: 0, baseline: null, robust: [], tested: 0, best: null };
  const splitTs = (fromTs + toTs) / 2;
  const results = list.map((v) => testVariant(v, sets, bench, costs, splitTs));
  const robust = results.filter((r) => r.robust).sort((x, y) => Math.min(y.h1.avgR, y.h2.avgR) - Math.min(x.h1.avgR, x.h2.avgR));
  return {
    symbols: sets.length,
    splitTs,
    fromTs,
    toTs,
    baseline: testVariant(side === 'long' ? BASELINE : SHORT_BASELINE, sets, bench, costs, splitTs),
    robust,
    tested: results.length,
    best: robust[0] ?? null,
  };
}
