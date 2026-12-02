export interface JournalEntry {
  id: string;
  symbol: string;
  side: 'long' | 'short';
  qty: number;
  entry: number;
  stop: number;
  target: number;
  openedAt: number;
  setupId?: string;
  reason: string;
  status: 'open' | 'closed';
  exit?: number;
  closedAt?: number;
  lesson?: string;
  mood?: 'calm' | 'fearful' | 'greedy' | 'impatient';
  followedPlan?: boolean;
  /** 'paper' = practice (default), 'real' = a real trade with real money */
  mode?: 'paper' | 'real';
  /** close automatically when daily prices reach the Stop Loss or Target */
  autoTrack?: boolean;
  exitReason?: 'stop' | 'target' | 'manual';
  /** Intraday (same day), Delivery / swing (several days) or F&O */
  segment?: TradeSegment;
  /** what went wrong, ticked when closing the trade */
  mistakes?: Mistake[];
  /** all 5 pre-trade checklist questions were answered yes */
  checklist?: boolean;
}

export type TradeSegment = 'intraday' | 'delivery' | 'fno';
export const SEGMENTS: TradeSegment[] = ['intraday', 'delivery', 'fno'];

export type Mistake = 'noPlan' | 'early' | 'movedStop' | 'noStop' | 'exitEarly' | 'oversize' | 'revenge' | 'fomo' | 'tip';
export const MISTAKES: Mistake[] = ['noPlan', 'early', 'movedStop', 'noStop', 'exitEarly', 'oversize', 'revenge', 'fomo', 'tip'];

export function riskAmount(e: Pick<JournalEntry, 'qty' | 'entry' | 'stop'>): number {
  return Math.abs(e.entry - e.stop) * e.qty;
}

export function rewardAmount(e: Pick<JournalEntry, 'qty' | 'entry' | 'target'>): number {
  return Math.abs(e.target - e.entry) * e.qty;
}

export function pnl(e: JournalEntry): number | null {
  if (e.exit == null) return null;
  return (e.side === 'long' ? e.exit - e.entry : e.entry - e.exit) * e.qty;
}

export function rMultiple(e: JournalEntry): number | null {
  const p = pnl(e);
  const r = riskAmount(e);
  return p == null || r === 0 ? null : p / r;
}

/** Quantity so that hitting the stop loses at most riskPct of capital. */
export function sizeForRisk(capital: number, riskPct: number, entry: number, stop: number): number {
  const per = Math.abs(entry - stop);
  if (per <= 0) return 0;
  return Math.max(0, Math.floor((capital * riskPct) / 100 / per));
}

export function validateTrade(e: Pick<JournalEntry, 'side' | 'qty' | 'entry' | 'stop' | 'target' | 'symbol'>): string[] {
  const errs: string[] = [];
  if (!e.symbol.trim()) errs.push('journal.err.symbol');
  if (!(e.qty > 0)) errs.push('journal.err.qty');
  if (!(e.entry > 0)) errs.push('journal.err.entry');
  if (e.side === 'long' && !(e.stop < e.entry)) errs.push('journal.err.stopLong');
  if (e.side === 'short' && !(e.stop > e.entry)) errs.push('journal.err.stopShort');
  if (e.side === 'long' && !(e.target > e.entry)) errs.push('journal.err.targetLong');
  if (e.side === 'short' && !(e.target < e.entry)) errs.push('journal.err.targetShort');
  return errs;
}

export function journalStats(entries: JournalEntry[]) {
  const closed = entries.filter((e) => e.status === 'closed' && e.exit != null);
  const pnls = closed.map((e) => pnl(e)!);
  const wins = pnls.filter((p) => p > 0).length;
  const rs = closed.map((e) => rMultiple(e)).filter((r): r is number => r != null);
  return {
    closed: closed.length,
    open: entries.filter((e) => e.status === 'open').length,
    net: pnls.reduce((a, b) => a + b, 0),
    winRate: closed.length ? (wins / closed.length) * 100 : 0,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    planRate: closed.length ? (closed.filter((e) => e.followedPlan).length / closed.length) * 100 : 0,
  };
}
