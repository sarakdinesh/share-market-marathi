import { classifyBuildup, futBuildup, pdhBreakout, scanAll, type SetupResult } from '../src/lib/setups';
import { explainChart } from '../src/lib/chartExplain';
import { toDaily } from '../src/lib/indicators';
import { t } from '../src/i18n';
import { describeStrategy } from '../src/lib/strategyText';
import { STRATEGY_TEMPLATES } from '../src/lib/strategy';
import type { MarketData, Msg } from '../src/lib/types';
import { DAY_MS } from '../src/lib/time';
import { NOW, sampleData } from './helpers';

const DEVANAGARI = /[ऀ-ॿ]/;

/** Render every message of a setup through the Marathi catalog: throws on any missing key/param. */
function renderAll(s: SetupResult, data: MarketData): string[] {
  const msgs: Msg[] = [s.summary, ...s.why, ...s.confirms.map((c) => c.msg), ...s.invalidation, ...s.dataNotes];
  if (s.chart) {
    msgs.push(...s.chart.lines.map((l) => l.label), ...s.chart.notes.map((n) => n.label));
    const [id, mode] = s.chart.datasetId.split('#');
    const ds = data.datasets.find((d) => d.id === id)!;
    msgs.push(...explainChart(s, mode === 'daily' ? toDaily(ds.bars) : ds.bars));
  }
  return msgs.map((m) => t(m.key, m.params));
}

describe('daily setups on sample data', () => {
  const data = sampleData();
  const res = scanAll(data, { now: NOW });
  const by = (id: string) => res.find((r) => r.id === id)!;

  it('matches the expected rules with confirmations', () => {
    expect(by('pdhBreakout|SAHYADRI').status).toBe('matched');
    expect(by('pdhBreakout|SAHYADRI').confirms.map((c) => c.ok)).toEqual([true, true]);
    expect(by('high20Breakout|DECCANTECH').status).toBe('matched');
    expect(by('futBuildup|DEMONIFTY-FUT').status).toBe('matched');
    expect(by('futBuildup|DEMONIFTY-FUT').bias).toBe('long');
    const opt = by('optSpread|DEMONIFTY');
    expect(opt.status).toBe('matched');
    expect(opt.option!.legs.map((l) => `${l.side} ${l.type}`)).toEqual(['BUY CE', 'SELL CE']);
    expect(opt.option!.maxLoss).toBeGreaterThan(0);
  });

  it('explains EOD-only symbols with the exact Marathi sentence', () => {
    const s = by('pdhBreakout|DECCANTECH');
    expect(s.status).toBe('needsData');
    expect(t(s.dataNotes[0].key)).toBe('सध्या फक्त दिवसअखेरचा (EOD) डेटा आहे. Intraday Setup पडताळण्यासाठी 15 मिनिटांच्या Candles आयात करा.');
  });

  it('renders every setup message fully in Marathi (no missing keys or params)', () => {
    for (const s of res) {
      for (const line of renderAll(s, data)) {
        expect(line).not.toMatch(/\{\w+/);
        expect(DEVANAGARI.test(line) || /^(Entry|Stop Loss|Target|SMA 50) ₹/.test(line), line).toBe(true);
      }
    }
  });

  it('reads the 15 minute breakout like the writing standard', () => {
    const why = by('pdhBreakout|SAHYADRI').why[0];
    expect(t(why.key, why.params)).toMatch(/^कालचा High ₹[\d,.]+ होता\. आज 09:45 ची 15 मिनिटांची Candle ₹[\d,.]+ वर बंद झाली, त्यामुळे Breakout ची अट पूर्ण झाली\.$/);
  });

  it('flags stale data when a newer session exists', () => {
    const later = NOW + 7 * DAY_MS;
    const r = scanAll(data, { now: later });
    const notes = r.flatMap((s) => s.dataNotes.map((n) => n.key));
    expect(notes).toContain('data.stale');
    expect(r.find((s) => s.id === 'optSpread|DEMONIFTY')!.dataNotes[0].key).toBe('setup.data.noFreshPremium');
  });

  it('asks for fresh premiums when there is no option chain', () => {
    const r = scanAll({ datasets: data.datasets, chains: [] }, { now: NOW });
    const o = r.find((s) => s.category === 'options')!;
    expect(o.status).toBe('needsData');
    expect(t(o.dataNotes[0].key)).toBe('आजच्या Options Setup साठी ताजे Premium आणि Bid/Ask उपलब्ध नाहीत. शिकण्यासाठी Options Lab मधील काल्पनिक उदाहरण पाहा.');
  });

  it('invalidates the breakout when a later candle closes back below yesterday High', () => {
    const ds = data.datasets.find((d) => d.id === 'SAHYADRI|15m')!;
    const bars = ds.bars.map((b) => ({ ...b }));
    const last = bars[bars.length - 1];
    const pdhRes = pdhBreakout(data, 'SAHYADRI', NOW);
    const pdh = pdhRes.chart!.lines[0].price;
    last.close = pdh - 0.5;
    last.low = Math.min(last.low, last.close);
    last.open = Math.max(last.close, last.open);
    const changed: MarketData = { ...data, datasets: data.datasets.map((d) => (d.id === ds.id ? { ...d, bars } : d)) };
    const s = pdhBreakout(changed, 'SAHYADRI', NOW);
    expect(s.status).toBe('invalidated');
    expect(['setup.pdh.inv.closedBelow', 'setup.inv.stopHit']).toContain(s.invalidation[0].key);
    expect(t(s.invalidation[0].key, s.invalidation[0].params)).toMatch(/रद्द/);
  });

  it('requires Open Interest for futures and classifies buildups', () => {
    const fut = data.datasets.find((d) => d.segment === 'FUT')!;
    const noOi: MarketData = { ...data, datasets: [{ ...fut, bars: fut.bars.map(({ oi: _oi, ...b }) => b) }] };
    expect(futBuildup(noOi, fut.symbol, NOW)!.dataNotes[0].key).toBe('setup.data.needOi');
    expect(classifyBuildup(1, 5)).toBe('longBuildup');
    expect(classifyBuildup(-1, 5)).toBe('shortBuildup');
    expect(classifyBuildup(1, -5)).toBe('shortCovering');
    expect(classifyBuildup(-1, -5)).toBe('longUnwinding');
  });

  it('describes every strategy template in Marathi', () => {
    for (const s of STRATEGY_TEMPLATES) for (const m of describeStrategy(s)) expect(DEVANAGARI.test(t(m.key, m.params))).toBe(true);
  });
});
