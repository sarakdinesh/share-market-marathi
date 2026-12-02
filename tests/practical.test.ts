import { marketMood, todayPicks } from '../src/lib/today';
import { autoCloseTrades } from '../src/lib/paperAuto';
import { equityCurve, maxDrawdown, pathStatus } from '../src/lib/readiness';
import { drillAt, findDrills } from '../src/lib/drill';
import type { JournalEntry } from '../src/lib/journal';
import type { SetupResult } from '../src/lib/setups';
import type { Bar, Dataset } from '../src/lib/types';
import { istToMs } from '../src/lib/time';
import { DEFAULT_COSTS } from '../src/lib/strategy';
import { t } from '../src/i18n';

const day = (i: number) => istToMs(2026, 1, 1) + i * 86400000;
const ds = (symbol: string, bars: Bar[], segment: Dataset['segment'] = 'EQ'): Dataset => ({ id: `${symbol}|1d`, symbol, segment, interval: '1d', bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 });
const trend = (n: number, start: number, step: number): Bar[] =>
  Array.from({ length: n }, (_, i) => {
    const c = start + step * i;
    return { ts: day(i), open: c - step / 2, high: c + 1, low: c - 1 - Math.abs(step), close: c, volume: 1000 };
  });

const setup = (id: string, entry: number, stop: number, target: number, ok: (boolean | null)[]): SetupResult => ({
  id, rule: 'high20Breakout', category: 'equity', symbol: id, status: 'matched', bias: 'long', asOf: day(0),
  summary: { key: 'today.title' }, why: [], invalidation: [], dataNotes: [], levels: { entry, stop, target },
  confirms: ok.map((o) => ({ ok: o, msg: { key: 'today.title' } })),
});

describe('आज: market mood and trade ideas', () => {
  it('reads the NIFTY trend and says it in Marathi', () => {
    expect(marketMood({ datasets: [ds('NIFTY 50', trend(60, 25000, 20), 'IDX')], chains: [] }).mood).toBe('up');
    const down = marketMood({ datasets: [ds('NIFTY 50', trend(60, 26000, -20), 'IDX')], chains: [] });
    expect(down.mood).toBe('down');
    expect(t(down.msg.key, down.msg.params)).toContain('Downtrend');
    expect(marketMood({ datasets: [], chains: [] }).mood).toBe('unknown');
  });

  it('sizes each idea to the risk limit, caps it at the capital, and ranks confirmed ideas first', () => {
    const costs = { ...DEFAULT_COSTS, capital: 100000, riskPct: 1 };
    const picks = todayPicks([setup('A', 500, 490, 530, [false, true]), setup('B', 200, 196, 212, [true, true]), setup('C', 5000, 4999, 5003, [true])], costs);
    expect(picks.map((p) => p.setup.id).slice(-1)[0]).toBe('A'); // fewer confirmations rank last
    const b = picks.find((p) => p.setup.id === 'B')!;
    expect(b.qty).toBe(250); // ₹1,000 risk / ₹4 per share
    expect(b.riskRs).toBe(1000);
    expect(b.cappedByCapital).toBe(false);
    const c = picks.find((p) => p.setup.id === 'C')!;
    expect(c.qty).toBe(20); // 1,000 shares would need ₹50 lakh
    expect(c.cappedByCapital).toBe(true);
  });
});

describe('सराव: practice trades close on real prices', () => {
  const trade = (o: Partial<JournalEntry> = {}): JournalEntry => ({ id: 'x', symbol: 'X', side: 'long', qty: 10, entry: 100, stop: 95, target: 110, openedAt: day(0), reason: '', status: 'open', mode: 'paper', autoTrack: true, ...o });
  const bars = (rows: [number, number, number, number][]): Dataset => ds('X', rows.map(([open, high, low, close], i) => ({ ts: day(i), open, high, low, close })));

  it('closes at the Target, at the Stop Loss, and assumes the Stop Loss when one candle touches both', () => {
    const hitT = autoCloseTrades([trade()], { datasets: [bars([[100, 101, 99, 100], [101, 106, 100, 105], [105, 111, 104, 110]])], chains: [] });
    expect(hitT.entries[0]).toMatchObject({ status: 'closed', exit: 110, exitReason: 'target', closedAt: day(2) });
    const both = autoCloseTrades([trade()], { datasets: [bars([[100, 101, 99, 100], [100, 112, 94, 100]])], chains: [] });
    expect(both.entries[0]).toMatchObject({ exit: 95, exitReason: 'stop' });
    const gap = autoCloseTrades([trade()], { datasets: [bars([[100, 101, 99, 100], [92, 93, 90, 91]])], chains: [] });
    expect(gap.entries[0].exit).toBe(92); // gap below the Stop Loss fills at the open
  });

  it('ignores the signal day itself, open trades without auto tracking, and keeps trades open when nothing is hit', () => {
    const d = { datasets: [bars([[100, 120, 80, 100], [100, 104, 97, 102]])], chains: [] };
    expect(autoCloseTrades([trade()], d).closed).toHaveLength(0);
    expect(autoCloseTrades([trade({ autoTrack: false })], { datasets: [bars([[100, 101, 99, 100], [100, 120, 99, 118]])], chains: [] }).closed).toHaveLength(0);
  });
});

describe('मार्ग: real money only after practice proves itself', () => {
  const closed = (n: number, win: boolean, plan = true): JournalEntry[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${win}${i}`, symbol: 'X', side: 'long', qty: 1, entry: 100, stop: 95, target: 110, openedAt: day(i), closedAt: day(i + 1), reason: '', status: 'closed', exit: win ? 110 : 95, followedPlan: plan, mode: 'paper' }));

  it('moves from learning to practice to small real trades', () => {
    expect(pathStatus([], ['a'], {}).stage).toBe(1);
    expect(pathStatus(closed(10, true), ['a'], { a: { done: true } }).stage).toBe(2);
    const ready = pathStatus([...closed(18, true), ...closed(14, false)], ['a'], { a: { done: true } });
    expect(ready.practice.checks.map((c) => c.ok)).toEqual([true, true, true, true]);
    expect(ready.stage).toBe(3);
    const undisciplined = pathStatus([...closed(18, true, false), ...closed(14, false)], ['a'], { a: { done: true } });
    expect(undisciplined.stage).toBe(2);
    const losing = pathStatus([...closed(10, true), ...closed(25, false)], ['a'], { a: { done: true } });
    expect(losing.stage).toBe(2);
  });

  it('draws the running profit/loss and its largest fall', () => {
    const curve = equityCurve([...closed(2, true), ...closed(3, false)].map((e, i) => ({ ...e, closedAt: day(i) })));
    expect(curve.map((p) => p.value)).toEqual([10, 20, 15, 10, 5]);
    expect(maxDrawdown(curve)).toBe(15);
  });
});

describe('तुम्ही काय कराल? chart practice', () => {
  it('finds 20-day High breakouts in real-like data and works out what happened next', () => {
    const bars: Bar[] = Array.from({ length: 60 }, (_, i) => ({ ts: day(i), open: 100, high: 101, low: 99, close: 100, volume: 1000 }));
    bars[40] = { ts: day(40), open: 100, high: 104, low: 99.5, close: 103.5, volume: 3000 };
    for (let j = 41; j < 60; j++) bars[j] = { ts: day(j), open: 103 + (j - 41), high: 104.5 + (j - 41), low: 102.5 + (j - 41), close: 104 + (j - 41), volume: 1000 };
    const d = drillAt(bars, 40, 'X', 'X|1d')!;
    expect(d.level).toBe(101);
    expect(d.volX).toBeCloseTo(3, 0);
    expect(d.outcome).toBe('target');
    expect(d.r).toBeGreaterThanOrEqual(2);
    expect(findDrills({ datasets: [ds('X', bars)], chains: [] }).map((x) => x.i)).toEqual([40]);
  });
});
