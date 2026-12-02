import { proveRule, verdictFor } from '../src/lib/proof';
import { relativeStrength, todayPicks } from '../src/lib/today';
import { weekReview, weekStart } from '../src/lib/review';
import type { JournalEntry } from '../src/lib/journal';
import type { SetupResult } from '../src/lib/setups';
import type { Bar, Dataset } from '../src/lib/types';
import { istToMs } from '../src/lib/time';
import { DEFAULT_COSTS } from '../src/lib/strategy';
import { t } from '../src/i18n';

const day = (i: number) => istToMs(2026, 1, 1) + i * 86400000;
const ds = (symbol: string, bars: Bar[], segment: Dataset['segment'] = 'EQ'): Dataset => ({ id: `${symbol}|1d`, symbol, segment, interval: '1d', bars, source: 'NSE Bhavcopy', headers: [], importedAt: 0 });

/** Saw-tooth uptrend: new 20-day Highs that keep going, so breakouts reach their Target. */
function trending(n: number, up: boolean): Bar[] {
  return Array.from({ length: n }, (_, i) => {
    const base = 100 + (up ? 1 : -0.2) * i + (i % 25 < 5 ? -3 : 0);
    const wob = up ? 0 : (i % 25 === 20 ? 6 : 0); // fake spikes above the 20-day High that then collapse
    return { ts: day(i), open: base, high: base + 1.5 + wob, low: base - 1.5, close: base + 0.5 + wob * 0.8, volume: 1000 };
  });
}

describe('हा Setup खरंच चालतो का?', () => {
  it('needs enough trades and a clear edge for a verdict', () => {
    expect(verdictFor(10, 1)).toBe('unclear');
    expect(verdictFor(30, 0.3)).toBe('works');
    expect(verdictFor(30, -0.1)).toBe('weak');
    expect(verdictFor(30, 0.05)).toBe('unclear');
  });

  it('tests the 20-day High Breakout on every stock after costs', () => {
    const p = proveRule({ datasets: [ds('UP', trending(250, true)), ds('NIFTY 50', trending(250, true), 'IDX')], chains: [] }, 'high20Breakout', DEFAULT_COSTS);
    expect(p.symbols).toBe(1);
    expect(p.trades).toBeGreaterThan(0);
    expect(p.curve.length).toBe(p.trades);
    expect(t('proof.summary', { from: p.fromTs, to: p.toTs, symbols: p.symbols, trades: p.trades, win: p.winRate, r: p.avgR, net: p.net })).toMatch(/शेअर्स, \d+ व्यवहार/);
  });

  it('puts ideas from a rule that lost money last year at the end', () => {
    const s = (id: string, rule: SetupResult['rule']): SetupResult => ({ id, rule, category: 'equity', symbol: id, status: 'matched', summary: { key: 'today.title' }, why: [], invalidation: [], dataNotes: [], confirms: [{ ok: true, msg: { key: 'today.title' } }], levels: { entry: 100, stop: 95, target: 110 } });
    const weak = { rule: 'high20Breakout', verdict: 'weak' } as never;
    const picks = todayPicks([s('A', 'high20Breakout'), s('B', 'rsiPullback')], DEFAULT_COSTS, 5, { proofs: { high20Breakout: weak } });
    expect(picks.map((p) => p.setup.id)).toEqual(['B', 'A']);
  });
});

describe('Relative Strength', () => {
  it('ranks stocks by 3-month return minus NIFTY', () => {
    const line = (step: number): Bar[] => Array.from({ length: 70 }, (_, i) => ({ ts: day(i), open: 100 + step * i, high: 101 + step * i, low: 99 + step * i, close: 100 + step * i }));
    const rs = relativeStrength({ datasets: [ds('NIFTY 50', line(0.1), 'IDX'), ds('FAST', line(1)), ds('SLOW', line(-0.2))], chains: [] });
    expect(rs.map((x) => x.symbol)).toEqual(['FAST', 'SLOW']);
    expect(rs[0].rs).toBeGreaterThan(0);
    expect(rs[1].rs).toBeLessThan(0);
  });
});

describe('आठवड्याचा आढावा', () => {
  const mon = istToMs(2026, 11, 30); // Monday
  const tr = (o: Partial<JournalEntry>): JournalEntry => ({ id: Math.random().toString(), symbol: 'X', side: 'long', qty: 10, entry: 100, stop: 95, target: 110, openedAt: mon + 3600000, closedAt: mon + 86400000, reason: '', status: 'closed', exit: 110, followedPlan: true, setupId: 'high20Breakout|X', ...o });

  it('starts weeks on Monday in IST', () => {
    expect(weekStart(istToMs(2026, 12, 2, 20))).toBe(mon);
    expect(weekStart(istToMs(2026, 12, 2, 20), -1)).toBe(mon - 7 * 86400000);
  });

  it('sums the week and points at the most important habit to fix', () => {
    const r = weekReview(
      [
        tr({}),
        tr({ exit: 90, followedPlan: false, symbol: 'Y' }), // loss bigger than the planned ₹50 risk, plan broken
        tr({ closedAt: mon - 86400000 }), // last week
      ],
      mon,
    );
    expect(r.closed).toBe(2);
    expect(r.net).toBe(0);
    expect(r.best?.symbol).toBe('X');
    expect(r.worst?.symbol).toBe('Y');
    expect(r.focus.map((m) => m.key)).toEqual(['rv.focus.stop', 'rv.focus.plan']);
    expect(t(r.focus[0].key, r.focus[0].params)).toContain('Stop Loss कधीही खाली हलवू नका');
  });

  it('asks for a few practice trades in an empty week', () => {
    expect(weekReview([], mon).focus[0].key).toBe('rv.focus.start');
  });
});
