import type { Bar, Msg } from './types';
import { avgVolume, sma, vwap } from './indicators';
import type { SetupResult } from './setups';
import { detectPatterns } from './patterns';

/** Plain-language (via Msg keys) reading of a chart for a setup. */
export function explainChart(setup: SetupResult, bars: Bar[]): Msg[] {
  const out: Msg[] = [];
  if (!bars.length) return out;
  const i = bars.length - 1;
  const b = bars[i];
  const range = b.high - b.low || 1;
  const body = Math.abs(b.close - b.open);
  const green = b.close >= b.open;
  out.push({
    key: green ? 'explain.candle.green' : 'explain.candle.red',
    params: { ts: b.ts, open: b.open, high: b.high, low: b.low, close: b.close },
  });
  const upper = b.high - Math.max(b.open, b.close);
  const lower = Math.min(b.open, b.close) - b.low;
  if (body / range >= 0.6) out.push({ key: green ? 'explain.body.strongGreen' : 'explain.body.strongRed' });
  else if (upper / range >= 0.5) out.push({ key: 'explain.wick.upper' });
  else if (lower / range >= 0.5) out.push({ key: 'explain.wick.lower' });
  else out.push({ key: 'explain.body.small' });

  const pat = detectPatterns(bars, i)[0];
  if (pat) out.push({ key: 'explain.pattern', params: { name: `pattern.${pat.id}.short`, id: pat.id } });

  const av = avgVolume(bars, i, Math.min(20, i));
  if (b.volume != null && av != null && av > 0) {
    const x = b.volume / av;
    out.push({ key: x >= 1.5 ? 'explain.volume.high' : x >= 0.8 ? 'explain.volume.normal' : 'explain.volume.low', params: { x } });
  }
  if (setup.chart?.showVwap) {
    const v = vwap(bars)[i];
    if (v != null) out.push({ key: b.close >= v ? 'explain.vwap.above' : 'explain.vwap.below', params: { vwap: v } });
  }
  if (setup.chart?.showSma) {
    const s = sma(bars.map((x) => x.close), setup.chart.showSma)[i];
    if (s != null) out.push({ key: b.close >= s ? 'explain.sma.above' : 'explain.sma.below', params: { n: setup.chart.showSma, sma: s } });
  }
  if (setup.levels) {
    const { entry, stop, target } = setup.levels;
    const risk = Math.abs(entry - stop);
    const reward = Math.abs(target - entry);
    out.push({
      key: 'explain.levels',
      params: { entry, stop, target, riskPct: (risk / entry) * 100, rr: risk > 0 ? reward / risk : 0 },
    });
  }
  return out;
}
