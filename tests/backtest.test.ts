import { runBacktest } from '../src/lib/backtest';
import type { Strategy } from '../src/lib/strategy';
import type { Bar } from '../src/lib/types';
import { atr, ema, rsi, sma, vwap } from '../src/lib/indicators';
import { istToMs } from '../src/lib/time';

const day = (i: number) => istToMs(2026, 1, 1) + i * 86400000;
const bar = (i: number, o: number, h: number, l: number, c: number, v = 1000): Bar => ({ ts: day(i), open: o, high: h, low: l, close: c, volume: v });

describe('indicators', () => {
  it('computes SMA, EMA, RSI, ATR and VWAP', () => {
    expect(sma([1, 2, 3, 4], 2)).toEqual([null, 1.5, 2.5, 3.5]);
    expect(ema([1, 2, 3, 4], 2)[3]).toBeCloseTo(3.5, 5);
    const up = Array.from({ length: 20 }, (_, i) => 100 + i);
    expect(rsi(up, 14)[19]).toBe(100);
    const bars = Array.from({ length: 20 }, (_, i) => bar(i, 100, 102, 98, 100));
    expect(atr(bars, 14)[19]).toBeCloseTo(4, 5);
    const ts = istToMs(2026, 12, 1, 9, 15);
    const intra: Bar[] = [
      { ts, open: 10, high: 12, low: 8, close: 10, volume: 100 },
      { ts: ts + 900000, open: 10, high: 22, low: 18, close: 20, volume: 300 },
      { ts: ts + 86400000, open: 30, high: 30, low: 30, close: 30, volume: 1 },
    ];
    expect(vwap(intra)).toEqual([10, 17.5, 30]); // resets on the next IST day
  });
});

describe('backtest', () => {
  const strat: Strategy = {
    id: 't',
    name: 't',
    direction: 'long',
    entry: { kind: 'breakoutHigh', lookback: 3 },
    filters: [],
    stop: { kind: 'percent', pct: 5 },
    target: { kind: 'rMultiple', r: 2 },
    maxHoldBars: 10,
  };
  const bars: Bar[] = [
    bar(0, 100, 101, 99, 100),
    bar(1, 100, 101, 99, 100),
    bar(2, 100, 101, 99, 100),
    bar(3, 100, 103, 100, 102.5), // close > 101 → signal
    bar(4, 100, 105, 99, 104), // entry at open 100; stop 95, target 110
    bar(5, 104, 111, 103, 110), // target hit
    bar(6, 110, 111, 109, 110),
  ];

  it('enters next open, exits at target, and deducts charges and slippage', () => {
    const r = runBacktest(strat, bars, { capital: 100000, riskPct: 1, brokeragePerOrder: 20, chargesPct: 0.1, slippagePct: 0.1 });
    expect(r.trades).toHaveLength(1);
    const tr = r.trades[0];
    expect(tr.reason).toBe('target');
    expect(tr.qty).toBe(200); // 1000 risk / 5 per share
    expect(tr.gross).toBeCloseTo(2000, 6); // (110-100) * 200
    expect(tr.slippage).toBeCloseTo((0.1 + 0.11) * 200, 6);
    expect(tr.charges).toBeGreaterThan(40);
    expect(r.netPnl).toBeCloseTo(tr.gross - tr.slippage - tr.charges, 6);
    expect(r.netPnl).toBeLessThan(r.grossPnl);
  });

  it('assumes the stop first when stop and target are in the same candle', () => {
    const b = [...bars.slice(0, 5), bar(5, 104, 111, 94, 100), bar(6, 100, 101, 99, 100)];
    const r = runBacktest(strat, b, { capital: 100000, riskPct: 1, brokeragePerOrder: 0, chargesPct: 0, slippagePct: 0 });
    expect(r.trades[0].reason).toBe('stop');
    expect(r.trades[0].net).toBeCloseTo(-1000, 6);
    expect(r.sameBarStopAndTarget).toBe(1);
  });

  it('does not trade when the signal is on the last bar (no look-ahead)', () => {
    const r = runBacktest(strat, bars.slice(0, 4), { capital: 100000, riskPct: 1, brokeragePerOrder: 0, chargesPct: 0, slippagePct: 0 });
    expect(r.trades).toHaveLength(0);
  });
});
