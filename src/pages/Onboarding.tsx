import { useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Icon } from '../components/Icon';
import { loadSampleData } from './Import';
import { go } from '../router';

const SLIDES = [
  { icon: 'book', title: 'onb.s1.title', body: 'onb.s1.body' },
  { icon: 'radar', title: 'onb.s2.title', body: 'onb.s2.body' },
  { icon: 'flask', title: 'onb.s3.title', body: 'onb.s3.body' },
] as const;

export function Onboarding() {
  const store = useStore();
  const [i, setI] = useState(0);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const last = i === SLIDES.length;

  const finish = async (sample: boolean) => {
    setBusy(true);
    if (sample) await loadSampleData(store.addData);
    store.updateSettings({ onboarded: true });
    go(sample ? '/' : '/import');
  };

  return (
    <div className="onboarding">
      <div className="onb-card">
        <div className="onb-brand">
          <Icon name="logo" size={28} />
          <span>{t('app.name')}</span>
        </div>
        {!last ? (
          <>
            <div className="onb-icon"><Icon name={SLIDES[i].icon} size={40} /></div>
            <h1>{t(SLIDES[i].title)}</h1>
            <p>{t(SLIDES[i].body)}</p>
            <div className="dots" aria-hidden="true">
              {[...SLIDES, null].map((_, k) => <span key={k} className={k === i ? 'on' : ''} />)}
            </div>
            <div className="row">
              {i > 0 && <button className="btn ghost" onClick={() => setI(i - 1)}>{t('common.back')}</button>}
              <button className="btn primary grow" onClick={() => setI(i + 1)}>{t('common.next')}</button>
            </div>
          </>
        ) : (
          <>
            <h1>{t('onb.start.title')}</h1>
            <div className="disclaimer">
              <p>{t('onb.disclaimer')}</p>
              <label className="check">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                <span>{t('onb.agree')}</span>
              </label>
            </div>
            <button className="btn primary block" disabled={!agree || busy} onClick={() => finish(true)}>
              {busy ? t('common.loading') : t('onb.useSample')}
            </button>
            <p className="muted small">{t('onb.useSample.hint')}</p>
            <button className="btn block" disabled={!agree || busy} onClick={() => finish(false)}>{t('onb.importOwn')}</button>
          </>
        )}
      </div>
    </div>
  );
}
