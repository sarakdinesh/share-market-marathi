import { get, set, del } from 'idb-keyval';
import type { MarketData } from './types';

/** Large market data lives in IndexedDB; small app state in localStorage. Every access is guarded. */
const DATA_KEY = 'smm.marketData.v1';

export async function loadMarketData(): Promise<MarketData> {
  try {
    const d = await get<MarketData>(DATA_KEY);
    if (d && Array.isArray(d.datasets) && Array.isArray(d.chains)) return d;
  } catch {
    /* storage unavailable: start empty */
  }
  return { datasets: [], chains: [] };
}

export async function saveMarketData(d: MarketData): Promise<boolean> {
  try {
    await set(DATA_KEY, d);
    return true;
  } catch {
    return false;
  }
}

export async function clearMarketData(): Promise<void> {
  try {
    await del(DATA_KEY);
  } catch {
    /* ignore */
  }
}

export function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveLocal(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore quota / private mode */
  }
}

/** Merge imported data into existing: same dataset id → bars merged by timestamp (new wins). */
export function mergeMarketData(base: MarketData, add: MarketData): MarketData {
  const datasets = [...base.datasets];
  for (const d of add.datasets) {
    const i = datasets.findIndex((x) => x.id === d.id);
    if (i < 0) {
      datasets.push(d);
      continue;
    }
    const byTs = new Map(datasets[i].bars.map((b) => [b.ts, b]));
    for (const b of d.bars) byTs.set(b.ts, b);
    datasets[i] = { ...d, bars: [...byTs.values()].sort((a, b) => a.ts - b.ts) };
  }
  const chains = [...base.chains];
  for (const c of add.chains) {
    const i = chains.findIndex((x) => x.id === c.id);
    if (i < 0) chains.push(c);
    else {
      const key = (q: (typeof c.quotes)[number]) => `${q.ts}|${q.expiry}|${q.strike}|${q.type}`;
      const m = new Map(chains[i].quotes.map((q) => [key(q), q]));
      for (const q of c.quotes) m.set(key(q), q);
      chains[i] = { ...c, quotes: [...m.values()] };
    }
  }
  return { datasets, chains };
}
