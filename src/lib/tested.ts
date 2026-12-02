/**
 * आजच्या तपासलेल्या कल्पना: stocks where the rule that passed the Lab (both halves of the year) gives a signal on
 * the latest daily candle. Entry is the next session's open, so the levels use today's close as the reference.
 */
import type { Bar, MarketData } from './types';
import { atr, sma } from './indicators';
import { makeSignal, type Costs } from './strategy';
import { indexBars, toStrategy, type Variant } from './lab';
import { sizeForRisk } from './journal';

export interface TestedIdea {
  symbol: string;
  side: 'long' | 'short';
  asOf: number;
  entry: number;
  stop: number;
  target: number;
  qty: number;
  riskRs: number;
  capitalNeeded: number;
  variant: Variant;
}

const round = (n: number) => Math.round(n * 20) / 20;

/** NIFTY above (true) or below (false) its 20-day average; null when the index data is missing. */
export function marketAbove(data: MarketData, period = 20): boolean | null {
  const b = indexBars(data);
  if (!b || b.length <= period) return null;
  const c = b.map((x) => x.close);
  const s = sma(c, period)[c.length - 1];
  return s == null ? null : c[c.length - 1] > s;
}

export function testedIdeas(data: MarketData, v: Variant, costs: Costs, limit = 5): TestedIdea[] {
  const bench = indexBars(data);
  const s = toStrategy(v);
  const out: TestedIdea[] = [];
  const lastIdx = bench ? bench[bench.length - 1].ts : 0;
  for (const d of data.datasets) {
    if (d.segment !== 'EQ' || d.interval !== '1d' || d.bars.length < 60) continue;
    const bars: Bar[] = d.bars;
    const i = bars.length - 1;
    if (bench && bars[i].ts !== lastIdx) continue; // only stocks updated for the latest session
    if (!makeSignal(s, bars, bench)(i)) continue;
    const a = atr(bars, 14)[i];
    if (a == null) continue;
    const entry = bars[i].close;
    const dist = a * v.stop;
    const dir = v.side === 'long' ? 1 : -1;
    const stop = round(entry - dir * dist);
    const target = round(entry + dir * dist * v.r);
    let qty = sizeForRisk(costs.capital, costs.riskPct, entry, stop);
    if (qty * entry > costs.capital) qty = Math.floor(costs.capital / entry);
    if (qty < 1) continue;
    out.push({ symbol: d.symbol, side: v.side, asOf: bars[i].ts, entry, stop, target, qty, riskRs: qty * Math.abs(entry - stop), capitalNeeded: qty * entry, variant: v });
  }
  return out.slice(0, limit);
}
