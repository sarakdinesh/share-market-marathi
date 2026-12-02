/**
 * Downloads the official end-of-day bhavcopy (NSE first, BSE if NSE has no file or blocks us) for every
 * weekday not yet in the published data, and writes the compact JSON the app loads.
 * Run by .github/workflows/pages.yml after market close. Usage: vite-node scripts/fetch-eod.ts -- <eod.json>
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import JSZip from 'jszip';
import {
  addDay, bseEquityUrl, emptyEod, NIFTY50_LIST_URL, NIFTY_NEXT50_LIST_URL, nseEquityUrl, nseIndexUrl,
  parseIndexIndustry, parseIndexList, parseNseIndices, parseUdiffEquity, type DayFile, type PublishedEod,
} from '../src/lib/bhavcopy';
import { DAY_MS, istDayKey, istParts } from '../src/lib/time';

const file = process.argv.slice(2).filter((a) => a !== '--')[0] ?? 'public/data/eod.json';
const BACKFILL_DAYS = 380; // calendar days, about 260 sessions
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Got = { ok: true; body: Buffer } | { ok: false; missing: boolean; status: number };

async function get(url: string, referer: string): Promise<Got> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*', Referer: referer }, signal: AbortSignal.timeout(30000) });
      if (r.ok) return { ok: true, body: Buffer.from(await r.arrayBuffer()) };
      if (r.status === 404) return { ok: false, missing: true, status: 404 };
      if (attempt === 2) return { ok: false, missing: false, status: r.status };
    } catch {
      if (attempt === 2) return { ok: false, missing: false, status: 0 };
    }
    await sleep(1500 * (attempt + 1));
  }
  return { ok: false, missing: false, status: 0 };
}

async function nseEquity(date: string, watch: Set<string>): Promise<{ f: DayFile | null; missing: boolean }> {
  const g = await get(nseEquityUrl(date), 'https://www.nseindia.com/');
  if (!g.ok) return { f: null, missing: g.missing };
  try {
    const zip = await JSZip.loadAsync(g.body);
    const csv = Object.values(zip.files).find((f) => /\.csv$/i.test(f.name));
    if (!csv) return { f: null, missing: false };
    return { f: parseUdiffEquity(await csv.async('string'), 'NSE', watch), missing: false };
  } catch {
    return { f: null, missing: false };
  }
}

async function bseEquity(date: string, watch: Set<string>): Promise<{ f: DayFile | null; missing: boolean }> {
  const g = await get(bseEquityUrl(date), 'https://www.bseindia.com/');
  if (!g.ok) return { f: null, missing: g.missing };
  return { f: parseUdiffEquity(g.body.toString('utf8'), 'BSE', watch), missing: false };
}

async function watchlist(stored: string[]): Promise<{ watch: Set<string>; sectors: Record<string, string> }> {
  const cfg = JSON.parse(readFileSync('data/watchlist.json', 'utf8')) as { nifty50: string[]; extra: string[] };
  const g = await get(NIFTY50_LIST_URL, 'https://www.nseindia.com/');
  const live = g.ok ? parseIndexList(g.body.toString('utf8')) : [];
  const base = live.length >= 45 ? live : cfg.nifty50;
  // NIFTY Next 50 adds more large, liquid stocks. If the list can't be downloaded, keep the stocks already stored.
  const g2 = await get(NIFTY_NEXT50_LIST_URL, 'https://www.nseindia.com/');
  const next = g2.ok ? parseIndexList(g2.body.toString('utf8')) : [];
  console.log(`watchlist: ${live.length >= 45 ? 'NSE NIFTY 50 list' : 'fallback list'} (${base.length}) + Next 50 (${next.length}) + ${cfg.extra.length} extra`);
  const sectors = {
    ...(g.ok ? parseIndexIndustry(g.body.toString('utf8')) : {}),
    ...(g2.ok ? parseIndexIndustry(g2.body.toString('utf8')) : {}),
  };
  return { watch: new Set([...base, ...(next.length ? next : stored), ...cfg.extra]), sectors };
}

async function main() {
  let eod: PublishedEod = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : emptyEod();
  if (eod.v !== 1) eod = emptyEod();
  const { watch, sectors } = await watchlist(Object.keys(eod.equities));
  // keep the last known industries if today's list download failed
  if (Object.keys(sectors).length) eod.sectors = { ...(eod.sectors ?? {}), ...sectors };
  // Symbols that left the list keep their history until it ages out; new ones need a backfill.
  const missingSymbols = [...watch].filter((s) => !eod.equities[s]);
  const now = Date.now();
  const p = istParts(now);
  const closedToday = p.hh * 60 + p.mm >= 17 * 60; // files usually appear between 17:00 and 19:00 IST
  const today = istDayKey(now);
  const have = new Set(eod.days.map((d) => d.date));
  const holidays = new Set(eod.holidays);

  const start = eod.days.length && missingSymbols.length < 5 ? eod.days[eod.days.length - 1].date : istDayKey(now - BACKFILL_DAYS * DAY_MS);
  const dates: string[] = [];
  for (let t = Date.parse(`${start}T12:00:00Z`); istDayKey(t) <= today; t += DAY_MS) {
    const d = istDayKey(t);
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (dow === 0 || dow === 6) continue;
    if (d === today && !closedToday) continue;
    if (holidays.has(d)) continue;
    if (have.has(d) && missingSymbols.length < 5 && d !== eod.days[eod.days.length - 1]?.date) continue;
    dates.push(d);
  }
  console.log(`checking ${dates.length} weekday(s): ${dates[0] ?? '-'} … ${dates[dates.length - 1] ?? '-'}`);

  let added = 0;
  let blocked = 0;
  const failed: string[] = [];
  let checkedThrough = eod.checkedThrough;
  for (const d of dates) {
    let eq = await nseEquity(d, watch);
    let source = 'NSE';
    if (!eq.f) {
      const nseMissing = eq.missing;
      eq = await bseEquity(d, watch);
      source = 'BSE';
      if (!eq.f) {
        if (nseMissing && eq.missing) {
          // Neither exchange has a file: a holiday, or today's file is not out yet.
          if (d < today) {
            holidays.add(d);
            checkedThrough = d > checkedThrough ? d : checkedThrough;
          }
          console.log(`${d}: no file on NSE or BSE${d < today ? ' (holiday)' : ' (not published yet)'}`);
        } else {
          blocked++;
          failed.push(d);
          console.log(`${d}: download failed`);
        }
        await sleep(400);
        continue;
      }
    }
    const ig = await get(nseIndexUrl(d), 'https://www.nseindia.com/');
    const idx = ig.ok ? parseNseIndices(ig.body.toString('utf8')) : null;
    eod = addDay(eod, eq.f, idx, d);
    added++;
    checkedThrough = d > checkedThrough ? d : checkedThrough;
    console.log(`${d}: ${source} ${eq.f!.rows.size} stocks${idx ? `, ${idx.rows.size} indices` : ''}`);
    await sleep(400);
  }

  // The exchanges answer a closed day with an error page rather than "not found". A weekday that failed on both
  // exchanges while a later day downloaded fine was a market holiday.
  const lastGood = eod.days[eod.days.length - 1]?.date ?? '';
  for (const d of failed) if (d < lastGood) holidays.add(d);
  if (failed.length) console.log(`holidays: ${failed.filter((d) => d < lastGood).join(', ') || '-'}`);
  eod = { ...eod, holidays: [...holidays].filter((h) => !eod.days.length || h >= eod.days[0].date).sort(), checkedThrough, updatedAt: now };
  if (dates.length && added === 0 && blocked > 0 && failed.every((d) => d >= lastGood)) {
    console.error(`Could not download any file (${blocked} failed). Keeping the existing data.`);
    process.exit(1);
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(eod));
  const last = eod.days[eod.days.length - 1];
  console.log(`saved ${file}: ${eod.days.length} sessions, ${Object.keys(eod.equities).length} stocks, last ${last?.date ?? '-'} (${last?.source ?? '-'})`);
}

main();
