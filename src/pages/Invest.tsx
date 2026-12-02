import { useState } from 'react';
import { inr, t } from '../i18n';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { investMr } from '../content/mr/invest';

/** Future value of a monthly SIP, paid at the start of each month. */
export function sipValue(monthly: number, years: number, ratePct: number): number {
  const n = Math.round(years * 12);
  const i = ratePct / 100 / 12;
  if (i === 0) return monthly * n;
  return monthly * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
}

/** दीर्घकालीन गुंतवणूक: SIP, Index Fund, company checks, and how it differs from trading. */
export function InvestPage() {
  const [monthly, setMonthly] = useState(2000);
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState(10);
  const valid = monthly > 0 && years > 0 && rate >= 0 && years <= 50;
  const value = valid ? sipValue(monthly, years, rate) : 0;
  const paid = valid ? monthly * Math.round(years * 12) : 0;
  return (
    <div className="page">
      <PageHeader title={t('nav.invest')} sub={t('inv.sub')} back="#/learn" />
      {investMr.slice(0, 3).map((s) => (
        <section key={s.title} className="card">
          <h2>{s.title}</h2>
          <p>{s.body}</p>
          {s.points && <ul className="read">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
        </section>
      ))}
      <section className="card">
        <h2>{t('inv.calc')}</h2>
        <div className="form-grid">
          <Field label={t('inv.monthly')}><NumInput value={monthly} onChange={setMonthly} min={1} /></Field>
          <Field label={t('inv.years')}><NumInput value={years} onChange={setYears} min={1} /></Field>
          <Field label={t('inv.rate')}><NumInput value={rate} onChange={setRate} min={0} /></Field>
        </div>
        {valid && (
          <div className="stats" aria-live="polite">
            <Stat label={t('inv.paid')} value={inr(paid)} />
            <Stat label={t('inv.value')} value={inr(value)} tone="gain" />
            <Stat label={t('inv.gain')} value={inr(value - paid)} tone="gain" />
          </div>
        )}
        <p className="small muted">{t('inv.note')}</p>
      </section>
      {investMr.slice(3).map((s) => (
        <section key={s.title} className="card">
          <h2>{s.title}</h2>
          <p>{s.body}</p>
          {s.points && <ul className="read">{s.points.map((p) => <li key={p}>{p}</li>)}</ul>}
        </section>
      ))}
      <Notice tone="warn">{t('inv.honest')}</Notice>
    </div>
  );
}
