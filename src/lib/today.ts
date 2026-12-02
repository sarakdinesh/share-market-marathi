/**
 * "आज" screen logic: market mood from the NIFTY 50 index and a short list of trade ideas sized for the
 * user's capital. Pure: returns numbers and Msg keys only.
 */
import type { MarketData, Msg } from './types';
import type { SetupResult } from './setups';
import { sma } from './indicators';
import { sizeForRisk } from './journal';
import type { Costs } from './strategy';
import type { Proof, ProofRule } from './proof';

export type Mood = 'up' | 'down' | 'sideways' | 'unknown';

export interface MarketMood {
  mood: Mood;
  symbol?: string;
  close?: number;
  changePct?: number;
  msg: Msg;
}

const INDEX_CANDIDATES = ['NIFTY 50', 'NIFTY', 'DEMO 50'];

export function marketMood(data: MarketData): MarketMood {
  const ds = data.datasets.find((d) => d.interval === '1d' && INDEX_CANDIDATES.includes(d.symbol.toUpperCase()));
  if (!ds || ds.bars.length < 51) return { mood: 'unknown', msg: { key: 'today.mood.unknown' } };
  const closes = ds.bars.map((b) => b.close);
  const i = closes.length - 1;
  const s20 = sma(closes, 20)[i]!;
  const s50 = sma(closes, 50)[i]!;
  const close = closes[i];
  const changePct = ((close - closes[i - 1]) / closes[i - 1]) * 100;
  const mood: Mood = close > s20 && s20 > s50 ? 'up' : close < s20 && s20 < s50 ? 'down' : 'sideways';
  return { mood, symbol: ds.symbol, close, changePct, msg: { key: `today.mood.${mood}`, params: { symbol: ds.symbol, close, change: changePct, sma: s50 } } };
}

export interface Pick {
  setup: SetupResult;
  entry: number;
  stop: number;
  target: number;
  qty: number;
  riskRs: number;
  rewardRs: number;
  capitalNeeded: number;
  /** quantity was cut because the full size needs more money than the capital */
  cappedByCapital: boolean;
  rr: number;
  confirmsOk: number;
  confirmsTotal: number;
  /** last year's result of this rule over all stocks */
  proof?: Proof;
  /** 3-month return minus NIFTY's, in % points */
  rs?: number;
}

const RS_BARS = 63; // about 3 months of sessions

/** Relative Strength: each stock's 3-month return minus the NIFTY 50's, strongest first. */
export function relativeStrength(data: MarketData): { symbol: string; rs: number; ret: number }[] {
  const idx = data.datasets.find((d) => d.interval === '1d' && INDEX_CANDIDATES.includes(d.symbol.toUpperCase()));
  const ret = (bars: { close: number }[]) => (bars.length > RS_BARS ? (bars[bars.length - 1].close / bars[bars.length - 1 - RS_BARS].close - 1) * 100 : null);
  const base = idx ? ret(idx.bars) ?? 0 : 0;
  const out: { symbol: string; rs: number; ret: number }[] = [];
  for (const d of data.datasets) {
    if (d.interval !== '1d' || d.segment !== 'EQ') continue;
    const r = ret(d.bars);
    if (r != null) out.push({ symbol: d.symbol, rs: r - base, ret: r });
  }
  return out.sort((a, b) => b.rs - a.rs);
}

/** Turn matched setups into sized trade ideas, best first. Only setups with Entry/Stop Loss/Target count. */
export function todayPicks(
  setups: SetupResult[],
  costs: Costs,
  limit = 5,
  extra: { proofs?: Partial<Record<ProofRule, Proof>>; rs?: Map<string, number> } = {},
): Pick[] {
  const picks: Pick[] = [];
  for (const s of setups) {
    // Shares only: Futures need lots and margin, which belong in the Advanced section.
    if (s.status !== 'matched' || !s.levels || s.category !== 'equity') continue;
    const { entry, stop, target } = s.levels;
    let qty = sizeForRisk(costs.capital, costs.riskPct, entry, stop);
    let capped = false;
    if (qty * entry > costs.capital) {
      qty = Math.floor(costs.capital / entry);
      capped = true;
    }
    if (qty < 1) continue;
    const per = Math.abs(entry - stop);
    picks.push({
      setup: s,
      entry,
      stop,
      target,
      qty,
      riskRs: per * qty,
      rewardRs: Math.abs(target - entry) * qty,
      capitalNeeded: qty * entry,
      cappedByCapital: capped,
      rr: per > 0 ? Math.abs(target - entry) / per : 0,
      confirmsOk: s.confirms.filter((c) => c.ok === true).length,
      confirmsTotal: s.confirms.length,
      proof: extra.proofs?.[s.rule as ProofRule],
      rs: extra.rs?.get(s.symbol),
    });
  }
  // A rule that lost money over the past year goes last, whatever today's chart looks like.
  const weak = (p: Pick) => (p.proof?.verdict === 'weak' ? 1 : 0);
  picks.sort(
    (a, b) =>
      weak(a) - weak(b) ||
      b.confirmsOk / Math.max(1, b.confirmsTotal) - a.confirmsOk / Math.max(1, a.confirmsTotal) ||
      (b.rs ?? 0) - (a.rs ?? 0) ||
      b.rr - a.rr,
  );
  return picks.slice(0, limit);
}

/** Setups close to triggering (status "watch"), for the "लक्ष ठेवा" list. */
export function watchList(setups: SetupResult[], limit = 4): SetupResult[] {
  return setups.filter((s) => s.status === 'watch' && s.category === 'equity').slice(0, limit);
}
