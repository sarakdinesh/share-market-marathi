import { makeSignal, type Strategy } from '../src/lib/strategy';
import { isRobust, runLab, toStrategy, variants, BASELINE } from '../src/lib/lab';
import { riskGuard, DEFAULT_GUARD } from '../src/lib/riskGuard';
import { monthReport, monthStart } from '../src/lib/monthReport';
import { applyBackup, makeBackup, readBackup } from '../src/lib/backup';
import { marketAbove, testedIdeas } from '../src/lib/tested';
import type { JournalEntry } from '../src/lib/journal';
import type { Bar, Dataset } from '../src/lib/types';
import { istToMs } from '../src/lib/time';
import { DEFAULT_COSTS } from '../src/lib/strategy';
import { t } from '../src/i18n';

const DAY = 86400000;
const day = (i: number) => istToMs(2026, 1, 1) + i * DAY;
const ds = (symbol: string, bars: Bar[], segment: Dataset['segment'] = 'EQ'): Dataset => ({ id: `${symbol}|1d`, symbol, segment, interval: '1d', bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 });
const line = (n: number, slope: number, start = 100, vol = 1000): Bar[] =>
  Array.from({ length: n }, (_, i) => {
    const c = start + slope * i;
    return { ts: day(i), open: c - slope / 2, high: c + 1, low: c - 1, close: c, volume: vol };
  });

describe('Setup प्रयोगशाळा', () => {
  it('relative strength and market filters need the index and compare against it', () => {
    const s: Strategy = { ...toStrategy({ ...BASELINE, rs: true, market: true }), entry: { kind: 'closeAboveSma', period: 2 } };
    const stock = line(100, 3); // +3/day, a new 5-day High every day
    const idxUp = line(100, 0.2, 100);
    const idxFast = line(100, 8, 100);
    const sig = (bench?: Bar[]) => Array.from({ length: 100 }, (_, i) => makeSignal({ ...s, entry: { kind: 'breakoutHigh', lookback: 5 } }, stock, bench)(i)).filter(Boolean).length;
    expect(sig(undefined)).toBe(0);
    expect(sig(idxUp)).toBeGreaterThan(0);
    expect(sig(idxFast)).toBe(0); // the stock is weaker than the index
  });

  it('keeps a variant only when both halves made money', () => {
    expect(isRobust({ n: 30, avgR: 0.2, winRate: 50 }, { n: 30, avgR: 0.05, winRate: 45 })).toBe(true);
    expect(isRobust({ n: 30, avgR: 0.4, winRate: 50 }, { n: 30, avgR: -0.01, winRate: 45 })).toBe(false);
    expect(isRobust({ n: 5, avgR: 1, winRate: 80 }, { n: 30, avgR: 0.5, winRate: 60 })).toBe(false);
    expect(variants('long')).toHaveLength(64);
    expect(variants('short').every((v) => toStrategy(v).direction === 'short' && toStrategy(v).entry.kind === 'breakdownLow')).toBe(true);
  });

  it('runs on all stocks with the index and reports a split date', () => {
    const r = runLab({ datasets: [ds('A', line(200, 0.5)), ds('NIFTY 50', line(200, 0.2), 'IDX')], chains: [] }, DEFAULT_COSTS, 'long', variants('long').slice(0, 4));
    expect(r.symbols).toBe(1);
    expect(r.tested).toBe(4);
    expect(r.splitTs).toBeGreaterThan(r.fromTs);
    expect(r.baseline).not.toBeNull();
  });

  it('gives tested ideas only when the market is above its average', () => {
    const up = { datasets: [ds('A', line(120, 3)), ds('NIFTY 50', line(120, 0.2), 'IDX')], chains: [] };
    expect(marketAbove(up)).toBe(true);
    const ideas = testedIdeas(up, { ...BASELINE, rs: true, market: true }, DEFAULT_COSTS);
    expect(ideas.map((x) => x.symbol)).toEqual(['A']);
    expect(ideas[0].stop).toBeLessThan(ideas[0].entry);
    expect(ideas[0].target).toBeGreaterThan(ideas[0].entry);
    expect(marketAbove({ datasets: [ds('NIFTY 50', line(120, -0.5, 200), 'IDX')], chains: [] })).toBe(false);
  });
});

const now = istToMs(2026, 12, 2, 14, 0);
const tr = (p: Partial<JournalEntry>): JournalEntry => ({ id: Math.random().toString(), symbol: 'A', side: 'long', qty: 10, entry: 100, stop: 95, target: 110, openedAt: now - 3600000, reason: '', status: 'open', ...p });

describe('धोका-रक्षक', () => {
  it('is fine on a quiet day', () => {
    expect(riskGuard([], 100000, now).ok).toBe(true);
  });

  it('stops after the daily loss limit or two losing trades, for buys and Short Sells', () => {
    const lost = [
      tr({ status: 'closed', exit: 95, closedAt: now - 600000, side: 'long', qty: 100 }),
      tr({ status: 'closed', exit: 106, closedAt: now - 300000, side: 'short', entry: 100, stop: 106, qty: 100 }),
    ];
    const g = riskGuard(lost, 100000, now);
    expect(g.ok).toBe(false);
    const bad = g.checks.filter((c) => !c.ok).map((c) => c.msg.key);
    expect(bad).toContain('guard.losses');
    expect(t('guard.day', g.checks.find((c) => c.msg.key === 'guard.day')!.msg.params)).toContain('₹1,100.00');
  });

  it('counts intraday trades per day and lets the user raise the limit', () => {
    const four = Array.from({ length: 4 }, (_, i) => tr({ symbol: `S${i}`, status: 'closed', exit: 101, closedAt: now - 1000 }));
    expect(riskGuard(four, 100000, now).checks.find((c) => c.msg.key === 'guard.perDay')!.ok).toBe(false);
    expect(riskGuard(four, 100000, now, { ...DEFAULT_GUARD, maxPerDay: 10 }).ok).toBe(true);
  });

  it('warns about the same sector and the same share', () => {
    const open = [tr({ symbol: 'HDFCBANK' })];
    const g = riskGuard(open, 100000, now, DEFAULT_GUARD, { symbol: 'ICICIBANK', riskRs: 500 }, { HDFCBANK: 'Financial Services', ICICIBANK: 'Financial Services' });
    expect(g.checks.find((c) => c.msg.key === 'guard.sector')!.ok).toBe(false);
    expect(riskGuard(open, 100000, now, DEFAULT_GUARD, { symbol: 'HDFCBANK', riskRs: 500 }).checks.some((c) => c.msg.key === 'guard.dup')).toBe(true);
  });
});

describe('महिन्याचा अहवाल आणि Backup', () => {
  it('shows what each mistake cost and the most expensive one', () => {
    const from = monthStart(now);
    const r = monthReport(
      [
        tr({ status: 'closed', exit: 90, closedAt: now, mistakes: ['movedStop'] }),
        tr({ status: 'closed', exit: 98, closedAt: now, mistakes: ['fomo'] }),
        tr({ status: 'closed', exit: 110, closedAt: now, segment: 'intraday' }),
        tr({ status: 'closed', exit: 50, closedAt: monthStart(now, -1) + DAY, mistakes: ['noStop'] }),
      ],
      from,
    );
    expect(r.closed).toBe(3);
    expect(r.worst?.mistake).toBe('movedStop');
    expect(r.clean).toEqual({ n: 1, net: 100 });
    expect(t('mon.worst', { name: `mk.${r.worst!.mistake}` })).toContain('Stop Loss हलवला');
    expect(r.bySegment.map((s) => s.segment).sort()).toEqual(['delivery', 'intraday']);
  });

  it('backs up only this app’s data and restores it', () => {
    const mem = new Map<string, string>();
    const store = {
      get length() { return mem.size; },
      key: (i: number) => [...mem.keys()][i] ?? null,
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
      clear: () => mem.clear(),
    } as Storage;
    store.setItem('smm.journal', JSON.stringify([tr({})]));
    store.setItem('smm.labCache', '{"big":1}');
    store.setItem('other.app', '1');
    const b = makeBackup(store);
    expect(Object.keys(b.data)).toEqual(['smm.journal']);
    const r = readBackup(JSON.stringify(b));
    expect(r.ok && r.trades).toBe(1);
    mem.clear();
    if (r.ok) applyBackup(store, r.backup);
    expect(JSON.parse(store.getItem('smm.journal')!)).toHaveLength(1);
    expect(readBackup('nope')).toEqual({ ok: false, error: 'restore.err.json' });
    expect(readBackup('{"app":"x"}')).toEqual({ ok: false, error: 'restore.err.app' });
  });
});
