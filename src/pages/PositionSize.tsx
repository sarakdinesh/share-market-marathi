import { useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader } from '../components/ui';
import { sizeForRisk } from '../lib/journal';

/** Quantity so that a Stop Loss hit costs at most the chosen % of capital. */
export function PositionSizePage() {
  const { settings } = useStore();
  const [capital, setCapital] = useState(settings.costs.capital);
  const [riskPct, setRiskPct] = useState(settings.costs.riskPct);
  const [entry, setEntry] = useState(NaN);
  const [stop, setStop] = useState(NaN);
  const valid = capital > 0 && riskPct > 0 && entry > 0 && stop > 0 && entry !== stop;
  let qty = valid ? sizeForRisk(capital, riskPct, entry, stop) : 0;
  const fullNeed = qty * entry;
  const capped = valid && fullNeed > capital;
  if (capped) qty = Math.floor(capital / entry);
  const risk = qty * Math.abs(entry - stop);
  return (
    <div className="page">
      <PageHeader title={t('size.title')} sub={t('size.sub')} back="#/more" />
      <section className="card">
        <div className="form-grid">
          <Field label={t('bt.capital')}><NumInput value={capital} onChange={setCapital} /></Field>
          <Field label={t('bt.riskPct')}><NumInput value={riskPct} onChange={setRiskPct} /></Field>
          <Field label="Entry"><NumInput value={entry} onChange={setEntry} /></Field>
          <Field label="Stop Loss"><NumInput value={stop} onChange={setStop} /></Field>
        </div>
        {!valid ? (
          <p className="small muted">{t('size.invalid')}</p>
        ) : (
          <div className="size-result" aria-live="polite">
            <p className="big">{t('size.result', { qty })}</p>
            <p className="small">{t('size.detail', { risk, pct: (risk / capital) * 100, need: qty * entry })}</p>
            {capped && <Notice tone="warn">{t('size.capped', { need: fullNeed, qty })}</Notice>}
          </div>
        )}
      </section>
      <Notice tone="info">{t('size.why')}</Notice>
    </div>
  );
}
