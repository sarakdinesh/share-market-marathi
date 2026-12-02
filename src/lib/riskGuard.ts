/**
 * धोका-रक्षक: limits that stop a bad day from becoming a bad month. Works the same for practice and real trades,
 * intraday or positional, buy or Short Sell. Each limit is the user's own setting.
 */
import type { Msg } from './types';
import { pnl, riskAmount, type JournalEntry } from './journal';
import { istDayKey, istParts } from './time';

export interface GuardSettings {
  /** trades open at the same time */
  maxOpen: number;
  /** new trades per day (intraday traders take several) */
  maxPerDay: number;
  /** stop for the day after this many losing trades */
  maxLossesPerDay: number;
  /** stop for the day after losing this % of capital */
  dailyLossPct: number;
  /** stop for the month (practice only) after losing this % of capital */
  monthlyLossPct: number;
  /** total Stop Loss risk of all open trades, % of capital */
  maxOpenRiskPct: number;
}

export const DEFAULT_GUARD: GuardSettings = { maxOpen: 3, maxPerDay: 4, maxLossesPerDay: 2, dailyLossPct: 2, monthlyLossPct: 6, maxOpenRiskPct: 5 };

export interface GuardCheck {
  ok: boolean;
  msg: Msg;
}

export interface GuardStatus {
  ok: boolean;
  checks: GuardCheck[];
}

export interface Candidate {
  symbol: string;
  riskRs: number;
}

const monthKey = (ms: number) => {
  const p = istParts(ms);
  return `${p.y}-${p.m}`;
};

/**
 * `entries` must already be one mode (practice or real). `sectors` maps symbol → industry when known.
 */
export function riskGuard(
  entries: JournalEntry[],
  capital: number,
  now: number,
  g: GuardSettings = DEFAULT_GUARD,
  candidate?: Candidate,
  sectors: Record<string, string> = {},
): GuardStatus {
  const today = istDayKey(now);
  const month = monthKey(now);
  const open = entries.filter((e) => e.status === 'open');
  const closedToday = entries.filter((e) => e.status === 'closed' && e.closedAt != null && istDayKey(e.closedAt) === today);
  const openedToday = entries.filter((e) => istDayKey(e.openedAt) === today).length;
  const dayNet = closedToday.reduce((a, e) => a + (pnl(e) ?? 0), 0);
  const dayLosses = closedToday.filter((e) => (pnl(e) ?? 0) < 0).length;
  const monthNet = entries
    .filter((e) => e.status === 'closed' && e.closedAt != null && monthKey(e.closedAt) === month)
    .reduce((a, e) => a + (pnl(e) ?? 0), 0);
  const openRisk = open.reduce((a, e) => a + riskAmount(e), 0) + (candidate?.riskRs ?? 0);
  const dayLimit = (capital * g.dailyLossPct) / 100;
  const monthLimit = (capital * g.monthlyLossPct) / 100;
  const riskLimit = (capital * g.maxOpenRiskPct) / 100;

  const checks: GuardCheck[] = [
    { ok: open.length < g.maxOpen, msg: { key: 'guard.open', params: { n: open.length, max: g.maxOpen } } },
    { ok: openedToday < g.maxPerDay, msg: { key: 'guard.perDay', params: { n: openedToday, max: g.maxPerDay } } },
    { ok: dayLosses < g.maxLossesPerDay, msg: { key: 'guard.losses', params: { n: dayLosses, max: g.maxLossesPerDay } } },
    { ok: -dayNet < dayLimit, msg: { key: 'guard.day', params: { loss: Math.max(0, -dayNet), limit: dayLimit } } },
    { ok: -monthNet < monthLimit, msg: { key: 'guard.month', params: { loss: Math.max(0, -monthNet), limit: monthLimit } } },
    { ok: openRisk <= riskLimit, msg: { key: 'guard.risk', params: { risk: openRisk, limit: riskLimit } } },
  ];
  const sector = candidate ? sectors[candidate.symbol] : undefined;
  if (sector) {
    const same = open.filter((e) => sectors[e.symbol] === sector && e.symbol !== candidate!.symbol).length;
    checks.push({ ok: same === 0, msg: { key: 'guard.sector', params: { sector, n: same } } });
  }
  if (candidate && open.some((e) => e.symbol === candidate.symbol))
    checks.push({ ok: false, msg: { key: 'guard.dup', params: { symbol: candidate.symbol } } });
  return { ok: checks.every((c) => c.ok), checks };
}
