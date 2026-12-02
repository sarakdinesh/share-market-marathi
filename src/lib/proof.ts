/**
 * "हा Setup खरंच चालतो का?": run each daily setup's rule over the past year of every stock's daily candles,
 * with brokerage, charges and slippage, and summarise the combined result. Uses the same Backtest engine.
 */
import type { MarketData } from './types';
import type { RuleId } from './setups';
import { runBacktest, type Trade } from './backtest';
import type { Costs, Strategy } from './strategy';

export type ProofRule = Extract<RuleId, 'high20Breakout' | 'rsiPullback'>;
export const PROOF_RULES: ProofRule[] = ['high20Breakout', 'rsiPullback'];

/** The setup rules written as Backtest strategies (entry next morning at the open). */
export const PROOF_STRATEGY: Record<ProofRule, Strategy> = {
  high20Breakout: {
    id: 'proof-high20', name: 'tpl.breakout20', direction: 'long',
    entry: { kind: 'breakoutHigh', lookback: 20 }, filters: [],
    stop: { kind: 'atr', mult: 1.5, period: 14 }, target: { kind: 'rMultiple', r: 2 }, maxHoldBars: 15,
  },
  rsiPullback: {
    id: 'proof-rsi', name: 'tpl.rsiPullback', direction: 'long',
    entry: { kind: 'rsiCrossUp', period: 14, level: 40 }, filters: [{ kind: 'trendSma', period: 50 }],
    stop: { kind: 'atr', mult: 1.5, period: 14 }, target: { kind: 'rMultiple', r: 2 }, maxHoldBars: 10,
  },
};

export type Verdict = 'works' | 'weak' | 'unclear';

export interface Proof {
  rule: ProofRule;
  symbols: number;
  trades: number;
  winRate: number;
  avgR: number;
  /** net ₹ if every signal had been taken with the user's capital and risk % (each stock separately) */
  net: number;
  profitFactor: number | null;
  verdict: Verdict;
  fromTs: number;
  toTs: number;
  /** running total of R over all trades, in time order */
  curve: { ts: number; r: number }[];
  bySymbol: { symbol: string; trades: number; avgR: number }[];
}

export const MIN_TRADES = 20;

export function verdictFor(trades: number, avgR: number): Verdict {
  if (trades < MIN_TRADES) return 'unclear';
  if (avgR >= 0.1) return 'works';
  if (avgR <= 0) return 'weak';
  return 'unclear';
}

export function proveRule(data: MarketData, rule: ProofRule, costs: Costs): Proof {
  const all: (Trade & { symbol: string })[] = [];
  const bySymbol: Proof['bySymbol'] = [];
  let symbols = 0;
  let fromTs = Infinity;
  let toTs = 0;
  for (const ds of data.datasets) {
    if (ds.interval !== '1d' || ds.segment !== 'EQ' || ds.bars.length < 60) continue;
    symbols++;
    fromTs = Math.min(fromTs, ds.bars[0].ts);
    toTs = Math.max(toTs, ds.bars[ds.bars.length - 1].ts);
    const r = runBacktest(PROOF_STRATEGY[rule], ds.bars, costs);
    const closed = r.trades.filter((t) => t.reason !== 'end');
    for (const t of closed) all.push({ ...t, symbol: ds.symbol });
    if (closed.length) bySymbol.push({ symbol: ds.symbol, trades: closed.length, avgR: closed.reduce((a, t) => a + t.rMultiple, 0) / closed.length });
  }
  all.sort((a, b) => a.exitTs - b.exitTs);
  const wins = all.filter((t) => t.net > 0);
  const losses = all.filter((t) => t.net <= 0);
  const avgR = all.length ? all.reduce((a, t) => a + t.rMultiple, 0) / all.length : 0;
  const lossSum = -losses.reduce((a, t) => a + t.net, 0);
  let run = 0;
  return {
    rule,
    symbols,
    trades: all.length,
    winRate: all.length ? (wins.length / all.length) * 100 : 0,
    avgR,
    net: all.reduce((a, t) => a + t.net, 0),
    profitFactor: lossSum > 0 ? wins.reduce((a, t) => a + t.net, 0) / lossSum : null,
    verdict: verdictFor(all.length, avgR),
    fromTs: Number.isFinite(fromTs) ? fromTs : 0,
    toTs,
    curve: all.map((t) => ({ ts: t.exitTs, r: (run += t.rMultiple) })),
    bySymbol: bySymbol.sort((a, b) => b.avgR - a.avgR),
  };
}

export function proveAll(data: MarketData, costs: Costs): Partial<Record<ProofRule, Proof>> {
  const out: Partial<Record<ProofRule, Proof>> = {};
  for (const r of PROOF_RULES) out[r] = proveRule(data, r, costs);
  return out;
}
