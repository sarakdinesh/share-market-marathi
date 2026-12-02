import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { Notice } from './ui';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
}

let deferred: InstallPrompt | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
  });
}

const standalone = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
const ios = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);

/** Offer "Add to Home screen" when the browser allows it; iPhone users get the Share-menu steps. */
export function InstallCard() {
  const [can, setCan] = useState(!!deferred);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const onPrompt = () => setTimeout(() => setCan(!!deferred), 0);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!online) return <Notice tone="warn">{t('pwa.offline')}</Notice>;
  if (standalone() || (!can && !ios())) return null;
  return (
    <section className="card">
      <h2>{t('pwa.title')}</h2>
      <p className="small">{t('pwa.body')}</p>
      {can ? (
        <button
          className="btn primary"
          onClick={async () => {
            await deferred?.prompt();
            deferred = null;
            setCan(false);
          }}
        >
          {t('pwa.install')}
        </button>
      ) : (
        <p className="small">{t('pwa.ios')}</p>
      )}
    </section>
  );
}
