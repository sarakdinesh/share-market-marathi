/**
 * "तुम्ही काय कराल?" chart practice on real past data: find days when a stock closed above its 20-day High,
 * show the chart up to that day, and after the user decides, reveal what the next candles did.
 */
import type { Bar, MarketData } from './types';
import { atr, avgVolume, priorHighest, rsi } from './indicators';

export interface Drill {
  symbol: string;
  datasetId: string;
  /** index of the signal day in the dataset */
  i: number;
  entry: number;
  stop: number;
  target: number;
  level: number;
  volX: number | null;
  rsi: number | null;
  outcome: 'target' | 'stop' | 'open';
  exit: number;
  exitIndex: number;
  /** result in R (1R = the planned loss) if the trade was taken */
  r: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
export const DRILL_FORWARD = 15;

export function drillAt(bars: Bar[], i: number, symbol: string, datasetId: string): Drill | null {
  if (i < 30 || i >= bars.length - 1) return null;
  const level = priorHighest(bars, i, 20);
  if (level == null || bars[i].close <= level) return null;
  const a = atr(bars, 14)[i];
  if (!a) return null;
  const entry = bars[i].close;
  const stop = round2(entry - 1.5 * a);
  const target = round2(entry + 3 * a);
  const av = avgVolume(bars, i, 20);
  const v = bars[i].volume;
  const r = rsi(bars.map((b) => b.close), 14)[i];
  let outcome: Drill['outcome'] = 'open';
  let exit = bars[Math.min(bars.length - 1, i + DRILL_FORWARD)].close;
  let exitIndex = Math.min(bars.length - 1, i + DRILL_FORWARD);
  for (let j = i + 1; j <= Math.min(bars.length - 1, i + DRILL_FORWARD); j++) {
    const b = bars[j];
    if (b.low <= stop) {
      outcome = 'stop';
      exit = Math.min(b.open, stop);
      exitIndex = j;
      break;
    }
    if (b.high >= target) {
      outcome = 'target';
      exit = Math.max(b.open, target);
      exitIndex = j;
      break;
    }
  }
  return {
    symbol,
    datasetId,
    i,
    entry,
    stop,
    target,
    level,
    volX: v != null && av ? v / av : null,
    rsi: r ?? null,
    outcome,
    exit,
    exitIndex,
    r: (exit - entry) / (entry - stop),
  };
}

/** All past breakout days with at least a few candles after them. */
export function findDrills(data: MarketData): Drill[] {
  const out: Drill[] = [];
  for (const ds of data.datasets) {
    if (ds.interval !== '1d' || ds.segment !== 'EQ' || ds.bars.length < 50) continue;
    // Skip consecutive breakout days of the same move: keep the first day of each run.
    let lastI = -10;
    for (let i = 30; i < ds.bars.length - 5; i++) {
      const d = drillAt(ds.bars, i, ds.symbol, ds.id);
      if (!d) continue;
      if (i - lastI > 5) out.push(d);
      lastI = i;
    }
  }
  return out;
}

export interface DrillCheck {
  ok: boolean | null;
  key: 'volume' | 'rs' | 'market' | 'rsi';
  value?: number;
}

/**
 * "का?": the three conditions the Setup Lab found useful (Volume, strength vs NIFTY, market trend), plus
 * RSI, as they stood on the signal day. Explains a loss or a skipped winner in the Lab's own terms.
 */
export function drillWhy(d: Drill, bars: Bar[], bench?: Bar[]): DrillCheck[] {
  const i = d.i;
  const out: DrillCheck[] = [{ key: 'volume', ok: d.volX == null ? null : d.volX >= 1.5, value: d.volX ?? undefined }];
  const k = bench ? bench.findIndex((b) => b.ts === bars[i].ts) : -1;
  if (bench && k >= 63 && i >= 63) {
    const rs = (bars[i].close / bars[i - 63].close - bench[k].close / bench[k - 63].close) * 100;
    out.push({ key: 'rs', ok: rs > 0, value: rs });
  } else out.push({ key: 'rs', ok: null });
  if (bench && k >= 20) {
    let s = 0;
    for (let j = k - 19; j <= k; j++) s += bench[j].close;
    out.push({ key: 'market', ok: bench[k].close > s / 20 });
  } else out.push({ key: 'market', ok: null });
  if (d.rsi != null) out.push({ key: 'rsi', ok: d.rsi <= 75, value: d.rsi });
  return out;
}
