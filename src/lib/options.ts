/** Option payoff, Black–Scholes pricing and Greeks (European, no dividends). */

export type OptType = 'CE' | 'PE';
export type Side = 'BUY' | 'SELL';

export interface Leg {
  side: Side;
  type: OptType;
  strike: number;
  premium: number; // per unit
  lots: number;
  iv?: number; // annualised, e.g. 0.15
}

export interface Position {
  legs: Leg[];
  lotSize: number;
  spot: number;
  daysToExpiry: number;
  rate: number; // annual risk-free, e.g. 0.065
}

const sign = (s: Side) => (s === 'BUY' ? 1 : -1);

export function legPayoffAtExpiry(leg: Leg, price: number): number {
  const intrinsic = leg.type === 'CE' ? Math.max(price - leg.strike, 0) : Math.max(leg.strike - price, 0);
  return sign(leg.side) * (intrinsic - leg.premium);
}

/** Total P&L in ₹ at expiry for underlying price `price`. */
export function payoffAtExpiry(pos: Position, price: number): number {
  return pos.legs.reduce((a, l) => a + legPayoffAtExpiry(l, price) * l.lots * pos.lotSize, 0);
}

function normCdf(x: number): number {
  // Abramowitz–Stegun 7.1.26
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp((-x * x) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p;
}
const normPdf = (x: number) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);

export interface Greeks {
  price: number;
  delta: number;
  gamma: number;
  theta: number; // per calendar day
  vega: number; // per 1 IV point (1%)
}

export function blackScholes(type: OptType, S: number, K: number, years: number, r: number, iv: number): Greeks {
  if (years <= 0 || iv <= 0) {
    const intrinsic = type === 'CE' ? Math.max(S - K, 0) : Math.max(K - S, 0);
    const itm = type === 'CE' ? S > K : S < K;
    return { price: intrinsic, delta: itm ? (type === 'CE' ? 1 : -1) : 0, gamma: 0, theta: 0, vega: 0 };
  }
  const sq = Math.sqrt(years);
  const d1 = (Math.log(S / K) + (r + (iv * iv) / 2) * years) / (iv * sq);
  const d2 = d1 - iv * sq;
  const disc = Math.exp(-r * years);
  const gamma = normPdf(d1) / (S * iv * sq);
  const vega = (S * normPdf(d1) * sq) / 100;
  if (type === 'CE') {
    return {
      price: S * normCdf(d1) - K * disc * normCdf(d2),
      delta: normCdf(d1),
      gamma,
      theta: (-(S * normPdf(d1) * iv) / (2 * sq) - r * K * disc * normCdf(d2)) / 365,
      vega,
    };
  }
  return {
    price: K * disc * normCdf(-d2) - S * normCdf(-d1),
    delta: normCdf(d1) - 1,
    gamma,
    theta: (-(S * normPdf(d1) * iv) / (2 * sq) + r * K * disc * normCdf(-d2)) / 365,
    vega,
  };
}

/** Implied volatility from a market premium (bisection). Returns null when no solution. */
export function impliedVol(type: OptType, premium: number, S: number, K: number, years: number, r: number): number | null {
  if (years <= 0 || premium <= 0) return null;
  let lo = 0.005;
  let hi = 3;
  const f = (v: number) => blackScholes(type, S, K, years, r, v).price - premium;
  if (f(lo) > 0 || f(hi) < 0) return null;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

/** P&L today (before expiry) using Black–Scholes with each leg's IV. */
export function payoffToday(pos: Position, price: number, defaultIv = 0.15): number {
  const years = Math.max(pos.daysToExpiry, 0) / 365;
  return pos.legs.reduce((a, l) => {
    const v = blackScholes(l.type, price, l.strike, years, pos.rate, l.iv ?? defaultIv).price;
    return a + sign(l.side) * (v - l.premium) * l.lots * pos.lotSize;
  }, 0);
}

export function netGreeks(pos: Position, defaultIv = 0.15): Greeks {
  const years = Math.max(pos.daysToExpiry, 0) / 365;
  const g: Greeks = { price: 0, delta: 0, gamma: 0, theta: 0, vega: 0 };
  for (const l of pos.legs) {
    const q = sign(l.side) * l.lots * pos.lotSize;
    const x = blackScholes(l.type, pos.spot, l.strike, years, pos.rate, l.iv ?? defaultIv);
    g.price += q * x.price;
    g.delta += q * x.delta;
    g.gamma += q * x.gamma;
    g.theta += q * x.theta;
    g.vega += q * x.vega;
  }
  return g;
}

export interface PayoffSummary {
  maxProfit: number | null; // null = unlimited
  maxLoss: number | null; // null = unlimited (as a positive number when limited)
  breakevens: number[];
  netPremium: number; // + = credit received, - = debit paid (₹ total)
  range: [number, number];
}

export function summarize(pos: Position): PayoffSummary {
  const strikes = pos.legs.map((l) => l.strike);
  const ref = strikes.length ? strikes : [pos.spot];
  // Show the interesting region: around spot and strikes, a few % beyond the outer strikes.
  const minK = Math.min(pos.spot, ...ref);
  const maxK = Math.max(pos.spot, ...ref);
  const pad = Math.max(pos.spot * 0.04, (maxK - minK) * 1.2);
  const lo = Math.max(0.01, minK - pad);
  const hi = maxK + pad;
  // Slopes beyond the outermost strikes decide unlimited profit/loss.
  const unitsAbove = pos.legs.reduce((a, l) => a + (l.type === 'CE' ? sign(l.side) * l.lots : 0), 0);
  // Evaluate at 0 and all strikes; payoff is piecewise linear with kinks at strikes.
  const points = [0.0001, ...[...new Set(strikes)].sort((a, b) => a - b)];
  const vals = points.map((p) => payoffAtExpiry(pos, p));
  const maxP = Math.max(...vals);
  const minP = Math.min(...vals);
  const maxProfit = unitsAbove > 0 ? null : maxP;
  const maxLoss = unitsAbove < 0 ? null : -minP;
  // Below the lowest strike the payoff is linear down to price 0, which is sampled above.
  const breakevens: number[] = [];
  const scan = [...points, Math.max(...points) * 2 + 1];
  for (let i = 1; i < scan.length; i++) {
    const a = scan[i - 1];
    const b = scan[i];
    const fa = payoffAtExpiry(pos, a);
    const fb = payoffAtExpiry(pos, b);
    if (fa === 0 && i === 1) breakevens.push(a);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) breakevens.push(a + ((b - a) * -fa) / (fb - fa));
    else if (fb === 0 && i < scan.length - 1) breakevens.push(b);
  }
  const netPremium = pos.legs.reduce((a, l) => a - sign(l.side) * l.premium * l.lots * pos.lotSize, 0);
  return {
    maxProfit,
    maxLoss: maxLoss != null ? Math.max(maxLoss, 0) : null,
    breakevens: [...new Set(breakevens.map((b) => Math.round(b * 100) / 100))],
    netPremium,
    range: [lo, hi],
  };
}

export type PresetId = 'longCall' | 'longPut' | 'bullCallSpread' | 'bearPutSpread' | 'shortStraddle' | 'ironCondor';

/** Hypothetical teaching positions around a spot price with a given strike step. */
export function preset(id: PresetId, spot: number, step: number, iv = 0.14, days = 7, rate = 0.065): Leg[] {
  const atm = Math.round(spot / step) * step;
  const years = days / 365;
  const mk = (side: Side, type: OptType, strike: number): Leg => ({
    side,
    type,
    strike,
    lots: 1,
    iv,
    premium: Math.max(0.05, Math.round(blackScholes(type, spot, strike, years, rate, iv).price * 20) / 20),
  });
  switch (id) {
    case 'longCall':
      return [mk('BUY', 'CE', atm)];
    case 'longPut':
      return [mk('BUY', 'PE', atm)];
    case 'bullCallSpread':
      return [mk('BUY', 'CE', atm), mk('SELL', 'CE', atm + 2 * step)];
    case 'bearPutSpread':
      return [mk('BUY', 'PE', atm), mk('SELL', 'PE', atm - 2 * step)];
    case 'shortStraddle':
      return [mk('SELL', 'CE', atm), mk('SELL', 'PE', atm)];
    case 'ironCondor':
      return [mk('SELL', 'PE', atm - 2 * step), mk('BUY', 'PE', atm - 4 * step), mk('SELL', 'CE', atm + 2 * step), mk('BUY', 'CE', atm + 4 * step)];
  }
}
