import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { MarketData } from './lib/types';
import { clearMarketData, loadLocal, loadMarketData, mergeMarketData, saveLocal, saveMarketData } from './lib/storage';
import { DEFAULT_COSTS, STRATEGY_TEMPLATES, type Costs, type Strategy } from './lib/strategy';
import type { JournalEntry } from './lib/journal';
import { scanAll, type SetupResult } from './lib/setups';
import type { LocaleId } from './i18n';

export interface Settings {
  locale: LocaleId;
  costs: Costs;
  lotSizes: Record<string, number>;
  onboarded: boolean;
}

const DEFAULT_SETTINGS: Settings = { locale: 'mr-IN', costs: DEFAULT_COSTS, lotSizes: {}, onboarded: false };

interface Store {
  ready: boolean;
  data: MarketData;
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

  useEffect(() => {
    loadMarketData().then((d) => {
      setData(d);
      setReady(true);
    });
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const setups = useMemo(() => scanAll(data, { now, lotSizes: settings.lotSizes }), [data, now, settings.lotSizes]);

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
