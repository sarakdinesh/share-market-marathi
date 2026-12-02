/**
 * "आज" screen logic: market mood from the NIFTY 50 index and a short list of trade ideas sized for the
 * user's capital. Pure: returns numbers and Msg keys only.
 */
import type { MarketData, Msg } from './types';
import type { SetupResult } from './setups';
import { sma } from './indicators';
import { sizeForRisk } from './journal';
import type { Costs } from './strategy';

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
}

/** Turn matched setups into sized trade ideas, best first. Only setups with Entry/Stop Loss/Target count. */
export function todayPicks(setups: SetupResult[], costs: Costs, limit = 5): Pick[] {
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
    });
  }
  picks.sort((a, b) => b.confirmsOk / Math.max(1, b.confirmsTotal) - a.confirmsOk / Math.max(1, a.confirmsTotal) || b.rr - a.rr);
  return picks.slice(0, limit);
}

/** Setups close to triggering (status "watch"), for the "लक्ष ठेवा" list. */
export function watchList(setups: SetupResult[], limit = 4): SetupResult[] {
  return setups.filter((s) => s.status === 'watch' && s.category === 'equity').slice(0, limit);
}
