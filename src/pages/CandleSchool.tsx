import { useEffect, useMemo, useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { CandleAnatomy } from '../components/CandleAnatomy';
import { PatternPicture } from './Patterns';
import { PATTERNS, type PatternId } from '../lib/patterns';
import { candleStats, verdictOf, winRate, type CandleStats, type PatternStat } from '../lib/candleStats';
import { candleBasicsMr, candleStepsMr } from '../content/mr/candleSchool';
import { patternGuideMr } from '../content/mr/patternGuide';
import { findTerm } from '../content';
import { loadLocal, saveLocal } from '../lib/storage';

const LAST = candleStepsMr.length + 1;
const go = (n: number) => {
  location.hash = `#/candles?step=${n}`;
  window.scrollTo(0, 0);
};

function RealChart({ s }: { s: PatternStat }) {
  const ex = s.example;
  if (!ex) return <p className="muted small">{t('cs.real.none')}</p>;
  const from = Math.max(0, ex.start - 20);
  const bars = ex.bars.slice(from, Math.min(ex.bars.length, ex.end + 6));
  const end = ex.bars[ex.end];
  return (
    <>
      <CandleChart
        bars={bars}
        intraday={false}
        height={220}
        highlight={[ex.start - from, ex.end - from]}
        notes={[{ ts: end.ts, price: s.bias === 'bearish' ? end.high : end.low, label: t('cs.real.mark'), tone: s.bias === 'bearish' ? 'bad' : s.bias === 'bullish' ? 'good' : 'info' }]}
      />
      <p className="caption">{t('cs.real.where', { symbol: ex.symbol, date: end.ts })}</p>
      <p>
        <b>
          {ex.after == null
            ? t('cs.real.wait')
            : ex.after >= 0
              ? t('cs.real.up', { pct: ex.after })
              : t('cs.real.down', { pct: -ex.after })}
        </b>
      </p>
    </>
  );
}

function Stats({ s, all }: { s: PatternStat; all: CandleStats }) {
  if (!all.symbols) return <Notice tone="warn">{t('cs.stats.none')}</Notice>;
  const v = verdictOf(s, all.baseUp);
  const c = s.confirmed;
  return (
    <>
      <p className="small">{t('cs.stats.scope', { symbols: all.symbols, n: s.cases })}</p>
      <ul className="read">
        {s.bias === 'neutral' ? (
          <li>{t('cs.stats.neutral', { n: c.n, up: s.upBreaks, down: c.n - s.upBreaks, win: winRate(c), avg: c.avg })}</li>
        ) : (
          <>
            <li>{t('cs.stats.confirmed', { n: c.n, win: winRate(c), avg: c.avg })}</li>
            {s.unconfirmed.n > 0 && <li>{t('cs.stats.unconfirmed', { n: s.unconfirmed.n, win: winRate(s.unconfirmed), avg: s.unconfirmed.avg })}</li>}
          </>
        )}
        <li className="muted">{t('cs.stats.base', { base: all.baseUp })}</li>
      </ul>
      <p className={`verdict ${v === 'edge' ? 'works' : v === 'coin' ? 'weak' : 'unclear'}`}>
        <b>{t(`cs.verdict.${v}`)}</b>
      </p>
    </>
  );
}

function Nav({ step }: { step: number }) {
  return (
    <div className="row step-nav">
      <button className="btn ghost" disabled={step <= 0} onClick={() => go(step - 1)}>{t('cs.prev')}</button>
      <span className="small muted grow step-count">{t('cs.step', { i: step + 1, n: LAST + 1 })}</span>
      <button className="btn primary" disabled={step >= LAST} onClick={() => go(step + 1)}>{t('cs.next')}</button>
    </div>
  );
}

/** Candle शाळा: one pattern per screen, with a real chart and an honest count of how it played out. */
export function CandleSchoolPage({ step: raw }: { step: number }) {
  const { data } = useStore();
  const stats = useMemo(() => candleStats(data), [data]);
  const [learned, setLearned] = useState<PatternId[]>(() => loadLocal('smm.candles', []));
  const step = Math.max(0, Math.min(LAST, Number.isFinite(raw) ? raw : 0));
  useEffect(() => saveLocal('smm.candles', learned), [learned]);

  const header = (
    <>
      <PageHeader title={t('nav.candles')} sub={t('cs.sub')} back="#/learn" />
      <div className="row wrap step-head">
        <label className="grow">
          <select value={step} onChange={(e) => go(Number(e.target.value))} aria-label={t('cs.jump')}>
            <option value={0}>{t('cs.basics')}</option>
            {candleStepsMr.map((c, k) => (
              <option key={c.id} value={k + 1}>
                {learned.includes(c.id) ? '✓ ' : ''}{PATTERNS[c.id].term}
              </option>
            ))}
            <option value={LAST}>{t('cs.done.title')}</option>
          </select>
        </label>
        <span className="chip ok">{t('cs.progress', { done: learned.length, n: candleStepsMr.length })}</span>
      </div>
    </>
  );

  if (step === 0) {
    return (
      <div className="page">
        {header}
        <section className="card">
          <h2>{t('cs.basics')}</h2>
          <CandleAnatomy />
        </section>
        {candleBasicsMr.map((b) => (
          <section key={b.title} className="card">
            <h3>{b.title}</h3>
            <p>{b.body}</p>
          </section>
        ))}
        <Nav step={step} />
      </div>
    );
  }

  if (step === LAST) {
    return (
      <div className="page">
        {header}
        <section className="card accent-card">
          <h2>{t('cs.done.title')}</h2>
          <p>{t('cs.done.body')}</p>
          <div className="row wrap">
            <a className="btn primary" href="#/drill">{t('cs.done.drill')}</a>
            <a className="btn ghost" href="#/patterns">{t('cs.done.all')}</a>
          </div>
        </section>
        {stats.symbols > 0 && (
          <section className="card">
            <h2>{t('cs.summary')}</h2>
            <p className="small muted">{t('cs.summary.note')}</p>
            <div className="table-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>{t('cs.col.pattern')}</th>
                    <th className="num">{t('cs.col.win')}</th>
                    <th>{t('cs.col.verdict')}</th>
                  </tr>
                </thead>
                <tbody>
                  {candleStepsMr.map((c, k) => {
                    const s = stats.byId[c.id];
                    const v = verdictOf(s, stats.baseUp);
                    return (
                      <tr key={c.id}>
                        <td><a href={`#/candles?step=${k + 1}`}>{PATTERNS[c.id].term}</a></td>
                        <td className="num">{s.confirmed.n ? `${Math.round(winRate(s.confirmed))}%` : '—'}</td>
                        <td><span className={`chip ${v === 'edge' ? 'ok' : v === 'coin' ? 'warn' : ''}`}>{t(`cs.short.${v}`)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}
        <Nav step={step} />
      </div>
    );
  }

  const c = candleStepsMr[step - 1];
  const g = patternGuideMr.find((x) => x.id === c.id)!;
  const term = PATTERNS[c.id].term;
  const entry = findTerm(term);
  const s = stats.byId[c.id];
  const done = learned.includes(c.id);
  return (
    <div className="page">
      {header}
      <section className="card pattern-card">
        <h2>{term}</h2>
        <div className="row wrap" style={{ margin: '2px 0 6px' }}>
          <span className={`chip bias-${g.bias}`}>{t(`pat.bias.${g.bias}`)}</span>
          <span className="chip">{t(`pat.group.${g.group}`)}</span>
          <span className="chip">{t(`pat.context.${g.context}`)}</span>
        </div>
        {entry && <p className="muted small">{entry.mr}</p>}
        <h3>{t('cs.story')}</h3>
        <p>{c.story}</p>
        <h3>{t('cs.picture')}</h3>
        <PatternPicture g={g} height={180} />
        <ol className="read">{g.look.map((l, k) => <li key={k}>{l}</li>)}</ol>
      </section>
      <section className="card when-card">
        <h3 className="bias-bullish">▲ {t('cs.up')}</h3>
        <p>{c.up}</p>
        <h3 className="bias-bearish">▼ {t('cs.down')}</h3>
        <p>{c.down}</p>
      </section>
      <section className="card">
        <h3>{t('cs.real')}</h3>
        <RealChart s={s} />
      </section>
      <section className="card">
        <h3>{t('cs.stats')}</h3>
        <Stats s={s} all={stats} />
      </section>
      <button
        className={`btn block ${done ? 'ghost' : 'primary'}`}
        onClick={() => setLearned((l) => (done ? l.filter((x) => x !== c.id) : [...l, c.id]))}
        aria-pressed={done}
      >
        {done ? `✓ ${t('cs.learned')}` : t('cs.mark')}
      </button>
      <Nav step={step} />
    </div>
  );
}
