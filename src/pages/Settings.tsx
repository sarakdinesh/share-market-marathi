import { useState } from 'react';
import { LOCALES, t, type LocaleId } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader } from '../components/ui';
import type { Costs } from '../lib/strategy';
import { PublishedCard } from '../components/PublishedCard';
import { InstallCard } from '../components/InstallCard';
import { BackupCard } from '../components/BackupCard';
import { DEFAULT_GUARD, type GuardSettings } from '../lib/riskGuard';

const GUARD_FIELDS: (keyof GuardSettings)[] = ['maxOpen', 'maxPerDay', 'maxLossesPerDay', 'dailyLossPct', 'monthlyLossPct', 'maxOpenRiskPct'];
const GUARD_LABEL = {
  maxOpen: 'guard.set.maxOpen',
  maxPerDay: 'guard.set.maxPerDay',
  maxLossesPerDay: 'guard.set.maxLosses',
  dailyLossPct: 'guard.set.dailyLossPct',
  monthlyLossPct: 'guard.set.monthlyLossPct',
  maxOpenRiskPct: 'guard.set.maxOpenRiskPct',
} as const;

function GuardSettingsCard() {
  const { settings, updateSettings } = useStore();
  const [g, setG] = useState<GuardSettings>({ ...DEFAULT_GUARD, ...settings.guard });
  const [saved, setSaved] = useState(false);
  const valid = GUARD_FIELDS.every((k) => Number.isFinite(g[k]) && g[k] > 0);
  return (
    <section className="card">
      <h2>{t('guard.settings')}</h2>
      <p className="small muted">{t('guard.set.hint')}</p>
      <div className="form-grid">
        {GUARD_FIELDS.map((k) => (
          <Field key={k} label={t(GUARD_LABEL[k])}>
            <NumInput value={g[k]} min={1} onChange={(v) => { setSaved(false); setG({ ...g, [k]: v }); }} />
          </Field>
        ))}
      </div>
      <button className="btn primary" disabled={!valid} onClick={() => { updateSettings({ guard: g }); setSaved(true); }}>{t('common.save')}</button>
      {saved && <Notice tone="ok">{t('set.saved')}</Notice>}
    </section>
  );
}

export function SettingsPage() {
  const { settings, updateSettings, clearAll, saveJournal } = useStore();
  const [costs, setCosts] = useState<Costs>(settings.costs);
  const [saved, setSaved] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const setC = (p: Partial<Costs>) => {
    setSaved(false);
    setCosts({ ...costs, ...p });
  };
  const valid = Object.values(costs).every((v) => Number.isFinite(v) && v >= 0) && costs.capital > 0 && costs.riskPct > 0;

  return (
    <div className="page">
      <PageHeader title={t('nav.settings')} back="#/more" />
      <section className="card">
        <Field label={t('set.language')} hint={t('set.language.hint')}>
          <select value={settings.locale} onChange={(e) => updateSettings({ locale: e.target.value as LocaleId })}>
            {Object.entries(LOCALES).map(([id, l]) => <option key={id} value={id}>{l.name}</option>)}
          </select>
        </Field>
        <p className="small muted">{t('set.timezone')}</p>
      </section>
      <section className="card">
        <h2>{t('set.risk')}</h2>
        <div className="form-grid">
          <Field label={t('bt.capital')}><NumInput value={costs.capital} onChange={(v) => setC({ capital: v })} /></Field>
          <Field label={t('bt.riskPct')} hint={t('set.riskPct.hint')}><NumInput value={costs.riskPct} onChange={(v) => setC({ riskPct: v })} /></Field>
          <Field label={t('bt.brokerage')}><NumInput value={costs.brokeragePerOrder} onChange={(v) => setC({ brokeragePerOrder: v })} /></Field>
          <Field label={t('bt.charges')}><NumInput value={costs.chargesPct} onChange={(v) => setC({ chargesPct: v })} /></Field>
          <Field label={t('bt.slippage')}><NumInput value={costs.slippagePct} onChange={(v) => setC({ slippagePct: v })} /></Field>
        </div>
        {!valid && <Notice tone="error">{t('bt.costsInvalid')}</Notice>}
        <button
          className="btn primary"
          disabled={!valid}
          onClick={() => {
            updateSettings({ costs });
            setSaved(true);
          }}
        >
          {t('common.save')}
        </button>
        {saved && <Notice tone="ok">{t('set.saved')}</Notice>}
      </section>
      <GuardSettingsCard />
      <BackupCard />
      <section className="card">
        <h2>{t('set.data')}</h2>
        <label className="check">
          <input type="checkbox" checked={settings.autoMarketData} onChange={(e) => updateSettings({ autoMarketData: e.target.checked })} />
          <span>{t('eod.toggle')}</span>
        </label>
        <p className="small muted">{t('eod.toggle.hint')}</p>
        {!confirm ? (
          <button className="btn danger" onClick={() => setConfirm(true)}>{t('set.clear')}</button>
        ) : (
          <>
            <Notice tone="warn">{t('set.clear.confirm')}</Notice>
            <div className="row">
              <button className="btn ghost" onClick={() => setConfirm(false)}>{t('common.cancel')}</button>
              <button
                className="btn danger grow"
                onClick={async () => {
                  await clearAll();
                  saveJournal([]);
                  setConfirm(false);
                }}
              >
                {t('set.clear.yes')}
              </button>
            </div>
          </>
        )}
        <button className="btn ghost" onClick={() => updateSettings({ onboarded: false })}>{t('set.replayOnboarding')}</button>
      </section>
      <InstallCard />
      <PublishedCard details />
      <section className="card">
        <h2>{t('set.about')}</h2>
        <p>{t('onb.disclaimer')}</p>
      </section>
    </div>
  );
}
