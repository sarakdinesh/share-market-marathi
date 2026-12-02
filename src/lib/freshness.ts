import type { Dataset, Msg, OptionChain } from './types';
import { DAY_MS, istDayKey, istParts, weekdaysBetween } from './time';
import { isPublishedSource } from './bhavcopy';

/**
 * Latest completed NSE/BSE session (IST) at `now`. Data is imported from files, not streamed,
 * so a session counts as available after the 15:30 close. Exchange holidays are not modelled.
 */
export function expectedSession(now: number): string {
  let t = now;
  const p = istParts(t);
  if (p.hh * 60 + p.mm < 15 * 60 + 30) t -= DAY_MS;
  for (let i = 0; i < 7; i++) {
    const dow = istParts(t).dow;
    if (dow !== 0 && dow !== 6) break;
    t -= DAY_MS;
  }
  return istDayKey(t);
}

export interface Freshness {
  stale: boolean;
  sessionsBehind: number;
  lastTs: number;
  msg?: Msg;
}

export function datasetFreshness(d: Dataset, now: number): Freshness {
  const lastTs = d.bars[d.bars.length - 1].ts;
  const expected = expectedSession(now);
  let behind = weekdaysBetween(istDayKey(lastTs), expected, d.holidays);
  // The exchanges publish the day's bhavcopy in the evening; published data is not late before 21:30 IST.
  const p = istParts(now);
  if (behind === 1 && isPublishedSource(d.source) && expected === istDayKey(now) && p.hh * 60 + p.mm < 21 * 60 + 30) behind = 0;
  return {
    stale: behind > 0,
    sessionsBehind: behind,
    lastTs,
    msg: behind > 0 ? { key: 'data.stale', params: { symbol: d.symbol, ts: lastTs, n: behind } } : undefined,
  };
}

export function chainFreshness(c: OptionChain, now: number): Freshness {
  const lastTs = Math.max(...c.quotes.map((q) => q.ts));
  const behind = weekdaysBetween(istDayKey(lastTs), expectedSession(now));
  return {
    stale: behind > 0,
    sessionsBehind: behind,
    lastTs,
    msg: behind > 0 ? { key: 'data.staleChain', params: { symbol: c.underlying, ts: lastTs, n: behind } } : undefined,
  };
}
