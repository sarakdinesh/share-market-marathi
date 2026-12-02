/**
 * महिन्याचा अहवाल: what the month earned, and what each kind of mistake cost. The mistake that cost the most is
 * the one to fix first.
 */
import { MISTAKES, pnl, rMultiple, type JournalEntry, type Mistake } from './journal';
import { istParts, istToMs } from './time';

export interface MistakeCost {
  mistake: Mistake;
  n: number;
  /** net ₹ of the trades with this mistake */
  net: number;
}

export interface MonthReport {
  from: number;
  to: number;
  closed: number;
  net: number;
  winRate: number;
  avgR: number;
  clean: { n: number; net: number };
  mistakes: MistakeCost[];
  worst?: MistakeCost;
  bySegment: { segment: string; n: number; net: number }[];
}

export function monthStart(ms: number, offset = 0): number {
  const p = istParts(ms);
  const m0 = p.m - 1 + offset;
  const y = p.y + Math.floor(m0 / 12);
  const m = ((m0 % 12) + 12) % 12;
  return istToMs(y, m + 1, 1);
}

export function monthReport(entries: JournalEntry[], from: number): MonthReport {
  const to = monthStart(from, 1);
  const closed = entries.filter((e) => e.status === 'closed' && e.exit != null && e.closedAt != null && e.closedAt >= from && e.closedAt < to);
  const net = closed.reduce((a, e) => a + (pnl(e) ?? 0), 0);
  const rs = closed.map(rMultiple).filter((r): r is number => r != null);
  const mistakes = MISTAKES.map((m) => {
    const hit = closed.filter((e) => e.mistakes?.includes(m));
    return { mistake: m, n: hit.length, net: hit.reduce((a, e) => a + (pnl(e) ?? 0), 0) };
  })
    .filter((x) => x.n > 0)
    .sort((a, b) => a.net - b.net);
  const cleanT = closed.filter((e) => !e.mistakes?.length);
  const seg = new Map<string, { n: number; net: number }>();
  for (const e of closed) {
    const k = e.segment ?? 'delivery';
    const s = seg.get(k) ?? { n: 0, net: 0 };
    s.n++;
    s.net += pnl(e) ?? 0;
    seg.set(k, s);
  }
  return {
    from,
    to,
    closed: closed.length,
    net,
    winRate: closed.length ? (closed.filter((e) => (pnl(e) ?? 0) > 0).length / closed.length) * 100 : 0,
    avgR: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0,
    clean: { n: cleanT.length, net: cleanT.reduce((a, e) => a + (pnl(e) ?? 0), 0) },
    mistakes,
    worst: mistakes.find((m) => m.net < 0),
    bySegment: [...seg.entries()].map(([segment, v]) => ({ segment, ...v })),
  };
}
