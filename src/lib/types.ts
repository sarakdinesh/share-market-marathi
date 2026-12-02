import type { MessageKey } from '../i18n';

/** A translatable message: logic code returns these, the UI renders them via t(). */
export interface Msg {
  key: MessageKey;
  params?: Record<string, string | number>;
}

export type Segment = 'EQ' | 'FUT' | 'IDX';
export type Interval = '1d' | '1m' | '3m' | '5m' | '10m' | '15m' | '30m' | '60m' | 'other';

export interface Bar {
  ts: number; // epoch ms (UTC instant)
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  oi?: number;
}

export interface Dataset {
  id: string; // `${symbol}|${interval}`
  symbol: string; // exactly as supplied
  segment: Segment;
  interval: Interval;
  bars: Bar[];
  source: string;
  headers: string[]; // CSV headers exactly as supplied
  importedAt: number;
  /** Weekdays the exchange was closed (known for published NSE/BSE data). */
  holidays?: string[];
}

export interface OptionQuote {
  symbol: string; // tradingsymbol as supplied (may be empty)
  underlying: string;
  expiry: number; // epoch ms of expiry date (15:30 IST)
  strike: number;
  type: 'CE' | 'PE';
  ts: number;
  premium: number; // LTP / close
  bid?: number;
  ask?: number;
  oi?: number;
  volume?: number;
}

export interface OptionChain {
  id: string; // `${underlying}|OPT`
  underlying: string;
  quotes: OptionQuote[];
  source: string;
  headers: string[];
  importedAt: number;
}

export interface MarketData {
  datasets: Dataset[];
  chains: OptionChain[];
}
