import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { mr } from '../src/i18n/locales/mr';
import { MissingTranslationError, fmtDate, fmtDateTime, inr, t } from '../src/i18n';
import { glossaryMr } from '../src/content/mr/glossary';
import { lessonsMr } from '../src/content/mr/lessons';
import { findTerm, parseTerms } from '../src/content';
import { istToMs } from '../src/lib/time';

const DEVANAGARI = /[ऀ-ॿ]/;
const catalog = mr as Record<string, string>;

function srcFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? srcFiles(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
  });
}

/** Values that are intentionally only standard English trading labels (as shown in Kite). */
const ENGLISH_ONLY = new Set([
  'seg.fno', 'seg.short.intraday', 'seg.short.delivery', 'seg.short.fno',
  'intra.move',
  'cat.equity', 'cat.futures', 'cat.options', 'segment.EQ', 'segment.FUT', 'segment.IDX', 'nav.options', 'nav.strategy',
  'nav.backtest', 'nav.journal', 'nav.optionsLab', 'sb.title', 'bt.title', 'bt.strategy', 'jr.title', 'jr.symbol', 'lab.title',
  'lab.preset.longCall', 'lab.preset.longPut', 'lab.preset.bullCallSpread', 'lab.preset.bearPutSpread', 'lab.preset.shortStraddle',
  'lab.preset.ironCondor', 'lab.iv', 'lab.lots', 'lab.payoff', 'bt.reason.target', 'bt.reason.stop', 'chart.line.entry',
  'chart.line.stop', 'chart.line.target', 'chart.line.sma50', 'fmt.date', 'fmt.datetime', 'home.today', 'tpl.breakout20',
  'tpl.emaCross', 'jr.result', 'bt.bars', 'setup.opt.summary.bull', 'setup.opt.summary.bear', 'today.pick.levels',
]);

describe('Marathi catalog', () => {
  it('has no empty values and every non-allowlisted value is Devanagari Marathi', () => {
    const bad = Object.entries(catalog).filter(([k, v]) => !v.trim() || (!DEVANAGARI.test(v) && !ENGLISH_ONLY.has(k)));
    expect(bad).toEqual([]);
  });

  it('only uses known placeholder formats', () => {
    const formats = new Set(['inr', 'num', 'int', 'pct', 'date', 'time', 'datetime', 'key']);
    for (const [k, v] of Object.entries(catalog)) {
      for (const m of v.matchAll(/\{(\w+)(?::(\w+))?\}/g)) {
        if (m[2]) expect(formats.has(m[2]), `${k}: ${m[0]}`).toBe(true);
      }
    }
  });

  it('contains every key referenced in the source code', () => {
    const missing: string[] = [];
    const prefixes = /^(app|common|nav|more|fmt|month|weekday|interval|segment|status|cat|bias|level|data|onb|home|import|set|learn|lesson|quiz|glossary|setups|rule|setup|chart|explain|payoff|sb|tpl|bt|jr|journal|lab|opt|pat|pattern|eod|today|path|pr|size|drill|proof|rs|rv|pwa|cs|intra|fno|lab|tested|guard|seg|ck|mk|mon|bk|restore|an|course|pq|inv)\./;
    for (const f of srcFiles('src')) {
      if (f.includes('locales')) continue;
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/'([a-z]+(?:\.[A-Za-z0-9]+)+)'/g)) {
        const key = m[1];
        if (prefixes.test(key) && !(key in catalog) && !/\.(ts|tsx|csv|zip)$/.test(key)) missing.push(`${f}: ${key}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('has complete dynamic key families', () => {
    const families = [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => `month.${m}`),
      ...[0, 1, 2, 3, 4, 5, 6].map((d) => `weekday.${d}`),
      ...['pdhBreakout', 'high20Breakout', 'rsiPullback', 'futBuildup', 'optSpread'].flatMap((r) => [`rule.${r}.name`, `rule.${r}.desc`]),
      ...['longBuildup', 'shortBuildup', 'shortCovering', 'longUnwinding'].flatMap((k) => [`chart.note.${k}`, `setup.fut.why.${k}`, `setup.fut.summary.watch.${k}`]),
      ...['date', 'symbol', 'open', 'high', 'low', 'close', 'volume', 'oi', 'instrument_type', 'strike', 'expiry', 'bid', 'ask'].flatMap((c) => [`import.format.${c}.need`, `import.format.${c}.desc`]),
      ...['longCall', 'longPut', 'bullCallSpread', 'bearPutSpread', 'shortStraddle', 'ironCondor'].flatMap((p) => [`lab.preset.${p}`, `lab.preset.${p}.desc`]),
      ...['target', 'stop', 'time', 'end'].map((r) => `bt.reason.${r}`),
      ...['calm', 'fearful', 'greedy', 'impatient'].map((m) => `jr.mood.${m}`),
      ...['breakoutHigh', 'breakdownLow', 'closeAboveSma', 'emaCross', 'rsiCrossUp', 'rsiCrossDown'].map((e) => `sb.entry.${e}`),
      ...['matched', 'watch', 'invalidated', 'needsData'].map((s) => `status.${s}`),
      ...['beginner', 'intermediate', 'advanced'].map((l) => `level.${l}`),
    ];
    expect(families.filter((k) => !(k in catalog))).toEqual([]);
  });

  it('never falls back silently: missing params throw', () => {
    expect(() => t('import.err.empty')).toThrow(MissingTranslationError);
  });

  it('formats money, dates and times like Kite (Latin digits, IST)', () => {
    expect(inr(512.5)).toBe('₹512.50');
    expect(inr(123456.7)).toBe('₹1,23,456.70');
    expect(inr(-20)).toBe('-₹20.00');
    const ms = istToMs(2026, 12, 1, 9, 15);
    expect(fmtDate(ms)).toBe('1 डिसेंबर 2026');
    expect(fmtDateTime(ms)).toBe('1 डिसेंबर 2026, 09:15');
    expect(t('setup.pdh.why.matched', { pdh: 512, ts: ms, close: 515.2 })).toBe(
      'कालचा High ₹512.00 होता. आज 09:15 ची 15 मिनिटांची Candle ₹515.20 वर बंद झाली, त्यामुळे Breakout ची अट पूर्ण झाली.',
    );
  });

  it('keeps the writing-standard sentences from the brief', () => {
    expect(catalog['setup.data.eodOnly']).toBe('सध्या फक्त दिवसअखेरचा (EOD) डेटा आहे. Intraday Setup पडताळण्यासाठी 15 मिनिटांच्या Candles आयात करा.');
    expect(catalog['setup.data.noFreshPremium']).toBe('आजच्या Options Setup साठी ताजे Premium आणि Bid/Ask उपलब्ध नाहीत. शिकण्यासाठी Options Lab मधील काल्पनिक उदाहरण पाहा.');
    expect(t('bt.summary', { n: 24 })).toBe('या Backtest मध्ये 24 व्यवहार झाले. शुल्क आणि Slippage वजा केल्यानंतरचा निकाल खाली दिला आहे.');
    expect(findTerm('Stop Loss')?.explain).toBe('Stop Loss म्हणजे भाव आपल्या अंदाजाच्या विरुद्ध गेला, तर तोटा मर्यादित ठेवण्यासाठी आधी ठरवलेली पातळी.');
  });
});

describe('Lessons and glossary', () => {
  const allText = [
    ...Object.values(catalog),
    ...glossaryMr.flatMap((g) => [g.explain, g.example, g.mr]),
    ...lessonsMr.flatMap((l) => [
      l.title,
      l.summary,
      ...l.blocks.flatMap((b) => (b.type === 'chart' ? [b.chart.caption, b.chart.title ?? '', ...(b.chart.notes ?? []).map((n) => n.label)] : [b.text])),
      ...l.quiz.flatMap((q) => [q.q, q.explain, ...q.options]),
    ]),
  ].join('\n');

  it('uses one English spelling per trading term everywhere', () => {
    const terms = ['Stop Loss', 'Open Interest', 'Strike Price', 'Lot Size', 'Backtest', 'Breakout', 'Candlestick', 'Premium', 'Expiry', 'VWAP', 'RSI', 'ATR', 'Greeks', 'Paper Trading', 'Risk Reward', 'Long Buildup', 'Short Buildup', 'Short Covering', 'Long Unwinding'];
    const bad: string[] = [];
    for (const term of terms) {
      const re = new RegExp(term.replace(/ /g, '[\\s-]?'), 'gi');
      for (const m of allText.replace(/\{\w+(?::\w+)?\}/g, '').matchAll(re)) if (m[0] !== term) bad.push(`${term} ≠ "${m[0]}"`);
    }
    expect(bad).toEqual([]);
  });

  it('has Beginner, Intermediate and Advanced lessons, each with a quiz and explained answers', () => {
    for (const lv of ['beginner', 'intermediate', 'advanced']) expect(lessonsMr.filter((l) => l.level === lv).length).toBeGreaterThanOrEqual(3);
    for (const l of lessonsMr) {
      expect(l.quiz.length).toBeGreaterThanOrEqual(2);
      for (const q of l.quiz) {
        expect(q.correct).toBeLessThan(q.options.length);
        expect(DEVANAGARI.test(q.q) && DEVANAGARI.test(q.explain)).toBe(true);
      }
      for (const b of l.blocks) if (b.type !== 'chart') expect(DEVANAGARI.test(b.text), b.text).toBe(true);
    }
  });

  it('links every [[Term]] in lessons to a glossary entry', () => {
    const unknown = lessonsMr.flatMap((l) =>
      l.blocks.flatMap((b) => (b.type === 'chart' ? [] : parseTerms(b.text).filter((p) => p.kind === 'term' && !p.entry).map((p) => `${l.id}: ${p.text}`))),
    );
    expect(unknown).toEqual([]);
  });

  it('has a Marathi explanation and worked example for every glossary term, with unique terms', () => {
    const names = glossaryMr.map((g) => g.term);
    expect(new Set(names).size).toBe(names.length);
    for (const g of glossaryMr) expect(DEVANAGARI.test(g.explain) && DEVANAGARI.test(g.example) && DEVANAGARI.test(g.mr)).toBe(true);
    for (const required of ['Candlestick', 'Open', 'High', 'Low', 'Close', 'Volume', 'Support', 'Resistance', 'Breakout', 'Entry', 'Stop Loss', 'Target', 'VWAP', 'RSI', 'ATR', 'Futures', 'Options', 'Call', 'Put', 'Strike Price', 'Expiry', 'Premium', 'Lot Size', 'Open Interest', 'IV', 'Greeks', 'Backtest']) {
      expect(findTerm(required), required).toBeTruthy();
    }
  });
});
