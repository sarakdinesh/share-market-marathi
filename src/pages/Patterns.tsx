import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { PATTERNS } from '../lib/patterns';
import { patternGuideMr, type PatternGuide } from '../content/mr/patternGuide';
import { findTerm } from '../content';
import { PageHeader, Notice } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { CandleAnatomy } from '../components/CandleAnatomy';
import { istToMs } from '../lib/time';
import type { Bar } from '../lib/types';

const GROUPS = [1, 2, 3] as const;

export function patternBars(g: PatternGuide): Bar[] {
  const base = istToMs(2026, 11, 2);
  return g.bars.map(([open, high, low, close], i) => ({ ts: base + i * 86400000, open, high, low, close }));
}

export function PatternPicture({ g, height = 200 }: { g: PatternGuide; height?: number }) {
  const bars = patternBars(g);
  return (
    <CandleChart
      bars={bars}
      intraday={false}
      height={height}
      compact
      highlight={[bars.length - g.group, bars.length - 1]}
    />
  );
}

export function PatternsPage({ focus }: { focus?: string }) {
  const [group, setGroup] = useState<0 | 1 | 2 | 3>(0);
  useEffect(() => {
    if (focus) document.getElementById(`p-${focus}`)?.scrollIntoView();
  }, [focus]);
  const list = patternGuideMr.filter((g) => !group || g.group === group);

  return (
    <div className="page">
      <PageHeader title={t('pat.title')} sub={t('pat.sub', { n: patternGuideMr.length })} back="#/learn" />
      <section className="card">
        <h2>{t('pat.anatomy.title')}</h2>
        <CandleAnatomy />
        <p className="small">{t('pat.anatomy.body')}</p>
      </section>
      <Notice tone="info">{t('pat.howto')}</Notice>
      <div className="filters" role="group" aria-label={t('pat.filter')}>
        <button className={`pill ${group === 0 ? 'on' : ''}`} onClick={() => setGroup(0)}>{t('cat.all')}</button>
        {GROUPS.map((n) => (
          <button key={n} className={`pill ${group === n ? 'on' : ''}`} onClick={() => setGroup(n)}>{t(`pat.group.${n}`)}</button>
        ))}
      </div>
      <nav className="pattern-index" aria-label={t('pat.index')}>
        {list.map((g) => <a key={g.id} href={`#/patterns?id=${g.id}`}>{PATTERNS[g.id].term}</a>)}
      </nav>
      {list.map((g) => {
        const term = PATTERNS[g.id].term;
        const entry = findTerm(term);
        return (
          <section key={g.id} id={`p-${g.id}`} className="card pattern-card">
            <h2>{term}</h2>
            <div className="row wrap" style={{ margin: '2px 0 6px' }}>
              <span className={`chip bias-${g.bias}`}>{t(`pat.bias.${g.bias}`)}</span>
              <span className="chip">{t(`pat.group.${g.group}`)}</span>
              <span className="chip">{t(`pat.context.${g.context}`)}</span>
            </div>
            {entry && <p className="muted small">{entry.mr}</p>}
            <PatternPicture g={g} />
            <p className="caption">{t('pat.picture', { n: g.group })}</p>
            <dl>
              <dt>{t('pat.look')}</dt>
              <dd>
                <ol className="read">{g.look.map((l, k) => <li key={k}>{l}</li>)}</ol>
              </dd>
              <dt>{t('pat.signal')}</dt>
              <dd>{g.signal}</dd>
              <dt>{t('pat.confirm')}</dt>
              <dd>{g.confirm}</dd>
              {entry && (
                <>
                  <dt>{t('glossary.example')}</dt>
                  <dd>{entry.example}</dd>
                </>
              )}
            </dl>
          </section>
        );
      })}
      <Notice tone="warn">{t('pat.caution')}</Notice>
    </div>
  );
}
