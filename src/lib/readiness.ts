/**
 * The three-step path: शिका → सराव (paper trading) → छोटे खरे व्यवहार.
 * Real money is suggested only after practice shows a profit with discipline.
 */
import type { Msg } from './types';
import { journalStats, pnl, rMultiple, type JournalEntry } from './journal';

export const PRACTICE_MIN_TRADES = 30;
export const PLAN_MIN_PCT = 80;

export interface Check {
  ok: boolean;
  msg: Msg;
}

export interface Path {
  stage: 1 | 2 | 3;
  learn: { done: number; total: number; ok: boolean };
  practice: { checks: Check[]; ok: boolean; closed: number };
  real: { closed: number; net: number; avgR: number; warn: boolean };
}

export const isReal = (e: JournalEntry) => e.mode === 'real';

export function pathStatus(journal: JournalEntry[], beginnerIds: string[], progress: Record<string, { done: boolean }>): Path {
  const done = beginnerIds.filter((id) => progress[id]?.done).length;
  const learnOk = done === beginnerIds.length;
  const paper = journalStats(journal.filter((e) => !isReal(e)));
  const checks: Check[] = [
    { ok: paper.closed >= PRACTICE_MIN_TRADES, msg: { key: 'path.check.count', params: { n: paper.closed, min: PRACTICE_MIN_TRADES } } },
    { ok: paper.closed > 0 && paper.net > 0, msg: { key: 'path.check.net', params: { net: paper.net } } },
    { ok: paper.closed > 0 && paper.avgR > 0, msg: { key: 'path.check.avgR', params: { r: paper.avgR } } },
    { ok: paper.closed > 0 && paper.planRate >= PLAN_MIN_PCT, msg: { key: 'path.check.plan', params: { pct: paper.planRate, min: PLAN_MIN_PCT } } },
  ];
  const practiceOk = checks.every((c) => c.ok);
  const real = journalStats(journal.filter(isReal));
  return {
    stage: !learnOk ? 1 : !practiceOk ? 2 : 3,
    learn: { done, total: beginnerIds.length, ok: learnOk },
    practice: { checks, ok: practiceOk, closed: paper.closed },
    real: { closed: real.closed, net: real.net, avgR: real.avgR, warn: real.closed >= 10 && real.avgR < 0 },
  };
}

/** Running profit/loss after each closed trade, oldest first (for the equity curve). */
export function equityCurve(entries: JournalEntry[]): { ts: number; value: number; r: number }[] {
  const closed = entries.filter((e) => e.status === 'closed' && e.exit != null).sort((a, b) => (a.closedAt ?? 0) - (b.closedAt ?? 0));
  let v = 0;
  return closed.map((e) => {
    v += pnl(e)!;
    return { ts: e.closedAt ?? e.openedAt, value: v, r: rMultiple(e) ?? 0 };
  });
}

/** Largest fall from a peak in the running profit/loss, in ₹. */
export function maxDrawdown(curve: { value: number }[]): number {
  let peak = 0;
  let dd = 0;
  for (const p of curve) {
    peak = Math.max(peak, p.value);
    dd = Math.max(dd, peak - p.value);
  }
  return dd;
}
