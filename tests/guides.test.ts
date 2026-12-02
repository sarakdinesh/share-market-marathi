import { candleStats, verdictOf, breakDir } from '../src/lib/candleStats';
import { fitOf, intradayList } from '../src/lib/intraday';
import { PATTERNS, type PatternId } from '../src/lib/patterns';
import { patternGuideMr } from '../src/content/mr/patternGuide';
import { candleBasicsMr, candleStepsMr } from '../src/content/mr/candleSchool';
import { fnoStepsMr, intradayRulesMr } from '../src/content/mr/fnoGuide';
import type { Bar, Dataset } from '../src/lib/types';
import { istToMs } from '../src/lib/time';
import { t } from '../src/i18n';

const day = (i: number) => istToMs(2026, 1, 1) + i * 86400000;
const ds = (symbol: string, bars: Bar[]): Dataset => ({ id: `${symbol}|1d`, symbol, segment: 'EQ', interval: '1d', bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 });

/** 24 calm candles, then the Hammer picture, then a confirming candle and a climb. */
function withHammer(): Bar[] {
  const g = patternGuideMr.find((x) => x.id === 'hammer')!;
  const p0 = g.bars[0][0];
  const lead: [number, number, number, number][] = Array.from({ length: 24 }, (_, i) => {
    const o = p0 * (1 + 0.0005 * (i % 2));
    return [o, o * 1.0035, o * 0.9995, o * 1.003];
  });
  const hHigh = g.bars[g.bars.length - 1][1];
  const tail: [number, number, number, number][] = [[hHigh, hHigh * 1.012, hHigh * 0.999, hHigh * 1.01]];
  for (let k = 1; k <= 6; k++) {
    const o = tail[tail.length - 1][3];
    tail.push([o, o * 1.008, o * 0.999, o * 1.006]);
  }
  return [...lead, ...g.bars, ...tail].map(([open, high, low, close], i) => ({ ts: day(i), open, high, low, close, volume: 100000 }));
}

describe('Candle शाळा', () => {
  it('teaches every pattern exactly once, in Marathi', () => {
    const ids = candleStepsMr.map((c) => c.id).sort();
    expect(ids).toEqual((Object.keys(PATTERNS) as PatternId[]).sort());
    for (const c of candleStepsMr) for (const s of [c.story, c.up, c.down]) expect(s, c.id).toMatch(/[ऀ-ॿ]/);
    expect(candleBasicsMr.length).toBeGreaterThanOrEqual(5);
  });

  it('finds a real Hammer, its confirmation and what happened next', () => {
    const bars = withHammer();
    const st = candleStats({ datasets: [ds('DEMO', bars)], chains: [] });
    const h = st.byId.hammer;
    expect(st.symbols).toBe(1);
    expect(h.cases).toBe(1);
    expect(h.confirmed.n).toBe(1);
    expect(h.confirmed.wins).toBe(1);
    expect(h.confirmed.avg).toBeGreaterThan(0);
    expect(h.example?.symbol).toBe('DEMO');
    expect(h.example!.after!).toBeGreaterThan(0);
    expect(breakDir(bars, h.example!.start, h.example!.end)).toBe(1);
    expect(verdictOf(h, st.baseUp)).toBe('few');
    expect(t('cs.stats.confirmed', { n: 1, win: 100, avg: h.confirmed.avg })).toContain('Confirmation');
  });

  it('says "no data" instead of inventing numbers', () => {
    const st = candleStats({ datasets: [], chains: [] });
    expect(st.symbols).toBe(0);
    expect(st.byId.doji.example).toBeNull();
  });
});

describe('Intraday साठी शेअर्स', () => {
  it('sorts suitable shares first and explains the rest', () => {
    expect(fitOf({ price: 1500, turnoverCr: 800, atrPct: 2 })).toBe('good');
    expect(fitOf({ price: 1500, turnoverCr: 40, atrPct: 2 })).toBe('thin');
    expect(fitOf({ price: 60, turnoverCr: 800, atrPct: 2 })).toBe('cheap');
    expect(fitOf({ price: 1500, turnoverCr: 800, atrPct: 0.6 })).toBe('quiet');
    expect(fitOf({ price: 1500, turnoverCr: 800, atrPct: 6 })).toBe('wild');
    const mk = (sym: string, price: number, vol: number, swing: number) =>
      ds(sym, Array.from({ length: 30 }, (_, i) => ({ ts: day(i), open: price, high: price * (1 + swing), low: price * (1 - swing), close: price, volume: vol })));
    const rows = intradayList({ datasets: [mk('THIN', 1000, 1000, 0.01), mk('GOOD', 1000, 5_000_000, 0.01)], chains: [] });
    expect(rows.map((r) => r.symbol)).toEqual(['GOOD', 'THIN']);
    expect(rows[0].turnoverCr).toBeCloseTo(500);
    expect(rows[0].atrPct).toBeCloseTo(2, 0);
  });

  it('has the beginner rules and F&O steps written out', () => {
    expect(intradayRulesMr.length).toBe(7);
    expect(fnoStepsMr.length).toBeGreaterThanOrEqual(8);
  });
});
