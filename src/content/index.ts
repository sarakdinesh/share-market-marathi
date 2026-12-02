import { getLocale } from '../i18n';
import type { GlossaryEntry, Lesson } from './types';
import { glossaryMr } from './mr/glossary';
import { lessonsMr } from './mr/lessons';
import { patternGlossaryMr } from './mr/patterns';

/** Lesson and glossary content per locale (kept apart from UI strings and from strategy logic). */
const CONTENT = {
  'mr-IN': { glossary: [...glossaryMr, ...patternGlossaryMr], lessons: lessonsMr },
} satisfies Record<ReturnType<typeof getLocale>, { glossary: GlossaryEntry[]; lessons: Lesson[] }>;

export const glossary = () => CONTENT[getLocale()].glossary;
export const lessons = () => CONTENT[getLocale()].lessons;

export function findTerm(name: string): GlossaryEntry | undefined {
  const n = name.trim().toLowerCase();
  return glossary().find((g) => g.term.toLowerCase() === n || g.aliases?.some((a) => a.toLowerCase() === n));
}

/** Split text into plain parts and [[Term]] references. */
export function parseTerms(text: string): ({ kind: 'text'; text: string } | { kind: 'term'; text: string; entry?: GlossaryEntry })[] {
  const out: ({ kind: 'text'; text: string } | { kind: 'term'; text: string; entry?: GlossaryEntry })[] = [];
  const re = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) });
    out.push({ kind: 'term', text: m[2] ?? m[1], entry: findTerm(m[1]) });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) });
  return out;
}
