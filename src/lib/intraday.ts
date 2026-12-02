/**
 * Which shares suit Intraday? From daily data: enough money changes hands (so orders fill near the price you
 * see), and the price moves enough in a day to make a trade worth its costs, but not so wildly that a Stop Loss
 * is hit by noise. These are starting filters, not buy signals.
 */
import type { MarketData } from './types';
import { atr } from './indicators';

export const MIN_TURNOVER_CR = 100;
export const MIN_PRICE = 100;
export const ATR_LOW = 1.5;
export const ATR_HIGH = 3.5;
const LOOKBACK = 20;

export type IntradayFit = 'good' | 'thin' | 'cheap' | 'quiet' | 'wild';

export interface IntradayRow {
  symbol: string;
  price: number;
  /** average daily turnover over 20 days, ₹ crore */
  turnoverCr: number;
  /** average day range (ATR 14) in ₹ and as % of price */
  atr: number;
  atrPct: number;
  /** average opening gap vs previous close, % */
  gapPct: number;
  fit: IntradayFit;
}

export function fitOf(r: Pick<IntradayRow, 'price' | 'turnoverCr' | 'atrPct'>): IntradayFit {
  if (r.turnoverCr < MIN_TURNOVER_CR) return 'thin';
  if (r.price < MIN_PRICE) return 'cheap';
  if (r.atrPct < ATR_LOW) return 'quiet';
  if (r.atrPct > ATR_HIGH) return 'wild';
  return 'good';
}

const ORDER: IntradayFit[] = ['good', 'quiet', 'wild', 'cheap', 'thin'];

export function intradayList(data: MarketData): IntradayRow[] {
  const rows: IntradayRow[] = [];
  for (const d of data.datasets) {
    if (d.segment !== 'EQ' || d.interval !== '1d' || d.bars.length < LOOKBACK + 1) continue;
    const b = d.bars;
    const last = b.length - 1;
    const recent = b.slice(-LOOKBACK);
    if (recent.some((x) => x.volume == null)) continue;
    const turnover = recent.reduce((s, x) => s + x.close * (x.volume ?? 0), 0) / recent.length / 1e7;
    const a = atr(b, 14)[last];
    if (a == null) continue;
    let gap = 0;
    for (let k = b.length - LOOKBACK; k <= last; k++) gap += Math.abs(b[k].open / b[k - 1].close - 1) * 100;
    const price = b[last].close;
    const row = { symbol: d.symbol, price, turnoverCr: turnover, atr: a, atrPct: (a / price) * 100, gapPct: gap / LOOKBACK };
    rows.push({ ...row, fit: fitOf(row) });
  }
  return rows.sort((x, y) => ORDER.indexOf(x.fit) - ORDER.indexOf(y.fit) || y.turnoverCr - x.turnoverCr);
}
