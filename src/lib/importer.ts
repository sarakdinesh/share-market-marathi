import Papa from 'papaparse';
import JSZip from 'jszip';
import type { Bar, Dataset, Interval, Msg, OptionChain, OptionQuote, Segment } from './types';
import { istDayKey, istParts, istToMs, parseDateTime } from './time';

export interface FileReport {
  file: string;
  ok: boolean;
  rows: number;
  imported: number;
  datasets: { symbol: string; interval: Interval; bars: number; from: number; to: number }[];
  chains: { underlying: string; quotes: number; date: number }[];
  errors: Msg[];
  warnings: Msg[];
}

export interface ImportResult {
  datasets: Dataset[];
  chains: OptionChain[];
  reports: FileReport[];
}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Accepted header spellings (case-insensitive). The original header text is kept for messages. */
const ALIASES: Record<string, string[]> = {
  date: ['date', 'datetime', 'timestamp', 'time', 'date_time', 'trade_date'],
  symbol: ['symbol', 'tradingsymbol', 'trading_symbol', 'instrument', 'ticker', 'scrip'],
  open: ['open', 'open_price'],
  high: ['high', 'high_price'],
  low: ['low', 'low_price'],
  close: ['close', 'close_price', 'ltp', 'last_price', 'premium'],
  volume: ['volume', 'vol', 'traded_qty', 'qty'],
  oi: ['oi', 'open_interest', 'openinterest'],
  instrument_type: ['instrument_type', 'option_type', 'segment', 'type'],
  strike: ['strike', 'strike_price'],
  expiry: ['expiry', 'expiry_date'],
  bid: ['bid', 'best_bid', 'bid_price'],
  ask: ['ask', 'best_ask', 'ask_price', 'offer'],
  underlying: ['underlying', 'name', 'underlying_symbol'],
};

type Col = keyof typeof ALIASES;
const MAX_EXAMPLES = 3;

function mapHeaders(headers: string[]): Partial<Record<Col, number>> {
  const map: Partial<Record<Col, number>> = {};
  headers.forEach((h, i) => {
    const norm = h.trim().toLowerCase().replace(/[\s-]+/g, '_');
    for (const [col, names] of Object.entries(ALIASES) as [Col, string[]][]) {
      if (map[col] === undefined && names.includes(norm)) map[col] = i;
    }
  });
  return map;
}

function num(raw: string | undefined): number | null {
  if (raw == null) return null;
  const s = raw.trim().replace(/[,₹\s]/g, '');
  if (s === '' || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Symbol from a file name such as "RELIANCE_15minute.csv" → "RELIANCE" (case kept as supplied). */
export function symbolFromFileName(name: string): string {
  const base = name.split(/[/›]/).pop()!.trim().replace(/\.csv$/i, '');
  return base.split(/[_ ]/)[0];
}

export function detectInterval(bars: Bar[]): Interval {
  if (bars.length < 2) return '1d';
  const diffs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    if (istDayKey(bars[i].ts) === istDayKey(bars[i - 1].ts)) diffs.push((bars[i].ts - bars[i - 1].ts) / 60000);
  }
  if (diffs.length === 0) return '1d';
  diffs.sort((a, b) => a - b);
  const med = diffs[Math.floor(diffs.length / 2)];
  const known: Interval[] = ['1m', '3m', '5m', '10m', '15m', '30m', '60m'];
  return known.find((k) => parseInt(k) === med) ?? 'other';
}

function guessSegment(symbol: string, typeRaw: string | undefined): Segment {
  const tp = (typeRaw ?? '').trim().toUpperCase();
  if (tp === 'FUT' || tp === 'FUTIDX' || tp === 'FUTSTK' || /FUT$/i.test(symbol)) return 'FUT';
  if (tp === 'INDEX' || tp === 'IDX') return 'IDX';
  return 'EQ';
}

/** Parse one CSV file's text. Pure: no storage side-effects. */
export function parseCsv(text: string, fileName: string, now = Date.now()): ImportResult {
  const report: FileReport = {
    file: fileName,
    ok: false,
    rows: 0,
    imported: 0,
    datasets: [],
    chains: [],
    errors: [],
    warnings: [],
  };
  const empty: ImportResult = { datasets: [], chains: [], reports: [report] };

  const parsed = Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy' });
  const rows = parsed.data;
  if (rows.length === 0) {
    report.errors.push({ key: 'import.err.empty', params: { file: fileName } });
    return empty;
  }
  const headers = rows[0].map((h) => h.trim());
  const body = rows.slice(1);
  report.rows = body.length;
  if (body.length === 0) {
    report.errors.push({ key: 'import.err.noRows', params: { file: fileName } });
    return empty;
  }
  const col = mapHeaders(headers);

  const isOptions =
    col.strike !== undefined &&
    col.expiry !== undefined &&
    col.instrument_type !== undefined &&
    body.some((r) => /^(CE|PE|CALL|PUT)$/i.test((r[col.instrument_type!] ?? '').trim()));

  const required: Col[] = isOptions ? ['date', 'strike', 'expiry', 'close'] : ['date', 'open', 'high', 'low', 'close'];
  const missing = required.filter((c) => col[c] === undefined);
  if (missing.length) {
    report.errors.push({
      key: 'import.err.missingColumns',
      params: { file: fileName, columns: missing.join(', '), found: headers.join(', ') },
    });
    return empty;
  }
  const fileSymbol = symbolFromFileName(fileName);
  if (col.symbol === undefined && (isOptions ? col.underlying === undefined : !fileSymbol)) {
    report.errors.push({ key: 'import.err.noSymbol', params: { file: fileName } });
    return empty;
  }

  let badRows = 0;
  const examples: Msg[] = [];
  const addBad = (m: Msg) => {
    badRows++;
    if (examples.length < MAX_EXAMPLES) examples.push(m);
  };
  const h = (c: Col) => headers[col[c]!];

  if (isOptions) {
    const byUnderlying = new Map<string, OptionQuote[]>();
    body.forEach((r, idx) => {
      const rowNo = idx + 2;
      const ts = parseDateTime(r[col.date!] ?? '');
      if (ts == null) return addBad({ key: 'import.err.badDate', params: { row: rowNo, column: h('date'), value: r[col.date!] ?? '' } });
      const exp = parseDateTime(r[col.expiry!] ?? '');
      if (exp == null) return addBad({ key: 'import.err.badDate', params: { row: rowNo, column: h('expiry'), value: r[col.expiry!] ?? '' } });
      const typeRaw = (r[col.instrument_type!] ?? '').trim().toUpperCase();
      const type = typeRaw === 'CE' || typeRaw === 'CALL' ? 'CE' : typeRaw === 'PE' || typeRaw === 'PUT' ? 'PE' : null;
      if (!type) return addBad({ key: 'import.err.badOptionType', params: { row: rowNo, column: h('instrument_type'), value: typeRaw } });
      const strike = num(r[col.strike!]);
      const premium = num(r[col.close!]);
      if (strike == null || strike <= 0) return addBad({ key: 'import.err.badNumber', params: { row: rowNo, column: h('strike'), value: r[col.strike!] ?? '' } });
      if (premium == null || premium < 0) return addBad({ key: 'import.err.badNumber', params: { row: rowNo, column: h('close'), value: r[col.close!] ?? '' } });
      const sym = col.symbol !== undefined ? (r[col.symbol] ?? '').trim() : '';
      const und = col.underlying !== undefined ? (r[col.underlying] ?? '').trim() : sym.replace(/\d.*$/, '');
      if (!und) return addBad({ key: 'import.err.noSymbolRow', params: { row: rowNo } });
      const ep = istParts(exp);
      const q: OptionQuote = {
        symbol: sym,
        underlying: und,
        expiry: istToMs(ep.y, ep.m, ep.d, 15, 30),
        strike,
        type,
        ts,
        premium,
        bid: col.bid !== undefined ? num(r[col.bid]) ?? undefined : undefined,
        ask: col.ask !== undefined ? num(r[col.ask]) ?? undefined : undefined,
        oi: col.oi !== undefined ? num(r[col.oi]) ?? undefined : undefined,
        volume: col.volume !== undefined ? num(r[col.volume]) ?? undefined : undefined,
      };
      if (!byUnderlying.has(und)) byUnderlying.set(und, []);
      byUnderlying.get(und)!.push(q);
    });
    if (!finishBadRows(report, badRows, examples, body.length)) return empty;
    const chains: OptionChain[] = [...byUnderlying.entries()].map(([und, quotes]) => ({
      id: `${und}|OPT`,
      underlying: und,
      quotes,
      source: fileName,
      headers,
      importedAt: now,
    }));
    report.chains = chains.map((c) => ({
      underlying: c.underlying,
      quotes: c.quotes.length,
      date: Math.max(...c.quotes.map((q) => q.ts)),
    }));
    if (col.bid === undefined || col.ask === undefined) report.warnings.push({ key: 'import.warn.noBidAsk', params: { file: fileName } });
    report.imported = chains.reduce((a, c) => a + c.quotes.length, 0);
    report.ok = true;
    return { datasets: [], chains, reports: [report] };
  }

  // OHLC bars
  const bySymbol = new Map<string, { segment: Segment; bars: Bar[] }>();
  body.forEach((r, idx) => {
    const rowNo = idx + 2;
    const ts = parseDateTime(r[col.date!] ?? '');
    if (ts == null) return addBad({ key: 'import.err.badDate', params: { row: rowNo, column: h('date'), value: r[col.date!] ?? '' } });
    const vals: Record<string, number | null> = {};
    for (const c of ['open', 'high', 'low', 'close'] as Col[]) {
      vals[c] = num(r[col[c]!]);
      if (vals[c] == null || vals[c]! <= 0)
        return addBad({ key: 'import.err.badNumber', params: { row: rowNo, column: h(c), value: r[col[c]!] ?? '' } });
    }
    const { open, high, low, close } = vals as Record<'open' | 'high' | 'low' | 'close', number>;
    if (high < low || high < Math.max(open, close) - 1e-9 || low > Math.min(open, close) + 1e-9)
      return addBad({ key: 'import.err.ohlc', params: { row: rowNo } });
    const sym = col.symbol !== undefined ? (r[col.symbol] ?? '').trim() : fileSymbol;
    if (!sym) return addBad({ key: 'import.err.noSymbolRow', params: { row: rowNo } });
    const volume = col.volume !== undefined ? num(r[col.volume]) : null;
    const oi = col.oi !== undefined ? num(r[col.oi]) : null;
    const bar: Bar = { ts, open, high, low, close };
    if (volume != null) bar.volume = volume;
    if (oi != null) bar.oi = oi;
    if (!bySymbol.has(sym))
      bySymbol.set(sym, { segment: guessSegment(sym, col.instrument_type !== undefined ? r[col.instrument_type] : undefined), bars: [] });
    bySymbol.get(sym)!.bars.push(bar);
  });
  if (!finishBadRows(report, badRows, examples, body.length)) return empty;

  const datasets: Dataset[] = [];
  let sortedFixed = false;
  let dupes = 0;
  for (const [symbol, { segment, bars }] of bySymbol) {
    for (let i = 1; i < bars.length; i++) if (bars[i].ts < bars[i - 1].ts) sortedFixed = true;
    bars.sort((a, b) => a.ts - b.ts);
    const uniq: Bar[] = [];
    for (const b of bars) {
      if (uniq.length && uniq[uniq.length - 1].ts === b.ts) {
        uniq[uniq.length - 1] = b;
        dupes++;
      } else uniq.push(b);
    }
    const interval = detectInterval(uniq);
    datasets.push({
      id: `${symbol}|${interval}`,
      symbol,
      segment,
      interval,
      bars: uniq,
      source: fileName,
      headers,
      importedAt: now,
    });
  }
  if (sortedFixed) report.warnings.push({ key: 'import.warn.sorted', params: { file: fileName } });
  if (dupes) report.warnings.push({ key: 'import.warn.duplicates', params: { count: dupes } });
  if (col.volume === undefined) report.warnings.push({ key: 'import.warn.noVolume', params: { file: fileName } });
  report.datasets = datasets.map((d) => ({
    symbol: d.symbol,
    interval: d.interval,
    bars: d.bars.length,
    from: d.bars[0].ts,
    to: d.bars[d.bars.length - 1].ts,
  }));
  report.imported = datasets.reduce((a, d) => a + d.bars.length, 0);
  report.ok = true;
  return { datasets, chains: [], reports: [report] };
}

function finishBadRows(report: FileReport, bad: number, examples: Msg[], total: number): boolean {
  if (bad === 0) return true;
  if (bad > total / 2) {
    report.errors.push({ key: 'import.err.tooManyBad', params: { bad, total } });
    report.errors.push(...examples);
    return false;
  }
  report.warnings.push({ key: 'import.warn.skippedRows', params: { count: bad } });
  report.warnings.push(...examples);
  return true;
}

export interface InputFile {
  name: string;
  size: number;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** Import a mix of .csv and .zip files. */
export async function importFiles(files: InputFile[], now = Date.now()): Promise<ImportResult> {
  const out: ImportResult = { datasets: [], chains: [], reports: [] };
  const add = (r: ImportResult) => {
    out.datasets.push(...r.datasets);
    out.chains.push(...r.chains);
    out.reports.push(...r.reports);
  };
  for (const f of files) {
    const fail = (key: Msg['key'], params: Msg['params'] = {}) =>
      out.reports.push({ file: f.name, ok: false, rows: 0, imported: 0, datasets: [], chains: [], errors: [{ key, params: { file: f.name, ...params } }], warnings: [] });
    if (f.size > MAX_FILE_BYTES) {
      fail('import.err.tooLarge', { mb: 50 });
      continue;
    }
    if (/\.csv$/i.test(f.name)) {
      add(parseCsv(await f.text(), f.name, now));
    } else if (/\.zip$/i.test(f.name)) {
      let zip: JSZip;
      try {
        zip = await JSZip.loadAsync(await f.arrayBuffer());
      } catch {
        fail('import.err.badZip');
        continue;
      }
      const entries = Object.values(zip.files).filter(
        (e) => !e.dir && /\.csv$/i.test(e.name) && !e.name.startsWith('__MACOSX/') && !e.name.split('/').pop()!.startsWith('.'),
      );
      if (entries.length === 0) {
        fail('import.err.zipEmpty');
        continue;
      }
      for (const e of entries) add(parseCsv(await e.async('string'), `${f.name} › ${e.name}`, now));
    } else {
      fail('import.err.unsupported');
    }
  }
  return out;
}
