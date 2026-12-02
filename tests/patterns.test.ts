import { detectPatterns, PATTERNS, type PatternId } from '../src/lib/patterns';
import { patternGuideMr } from '../src/content/mr/patternGuide';
import { findTerm } from '../src/content';
import type { Bar } from '../src/lib/types';
import { explainChart } from '../src/lib/chartExplain';
import { has, t } from '../src/i18n';
import { lessonsMr } from '../src/content/mr/lessons';
import type { SetupResult } from '../src/lib/setups';

const toBars = (b: [number, number, number, number][]): Bar[] => b.map(([open, high, low, close], i) => ({ ts: i * 86400000, open, high, low, close }));

describe('candlestick patterns', () => {
  it('has a guide (picture + Marathi reading) and a glossary entry for every pattern', () => {
    for (const id of Object.keys(PATTERNS) as PatternId[]) {
      const g = patternGuideMr.find((x) => x.id === id);
      expect(g, id).toBeTruthy();
      expect(findTerm(PATTERNS[id].term), id).toBeTruthy();
      expect(g!.look.length).toBeGreaterThan(0);
    }
  });

  it('detects each picture as the pattern it teaches', () => {
    const wrong: string[] = [];
    for (const g of patternGuideMr) {
      const found = detectPatterns(toBars(g.bars));
      if (!found.some((f) => f.id === g.id)) wrong.push(`${g.id}: found ${found.map((f) => f.id).join(',') || 'nothing'}`);
      for (const [o, h, l, c] of g.bars) if (!(h >= Math.max(o, c) && l <= Math.min(o, c))) wrong.push(`${g.id}: bad OHLC ${o},${h},${l},${c}`);
    }
    expect(wrong).toEqual([]);
  });

  it('does not see patterns in plain trend candles', () => {
    const plain = toBars([[100, 101, 99.5, 100.5], [100.5, 101.6, 100.3, 101.2], [101.2, 102.1, 100.9, 101.8]]);
    expect(detectPatterns(plain).filter((p) => p.id === 'morningStar' || p.id === 'bullishEngulfing')).toEqual([]);
  });

  it('has a short Marathi name for every pattern and explains a detected pattern on the setup chart', () => {
    for (const id of Object.keys(PATTERNS) as PatternId[]) expect(has(`pattern.${id}.short`), id).toBe(true);
    const g = patternGuideMr.find((x) => x.id === 'hammer')!;
    const msgs = explainChart({} as SetupResult, toBars(g.bars));
    const m = msgs.find((x) => x.key === 'explain.pattern');
    expect(m?.params?.id).toBe('hammer');
    expect(t('explain.pattern', m!.params)).toContain('Hammer');
  });

  it('teaches patterns in Beginner and Intermediate lessons with pictures', () => {
    const ids = lessonsMr.map((l) => l.id);
    expect(ids.indexOf('b2b-patterns1')).toBe(ids.indexOf('b2-candles') + 1);
    for (const id of ['b2b-patterns1', 'i0a-patterns2', 'i0b-patterns3']) {
      const l = lessonsMr.find((x) => x.id === id)!;
      expect(l.blocks.some((b) => b.type === 'chart' && b.chart.highlight)).toBe(true);
    }
  });
});
