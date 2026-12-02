/** 30 दिवसांचा अभ्यासक्रम: progress, the day to do next, and the streak of days studied in a row. */
import { istDayKey } from './time';

export interface CourseState {
  /** day number → the three parts (धडा, सराव, काम) ticked */
  parts: Record<number, [boolean, boolean, boolean]>;
  /** day number → when it was completed */
  done: Record<number, number>;
}

export const EMPTY_COURSE: CourseState = { parts: {}, done: {} };

export function toggle(s: CourseState, day: number, part: 0 | 1 | 2, now: number): CourseState {
  const cur = s.parts[day] ?? [false, false, false];
  const next = cur.map((v, k) => (k === part ? !v : v)) as [boolean, boolean, boolean];
  const parts = { ...s.parts, [day]: next };
  const done = { ...s.done };
  if (next.every(Boolean)) done[day] = done[day] ?? now;
  else delete done[day];
  return { parts, done };
}

/** The first day not finished yet (31 when all are done). */
export function currentDay(s: CourseState, total = 30): number {
  for (let d = 1; d <= total; d++) if (!s.done[d]) return d;
  return total + 1;
}

/** Days in a row (IST calendar days) with at least one finished course day, ending today or yesterday. */
export function streak(s: CourseState, now: number): number {
  const days = new Set(Object.values(s.done).map((ts) => istDayKey(ts)));
  const DAY = 86400000;
  let t = now;
  if (!days.has(istDayKey(t))) t -= DAY;
  let n = 0;
  while (days.has(istDayKey(t))) {
    n++;
    t -= DAY;
  }
  return n;
}
