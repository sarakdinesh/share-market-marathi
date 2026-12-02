/**
 * Daily setup scanner. Pure logic: returns structured results with translatable
 * messages (Msg). No user-facing text is built here.
 */
import { isPublishedSource } from './bhavcopy';
import type { Bar, Dataset, MarketData, Msg, OptionChain } from './types';
import { atr, avgVolume, ema, groupBySession, priorHighest, rsi, sma, toDaily, vwap } from './indicators';
import { chainFreshness, datasetFreshness } from './freshness';
import { istDayKey } from './time';
import { impliedVol } from './options';

export type Category = 'equity' | 'futures' | 'options';
export type Status = 'matched' | 'watch' | 'invalidated' | 'needsData';
export type RuleId = 'pdhBreakout' | 'high20Breakout' | 'rsiPullback' | 'futBuildup' | 'optSpread';
export type Bias = 'long' | 'short';

export interface ChartLine {
  price: number;
  label: Msg;
  tone: 'entry' | 'stop' | 'target' | 'ref';
}
export interface ChartNote {
  ts: number;
  price: number;
  label: Msg;
  tone: 'good' | 'bad' | 'info';
}
export interface SetupChart {
  datasetId: string;
  intraday: boolean;
  fromTs: number;
  lines: ChartLine[];
  notes: ChartNote[];
  showVwap: boolean;
  showSma?: number;
}
export interface Confirmation {
  msg: Msg;
  ok: boolean | null; // null = could not be checked (data missing)
}
export interface OptionLegIdea {
  side: 'BUY' | 'SELL';
  type: 'CE' | 'PE';
  strike: number;
  premium: number;
  bid?: number;
  ask?: number;
  iv: number | null;
  symbol: string;
}
export interface SetupResult {
  id: string;
  rule: RuleId;
  category: Category;
  symbol: string;
  status: Status;
  bias?: Bias;
  asOf?: number;
  summary: Msg;
  why: Msg[];
  confirms: Confirmation[];
  invalidation: Msg[];
  levels?: { entry: number; stop: number; target: number };
  chart?: SetupChart;
  dataNotes: Msg[];
  option?: {
    underlying: string;
    spot: number;
    expiry: number;
    lotSize: number;
    legs: OptionLegIdea[];
    netDebit: number;
    maxProfit: number;
    maxLoss: number;
    breakeven: number;
  };
}

export interface ScanOptions {
  now: number;
  lotSizes?: Record<string, number>;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Daily bars for a symbol: prefer an imported 1d dataset, else aggregate intraday. */
export function dailyBarsFor(data: MarketData, symbol: string): { bars: Bar[]; ds: Dataset } | null {
  const own = data.datasets.filter((d) => d.symbol === symbol);
  const d1 = own.find((d) => d.interval === '1d');
  if (d1) return { bars: d1.bars, ds: d1 };
  const intra = own.find((d) => d.interval !== '1d');
  if (intra) return { bars: toDaily(intra.bars), ds: intra };
  return null;
}

function staleNotes(ds: Dataset, now: number): Msg[] {
  const f = datasetFreshness(ds, now);
  return f.msg ? [f.msg] : [];
}

// ---------------------------------------------------------------- Equity: previous-day-high breakout (15m)

export function pdhBreakout(data: MarketData, symbol: string, now: number): SetupResult {
  const base = { id: `pdhBreakout|${symbol}`, rule: 'pdhBreakout' as const, category: 'equity' as const, symbol };
  const intra = data.datasets.find((d) => d.symbol === symbol && d.interval === '15m');
  if (!intra) {
    const hasOther = data.datasets.some((d) => d.symbol === symbol && d.interval !== '1d');
    return {
      ...base,
      status: 'needsData',
      summary: { key: 'setup.pdh.summary.needData' },
      why: [],
      confirms: [],
      invalidation: [],
      dataNotes: [hasOther ? { key: 'setup.data.need15mOther' } : { key: 'setup.data.eodOnly' }],
    };
  }
  const sessions = groupBySession(intra.bars);
  if (sessions.length < 2) {
    return {
      ...base,
      status: 'needsData',
      summary: { key: 'setup.pdh.summary.needData' },
      why: [],
      confirms: [],
      invalidation: [],
      dataNotes: [{ key: 'setup.data.needTwoSessions' }],
    };
  }
  const prev = sessions[sessions.length - 2];
  const today = sessions[sessions.length - 1];
  const pdh = Math.max(...prev.bars.map((b) => b.high));
  const all = intra.bars;
  const offset = all.length - today.bars.length;
  const vw = vwap(all);
  const lastBar = today.bars[today.bars.length - 1];
  const chart: SetupChart = {
    datasetId: intra.id,
    intraday: true,
    fromTs: prev.bars[0].ts,
    lines: [{ price: pdh, label: { key: 'chart.line.pdh', params: { price: pdh } }, tone: 'ref' }],
    notes: [],
    showVwap: all.some((b) => b.volume != null),
  };
  const dataNotes = staleNotes(intra, now);
  const k = today.bars.findIndex((b) => b.close > pdh);
  if (k < 0) {
    const gap = ((pdh - lastBar.close) / pdh) * 100;
    return {
      ...base,
      status: 'watch',
      bias: 'long',
      asOf: lastBar.ts,
      summary: { key: 'setup.pdh.summary.watch', params: { pdh, gap } },
      why: [{ key: 'setup.pdh.why.notYet', params: { pdh, close: lastBar.close, ts: lastBar.ts } }],
      confirms: [],
      invalidation: [{ key: 'setup.pdh.inv.ifNever' }],
      chart,
      dataNotes,
    };
  }
  const bo = today.bars[k];
  const idx = offset + k;
  const av = avgVolume(all, idx, 10);
  const volOk = bo.volume != null && av != null ? bo.volume >= 1.5 * av : null;
  const vwapAt = vw[idx];
  const vwapOk = vwapAt != null && bo.volume != null ? bo.close > vwapAt : null;
  const entry = bo.close;
  const stop = Math.min(bo.low, pdh * 0.997);
  const target = entry + 2 * (entry - stop);
  const confirms: Confirmation[] = [
    {
      ok: volOk,
      msg:
        volOk === null
          ? { key: 'setup.confirm.volumeMissing' }
          : { key: volOk ? 'setup.pdh.confirm.volumeOk' : 'setup.pdh.confirm.volumeLow', params: { vol: bo.volume!, avg: av! } },
    },
    {
      ok: vwapOk,
      msg:
        vwapOk === null
          ? { key: 'setup.confirm.vwapMissing' }
          : { key: vwapOk ? 'setup.pdh.confirm.vwapOk' : 'setup.pdh.confirm.vwapBelow', params: { vwap: vwapAt! } },
    },
  ];
  chart.notes.push({ ts: bo.ts, price: bo.high, label: { key: 'chart.note.breakout', params: { ts: bo.ts } }, tone: 'good' });
  chart.lines.push(
    { price: entry, label: { key: 'chart.line.entry', params: { price: entry } }, tone: 'entry' },
    { price: stop, label: { key: 'chart.line.stop', params: { price: stop } }, tone: 'stop' },
    { price: target, label: { key: 'chart.line.target', params: { price: target } }, tone: 'target' },
  );
  const why: Msg[] = [{ key: 'setup.pdh.why.matched', params: { pdh, ts: bo.ts, close: bo.close } }];
  // Invalidation: a later candle closes back below PDH, or the stop is hit.
  for (let j = k + 1; j < today.bars.length; j++) {
    const b = today.bars[j];
    if (b.low <= stop) {
      chart.notes.push({ ts: b.ts, price: b.low, label: { key: 'chart.note.stopHit', params: { ts: b.ts } }, tone: 'bad' });
      return {
        ...base,
        status: 'invalidated',
        bias: 'long',
        asOf: lastBar.ts,
        summary: { key: 'setup.pdh.summary.invalidated', params: { pdh } },
        why,
        confirms,
        invalidation: [{ key: 'setup.inv.stopHit', params: { ts: b.ts, low: b.low, stop } }],
        levels: { entry, stop: round2(stop), target: round2(target) },
        chart,
        dataNotes,
      };
    }
    if (b.close < pdh) {
      chart.notes.push({ ts: b.ts, price: b.close, label: { key: 'chart.note.failed', params: { ts: b.ts } }, tone: 'bad' });
      return {
        ...base,
        status: 'invalidated',
        bias: 'long',
        asOf: lastBar.ts,
        summary: { key: 'setup.pdh.summary.invalidated', params: { pdh } },
        why,
        confirms,
        invalidation: [{ key: 'setup.pdh.inv.closedBelow', params: { ts: b.ts, close: b.close, pdh } }],
        levels: { entry, stop: round2(stop), target: round2(target) },
        chart,
        dataNotes,
      };
    }
  }
  return {
    ...base,
    status: 'matched',
    bias: 'long',
    asOf: lastBar.ts,
    summary: { key: 'setup.pdh.summary.matched', params: { pdh, ts: bo.ts } },
    why,
    confirms,
    invalidation: [{ key: 'setup.pdh.inv.rule', params: { pdh, stop } }],
    levels: { entry, stop: round2(stop), target: round2(target) },
    chart,
    dataNotes,
  };
}

// ---------------------------------------------------------------- Equity/Futures: 20-day high breakout (EOD)

export function high20Breakout(data: MarketData, symbol: string, now: number): SetupResult | null {
  const src = dailyBarsFor(data, symbol);
  if (!src || src.bars.length < 22) return null;
  const { bars, ds } = src;
  const category = ds.segment === 'FUT' ? 'futures' : 'equity';
  const base = { id: `high20Breakout|${symbol}`, rule: 'high20Breakout' as const, category: category as Category, symbol };
  const i = bars.length - 1;
  const last = bars[i];
  const closes = bars.map((b) => b.close);
  const r = rsi(closes, 14);
  const a = atr(bars, 14);
  const dataNotes = staleNotes(ds, now);
  const chartBase = (level: number): SetupChart => ({
    datasetId: ds.interval === '1d' ? ds.id : `${ds.id}#daily`,
    intraday: false,
    fromTs: bars[Math.max(0, i - 40)].ts,
    lines: [{ price: level, label: { key: 'chart.line.high20', params: { price: level } }, tone: 'ref' }],
    notes: [],
    showVwap: false,
    showSma: 20,
  });

  // Recent breakout that failed (within last 3 sessions)?
  for (let j = i - 1; j >= Math.max(21, i - 3); j--) {
    const lvl = priorHighest(bars, j, 20)!;
    if (bars[j].close > lvl && last.close < lvl) {
      const chart = chartBase(lvl);
      chart.notes.push({ ts: bars[j].ts, price: bars[j].high, label: { key: 'chart.note.breakoutDay', params: { ts: bars[j].ts } }, tone: 'good' });
      chart.notes.push({ ts: last.ts, price: last.close, label: { key: 'chart.note.backBelow', params: { ts: last.ts } }, tone: 'bad' });
      return {
        ...base,
        status: 'invalidated',
        bias: 'long',
        asOf: last.ts,
        summary: { key: 'setup.h20.summary.invalidated', params: { level: lvl } },
        why: [{ key: 'setup.h20.why.earlier', params: { ts: bars[j].ts, close: bars[j].close, level: lvl } }],
        confirms: [],
        invalidation: [{ key: 'setup.h20.inv.closedBelow', params: { close: last.close, level: lvl, ts: last.ts } }],
        chart,
        dataNotes,
      };
    }
  }

  const level = priorHighest(bars, i, 20)!;
  if (last.close > level) {
    const av = avgVolume(bars, i, 20);
    const volOk = last.volume != null && av != null ? last.volume >= 1.5 * av : null;
    const rv = r[i];
    const rsiOk = rv != null ? rv >= 55 && rv <= 75 : null;
    const atrV = a[i] ?? last.high - last.low;
    const entry = last.close;
    const stop = round2(entry - 1.5 * atrV);
    const target = round2(entry + 3 * atrV);
    const chart = chartBase(level);
    chart.notes.push({ ts: last.ts, price: last.high, label: { key: 'chart.note.breakoutDay', params: { ts: last.ts } }, tone: 'good' });
    chart.lines.push(
      { price: entry, label: { key: 'chart.line.entry', params: { price: entry } }, tone: 'entry' },
      { price: stop, label: { key: 'chart.line.stop', params: { price: stop } }, tone: 'stop' },
      { price: target, label: { key: 'chart.line.target', params: { price: target } }, tone: 'target' },
    );
    return {
      ...base,
      status: 'matched',
      bias: 'long',
      asOf: last.ts,
      summary: { key: 'setup.h20.summary.matched', params: { level } },
      why: [{ key: 'setup.h20.why.matched', params: { level, close: last.close, ts: last.ts } }],
      confirms: [
        {
          ok: volOk,
          msg: volOk === null ? { key: 'setup.confirm.volumeMissing' } : { key: volOk ? 'setup.h20.confirm.volumeOk' : 'setup.h20.confirm.volumeLow', params: { vol: last.volume!, avg: av! } },
        },
        {
          ok: rsiOk,
          msg: rv == null ? { key: 'setup.confirm.rsiMissing' } : { key: rsiOk ? 'setup.h20.confirm.rsiOk' : rv > 75 ? 'setup.h20.confirm.rsiHot' : 'setup.h20.confirm.rsiWeak', params: { rsi: rv } },
        },
      ],
      invalidation: [{ key: 'setup.h20.inv.rule', params: { level, stop, atr: atrV } }],
      levels: { entry, stop, target },
      chart,
      dataNotes,
    };
  }
  const gap = ((level - last.close) / level) * 100;
  if (gap <= 2) {
    return {
      ...base,
      status: 'watch',
      bias: 'long',
      asOf: last.ts,
      summary: { key: 'setup.h20.summary.watch', params: { level, gap } },
      why: [{ key: 'setup.h20.why.near', params: { level, close: last.close, gap } }],
      confirms: [],
      invalidation: [{ key: 'setup.h20.inv.watch' }],
      chart: chartBase(level),
      dataNotes,
    };
  }
  return null;
}

// ---------------------------------------------------------------- Equity: RSI pullback in an uptrend (EOD)

export function rsiPullback(data: MarketData, symbol: string, now: number): SetupResult | null {
  const src = dailyBarsFor(data, symbol);
  if (!src || src.bars.length < 55 || src.ds.segment === 'FUT') return null;
  const { bars, ds } = src;
  const base = { id: `rsiPullback|${symbol}`, rule: 'rsiPullback' as const, category: 'equity' as const, symbol };
  const i = bars.length - 1;
  const last = bars[i];
  const closes = bars.map((b) => b.close);
  const r = rsi(closes, 14);
  const s50 = sma(closes, 50);
  const a = atr(bars, 14);
  const trend = s50[i];
  const rv = r[i];
  const rPrev = r[i - 1];
  if (trend == null || rv == null || rPrev == null) return null;
  const dataNotes = staleNotes(ds, now);
  const chart: SetupChart = {
    datasetId: ds.interval === '1d' ? ds.id : `${ds.id}#daily`,
    intraday: false,
    fromTs: bars[Math.max(0, i - 40)].ts,
    lines: [{ price: trend, label: { key: 'chart.line.sma50', params: { price: trend } }, tone: 'ref' }],
    notes: [],
    showVwap: false,
    showSma: 50,
  };
  const dippedRecently = [1, 2, 3].some((k) => (r[i - k] ?? 100) < 40);
  if (last.close < trend && dippedRecently) {
    chart.notes.push({ ts: last.ts, price: last.close, label: { key: 'chart.note.belowTrend', params: { ts: last.ts } }, tone: 'bad' });
    return {
      ...base,
      status: 'invalidated',
      bias: 'long',
      asOf: last.ts,
      summary: { key: 'setup.rsi.summary.invalidated' },
      why: [{ key: 'setup.rsi.why.dipped', params: { rsi: rv } }],
      confirms: [],
      invalidation: [{ key: 'setup.rsi.inv.belowSma', params: { close: last.close, sma: trend } }],
      chart,
      dataNotes,
    };
  }
  if (last.close <= trend) return null;
  if (rPrev < 40 && rv >= 40) {
    const prevHigh = bars[i - 1].high;
    const hiOk = last.close > prevHigh;
    const av = avgVolume(bars, i, 20);
    const volOk = last.volume != null && av != null ? last.volume >= av : null;
    const entry = last.close;
    const stop = round2(Math.min(...bars.slice(i - 3, i + 1).map((b) => b.low)));
    const risk = Math.max(entry - stop, (a[i] ?? 1) * 0.5);
    const target = round2(entry + 2 * risk);
    chart.notes.push({ ts: last.ts, price: last.low, label: { key: 'chart.note.rsiTurn', params: { ts: last.ts } }, tone: 'good' });
    chart.lines.push(
      { price: entry, label: { key: 'chart.line.entry', params: { price: entry } }, tone: 'entry' },
      { price: stop, label: { key: 'chart.line.stop', params: { price: stop } }, tone: 'stop' },
      { price: target, label: { key: 'chart.line.target', params: { price: target } }, tone: 'target' },
    );
    return {
      ...base,
      status: 'matched',
      bias: 'long',
      asOf: last.ts,
      summary: { key: 'setup.rsi.summary.matched' },
      why: [
        { key: 'setup.rsi.why.trend', params: { close: last.close, sma: trend } },
        { key: 'setup.rsi.why.cross', params: { prev: rPrev, rsi: rv } },
      ],
      confirms: [
        { ok: hiOk, msg: { key: hiOk ? 'setup.rsi.confirm.prevHighOk' : 'setup.rsi.confirm.prevHighNo', params: { high: prevHigh } } },
        {
          ok: volOk,
          msg: volOk === null ? { key: 'setup.confirm.volumeMissing' } : { key: volOk ? 'setup.rsi.confirm.volumeOk' : 'setup.rsi.confirm.volumeLow' },
        },
      ],
      invalidation: [{ key: 'setup.rsi.inv.rule', params: { stop, sma: trend } }],
      levels: { entry, stop, target },
      chart,
      dataNotes,
    };
  }
  if (rv < 40) {
    return {
      ...base,
      status: 'watch',
      bias: 'long',
      asOf: last.ts,
      summary: { key: 'setup.rsi.summary.watch', params: { rsi: rv } },
      why: [
        { key: 'setup.rsi.why.trend', params: { close: last.close, sma: trend } },
        { key: 'setup.rsi.why.waiting', params: { rsi: rv } },
      ],
      confirms: [],
      invalidation: [{ key: 'setup.rsi.inv.watch', params: { sma: trend } }],
      chart,
      dataNotes,
    };
  }
  return null;
}

// ---------------------------------------------------------------- Futures: price + Open Interest build-up (EOD)

export type Buildup = 'longBuildup' | 'shortBuildup' | 'shortCovering' | 'longUnwinding';

export function classifyBuildup(priceChg: number, oiChg: number): Buildup {
  if (priceChg >= 0) return oiChg >= 0 ? 'longBuildup' : 'shortCovering';
  return oiChg >= 0 ? 'shortBuildup' : 'longUnwinding';
}

export function futBuildup(data: MarketData, symbol: string, now: number): SetupResult | null {
  const src = dailyBarsFor(data, symbol);
  if (!src || src.ds.segment !== 'FUT') return null;
  const { bars, ds } = src;
  const base = { id: `futBuildup|${symbol}`, rule: 'futBuildup' as const, category: 'futures' as const, symbol };
  const dataNotes = staleNotes(ds, now);
  if (bars.length < 3) return null;
  const i = bars.length - 1;
  const last = bars[i];
  const prev = bars[i - 1];
  if (last.oi == null || prev.oi == null || prev.oi === 0) {
    return {
      ...base,
      status: 'needsData',
      summary: { key: 'setup.fut.summary.needOi' },
      why: [],
      confirms: [],
      invalidation: [],
      dataNotes: [{ key: 'setup.data.needOi' }, ...dataNotes],
    };
  }
  const priceChg = ((last.close - prev.close) / prev.close) * 100;
  const oiChg = ((last.oi - prev.oi) / prev.oi) * 100;
  const kind = classifyBuildup(priceChg, oiChg);
  const prevKind =
    bars[i - 2].oi != null && bars[i - 2].oi! > 0
      ? classifyBuildup(((prev.close - bars[i - 2].close) / bars[i - 2].close) * 100, ((prev.oi - bars[i - 2].oi!) / bars[i - 2].oi!) * 100)
      : null;
  const e20 = ema(bars.map((b) => b.close), 20)[i];
  const range = last.high - last.low || 1;
  const pos = (last.close - last.low) / range;
  const chart: SetupChart = {
    datasetId: ds.interval === '1d' ? ds.id : `${ds.id}#daily`,
    intraday: false,
    fromTs: bars[Math.max(0, i - 30)].ts,
    lines: [],
    notes: [{ ts: last.ts, price: last.close, label: { key: `chart.note.${kind}` }, tone: kind === 'longBuildup' || kind === 'shortCovering' ? 'good' : 'bad' }],
    showVwap: false,
    showSma: 20,
  };
  const why: Msg[] = [{ key: `setup.fut.why.${kind}`, params: { price: priceChg, oi: oiChg } }];
  const strong = Math.abs(priceChg) >= 0.5 && oiChg >= 2;

  // Yesterday's fresh positions being closed today = invalidation of yesterday's signal.
  if ((prevKind === 'longBuildup' && kind === 'longUnwinding') || (prevKind === 'shortBuildup' && kind === 'shortCovering')) {
    return {
      ...base,
      status: 'invalidated',
      bias: prevKind === 'longBuildup' ? 'long' : 'short',
      asOf: last.ts,
      summary: { key: 'setup.fut.summary.invalidated' },
      why,
      confirms: [],
      invalidation: [{ key: prevKind === 'longBuildup' ? 'setup.fut.inv.longReversed' : 'setup.fut.inv.shortReversed' }],
      chart,
      dataNotes,
    };
  }
  if ((kind === 'longBuildup' || kind === 'shortBuildup') && strong) {
    const isLong = kind === 'longBuildup';
    const rangeOk = isLong ? pos >= 0.7 : pos <= 0.3;
    const emaOk = e20 != null ? (isLong ? last.close > e20 : last.close < e20) : null;
    const entry = last.close;
    const stop = isLong ? last.low : last.high;
    const risk = Math.abs(entry - stop) || last.close * 0.005;
    const target = round2(isLong ? entry + 2 * risk : entry - 2 * risk);
    chart.lines.push(
      { price: entry, label: { key: 'chart.line.entry', params: { price: entry } }, tone: 'entry' },
      { price: stop, label: { key: 'chart.line.stop', params: { price: stop } }, tone: 'stop' },
      { price: target, label: { key: 'chart.line.target', params: { price: target } }, tone: 'target' },
    );
    return {
      ...base,
      status: 'matched',
      bias: isLong ? 'long' : 'short',
      asOf: last.ts,
      summary: { key: isLong ? 'setup.fut.summary.long' : 'setup.fut.summary.short' },
      why,
      confirms: [
        { ok: rangeOk, msg: { key: isLong ? (rangeOk ? 'setup.fut.confirm.closeHighOk' : 'setup.fut.confirm.closeHighNo') : rangeOk ? 'setup.fut.confirm.closeLowOk' : 'setup.fut.confirm.closeLowNo' } },
        {
          ok: emaOk,
          msg: e20 == null ? { key: 'setup.confirm.emaMissing' } : { key: isLong ? (emaOk ? 'setup.fut.confirm.aboveEma' : 'setup.fut.confirm.notAboveEma') : emaOk ? 'setup.fut.confirm.belowEma' : 'setup.fut.confirm.notBelowEma', params: { ema: e20 } },
        },
      ],
      invalidation: [{ key: isLong ? 'setup.fut.inv.longRule' : 'setup.fut.inv.shortRule', params: { stop } }],
      levels: { entry, stop, target },
      chart,
      dataNotes,
    };
  }
  return {
    ...base,
    status: 'watch',
    asOf: last.ts,
    summary: { key: `setup.fut.summary.watch.${kind}` },
    why: [...why, ...(strong ? [] : [{ key: 'setup.fut.why.weak' as const }])],
    confirms: [],
    invalidation: [{ key: 'setup.fut.inv.watch' }],
    chart,
    dataNotes,
  };
}

// ---------------------------------------------------------------- Options: debit spread on a directional setup

function spotFor(data: MarketData, underlying: string): { price: number; ts: number } | null {
  const cands = data.datasets.filter(
    (d) => d.symbol === underlying || (d.segment === 'FUT' && d.symbol.toUpperCase().startsWith(underlying.toUpperCase())),
  );
  if (!cands.length) return null;
  const latest = cands
    .map((d) => d.bars[d.bars.length - 1])
    .sort((a, b) => b.ts - a.ts)[0];
  return { price: latest.close, ts: latest.ts };
}

export function optionsSetup(
  data: MarketData,
  chain: OptionChain | undefined,
  underlying: string,
  directional: SetupResult[],
  now: number,
  lotSize: number,
): SetupResult {
  const base = { id: `optSpread|${underlying}`, rule: 'optSpread' as const, category: 'options' as const, symbol: underlying };
  const noPremium: SetupResult = {
    ...base,
    status: 'needsData',
    summary: { key: 'setup.opt.summary.needData' },
    why: [],
    confirms: [],
    invalidation: [],
    dataNotes: [{ key: 'setup.data.noFreshPremium' }],
  };
  if (!chain) return noPremium;
  const fresh = chainFreshness(chain, now);
  const latestDay = istDayKey(fresh.lastTs);
  const quotes = chain.quotes.filter((q) => istDayKey(q.ts) === latestDay && q.expiry > fresh.lastTs);
  const hasBidAsk = quotes.some((q) => q.bid != null && q.ask != null);
  if (fresh.stale || !hasBidAsk || quotes.length === 0) {
    return { ...noPremium, dataNotes: [{ key: 'setup.data.noFreshPremium' }, ...(fresh.msg ? [fresh.msg] : [])] };
  }
  const spot = spotFor(data, underlying);
  if (!spot) {
    return { ...noPremium, summary: { key: 'setup.opt.summary.noSpot' }, dataNotes: [{ key: 'setup.data.noUnderlying', params: { symbol: underlying } }] };
  }
  const relevant = directional.filter((s) => s.symbol === underlying || s.symbol.toUpperCase().startsWith(underlying.toUpperCase()));
  const signal = relevant.find((s) => s.status === 'matched' && s.bias);
  const failed = relevant.find((s) => s.status === 'invalidated' && s.bias);
  const expiry = Math.min(...quotes.map((q) => q.expiry));
  const daysToExpiry = (expiry - fresh.lastTs) / 86400000;
  const atExp = quotes.filter((q) => q.expiry === expiry);
  const strikes = [...new Set(atExp.map((q) => q.strike))].sort((a, b) => a - b);

  if (!signal) {
    return {
      ...base,
      status: failed ? 'invalidated' : 'watch',
      asOf: fresh.lastTs,
      summary: { key: failed ? 'setup.opt.summary.invalidated' : 'setup.opt.summary.noSignal', params: { symbol: underlying } },
      why: [{ key: 'setup.opt.why.noSignal', params: { symbol: underlying } }],
      confirms: [],
      invalidation: failed ? [{ key: 'setup.opt.inv.underlyingFailed', params: { symbol: failed.symbol } }] : [],
      dataNotes: [],
    };
  }
  const bull = signal.bias === 'long';
  const type = bull ? 'CE' : 'PE';
  const atm = strikes.reduce((b, s) => (Math.abs(s - spot.price) < Math.abs(b - spot.price) ? s : b), strikes[0]);
  const ai = strikes.indexOf(atm);
  const far = bull ? strikes[ai + 2] ?? strikes[ai + 1] : strikes[ai - 2] ?? strikes[ai - 1];
  const qBuy = atExp.find((q) => q.strike === atm && q.type === type);
  const qSell = far != null ? atExp.find((q) => q.strike === far && q.type === type) : undefined;
  if (!qBuy || !qSell) {
    return { ...noPremium, summary: { key: 'setup.opt.summary.noStrikes', params: { symbol: underlying } }, dataNotes: [{ key: 'setup.data.missingStrikes' }] };
  }
  const years = Math.max(daysToExpiry, 0.5) / 365;
  const leg = (side: 'BUY' | 'SELL', q: typeof qBuy): OptionLegIdea => ({
    side,
    type,
    strike: q.strike,
    premium: q.premium,
    bid: q.bid,
    ask: q.ask,
    iv: impliedVol(type, q.premium, spot.price, q.strike, years, 0.065),
    symbol: q.symbol,
  });
  const legs = [leg('BUY', qBuy), leg('SELL', qSell)];
  const netDebit = round2(qBuy.premium - qSell.premium);
  const width = Math.abs(qSell.strike - qBuy.strike);
  const maxLoss = round2(netDebit * lotSize);
  const maxProfit = round2((width - netDebit) * lotSize);
  const breakeven = bull ? atm + netDebit : atm - netDebit;
  const spreadPct = (q: typeof qBuy) => (q.bid != null && q.ask != null && q.premium > 0 ? ((q.ask - q.bid) / q.premium) * 100 : null);
  const sp = [spreadPct(qBuy), spreadPct(qSell)];
  const liqOk = sp.every((x) => x != null) ? sp.every((x) => x! <= 3) : null;
  const timeOk = daysToExpiry >= 3;
  const rrOk = maxProfit >= maxLoss;
  return {
    ...base,
    status: 'matched',
    bias: signal.bias,
    asOf: fresh.lastTs,
    summary: { key: bull ? 'setup.opt.summary.bull' : 'setup.opt.summary.bear', params: { symbol: underlying } },
    why: [
      { key: 'setup.opt.why.signal', params: { symbol: signal.symbol, rule: `rule.${signal.rule}.name` } },
      { key: bull ? 'setup.opt.why.bullLegs' : 'setup.opt.why.bearLegs', params: { buy: atm, sell: qSell.strike, debit: netDebit } },
    ],
    confirms: [
      {
        ok: liqOk,
        msg: liqOk === null ? { key: 'setup.opt.confirm.noBidAsk' } : { key: liqOk ? 'setup.opt.confirm.liquidOk' : 'setup.opt.confirm.liquidWide', params: { a: sp[0] ?? 0, b: sp[1] ?? 0 } },
      },
      { ok: timeOk, msg: { key: timeOk ? 'setup.opt.confirm.timeOk' : 'setup.opt.confirm.timeShort', params: { days: Math.floor(daysToExpiry) } } },
      { ok: rrOk, msg: { key: rrOk ? 'setup.opt.confirm.rrOk' : 'setup.opt.confirm.rrPoor', params: { profit: maxProfit, loss: maxLoss } } },
    ],
    invalidation: [{ key: 'setup.opt.inv.rule', params: { symbol: signal.symbol } }],
    dataNotes: [],
    option: { underlying, spot: spot.price, expiry, lotSize, legs, netDebit, maxProfit, maxLoss, breakeven: round2(breakeven) },
  };
}

// ---------------------------------------------------------------- Scanner

export const DEFAULT_LOT_SIZES: Record<string, number> = { NIFTY: 75, BANKNIFTY: 35, DEMONIFTY: 75 };

export function scanAll(data: MarketData, opts: ScanOptions): SetupResult[] {
  const now = opts.now;
  const out: SetupResult[] = [];
  const symbols = [...new Set(data.datasets.map((d) => d.symbol))];
  for (const s of symbols) {
    const own = data.datasets.filter((d) => d.symbol === s);
    const segs = own.map((d) => d.segment);
    if (segs.includes('EQ')) {
      const p = pdhBreakout(data, s, now);
      // Published NSE/BSE daily data has no 15-minute candles; don't list a "needs data" card for each of those stocks.
      if (!(p.status === 'needsData' && own.every((d) => isPublishedSource(d.source)))) out.push(p);
    }
    const h = high20Breakout(data, s, now);
    if (h) out.push(h);
    const r = rsiPullback(data, s, now);
    if (r) out.push(r);
    const f = futBuildup(data, s, now);
    if (f) out.push(f);
  }
  const directional = [...out];
  const underlyings = new Set<string>(data.chains.map((c) => c.underlying));
  for (const c of underlyings) {
    const chain = data.chains.find((x) => x.underlying === c);
    const lot = opts.lotSizes?.[c] ?? DEFAULT_LOT_SIZES[c.toUpperCase()] ?? 1;
    out.push(optionsSetup(data, chain, c, directional, now, lot));
  }
  if (underlyings.size === 0) {
    out.push(optionsSetup(data, undefined, '—', directional, now, 1));
  }
  const order: Record<Status, number> = { matched: 0, watch: 1, invalidated: 2, needsData: 3 };
  return out.sort((a, b) => order[a.status] - order[b.status]);
}
