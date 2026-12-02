/**
 * शेअर शोध: one share, every angle the app knows, and a plain answer to "आज Intraday करावा का?".
 * Pure: numbers and message keys only. This is a study aid from daily candles, not a tip.
 */
import type { Bar, MarketData, Msg } from './types';
import { atr, rsi, sma } from './indicators';
import { detectPatterns, PATTERNS, type DetectedPattern } from './patterns';
import { fitOf, type IntradayFit } from './intraday';
import { indexBars, toStrategy, type Variant } from './lab';
import { makeSignal } from './strategy';
import { sizeForRisk } from './journal';

export type Trend = 'up' | 'down' | 'sideways';
export type IntradayCall = 'buy' | 'short' | 'avoid';

export interface Analysis {
  symbol: string;
  bars: Bar[];
  asOf: number;
  close: number;
  changePct: number;
  yearHigh: number;
  yearLow: number;
  fromHighPct: number;
  sma20: number | null;
  sma50: number | null;
  sma200: number | null;
  trend: Trend;
  rsi: number | null;
  atr: number;
  atrPct: number;
  gapPct: number;
  volRatio: number | null;
  turnoverCr: number | null;
  fit: IntradayFit | null;
  /** 3-month return minus NIFTY's, % points */
  rs: number | null;
  marketUp: boolean | null;
  support: number | null;
  resistance: number | null;
  prevHigh: number;
  prevLow: number;
  patterns: DetectedPattern[];
  testedSignal: boolean;
  call: IntradayCall;
  reasons: Msg[];
  /** intraday plan when the call is buy/short */
  plan?: { trigger: number; stop: number; target: number; qty: number; risk: number };
  /** swing / delivery view */
  swing: Msg;
}

const LOOK = 63;

/** Pivot lows/highs: a candle lower (higher) than the 3 on each side. Nearest one below/above the close. */
export function supportResistance(bars: Bar[], close: number, span = 3, window = 120): { support: number | null; resistance: number | null } {
  let support: number | null = null;
  let resistance: number | null = null;
  const from = Math.max(span, bars.length - window);
  for (let i = from; i < bars.length - span; i++) {
    const b = bars[i];
    let low = true;
    let high = true;
    for (let k = 1; k <= span; k++) {
      if (bars[i - k].low <= b.low || bars[i + k].low <= b.low) low = false;
      if (bars[i - k].high >= b.high || bars[i + k].high >= b.high) high = false;
    }
    if (low && b.low < close && (support == null || b.low > support)) support = b.low;
    if (high && b.high > close && (resistance == null || b.high < resistance)) resistance = b.high;
  }
  return { support, resistance };
}

export function analyze(
  data: MarketData,
  symbol: string,
  opts: { capital: number; riskPct: number; tested?: Variant | null },
): Analysis | null {
  const ds = data.datasets.find((d) => d.segment === 'EQ' && d.interval === '1d' && d.symbol === symbol);
  if (!ds || ds.bars.length < 30) return null;
  const bars = ds.bars;
  const i = bars.length - 1;
  const last = bars[i];
  const prev = bars[i - 1];
  const closes = bars.map((b) => b.close);
  const s20 = sma(closes, 20)[i];
  const s50 = sma(closes, 50)[i];
  const s200 = bars.length > 200 ? sma(closes, 200)[i] : null;
  const s20Prev = sma(closes, 20)[i - 5];
  const trend: Trend =
    s20 != null && s50 != null && last.close > s20 && s20 > s50 && (s20Prev == null || s20 > s20Prev)
      ? 'up'
      : s20 != null && s50 != null && last.close < s20 && s20 < s50 && (s20Prev == null || s20 < s20Prev)
        ? 'down'
        : 'sideways';
  const a = atr(bars, 14)[i] ?? last.high - last.low;
  const recent = bars.slice(-20);
  const hasVol = recent.every((b) => b.volume != null);
  const turnoverCr = hasVol ? recent.reduce((s, b) => s + b.close * b.volume!, 0) / recent.length / 1e7 : null;
  const avgVol = hasVol ? bars.slice(-21, -1).reduce((s, b) => s + b.volume!, 0) / 20 : null;
  let gap = 0;
  for (let k = Math.max(1, bars.length - 20); k <= i; k++) gap += Math.abs(bars[k].open / bars[k - 1].close - 1) * 100;
  gap /= Math.min(20, i);
  const yearBars = bars.slice(-250);
  const yearHigh = Math.max(...yearBars.map((b) => b.high));
  const yearLow = Math.min(...yearBars.map((b) => b.low));

  const bench = indexBars(data);
  let rs: number | null = null;
  let marketUp: boolean | null = null;
  if (bench && bench.length > 20) {
    const bc = bench.map((b) => b.close);
    const bs = sma(bc, 20)[bc.length - 1];
    marketUp = bs == null ? null : bc[bc.length - 1] > bs;
    if (bars.length > LOOK && bench.length > LOOK)
      rs = (last.close / bars[i - LOOK].close - 1) * 100 - (bc[bc.length - 1] / bc[bc.length - 1 - LOOK] - 1) * 100;
  }
  const { support, resistance } = supportResistance(bars, last.close);
  const fit = turnoverCr == null ? null : fitOf({ price: last.close, turnoverCr, atrPct: (a / last.close) * 100 });
  const r = rsi(closes, 14)[i];
  const patterns = [...detectPatterns(bars, i), ...detectPatterns(bars, i - 1).filter((p) => p.end === i - 1)];
  const testedSignal = !!opts.tested && makeSignal(toStrategy(opts.tested), bars, bench)(i);

  // ── आज Intraday करावा का?
  const reasons: Msg[] = [];
  let call: IntradayCall = 'avoid';
  if (fit && fit !== 'good') reasons.push({ key: `an.why.fit.${fit}` });
  if (fit == null) reasons.push({ key: 'an.why.noVolume' });
  const gapToday = Math.abs(last.open / prev.close - 1) * 100;
  // a move of more than 2 normal days' range: often news; the next day is jumpy
  const bigMove = Math.abs(last.close - prev.close) > 2 * a;
  if (bigMove) reasons.push({ key: 'an.why.bigMove' });
  const buyOk = trend === 'up' && (rs == null || rs > 0) && marketUp !== false;
  const shortOk = trend === 'down' && (rs == null || rs < 0) && marketUp !== true;
  if (fit === 'good' && !bigMove) {
    if (buyOk) {
      call = 'buy';
      reasons.push({ key: 'an.why.buy' });
    } else if (shortOk) {
      call = 'short';
      reasons.push({ key: 'an.why.short' });
    } else {
      reasons.push({ key: trend === 'sideways' ? 'an.why.sideways' : 'an.why.against' });
    }
  }
  const against = patterns.find((p) => (call === 'buy' && p.bias === 'bearish') || (call === 'short' && p.bias === 'bullish'));
  if (against) reasons.push({ key: 'an.why.patternAgainst', params: { name: PATTERNS[against.id].term } });
  if (gapToday > 1.5) reasons.push({ key: 'an.why.gap', params: { pct: gapToday } });

  let plan: Analysis['plan'];
  if (call !== 'avoid') {
    // trade only if price breaks yesterday's High (buy) or Low (short); Stop Loss half a day's range away
    const dir = call === 'buy' ? 1 : -1;
    const trigger = call === 'buy' ? last.high : last.low;
    const dist = a * 0.5;
    const r05 = (n: number) => Math.round(n * 20) / 20;
    const stop = r05(trigger - dir * dist);
    const target = r05(trigger + dir * dist * 2);
    let qty = sizeForRisk(opts.capital, opts.riskPct, trigger, stop);
    if (qty * trigger > opts.capital) qty = Math.floor(opts.capital / trigger);
    plan = { trigger, stop, target, qty, risk: qty * Math.abs(trigger - stop) };
  }

  const swing: Msg = testedSignal
    ? { key: 'an.swing.tested' }
    : trend === 'up'
      ? { key: 'an.swing.up' }
      : trend === 'down'
        ? { key: 'an.swing.down' }
        : { key: 'an.swing.side' };

  return {
    symbol,
    bars,
    asOf: last.ts,
    close: last.close,
    changePct: (last.close / prev.close - 1) * 100,
    yearHigh,
    yearLow,
    fromHighPct: (last.close / yearHigh - 1) * 100,
    sma20: s20,
    sma50: s50,
    sma200: s200,
    trend,
    rsi: r,
    atr: a,
    atrPct: (a / last.close) * 100,
    gapPct: gap,
    volRatio: avgVol ? (last.volume ?? 0) / avgVol : null,
    turnoverCr,
    fit,
    rs,
    marketUp,
    support,
    resistance,
    prevHigh: last.high,
    prevLow: last.low,
    patterns,
    testedSignal,
    call,
    reasons,
    plan,
    swing,
  };
}

/** Shares the user can search: daily stock data that is loaded. */
export function searchable(data: MarketData): string[] {
  return data.datasets
    .filter((d) => d.segment === 'EQ' && d.interval === '1d' && d.bars.length >= 30)
    .map((d) => d.symbol)
    .sort();
}

export function matchSymbols(all: string[], q: string, limit = 8): string[] {
  const s = q.trim().toUpperCase();
  if (!s) return [];
  const starts = all.filter((x) => x.startsWith(s));
  const has = all.filter((x) => !x.startsWith(s) && x.includes(s));
  return [...starts, ...has].slice(0, limit);
}
