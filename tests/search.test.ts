import { analyze, matchSymbols, supportResistance } from '../src/lib/analyze';
import type { Bar, Dataset } from '../src/lib/types';
import { istToMs } from '../src/lib/time';
import { t } from '../src/i18n';

const day = (i: number) => istToMs(2026, 1, 1) + i * 86400000;
const ds = (symbol: string, bars: Bar[], segment: Dataset['segment'] = 'EQ'): Dataset => ({ id: `${symbol}|1d`, symbol, segment, interval: '1d', bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 });
/** steady trend with small waves, so there are swing highs and lows */
const wave = (n: number, slope: number, start: number, vol = 2_000_000): Bar[] =>
  Array.from({ length: n }, (_, i) => {
    const c = start + slope * i + Math.sin(i / 2) * start * 0.01;
    return { ts: day(i), open: c - slope * 0.3, high: c * 1.012, low: c * 0.988, close: c, volume: vol };
  });

describe('शेअर शोध', () => {
  it('finds symbols by start, then by any part', () => {
    expect(matchSymbols(['HDFCBANK', 'SBIN', 'ICICIBANK', 'SBILIFE'], 'sbi')).toEqual(['SBIN', 'SBILIFE']);
    expect(matchSymbols(['HDFCBANK', 'ICICIBANK'], 'bank')).toEqual(['HDFCBANK', 'ICICIBANK']);
    expect(matchSymbols(['A'], ' ')).toEqual([]);
  });

  it('finds the nearest Support below and Resistance above', () => {
    const bars = wave(120, 0, 1000);
    const { support, resistance } = supportResistance(bars, bars[bars.length - 1].close);
    expect(support!).toBeLessThan(bars[bars.length - 1].close);
    expect(resistance!).toBeGreaterThan(bars[bars.length - 1].close);
  });

  it('suggests buy-side intraday for a strong, liquid uptrend in a rising market, with a sized plan', () => {
    const data = { datasets: [ds('UPCO', wave(260, 4, 1000)), ds('NIFTY 50', wave(260, 40, 20000), 'IDX')], chains: [] };
    const a = analyze(data, 'UPCO', { capital: 100000, riskPct: 1 })!;
    expect(a.reasons.map((r) => r.key)).toEqual(['an.why.buy']);
    expect(a.trend).toBe('up');
    expect(a.fit).toBe('good');
    expect(a.call).toBe('buy');
    expect(a.plan!.trigger).toBe(a.prevHigh);
    expect(a.plan!.stop).toBeLessThan(a.plan!.trigger);
    expect(a.plan!.risk).toBeLessThanOrEqual(1000.5);
    expect(t('an.plan.buy', { trigger: a.plan!.trigger })).toContain('कालच्या High');
  });

  it('says avoid for a thinly traded share, with the reason', () => {
    const data = { datasets: [ds('THIN', wave(260, 2, 1000, 500)), ds('NIFTY 50', wave(260, 1, 20000), 'IDX')], chains: [] };
    const a = analyze(data, 'THIN', { capital: 100000, riskPct: 1 })!;
    expect(a.call).toBe('avoid');
    expect(a.reasons.map((r) => r.key)).toContain('an.why.fit.thin');
    expect(a.plan).toBeUndefined();
  });

  it('returns nothing for an unknown share', () => {
    expect(analyze({ datasets: [], chains: [] }, 'XYZ', { capital: 1, riskPct: 1 })).toBeNull();
  });
});
