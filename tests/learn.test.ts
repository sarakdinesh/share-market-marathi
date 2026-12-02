import { courseMr } from '../src/content/mr/course';
import { candleStepsMr } from '../src/content/mr/candleSchool';
import { lessons } from '../src/content';
import { currentDay, EMPTY_COURSE, streak, toggle } from '../src/lib/course';
import { collectHits, isRight, makeQuestion } from '../src/lib/quiz';
import { PATTERNS } from '../src/lib/patterns';
import { sipValue } from '../src/pages/Invest';
import { drillWhy, type Drill } from '../src/lib/drill';
import { drillVerdict } from '../src/pages/Drill';
import { istToMs } from '../src/lib/time';
import type { Bar } from '../src/lib/types';
import { sampleData } from './helpers';

const DAY = 86400000;

describe('30 दिवसांचा अभ्यासक्रम', () => {
  it('has 30 days and every link points to a real lesson or Candle शाळा page', () => {
    expect(courseMr.map((d) => d.day)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    const ids = new Set(lessons().map((l) => l.id));
    const screens = new Set(['', 'glossary', 'candles', 'quiz', 'search', 'size', 'drill', 'lab', 'proof', 'backtest', 'journal', 'settings', 'intraday', 'fno', 'options', 'invest']);
    for (const d of courseMr) {
      for (const s of [d.learn, d.practice]) {
        const [path, query] = s.href.slice(2).split('?');
        const [top, id] = path.split('/');
        expect(screens.has(top) || top === 'learn', s.href).toBe(true);
        if (top === 'learn') expect(ids.has(id), s.href).toBe(true);
        if (top === 'candles' && query) expect(Number(query.split('=')[1])).toBeLessThanOrEqual(candleStepsMr.length + 1);
      }
      expect(d.task).toMatch(/[ऀ-ॿ]/);
    }
  });

  it('finishes a day only when all three parts are ticked, and moves to the next day', () => {
    const now = istToMs(2026, 12, 2, 20, 0);
    let s = toggle(EMPTY_COURSE, 1, 0, now);
    s = toggle(s, 1, 1, now);
    expect(currentDay(s)).toBe(1);
    s = toggle(s, 1, 2, now);
    expect(s.done[1]).toBe(now);
    expect(currentDay(s)).toBe(2);
    expect(currentDay(toggle(s, 1, 2, now))).toBe(1);
  });

  it('counts the streak in IST days, ending today or yesterday', () => {
    const d1 = istToMs(2026, 11, 29, 21, 0);
    const s = { parts: {}, done: { 1: d1, 2: d1 + DAY, 3: d1 + 2 * DAY } };
    expect(streak(s, d1 + 2 * DAY + 3600000)).toBe(3);
    expect(streak(s, d1 + 3 * DAY)).toBe(3); // nothing yet today: the streak still stands
    expect(streak(s, d1 + 5 * DAY)).toBe(0);
  });
});

describe('हा कोणता पॅटर्न? क्विझ', () => {
  it('asks about a real pattern with 4 different choices, exactly the found ones right', () => {
    const hits = collectHits(sampleData());
    expect(hits.size).toBeGreaterThan(0);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 30; k++) {
      const q = makeQuestion(hits, rnd)!;
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.hit.id);
      expect(q.options.filter((o) => isRight(q, o))).toEqual(q.options.filter((o) => q.hit.also.includes(o)));
      const found = q.options.filter((o) => !isRight(q, o)).every((o) => PATTERNS[o]);
      expect(found).toBe(true);
    }
    expect(makeQuestion(new Map())).toBeNull();
  });
});

describe('दीर्घकालीन गुंतवणूक', () => {
  it('computes SIP value', () => {
    expect(sipValue(1000, 1, 0)).toBe(12000);
    const v = sipValue(2000, 10, 10);
    expect(v).toBeGreaterThan(400000);
    expect(v).toBeLessThan(420000);
  });
});

describe('चार्ट सरावात "का"', () => {
  const mk = (n: number, slope: number, base: number, vol: number): Bar[] =>
    Array.from({ length: n }, (_, i) => ({ ts: istToMs(2026, 1, 1) + i * DAY, open: base + slope * i, high: base + slope * i + 2, low: base + slope * i - 2, close: base + slope * i, volume: vol }));
  const drill = (over: Partial<Drill>): Drill => ({ symbol: 'X', datasetId: 'X', i: 80, entry: 100, stop: 95, target: 110, level: 99, volX: 2, rsi: 60, outcome: 'stop', exit: 95, exitIndex: 85, r: -1, ...over } as Drill);

  it('checks Volume, strength vs NIFTY, market and RSI on the signal day', () => {
    const bars = mk(100, 2, 100, 1e6);
    const weakBench = mk(100, -1, 20000, 0);
    const c = drillWhy(drill({ volX: 1.2, rsi: 80 }), bars, weakBench);
    expect(c.map((x) => [x.key, x.ok])).toEqual([['volume', false], ['rs', true], ['market', false], ['rsi', false]]);
    expect(drillWhy(drill({}), bars).find((x) => x.key === 'rs')!.ok).toBeNull();
  });

  it('gives the right lesson for each result', () => {
    const all = [{ key: 'volume', ok: true }] as const;
    const miss = [{ key: 'volume', ok: false }] as const;
    expect(drillVerdict(drill({}), 'take', [...all])!.key).toBe('drill.why.lossAll');
    expect(drillVerdict(drill({}), 'take', [...miss])!.key).toBe('drill.why.lossSome');
    expect(drillVerdict(drill({}), 'skip', [...miss])!.key).toBe('drill.why.goodSkip');
    expect(drillVerdict(drill({ outcome: 'target', r: 2 }), 'skip', [...all])!.key).toBe('drill.why.winSkip');
    expect(drillVerdict(drill({ outcome: 'target', r: 2 }), 'take', [...miss])!.key).toBe('drill.why.winLucky');
    expect(drillVerdict(drill({ outcome: 'target', r: 2 }), 'take', [...all])).toBeNull();
  });
});
