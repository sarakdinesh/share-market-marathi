/**
 * Official end-of-day "bhavcopy" files from NSE and BSE (UDiFF format, used by both exchanges since July 2024),
 * and the compact JSON the app publishes with itself. Pure functions: used by scripts/fetch-eod.ts and the app.
 */
import Papa from 'papaparse';
import type { Bar, Dataset } from './types';
import { istToMs } from './time';

export type Exchange = 'NSE' | 'BSE';
/** [open, high, low, close, volume] */
export type Ohlcv = [number, number, number, number, number];

export interface DayFile {
  date: string; // YYYY-MM-DD (trading day)
  source: Exchange;
  rows: Map<string, Ohlcv>;
}

const ymd = (d: string) => d.replace(/-/g, '');

export function nseEquityUrl(date: string): string {
  return `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${ymd(date)}_F_0000.csv.zip`;
}
export function bseEquityUrl(date: string): string {
  return `https://www.bseindia.com/download/BhavCopy/Equity/BhavCopy_BSE_CM_0_0_0_${ymd(date)}_F_0000.CSV`;
}
export function nseIndexUrl(date: string): string {
  const [y, m, d] = date.split('-');
  return `https://nsearchives.nseindia.com/content/indices/ind_close_all_${d}${m}${y}.csv`;
}
export const NIFTY50_LIST_URL = 'https://nsearchives.nseindia.com/content/indices/ind_nifty50list.csv';
export const NIFTY_NEXT50_LIST_URL = 'https://nsearchives.nseindia.com/content/indices/ind_niftynext50list.csv';

const num = (s: string | undefined) => {
  const v = Number(String(s ?? '').replace(/,/g, '').trim());
  return Number.isFinite(v) ? v : NaN;
};

function rows(text: string): Record<string, string>[] {
  const r = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  return r.data;
}

/** Parse an NSE or BSE UDiFF equity bhavcopy; keeps ordinary equity rows for `watch` symbols. */
export function parseUdiffEquity(text: string, source: Exchange, watch: Set<string>): DayFile | null {
  let date = '';
  const out = new Map<string, Ohlcv>();
  for (const r of rows(text)) {
    if ((r.FinInstrmTp ?? '').trim() !== 'STK') continue;
    const series = (r.SctySrs ?? '').trim().toUpperCase();
    if (source === 'NSE' && series !== 'EQ' && series !== 'BE') continue;
    const sym = (r.TckrSymb ?? '').trim();
    if (!watch.has(sym)) continue;
    const bar: Ohlcv = [num(r.OpnPric), num(r.HghPric), num(r.LwPric), num(r.ClsPric), num(r.TtlTradgVol)];
    if (bar.slice(0, 4).some((v) => !(v > 0)) || bar[1] < Math.max(bar[0], bar[3]) || bar[2] > Math.min(bar[0], bar[3])) continue;
    if (!(bar[4] >= 0)) bar[4] = 0;
    date ||= (r.TradDt ?? '').trim();
    // NSE lists EQ before BE for the same symbol only rarely; prefer EQ.
    if (!out.has(sym) || series === 'EQ') out.set(sym, bar);
  }
  if (!date || out.size === 0) return null;
  return { date, source, rows: out };
}

/** Index names as written in NSE's file → symbol shown in the app. */
export const INDEX_SYMBOLS: Record<string, string> = { 'Nifty 50': 'NIFTY 50', 'Nifty Bank': 'NIFTY BANK' };

/** Parse NSE's daily index file (ind_close_all_DDMMYYYY.csv); `names` maps the file's index name to the app symbol. */
export function parseNseIndices(text: string, names: Record<string, string> = INDEX_SYMBOLS): DayFile | null {
  let date = '';
  const out = new Map<string, Ohlcv>();
  for (const r of rows(text)) {
    const name = names[(r['Index Name'] ?? '').trim()];
    if (!name) continue;
    const bar: Ohlcv = [num(r['Open Index Value']), num(r['High Index Value']), num(r['Low Index Value']), num(r['Closing Index Value']), num(r['Volume'])];
    if (bar.slice(0, 4).some((v) => !(v > 0))) continue;
    if (!(bar[4] >= 0)) bar[4] = 0;
    const m = (r['Index Date'] ?? '').trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (m) date = `${m[3]}-${m[2]}-${m[1]}`;
    out.set(name, bar);
  }
  if (!date || out.size === 0) return null;
  return { date, source: 'NSE', rows: out };
}

/** Symbols from NSE's index constituents list (column "Symbol"). */
export function parseIndexList(text: string): string[] {
  return rows(text).map((r) => (r.Symbol ?? '').trim()).filter(Boolean);
}

/** symbol → Industry from the same list files (column "Industry"). */
export function parseIndexIndustry(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows(text)) {
    const s = (r.Symbol ?? '').trim();
    const ind = (r.Industry ?? '').trim();
    if (s && ind) out[s] = ind;
  }
  return out;
}

/** What the app downloads: one row per symbol per trading day. */
export interface PublishedEod {
  v: 1;
  updatedAt: number; // epoch ms when the job last ran successfully
  /** Weekdays (YYYY-MM-DD) up to which both exchanges were checked; a weekday with no file before this is a holiday. */
  checkedThrough: string;
  holidays: string[];
  days: { date: string; source: Exchange }[];
  equities: Record<string, ([string] | [string, ...Ohlcv])[]>;
  indices: Record<string, ([string] | [string, ...Ohlcv])[]>;
  /** symbol → industry from NSE's index list files (optional; older files have none) */
  sectors?: Record<string, string>;
}

export function emptyEod(): PublishedEod {
  return { v: 1, updatedAt: 0, checkedThrough: '', holidays: [], days: [], equities: {}, indices: {} };
}

/** Add one day's file to the published data (replacing that day if present) and keep the last `keep` trading days. */
export function addDay(eod: PublishedEod, eq: DayFile | null, idx: DayFile | null, date: string, keep = 260): PublishedEod {
  const src = eq?.source ?? 'NSE';
  const days = eod.days.filter((d) => d.date !== date);
  days.push({ date, source: src });
  days.sort((a, b) => a.date.localeCompare(b.date));
  const kept = days.slice(-keep);
  const first = kept[0]?.date ?? date;
  const put = (target: Record<string, ([string] | [string, ...Ohlcv])[]>, f: DayFile | null) => {
    if (f) for (const [sym, bar] of f.rows) (target[sym] ??= []).push([date, ...bar]);
    for (const sym of Object.keys(target)) {
      const byDate = new Map(target[sym].map((r) => [r[0], r]));
      const list = [...byDate.values()].filter((r) => r[0] >= first).sort((a, b) => a[0].localeCompare(b[0]));
      if (list.length) target[sym] = list;
      else delete target[sym];
    }
  };
  const equities = { ...eod.equities };
  const indices = { ...eod.indices };
  put(equities, eq);
  put(indices, idx);
  return { ...eod, days: kept, equities, indices, holidays: eod.holidays.filter((h) => h >= first) };
}

export const PUBLISHED_SOURCE = { NSE: 'NSE Bhavcopy', BSE: 'BSE Bhavcopy' } as const;

/** Turn the published JSON into the app's datasets (daily candles, timestamps at the IST trading day). */
export function eodToDatasets(eod: PublishedEod, importedAt = Date.now()): Dataset[] {
  const mainSource = eod.days.length && eod.days.every((d) => d.source === 'BSE') ? 'BSE' : 'NSE';
  const toBars = (list: ([string] | [string, ...Ohlcv])[]): Bar[] =>
    list
      .filter((r): r is [string, ...Ohlcv] => r.length === 6)
      .map(([d, open, high, low, close, volume]) => {
        const [y, m, dd] = d.split('-').map(Number);
        return { ts: istToMs(y, m, dd), open, high, low, close, volume };
      });
  const make = (symbol: string, segment: Dataset['segment'], list: ([string] | [string, ...Ohlcv])[]): Dataset => ({
    id: `${symbol}|1d`,
    symbol,
    segment,
    interval: '1d',
    bars: toBars(list),
    source: PUBLISHED_SOURCE[mainSource],
    headers: ['TradDt', 'TckrSymb', 'OpnPric', 'HghPric', 'LwPric', 'ClsPric', 'TtlTradgVol'],
    importedAt,
    holidays: eod.holidays,
  });
  return [
    ...Object.entries(eod.indices).map(([s, l]) => make(s, 'IDX', l)),
    ...Object.entries(eod.equities).map(([s, l]) => make(s, 'EQ', l)),
  ].filter((d) => d.bars.length > 0);
}

export function isPublishedSource(source: string): boolean {
  return source === PUBLISHED_SOURCE.NSE || source === PUBLISHED_SOURCE.BSE;
}

/** Small summary of the published data kept in app state (the full JSON is converted to datasets and dropped). */
export interface PublishedSummary {
  lastDate: string;
  lastSource: Exchange;
  updatedAt: number;
  stocks: number;
  indices: number;
  sessions: number;
  holidays: string[];
}

export function summarize(eod: PublishedEod): PublishedSummary | null {
  const last = eod.days[eod.days.length - 1];
  if (!last) return null;
  return {
    lastDate: last.date,
    lastSource: last.source,
    updatedAt: eod.updatedAt,
    stocks: Object.keys(eod.equities).length,
    indices: Object.keys(eod.indices).length,
    sessions: eod.days.length,
    holidays: eod.holidays,
  };
}
