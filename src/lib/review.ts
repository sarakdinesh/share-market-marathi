/** Weekly review of practice (or real) trades: what happened, what worked, and one thing to work on. */
import type { Msg } from './types';
import { pnl, riskAmount, rMultiple, type JournalEntry } from './journal';
import { DAY_MS, istParts, istToMs } from './time';

export interface WeekReview {
  from: number; // Monday 00:00 IST
  to: number; // next Monday 00:00 IST
  closed: number;
  opened: number;
  net: number;
  winRate: number;
  avgR: number;
  best?: JournalEntry;
  worst?: JournalEntry;
  byRule: { rule: string; trades: number; net: number }[];
  planBroken: { trades: number; net: number };
  /** losses bigger than the planned risk (Stop Loss moved or ignored) */
  bigLosses: number;
  focus: Msg[];
}

/** Monday 00:00 IST of the week containing `ms`, shifted by `offset` weeks. */
export function weekStart(ms: number, offset = 0): number {
  const p = istParts(ms);
  const monday = istToMs(p.y, p.m, p.d) - ((p.dow + 6) % 7) * DAY_MS;
  return monday + offset * 7 * DAY_MS;
}

export function weekReview(entries: JournalEntry[], from: number): WeekReview {
  const to = from + 7 * DAY_MS;
  const closed = entries.filter((e) => e.status === 'closed' && e.exit != null && (e.closedAt ?? 0) >= from && (e.closedAt ?? 0) < to);
  const opened = entries.filter((e) => e.openedAt >= from && e.openedAt < to).length;
  const pn = closed.map((e) => pnl(e)!);
  const rs = closed.map((e) => rMultiple(e) ?? 0);
  const net = pn.reduce((a, b) => a + b, 0);
  const sorted = [...closed].sort((a, b) => pnl(b)! - pnl(a)!);
  const rules = new Map<string, { trades: number; net: number }>();
  for (const e of closed) {
    const rule = e.setupId?.split('|')[0] ?? 'manual';
    const r = rules.get(rule) ?? { trades: 0, net: 0 };
    r.trades++;
    r.net += pnl(e)!;
    rules.set(rule, r);
  }
  const broken = closed.filter((e) => e.followedPlan === false);
  const bigLosses = closed.filter((e) => pnl(e)! < -riskAmount(e) * 1.1).length;
  const winRate = closed.length ? (pn.filter((p) => p > 0).length / closed.length) * 100 : 0;

  // One or two clear things to work on next week, most important first.
  const focus: Msg[] = [];
  if (closed.length === 0) focus.push({ key: opened === 0 ? 'rv.focus.start' : 'rv.focus.wait' });
  if (bigLosses > 0) focus.push({ key: 'rv.focus.stop', params: { n: bigLosses } });
  if (broken.length > 0) focus.push({ key: 'rv.focus.plan', params: { n: broken.length, net: broken.reduce((a, e) => a + pnl(e)!, 0) } });
  if (opened > 10) focus.push({ key: 'rv.focus.tooMany', params: { n: opened } });
  const losers = [...rules.entries()].filter(([k, v]) => k !== 'manual' && v.trades >= 3 && v.net < 0);
  if (losers.length) focus.push({ key: 'rv.focus.rule', params: { rule: `rule.${losers[0][0]}.name`, n: losers[0][1].trades } });
  if (!focus.length && closed.length) focus.push({ key: net >= 0 ? 'rv.focus.keep' : 'rv.focus.patience' });

  return {
    from,
    to,
    closed: closed.length,
    opened,
    net,
    winRate,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    best: sorted[0] && pnl(sorted[0])! > 0 ? sorted[0] : undefined,
    worst: sorted.length && pnl(sorted[sorted.length - 1])! < 0 ? sorted[sorted.length - 1] : undefined,
    byRule: [...rules.entries()].map(([rule, v]) => ({ rule, ...v })),
    planBroken: { trades: broken.length, net: broken.reduce((a, e) => a + pnl(e)!, 0) },
    bigLosses,
    focus: focus.slice(0, 2),
  };
}
