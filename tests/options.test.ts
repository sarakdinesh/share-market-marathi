import { blackScholes, impliedVol, netGreeks, payoffAtExpiry, preset, summarize, type Position } from '../src/lib/options';

describe('options math', () => {
  const pos = (legs: Position['legs']): Position => ({ legs, lotSize: 75, spot: 24000, daysToExpiry: 7, rate: 0.065 });

  it('long call: limited loss, unlimited profit, breakeven = strike + premium', () => {
    const p = pos([{ side: 'BUY', type: 'CE', strike: 24000, premium: 120, lots: 1 }]);
    expect(payoffAtExpiry(p, 23000)).toBe(-120 * 75);
    expect(payoffAtExpiry(p, 24300)).toBe(180 * 75);
    const s = summarize(p);
    expect(s.maxProfit).toBeNull();
    expect(s.maxLoss).toBe(9000);
    expect(s.breakevens).toEqual([24120]);
    expect(s.netPremium).toBe(-9000);
  });

  it('bull call spread: limited both sides', () => {
    const s = summarize(pos([
      { side: 'BUY', type: 'CE', strike: 24000, premium: 150, lots: 1 },
      { side: 'SELL', type: 'CE', strike: 24100, premium: 100, lots: 1 },
    ]));
    expect(s.maxLoss).toBe(3750);
    expect(s.maxProfit).toBe(3750);
    expect(s.breakevens).toEqual([24050]);
  });

  it('short straddle: unlimited loss with two breakevens', () => {
    const s = summarize(pos([
      { side: 'SELL', type: 'CE', strike: 24000, premium: 100, lots: 1 },
      { side: 'SELL', type: 'PE', strike: 24000, premium: 100, lots: 1 },
    ]));
    expect(s.maxLoss).toBeNull();
    expect(s.maxProfit).toBe(15000);
    expect(s.breakevens).toEqual([23800, 24200]);
  });

  it('Black-Scholes satisfies put-call parity and IV round-trips', () => {
    const S = 24000, K = 24100, T = 10 / 365, r = 0.065, v = 0.14;
    const c = blackScholes('CE', S, K, T, r, v);
    const p = blackScholes('PE', S, K, T, r, v);
    expect(c.price - p.price).toBeCloseTo(S - K * Math.exp(-r * T), 4);
    expect(c.delta).toBeGreaterThan(0);
    expect(p.delta).toBeLessThan(0);
    expect(c.theta).toBeLessThan(0);
    expect(impliedVol('CE', c.price, S, K, T, r)).toBeCloseTo(v, 3);
  });

  it('presets produce valid positions and greeks', () => {
    for (const id of ['longCall', 'longPut', 'bullCallSpread', 'bearPutSpread', 'shortStraddle', 'ironCondor'] as const) {
      const legs = preset(id, 24000, 50);
      expect(legs.length).toBeGreaterThan(0);
      const g = netGreeks(pos(legs));
      expect(Number.isFinite(g.delta)).toBe(true);
    }
    const ic = summarize(pos(preset('ironCondor', 24000, 50)));
    expect(ic.maxLoss).not.toBeNull();
    expect(ic.maxProfit).not.toBeNull();
    expect(ic.breakevens).toHaveLength(2);
  });
});
