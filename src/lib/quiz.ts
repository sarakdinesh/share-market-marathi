/** "हा कोणता पॅटर्न?": real Candlestick Patterns from the loaded stocks, one question at a time. */
import type { Bar, MarketData } from './types';
import { detectPatterns, PATTERNS, type PatternId } from './patterns';

export interface Hit {
  symbol: string;
  bars: Bar[];
  start: number;
  end: number;
  id: PatternId;
  /** every pattern found on the same candles (any of them is a right answer) */
  also: PatternId[];
}

export interface Question {
  hit: Hit;
  options: PatternId[];
}

export function collectHits(data: MarketData): Map<PatternId, Hit[]> {
  const out = new Map<PatternId, Hit[]>();
  for (const d of data.datasets) {
    if (d.segment !== 'EQ' || d.interval !== '1d' || d.bars.length < 30) continue;
    for (let i = 20; i < d.bars.length; i++) {
      const found = detectPatterns(d.bars, i);
      if (!found.length) continue;
      const p = found[0];
      const hit: Hit = { symbol: d.symbol, bars: d.bars, start: p.start, end: p.end, id: p.id, also: found.filter((f) => f.start === p.start).map((f) => f.id) };
      const list = out.get(p.id) ?? [];
      list.push(hit);
      out.set(p.id, list);
    }
  }
  return out;
}

/** Pick a pattern type at random (so rare ones come up too), then a real example of it, then 3 wrong choices. */
export function makeQuestion(hits: Map<PatternId, Hit[]>, rnd: () => number = Math.random): Question | null {
  const ids = [...hits.keys()];
  if (!ids.length) return null;
  const id = ids[Math.floor(rnd() * ids.length)];
  const list = hits.get(id)!;
  const hit = list[Math.floor(rnd() * list.length)];
  // wrong choices: prefer patterns with the same number of candles, so the question is fair
  const pool = (Object.keys(PATTERNS) as PatternId[]).filter((p) => !hit.also.includes(p));
  const same = pool.filter((p) => PATTERNS[p].candles === PATTERNS[id].candles);
  const other = pool.filter((p) => PATTERNS[p].candles !== PATTERNS[id].candles);
  const pick = (arr: PatternId[], n: number) => {
    const a = [...arr];
    const r: PatternId[] = [];
    while (a.length && r.length < n) r.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
    return r;
  };
  const wrong = pick(same, 3);
  if (wrong.length < 3) wrong.push(...pick(other, 3 - wrong.length));
  const options = pick([id, ...wrong], 4);
  return { hit, options };
}

export const isRight = (q: Question, choice: PatternId) => q.hit.also.includes(choice);
