import { useState } from 'react';
import { inr, t } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { pathStatus } from '../lib/readiness';
import { lessons } from '../content';
import { fnoStepsMr, fnoTruthMr } from '../content/mr/fnoGuide';

/** F&O कसे सुरू करायचे: honest, step by step, with a rough money calculator. */
export function FnoStartPage() {
  const { journal, lessonProgress } = useStore();
  const beginner = lessons().filter((l) => l.level === 'beginner').map((l) => l.id);
  const path = pathStatus(journal, beginner, lessonProgress);
  const ready = path.stage >= 3;
  const [lot, setLot] = useState(75);
  const [price, setPrice] = useState(25000);
  const [marginPct, setMarginPct] = useState(12);
  const [premium, setPremium] = useState(100);
  const value = lot * price;
  return (
    <div className="page">
      <PageHeader title={t('nav.fno')} sub={t('fno.sub')} back="#/more" />
      <section className="card warn-card">
        <h2>{t('fno.truth.title')}</h2>
        <p>{fnoTruthMr}</p>
      </section>
      <Notice tone={ready ? 'ok' : 'warn'}>{t(ready ? 'fno.ready.yes' : 'fno.ready.no')}</Notice>
      <ol className="guide-steps">
        {fnoStepsMr.map((s, k) => (
          <li key={s.title} className="card">
            <h2><span className="step-no">{k + 1}</span>{s.title}</h2>
            <p>{s.body}</p>
            {s.points && <ul className="read">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
          </li>
        ))}
      </ol>
      <section className="card">
        <h2>{t('fno.calc')}</h2>
        <div className="form-grid">
          <Field label={t('fno.calc.lot')}><NumInput value={lot} onChange={setLot} min={1} /></Field>
          <Field label={t('fno.calc.price')}><NumInput value={price} onChange={setPrice} /></Field>
          <Field label={t('fno.calc.margin')}><NumInput value={marginPct} onChange={setMarginPct} /></Field>
          <Field label={t('fno.calc.premium')}><NumInput value={premium} onChange={setPremium} /></Field>
        </div>
        <div className="stats" aria-live="polite">
          <Stat label={t('fno.calc.value')} value={inr(value)} />
          <Stat label={t('fno.calc.futMargin')} value={inr((value * marginPct) / 100)} />
          <Stat label={t('fno.calc.move')} value={inr(value * 0.01)} tone="loss" />
          <Stat label={t('fno.calc.optCost')} value={inr(lot * premium)} tone="loss" />
        </div>
        <p className="small muted">{t('fno.calc.note')}</p>
      </section>
      <section className="card">
        <h2>{t('fno.links')}</h2>
        <div className="row wrap">
          <a className="btn primary" href="#/options">{t('fno.link.lab')}</a>
          <a className="btn ghost" href="#/journal">{t('fno.link.practice')}</a>
        </div>
      </section>
    </div>
  );
}
