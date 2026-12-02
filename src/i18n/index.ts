/**
 * Central translation system.
 *
 * - All interface text lives in locale catalogs under ./locales/<locale>/.
 * - Marathi (mr-IN) is the source catalog and the launch language.
 * - Any additional language must provide EVERY key (enforced by the `Catalog` type),
 *   so there is never a partial screen or an automatic English fallback.
 * - Logic code never builds sentences: it returns { key, params } (see lib/types Msg).
 *
 * Placeholders: {name} plain, {name:inr} ₹ amount, {name:num} 2-decimal number,
 * {name:int} integer with Indian grouping, {name:pct} percent, {name:date} IST date,
 * {name:time} IST HH:MM, {name:datetime} IST date + time, {name:key} another catalog key.
 */
import { mr } from './locales/mr';
import { istParts } from '../lib/time';

export type MessageKey = keyof typeof mr;
export type Catalog = { [K in MessageKey]: string };

export const LOCALES = {
  'mr-IN': { name: 'मराठी', catalog: mr as Catalog },
} as const;
export type LocaleId = keyof typeof LOCALES;

let active: LocaleId = 'mr-IN';
export function setLocale(id: LocaleId) {
  active = id;
  if (typeof document !== 'undefined') document.documentElement.lang = id;
}
export function getLocale(): LocaleId {
  return active;
}

type Params = Record<string, string | number | undefined>;

export class MissingTranslationError extends Error {}

export function t(key: MessageKey, params?: Params): string {
  const tpl = LOCALES[active].catalog[key];
  if (tpl == null || tpl === '') throw new MissingTranslationError(`Missing ${active} text for "${key}"`);
  return tpl.replace(/\{(\w+)(?::(\w+))?\}/g, (_, name: string, fmt?: string) => {
    const v = params?.[name];
    if (v === undefined) throw new MissingTranslationError(`Missing param "${name}" for "${key}"`);
    return formatValue(v, fmt);
  });
}

export function has(key: string): key is MessageKey {
  return key in LOCALES[active].catalog;
}

export function formatValue(v: string | number, fmt?: string): string {
  if (fmt === 'key' && typeof v === 'string') return t(v as MessageKey);
  if (typeof v === 'string' || !fmt) {
    return typeof v === 'number' ? fmtNum(v, Number.isInteger(v) ? 0 : 2) : v;
  }
  switch (fmt) {
    case 'inr':
      return inr(v);
    case 'num':
      return fmtNum(v, 2);
    case 'int':
      return fmtNum(v, 0);
    case 'pct':
      return pct(v);
    case 'date':
      return fmtDate(v);
    case 'time':
      return fmtTime(v);
    case 'datetime':
      return fmtDateTime(v);
    default:
      return String(v);
  }
}

/** Numbers use familiar Latin digits with Indian grouping (like Kite): 1,23,456.50 */
export function fmtNum(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function inr(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return (n < 0 ? '-₹' : '₹') + fmtNum(Math.abs(n), 2);
}

export function pct(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return '—';
  return `${n.toFixed(digits)}%`;
}

export function fmtDate(ms: number): string {
  const p = istParts(ms);
  return t('fmt.date', { d: String(p.d), month: t(`month.${p.m}` as MessageKey), y: String(p.y) });
}

export function fmtTime(ms: number): string {
  const p = istParts(ms);
  return `${String(p.hh).padStart(2, '0')}:${String(p.mm).padStart(2, '0')}`;
}

export function fmtDateTime(ms: number): string {
  return t('fmt.datetime', { date: fmtDate(ms), time: fmtTime(ms) });
}

export function weekday(ms: number): string {
  return t(`weekday.${istParts(ms).dow}` as MessageKey);
}
