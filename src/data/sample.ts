/**
 * Deterministic *fictional* sample data so a beginner can try every screen.
 * Symbols are invented (SAHYADRI, DECCANTECH, DEMONIFTY...) so nobody mistakes them for real prices.
 * The data ends on the latest completed session so it is never "stale".
 */
import JSZip from 'jszip';
import { expectedSession } from '../lib/freshness';
import { DAY_MS, istParts, istToMs } from '../lib/time';
import { blackScholes } from '../lib/options';

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 20) / 20; // NSE tick ₹0.05
const pad = (n: number) => String(n).padStart(2, '0');

/** The last `count` weekday sessions ending at `lastDay` (YYYY-MM-DD), oldest first, as [y,m,d]. */
function sessions(lastDay: string, count: number): [number, number, number][] {
  const [y, m, d] = lastDay.split('-').map(Number);
  let t = Date.UTC(y, m - 1, d);
  const out: [number, number, number][] = [];
  while (out.length < count) {
    const dt = new Date(t);
    const dow = dt.getUTCDay();
    if (dow !== 0 && dow !== 6) out.unshift([dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()]);
    t -= DAY_MS;
  }
  return out;
}

interface Row {
  y: number;
  m: number;
  d: number;
  hh?: number;
  mm?: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  oi?: number;
}

function dailyWalk(days: [number, number, number][], start: number, drift: number, vol: number, seed: number, baseVol: number): Row[] {
  const rand = rng(seed);
  let prev = start;
  return days.map(([y, m, d]) => {
    const o = prev * (1 + (rand() - 0.5) * vol * 0.4);
    const c = o * (1 + drift + (rand() - 0.5) * vol);
    const h = Math.max(o, c) * (1 + rand() * vol * 0.5);
    const l = Math.min(o, c) * (1 - rand() * vol * 0.5);
    prev = c;
    return { y, m, d, o: r2(o), h: r2(h), l: r2(l), c: r2(c), v: Math.round(baseVol * (0.7 + rand() * 0.6)) };
  });
}

/** 25 fifteen-minute candles (09:15 … 15:15) following a path from open to close. */
function intradaySession(day: [number, number, number], open: number, path: number[], seed: number, baseVol: number, spikes: Record<number, number> = {}): Row[] {
  const rand = rng(seed);
  const rows: Row[] = [];
  let prev = open;
  for (let k = 0; k < 25; k++) {
    const mins = 9 * 60 + 15 + k * 15;
    const target = path[k];
    const o = prev;
    const c = target;
    const h = Math.max(o, c) * (1 + rand() * 0.0015);
    const l = Math.min(o, c) * (1 - rand() * 0.0015);
    const shape = k < 2 || k > 22 ? 1.6 : 1;
    rows.push({ y: day[0], m: day[1], d: day[2], hh: Math.floor(mins / 60), mm: mins % 60, o: r2(o), h: r2(h), l: r2(l), c: r2(c), v: Math.round(baseVol * shape * (0.6 + rand() * 0.8) * (spikes[k] ?? 1)) });
    prev = c;
  }
  return rows;
}

function lerpPath(from: number, to: number, n: number, wiggle: number, seed: number): number[] {
  const rand = rng(seed);
  return Array.from({ length: n }, (_, k) => from + ((to - from) * (k + 1)) / n + (k === n - 1 ? 0 : (rand() - 0.5) * wiggle));
}

function aggregate(rows: Row[]): Row {
  return {
    y: rows[0].y,
    m: rows[0].m,
    d: rows[0].d,
    o: rows[0].o,
    h: Math.max(...rows.map((r) => r.h)),
    l: Math.min(...rows.map((r) => r.l)),
    c: rows[rows.length - 1].c,
    v: rows.reduce((a, r) => a + r.v, 0),
  };
}

const dateStr = (r: Row) => `${r.y}-${pad(r.m)}-${pad(r.d)}`;
const dtStr = (r: Row) => `${dateStr(r)} ${pad(r.hh ?? 0)}:${pad(r.mm ?? 0)}:00`;

function toCsv(header: string[], lines: (string | number)[][]): string {
  return [header.join(','), ...lines.map((l) => l.join(','))].join('\n') + '\n';
}

export interface SampleFiles {
  files: { name: string; text: string }[];
  lastSession: string;
}

export function buildSampleFiles(now = Date.now()): SampleFiles {
  const last = expectedSession(now);
  const days = sessions(last, 130);
  const files: { name: string; text: string }[] = [];

  // SAHYADRI: EOD history + 5 intraday sessions; today breaks yesterday's High on a volume spike.
  {
    const hist = dailyWalk(days.slice(0, 125), 470, 0.0006, 0.018, 11, 900000);
    let price = hist[hist.length - 1].c;
    const intra: Row[] = [];
    const lastFive = days.slice(125);
    lastFive.forEach((day, idx) => {
      const isToday = idx === lastFive.length - 1;
      if (!isToday) {
        const to = price * (1 + (idx % 2 ? 0.006 : -0.003));
        intra.push(...intradaySession(day, price, lerpPath(price, to, 25, price * 0.004, 100 + idx), 200 + idx, 36000));
        price = to;
      }
    });
    const prevDay = intra.filter((r) => r.d === lastFive[3][2] && r.m === lastFive[3][1]);
    const pdh = Math.max(...prevDay.map((r) => r.h));
    const openToday = pdh * 0.996;
    const path = [
      ...lerpPath(openToday, pdh * 0.998, 2, 0, 301),
      pdh * 1.006, // 09:45 candle closes above PDH
      ...lerpPath(pdh * 1.006, pdh * 1.016, 22, pdh * 0.002, 302),
    ];
    intra.push(...intradaySession(lastFive[4], openToday, path, 303, 36000, { 2: 4.2 }));
    const daily = [...hist];
    for (const day of lastFive) {
      const rows = intra.filter((r) => r.y === day[0] && r.m === day[1] && r.d === day[2]);
      daily.push(aggregate(rows));
    }
    files.push({ name: 'SAHYADRI_day.csv', text: toCsv(['date', 'open', 'high', 'low', 'close', 'volume'], daily.map((r) => [dateStr(r), r.o, r.h, r.l, r.c, r.v])) });
    files.push({ name: 'SAHYADRI_15minute.csv', text: toCsv(['date', 'open', 'high', 'low', 'close', 'volume'], intra.map((r) => [dtStr(r), r.o, r.h, r.l, r.c, r.v])) });
  }

  // DECCANTECH: EOD only; the last close breaks the 20-day High on strong volume.
  {
    const rows = dailyWalk(days.slice(0, 129), 1480, 0.0002, 0.014, 21, 400000);
    const hi20 = Math.max(...rows.slice(-20).map((r) => r.h));
    const prev = rows[rows.length - 1].c;
    const c = r2(hi20 * 1.012);
    const [y, m, d] = days[129];
    rows.push({ y, m, d, o: r2(prev * 1.002), h: r2(c * 1.004), l: r2(prev * 0.998), c, v: 980000 });
    files.push({ name: 'DECCANTECH_day.csv', text: toCsv(['Date', 'Open', 'High', 'Low', 'Close', 'Volume'], rows.map((r) => [dateStr(r), r.o, r.h, r.l, r.c, r.v])) });
  }

  // DEMONIFTY-FUT: EOD with Open Interest; long build-up on the last session.
  let futClose = 0;
  {
    const rows = dailyWalk(days.slice(0, 129), 24200, 0.0004, 0.009, 31, 9000000);
    const rand = rng(32);
    let oi = 12000000;
    for (const r of rows) {
      oi = Math.round(oi * (1 + (rand() - 0.5) * 0.04));
      r.oi = oi;
    }
    const prev = rows[rows.length - 1];
    const c = r2(prev.c * 1.011);
    const [y, m, d] = days[129];
    rows.push({ y, m, d, o: r2(prev.c * 1.001), h: r2(c * 1.001), l: r2(prev.c * 0.998), c, v: 12500000, oi: Math.round(prev.oi! * 1.06) });
    futClose = c;
    files.push({
      name: 'DEMONIFTY-FUT_day.csv',
      text: toCsv(['date', 'symbol', 'instrument_type', 'open', 'high', 'low', 'close', 'volume', 'oi'], rows.map((r) => [dateStr(r), 'DEMONIFTY-FUT', 'FUT', r.o, r.h, r.l, r.c, r.v, r.oi!])),
    });
  }

  // DEMONIFTY option chain for the last session with Bid/Ask.
  {
    const [y, m, d] = days[129];
    const lastMs = istToMs(y, m, d, 15, 30);
    let exp = lastMs + 4 * DAY_MS;
    while (istParts(exp).dow !== 4) exp += DAY_MS; // Thursday
    const ep = istParts(exp);
    const years = (exp - lastMs) / (365 * DAY_MS);
    const atm = Math.round(futClose / 50) * 50;
    const lines: (string | number)[][] = [];
    const mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][ep.m - 1];
    for (let k = -8; k <= 8; k++) {
      const strike = atm + k * 50;
      for (const type of ['CE', 'PE'] as const) {
        const iv = 0.13 + Math.abs(k) * 0.002;
        const p = Math.max(0.05, r2(blackScholes(type, futClose, strike, years, 0.065, iv).price));
        const half = Math.max(0.05, r2(p * 0.004));
        lines.push([`${y}-${pad(m)}-${pad(d)} 15:30:00`, `DEMONIFTY${String(ep.y).slice(2)}${mon}${strike}${type}`, 'DEMONIFTY', `${ep.y}-${pad(ep.m)}-${pad(ep.d)}`, strike, type, p, r2(Math.max(0.05, p - half)), r2(p + half), 50000 + Math.abs(k) * 9000, 120000 - Math.abs(k) * 9000]);
      }
    }
    files.push({ name: 'DEMONIFTY_options.csv', text: toCsv(['date', 'tradingsymbol', 'underlying', 'expiry', 'strike', 'instrument_type', 'close', 'bid', 'ask', 'oi', 'volume'], lines) });
  }

  return { files, lastSession: last };
}

export async function buildSampleZip(now = Date.now()): Promise<Blob> {
  const zip = new JSZip();
  for (const f of buildSampleFiles(now).files) zip.file(f.name, f.text);
  return zip.generateAsync({ type: 'blob' });
}

export async function buildSampleZipBuffer(now = Date.now()): Promise<ArrayBuffer> {
  const zip = new JSZip();
  for (const f of buildSampleFiles(now).files) zip.file(f.name, f.text);
  return zip.generateAsync({ type: 'arraybuffer' });
}
