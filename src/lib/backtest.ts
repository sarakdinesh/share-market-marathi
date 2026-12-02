import type { Bar } from './types';
import { type Costs, type Strategy, makeSignal, stopDistance, warmup } from './strategy';

export type ExitReason = 'target' | 'stop' | 'time' | 'end';

export interface Trade {
  entryTs: number;
  exitTs: number;
  side: 'long' | 'short';
  qty: number;
  entry: number; // fill incl. slippage
  exit: number; // fill incl. slippage
  stop: number;
  target: number;
  gross: number; // before charges & slippage, ₹
  slippage: number; // ₹ cost of slippage
  charges: number; // brokerage + statutory, ₹
  net: number;
  rMultiple: number;
  reason: ExitReason;
  bars: number;
}

export interface BacktestResult {
  trades: Trade[];
  grossPnl: number;
  totalCharges: number;
  totalSlippage: number;
  netPnl: number;
  winRate: number; // %
  avgR: number;
  maxDrawdown: number; // ₹ (positive)
  maxDrawdownPct: number;
  profitFactor: number | null;
  equity: { ts: number; value: number }[];
  endCapital: number;
  returnPct: number;
  skippedNoRisk: number;
  sameBarStopAndTarget: number;
}

/**
 * Bar-by-bar backtest.
 * - Signal on bar i's close; entry at bar i+1's open (no look-ahead).
 * - Stop/target checked against each later bar's high/low. If both are touched in one bar
 *   we assume the stop was hit first (conservative) and count it.
 * - A gap through the stop fills at the open.
 * - Slippage worsens every fill by slippagePct; charges = brokerage per order + chargesPct of turnover per side.
 */
export function runBacktest(strategy: Strategy, bars: Bar[], costs: Costs, bench?: Bar[]): BacktestResult {
  const signal = makeSignal(strategy, bars, bench);
  const trades: Trade[] = [];
  const long = strategy.direction === 'long';
  const dir = long ? 1 : -1;
  let capital = costs.capital;
  const equity: { ts: number; value: number }[] = bars.length ? [{ ts: bars[0].ts, value: capital }] : [];
  let skippedNoRisk = 0;
  let sameBar = 0;
  const start = warmup(strategy);

  let i = Math.max(start, 1);
  while (i < bars.length - 1) {
    if (!signal(i)) {
      i++;
      continue;
    }
    const eb = bars[i + 1];
    const rawEntry = eb.open;
    const dist = stopDistance(strategy, bars, i, rawEntry);
    if (dist == null || dist <= 0) {
      skippedNoRisk++;
      i++;
      continue;
    }
    const stop = rawEntry - dir * dist;
    const target =
      strategy.target.kind === 'rMultiple' ? rawEntry + dir * dist * strategy.target.r : rawEntry * (1 + (dir * strategy.target.pct) / 100);
    const riskBudget = (capital * costs.riskPct) / 100;
    const qty = Math.floor(riskBudget / dist);
    if (qty < 1) {
      skippedNoRisk++;
      i++;
      continue;
    }
    let exitRaw = bars[bars.length - 1].close;
    let reason: ExitReason = 'end';
    let j = i + 1;
    for (; j < bars.length; j++) {
      const b = bars[j];
      const hitStop = long ? b.low <= stop : b.high >= stop;
      const hitTarget = long ? b.high >= target : b.low <= target;
      if (hitStop) {
        if (hitTarget) sameBar++;
        const gapped = long ? b.open < stop : b.open > stop;
        exitRaw = gapped && j > i + 1 ? b.open : stop;
        reason = 'stop';
        break;
      }
      if (hitTarget) {
        const gapped = long ? b.open > target : b.open < target;
        exitRaw = gapped && j > i + 1 ? b.open : target;
        reason = 'target';
        break;
      }
      if (j - (i + 1) + 1 >= strategy.maxHoldBars) {
        exitRaw = b.close;
        reason = 'time';
        break;
      }
    }
    if (j >= bars.length) j = bars.length - 1;
    const slip = costs.slippagePct / 100;
    const entryFill = rawEntry * (1 + dir * slip);
    const exitFill = exitRaw * (1 - dir * slip);
    const gross = dir * (exitRaw - rawEntry) * qty;
    const slippage = (Math.abs(entryFill - rawEntry) + Math.abs(exitFill - exitRaw)) * qty;
    const turnover = (entryFill + exitFill) * qty;
    const charges = 2 * costs.brokeragePerOrder + (turnover * costs.chargesPct) / 100;
    const net = gross - slippage - charges;
    capital += net;
    trades.push({
      entryTs: eb.ts,
      exitTs: bars[j].ts,
      side: strategy.direction,
      qty,
      entry: entryFill,
      exit: exitFill,
      stop,
      target,
      gross,
      slippage,
      charges,
      net,
      rMultiple: net / (dist * qty),
      reason,
      bars: j - (i + 1) + 1,
    });
    equity.push({ ts: bars[j].ts, value: capital });
    i = j + 1;
  }

  let peak = costs.capital;
  let maxDd = 0;
  let maxDdPct = 0;
  for (const p of equity) {
    peak = Math.max(peak, p.value);
    if (peak - p.value > maxDd) {
      maxDd = peak - p.value;
      maxDdPct = ((peak - p.value) / peak) * 100;
    }
  }
  const wins = trades.filter((t) => t.net > 0);
  const lossSum = -trades.filter((t) => t.net <= 0).reduce((a, t) => a + t.net, 0);
  const winSum = wins.reduce((a, t) => a + t.net, 0);
  const sum = (f: (t: Trade) => number) => trades.reduce((a, t) => a + f(t), 0);
  return {
    trades,
    grossPnl: sum((t) => t.gross),
    totalCharges: sum((t) => t.charges),
    totalSlippage: sum((t) => t.slippage),
    netPnl: sum((t) => t.net),
    winRate: trades.length ? (wins.length / trades.length) * 100 : 0,
    avgR: trades.length ? sum((t) => t.rMultiple) / trades.length : 0,
    maxDrawdown: maxDd,
    maxDrawdownPct: maxDdPct,
    profitFactor: lossSum > 0 ? winSum / lossSum : null,
    equity,
    endCapital: capital,
    returnPct: ((capital - costs.capital) / costs.capital) * 100,
    skippedNoRisk,
    sameBarStopAndTarget: sameBar,
  };
}
