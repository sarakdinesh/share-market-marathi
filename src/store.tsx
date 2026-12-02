import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MarketData } from './lib/types';
import { clearMarketData, loadLocal, loadMarketData, mergeMarketData, saveLocal, saveMarketData } from './lib/storage';
import { DEFAULT_COSTS, STRATEGY_TEMPLATES, type Costs, type Strategy } from './lib/strategy';
import type { JournalEntry } from './lib/journal';
import { autoCloseTrades } from './lib/paperAuto';
import { proveAll, type Proof, type ProofRule } from './lib/proof';
import { relativeStrength } from './lib/today';
import { runLab, type LabResult } from './lib/lab';
import { DEFAULT_GUARD, type GuardSettings } from './lib/riskGuard';
import { scanAll, type SetupResult } from './lib/setups';
import type { LocaleId } from './i18n';
import { eodToDatasets, isPublishedSource, summarize, type PublishedEod, type PublishedSummary } from './lib/bhavcopy';

export type PublishedState =
  | { status: 'off' | 'loading' | 'missing' }
  | { status: 'ok' | 'error'; summary?: PublishedSummary };

/** Download the NSE/BSE daily data published next to the app (see scripts/fetch-eod.ts). */
async function fetchPublished(): Promise<PublishedEod | 'missing'> {
  const r = await fetch(`${import.meta.env.BASE_URL}data/eod.json`, { cache: 'no-cache' });
  if (r.status === 404) return 'missing';
  if (!r.ok) throw new Error(String(r.status));
  const j = (await r.json()) as PublishedEod;
  if (j?.v !== 1 || !Array.isArray(j.days)) throw new Error('format');
  return j;
}

export interface Settings {
  locale: LocaleId;
  costs: Costs;
  lotSizes: Record<string, number>;
  onboarded: boolean;
  autoMarketData: boolean;
  guard: GuardSettings;
}

const DEFAULT_SETTINGS: Settings = { locale: 'mr-IN', costs: DEFAULT_COSTS, lotSizes: {}, onboarded: false, autoMarketData: true, guard: DEFAULT_GUARD };

interface Store {
  ready: boolean;
  data: MarketData;
  published: PublishedState;
  /** practice trades closed automatically since the app opened */
  autoClosed: number;
  /** last year's result of each daily setup rule on the loaded stocks */
  proofs: Partial<Record<ProofRule, Proof>>;
  /** 3-month Relative Strength vs NIFTY, strongest first */
  strength: { symbol: string; rs: number; ret: number }[];
  /** Setup Lab results for buy and Short Sell rules; null while it is still running */
  lab: { long: LabResult; short: LabResult } | null;
  /** symbol → industry, from NSE's index lists */
  sectors: Record<string, string>;
  setups: SetupResult[];
  now: number;
  settings: Settings;
  journal: JournalEntry[];
  strategies: Strategy[];
  lessonProgress: Record<string, { done: boolean; score?: number }>;
  addData(d: MarketData): Promise<void>;
  removeDataset(id: string): Promise<void>;
  clearAll(): Promise<void>;
  updateSettings(p: Partial<Settings>): void;
  saveJournal(e: JournalEntry[]): void;
  saveStrategies(s: Strategy[]): void;
  setLessonProgress(id: string, v: { done: boolean; score?: number }): void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<MarketData>({ datasets: [], chains: [] });
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...loadLocal('smm.settings', {}) }));
  const [journal, setJournal] = useState<JournalEntry[]>(() => loadLocal('smm.journal', []));
  const [strategies, setStrategies] = useState<Strategy[]>(() => loadLocal('smm.strategies', STRATEGY_TEMPLATES));
  const [lessonProgress, setLP] = useState<Store['lessonProgress']>(() => loadLocal('smm.lessons', {}));
  const [now, setNow] = useState(() => Date.now());
  const [published, setPublished] = useState<PublishedState>(() => ({ status: settings.autoMarketData ? 'loading' : 'off' }));

  useEffect(() => {
    loadMarketData().then((d) => {
      setData(d);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!settings.autoMarketData) {
      setPublished({ status: 'off' });
      setData((cur) => {
        if (!cur.datasets.some((d) => isPublishedSource(d.source))) return cur;
        const next = { ...cur, datasets: cur.datasets.filter((d) => !isPublishedSource(d.source)) };
        saveMarketData(next);
        return next;
      });
      return;
    }
    let cancelled = false;
    setPublished({ status: 'loading' });
    fetchPublished()
      .then((eod) => {
        if (cancelled) return;
        if (eod === 'missing') return setPublished({ status: 'missing' });
        const summary = summarize(eod) ?? undefined;
        const fresh = eodToDatasets(eod);
        if (eod.sectors && Object.keys(eod.sectors).length) {
          setSectors(eod.sectors);
          saveLocal('smm.sectors', eod.sectors);
        }
        setData((cur) => {
          // A symbol the user imported themselves keeps their own file; published data never overwrites it.
          const own = new Set(cur.datasets.filter((d) => !isPublishedSource(d.source)).map((d) => d.id));
          const next = mergeMarketData(cur, { datasets: fresh.filter((d) => !own.has(d.id)), chains: [] });
          saveMarketData(next);
          return next;
        });
        setNow(Date.now());
        setPublished({ status: 'ok', summary });
      })
      .catch(() => {
        if (cancelled) return;
        setPublished({ status: 'error', summary: loadLocal<PublishedSummary | undefined>('smm.eodSummary', undefined) });
      });
    return () => {
      cancelled = true;
    };
  }, [ready, settings.autoMarketData]);

  const [autoClosed, setAutoClosed] = useState(0);
  // Close practice trades whose Stop Loss or Target was reached on real daily prices.
  useEffect(() => {
    if (!ready) return;
    setJournal((cur) => {
      const r = autoCloseTrades(cur, data);
      if (!r.closed.length) return cur;
      saveLocal('smm.journal', r.entries);
      setAutoClosed((n) => n + r.closed.length);
      return r.entries;
    });
  }, [ready, data]);

  useEffect(() => {
    if (published.status === 'ok' && published.summary) saveLocal('smm.eodSummary', published.summary);
  }, [published]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const setups = useMemo(() => scanAll(data, { now, lotSizes: settings.lotSizes }), [data, now, settings.lotSizes]);
  const proofs = useMemo(() => proveAll(data, settings.costs), [data, settings.costs]);
  const strength = useMemo(() => relativeStrength(data), [data]);

  // The Lab runs a few thousand backtests, so it starts after the first screen is drawn and is cached per data day.
  const [lab, setLab] = useState<Store['lab']>(null);
  useEffect(() => {
    if (!ready) return;
    const last = Math.max(0, ...data.datasets.map((d) => d.bars[d.bars.length - 1]?.ts ?? 0));
    const key = `${last}|${data.datasets.length}|${JSON.stringify(settings.costs)}`;
    const cached = loadLocal<{ key: string; lab: Store['lab'] } | null>('smm.labCache', null);
    if (cached?.key === key && cached.lab) {
      setLab(cached.lab);
      return;
    }
    setLab(null);
    const id = setTimeout(() => {
      const r = { long: runLab(data, settings.costs, 'long'), short: runLab(data, settings.costs, 'short') };
      setLab(r);
      saveLocal('smm.labCache', { key, lab: r });
    }, 400);
    return () => clearTimeout(id);
  }, [ready, data, settings.costs]);
  const [sectors, setSectors] = useState<Record<string, string>>(() => loadLocal('smm.sectors', {}));

  const addData = useCallback(
    async (d: MarketData) => {
      const merged = mergeMarketData(data, d);
      setData(merged);
      setNow(Date.now());
      await saveMarketData(merged);
    },
    [data],
  );
  const removeDataset = useCallback(
    async (id: string) => {
      const next = { datasets: data.datasets.filter((d) => d.id !== id), chains: data.chains.filter((c) => c.id !== id) };
      setData(next);
      await saveMarketData(next);
    },
    [data],
  );
  const clearAll = useCallback(async () => {
    setData({ datasets: [], chains: [] });
    await clearMarketData();
  }, []);
  const updateSettings = useCallback((p: Partial<Settings>) => {
    setSettings((s) => {
      const n = { ...s, ...p };
      saveLocal('smm.settings', n);
      return n;
    });
  }, []);
  const saveJournal = useCallback((e: JournalEntry[]) => {
    setJournal(e);
    saveLocal('smm.journal', e);
  }, []);
  const saveStrategies = useCallback((s: Strategy[]) => {
    setStrategies(s);
    saveLocal('smm.strategies', s);
  }, []);
  const setLessonProgress = useCallback((id: string, v: { done: boolean; score?: number }) => {
    setLP((p) => {
      const n = { ...p, [id]: v };
      saveLocal('smm.lessons', n);
      return n;
    });
  }, []);

  const value: Store = {
    ready,
    data,
    published,
    autoClosed,
    proofs,
    strength,
    lab,
    sectors,
    setups,
    now,
    settings,
    journal,
    strategies,
    lessonProgress,
    addData,
    removeDataset,
    clearAll,
    updateSettings,
    saveJournal,
    saveStrategies,
    setLessonProgress,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
