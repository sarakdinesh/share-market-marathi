/** Status of the NSE/BSE daily data published with the app, as translatable messages. */
import type { Msg } from './types';
import type { PublishedSummary } from './bhavcopy';
import { expectedSession } from './freshness';
import { istDayKey, istParts, istToMs, weekdaysBetween } from './time';

export type PublishedTone = 'ok' | 'info' | 'warn';

export function publishedStatus(s: PublishedSummary, now: number): { tone: PublishedTone; msgs: Msg[] } {
  const [y, m, d] = s.lastDate.split('-').map(Number);
  const lastTs = istToMs(y, m, d);
  const expected = expectedSession(now);
  const behind = weekdaysBetween(s.lastDate, expected, s.holidays);
  const msgs: Msg[] = [{ key: 'eod.status', params: { date: lastTs, stocks: s.stocks, sessions: s.sessions } }];
  if (s.lastSource === 'BSE') msgs.push({ key: 'eod.fromBse' });
  const p = istParts(now);
  const today = istDayKey(now);
  if (behind === 0) return { tone: 'ok', msgs };
  // Today's file normally appears between 18:00 and 21:00 IST; until then yesterday's data is expected.
  if (behind === 1 && expected === today && p.hh * 60 + p.mm < 21 * 60 + 30) {
    msgs.push({ key: 'eod.pendingToday' });
    return { tone: 'info', msgs };
  }
  msgs.push({ key: 'eod.stale', params: { n: behind } });
  return { tone: 'warn', msgs };
}
