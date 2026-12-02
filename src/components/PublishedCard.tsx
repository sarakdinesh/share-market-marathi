import { t } from '../i18n';
import { useStore } from '../store';
import { publishedStatus } from '../lib/published';
import { Notice } from './ui';
import { M } from './Msg';

/** Status of the NSE/BSE daily data that is published with the app. */
export function PublishedCard({ details = false }: { details?: boolean }) {
  const { published, now } = useStore();
  if (published.status === 'off') return null;
  if (published.status === 'loading') return <Notice tone="info">{t('eod.loading')}</Notice>;
  if (published.status === 'missing') return details ? <Notice tone="info">{t('eod.missing')}</Notice> : null;
  const s = 'summary' in published ? published.summary : undefined;
  const st = s ? publishedStatus(s, now) : null;
  return (
    <section className="card eod-card">
      <h2>{t('eod.title')}</h2>
      {published.status === 'error' && <Notice tone="warn">{t('eod.error')}</Notice>}
      {st && (
        <>
          {st.msgs.map((m, k) => (k === 0 ? <p key={k}><M m={m} /></p> : <Notice key={k} tone={st.tone === 'warn' ? 'warn' : 'info'}><M m={m} /></Notice>))}
          <p className="small muted">{t('eod.updated', { ts: s!.updatedAt })}</p>
        </>
      )}
      {details ? (
        <>
          <p className="small">{t('eod.howItWorks')}</p>
          <p className="small">{t('eod.setupsNote')}</p>
        </>
      ) : (
        <p className="small"><a href="#/setups">{t('eod.seeSetups')}</a></p>
      )}
      <p className="small muted">{t('eod.terms')}</p>
    </section>
  );
}
