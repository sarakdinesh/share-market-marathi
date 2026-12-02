import { fmtDate, t, weekday } from '../i18n';
import { useStore } from '../store';
import { Notice, StatusBadge } from '../components/ui';
import { Icon } from '../components/Icon';
import { M } from '../components/Msg';
import { datasetFreshness } from '../lib/freshness';
import { lessons } from '../content';
import { ruleName } from './Setups';
import { PublishedCard } from '../components/PublishedCard';
import { isPublishedSource } from '../lib/bhavcopy';

export function Home() {
  const { setups, data, now, lessonProgress, journal, published } = useStore();
  const matched = setups.filter((s) => s.status === 'matched');
  const stale = data.datasets.filter((d) => !isPublishedSource(d.source)).map((d) => datasetFreshness(d, now)).filter((f) => f.stale);
  const nextLesson = lessons().find((l) => !lessonProgress[l.id]?.done);
  const openTrades = journal.filter((j) => j.status === 'open').length;
  const noData = data.datasets.length === 0 && published.status !== 'loading';

  return (
    <div className="page">
      <section className="hero">
        <p className="muted small">{t('home.today', { day: weekday(now), date: fmtDate(now) })}</p>
        <h1>{t('home.greeting')}</h1>
        <p>{t('home.intro')}</p>
      </section>

      {noData && (
        <Notice tone="warn">
          {t('home.noData')} <a href="#/import">{t('home.noData.link')}</a>
        </Notice>
      )}
      {stale.length > 0 && <Notice tone="warn"><M m={stale[0].msg!} /></Notice>}
      <PublishedCard />

      <section className="card">
        <div className="card-head">
          <h2>{t('home.setups.title')}</h2>
          <a href="#/setups" className="link">{t('common.seeAll')}</a>
        </div>
        {matched.length === 0 ? (
          <p className="muted">{t('home.setups.none')}</p>
        ) : (
          <ul className="mini-list">
            {matched.slice(0, 4).map((s) => (
              <li key={s.id}>
                <a href={`#/setups/${encodeURIComponent(s.id)}`}>
                  <div className="grow">
                    <b className="mono">{s.symbol}</b> <span className="muted small">{ruleName(s.rule)}</span>
                    <div className="small"><M m={s.summary} /></div>
                  </div>
                  <StatusBadge s={s.status} />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextLesson && (
        <section className="card accent-card">
          <p className="small muted">{t('home.learn.next')}</p>
          <h2>{nextLesson.title}</h2>
          <p className="small">{nextLesson.summary}</p>
          <a className="btn primary" href={`#/learn/${nextLesson.id}`}>{t('home.learn.cta')}</a>
        </section>
      )}

      <section className="quick-grid">
        <a href="#/options" className="quick"><Icon name="curve" /><span>{t('nav.optionsLab')}</span></a>
        <a href="#/backtest" className="quick"><Icon name="flask" /><span>{t('nav.backtest')}</span></a>
        <a href="#/journal" className="quick"><Icon name="journal" /><span>{t('nav.journal')}</span>{openTrades > 0 && <em className="count">{openTrades}</em>}</a>
        <a href="#/patterns" className="quick"><Icon name="logo" /><span>{t('nav.patterns')}</span></a>
        <a href="#/glossary" className="quick"><Icon name="search" /><span>{t('nav.glossary')}</span></a>
      </section>
      <p className="disclaimer-line">{t('common.disclaimerShort')}</p>
    </div>
  );
}
