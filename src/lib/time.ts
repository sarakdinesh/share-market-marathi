/** All session times are Asia/Kolkata (IST, UTC+05:30, no daylight saving). */
export const IST_OFFSET_MS = 330 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

export interface IstParts {
  y: number;
  m: number; // 1-12
  d: number;
  hh: number;
  mm: number;
  dow: number; // 0 = Sunday
}

export function istParts(ms: number): IstParts {
  const t = new Date(ms + IST_OFFSET_MS);
  return {
    y: t.getUTCFullYear(),
    m: t.getUTCMonth() + 1,
    d: t.getUTCDate(),
    hh: t.getUTCHours(),
    mm: t.getUTCMinutes(),
    dow: t.getUTCDay(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' of the IST calendar day. */
export function istDayKey(ms: number): string {
  const p = istParts(ms);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** '09:15' style IST time. */
export function istHHMM(ms: number): string {
  const p = istParts(ms);
  return `${pad(p.hh)}:${pad(p.mm)}`;
}

/** Epoch ms for an IST wall-clock time. */
export function istToMs(y: number, m: number, d: number, hh = 0, mm = 0, ss = 0): number {
  return Date.UTC(y, m - 1, d, hh, mm, ss) - IST_OFFSET_MS;
}

/**
 * Parse a date/time string. Strings without an explicit offset are read as IST,
 * because NSE/BSE exports (Kite etc.) are in IST.
 * Supports: YYYY-MM-DD, YYYY-MM-DD HH:mm[:ss], ISO with Z/±HH:MM/±HHMM,
 * DD-MM-YYYY and DD/MM/YYYY (optionally with HH:mm[:ss]), and DD-Mon-YYYY.
 */
export function parseDateTime(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  let m = s.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i,
  );
  if (m) {
    const [, y, mo, d, hh = '0', mi = '0', ss = '0', tz] = m;
    if (!validYmd(+y, +mo, +d) || +hh > 23 || +mi > 59) return null;
    if (tz) {
      const base = Date.UTC(+y, +mo - 1, +d, +hh, +mi, +ss);
      if (tz.toUpperCase() === 'Z') return base;
      const sign = tz[0] === '-' ? -1 : 1;
      const digits = tz.slice(1).replace(':', '');
      const off = (+digits.slice(0, 2) * 60 + +digits.slice(2, 4)) * 60000;
      return base - sign * off;
    }
    return istToMs(+y, +mo, +d, +hh, +mi, +ss);
  }
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    const [, d, mo, y, hh = '0', mi = '0', ss = '0'] = m;
    if (!validYmd(+y, +mo, +d) || +hh > 23 || +mi > 59) return null;
    return istToMs(+y, +mo, +d, +hh, +mi, +ss);
  }
  m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{4})$/);
  if (m) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const mo = months.indexOf(m[2].toLowerCase()) + 1;
    if (!mo || !validYmd(+m[3], mo, +m[1])) return null;
    return istToMs(+m[3], mo, +m[1]);
  }
  return null;
}

function validYmd(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1 || y < 1990 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDate() === d;
}

/** Number of weekdays strictly after dayKeyA up to and including dayKeyB (minus known exchange holidays). */
export function weekdaysBetween(dayKeyA: string, dayKeyB: string, holidays?: Iterable<string>): number {
  const skip = new Set(holidays ?? []);
  const [ya, ma, da] = dayKeyA.split('-').map(Number);
  const [yb, mb, db] = dayKeyB.split('-').map(Number);
  let a = Date.UTC(ya, ma - 1, da);
  const b = Date.UTC(yb, mb - 1, db);
  let n = 0;
  while (a < b) {
    a += DAY_MS;
    const dow = new Date(a).getUTCDay();
    if (dow !== 0 && dow !== 6 && !(skip.size && skip.has(new Date(a).toISOString().slice(0, 10)))) n++;
  }
  return n;
}
