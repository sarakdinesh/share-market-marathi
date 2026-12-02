/**
 * Practice (paper) trades that close themselves on real daily prices: the first later candle that
 * touches the Stop Loss or the Target closes the trade. If one candle touches both, the Stop Loss is
 * assumed (we can't know which came first; same rule as the Backtest). Gaps fill at the open.
 */
import type { MarketData } from './types';
import type { JournalEntry } from './journal';
import { istDayKey } from './time';

export function autoCloseTrades(entries: JournalEntry[], data: MarketData): { entries: JournalEntry[]; closed: JournalEntry[] } {
  const closed: JournalEntry[] = [];
  const out = entries.map((e) => {
    if (e.status !== 'open' || !e.autoTrack) return e;
    const ds = data.datasets.find((d) => d.symbol === e.symbol && d.interval === '1d');
    if (!ds) return e;
    const startDay = istDayKey(e.openedAt);
    for (const b of ds.bars) {
      if (istDayKey(b.ts) <= startDay) continue;
      const long = e.side === 'long';
      const hitStop = long ? b.low <= e.stop : b.high >= e.stop;
      const hitTarget = long ? b.high >= e.target : b.low <= e.target;
      if (!hitStop && !hitTarget) continue;
      let exit: number;
      let reason: JournalEntry['exitReason'];
      if (hitStop) {
        exit = long ? Math.min(b.open, e.stop) : Math.max(b.open, e.stop);
        reason = 'stop';
      } else {
        exit = long ? Math.max(b.open, e.target) : Math.min(b.open, e.target);
        reason = 'target';
      }
      const c: JournalEntry = { ...e, status: 'closed', exit, closedAt: b.ts, exitReason: reason, followedPlan: e.followedPlan ?? true };
      closed.push(c);
      return c;
    }
    return e;
  });
  return { entries: out, closed };
}
