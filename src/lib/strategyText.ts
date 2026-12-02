import type { Msg } from './types';
import type { Strategy } from './strategy';

/** Marathi description of a strategy as message keys (rendered via the catalog). */
export function describeStrategy(s: Strategy): Msg[] {
  const out: Msg[] = [];
  const e = s.entry;
  out.push({ key: s.direction === 'long' ? 'sb.desc.long' : 'sb.desc.short' });
  switch (e.kind) {
    case 'breakoutHigh':
      out.push({ key: 'sb.desc.breakoutHigh', params: { n: e.lookback } });
      break;
    case 'breakdownLow':
      out.push({ key: 'sb.desc.breakdownLow', params: { n: e.lookback } });
      break;
    case 'closeAboveSma':
      out.push({ key: 'sb.desc.closeAboveSma', params: { n: e.period } });
      break;
    case 'emaCross':
      out.push({ key: 'sb.desc.emaCross', params: { fast: e.fast, slow: e.slow } });
      break;
    case 'rsiCrossUp':
      out.push({ key: 'sb.desc.rsiCrossUp', params: { n: e.period, level: e.level } });
      break;
    case 'rsiCrossDown':
      out.push({ key: 'sb.desc.rsiCrossDown', params: { n: e.period, level: e.level } });
      break;
  }
  for (const f of s.filters) {
    if (f.kind === 'volumeAbove') out.push({ key: 'sb.desc.f.volume', params: { mult: f.mult, n: f.lookback } });
    if (f.kind === 'trendSma') out.push({ key: s.direction === 'long' ? 'sb.desc.f.trendLong' : 'sb.desc.f.trendShort', params: { n: f.period } });
    if (f.kind === 'relStrength') out.push({ key: 'sb.desc.f.rs', params: { n: f.lookback } });
    if (f.kind === 'marketTrend') out.push({ key: 'sb.desc.f.market', params: { n: f.period } });
    if (f.kind === 'rsiBetween') out.push({ key: 'sb.desc.f.rsi', params: { n: f.period, min: f.min, max: f.max } });
  }
  out.push({ key: 'sb.desc.entryNext' });
  out.push(
    s.stop.kind === 'atr'
      ? { key: 'sb.desc.stop.atr', params: { mult: s.stop.mult, n: s.stop.period } }
      : { key: 'sb.desc.stop.pct', params: { pct: s.stop.pct } },
  );
  out.push(
    s.target.kind === 'rMultiple' ? { key: 'sb.desc.target.r', params: { r: s.target.r } } : { key: 'sb.desc.target.pct', params: { pct: s.target.pct } },
  );
  out.push({ key: 'sb.desc.maxHold', params: { n: s.maxHoldBars } });
  return out;
}
