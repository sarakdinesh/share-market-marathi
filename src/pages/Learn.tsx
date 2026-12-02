import { t } from '../i18n';
import { useStore } from '../store';
import { lessons } from '../content';
import type { Level } from '../content/types';
import { PageHeader } from '../components/ui';
import { Icon } from '../components/Icon';
import { courseMr } from '../content/mr/course';
import { currentDay } from '../lib/course';
import { useCourse } from './Course';

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];

export function LearnPage() {
  const { lessonProgress } = useStore();
  const all = lessons();
  const done = all.filter((l) => lessonProgress[l.id]?.done).length;
  const [course] = useCourse();
  const day = currentDay(course);
  return (
    <div className="page">
      <PageHeader title={t('learn.title')} sub={t('learn.sub', { done, n: all.length })} />
      <div className="progress" aria-label={t('learn.progress')}>
        <div style={{ width: `${(done / all.length) * 100}%` }} />
      </div>
      <a className="card accent-card drill-cta course-cta" href="#/course">
        <b>{t('nav.course')}</b>
        <span className="small">
          {day > 30 ? t('course.finished') : `${t('course.today', { n: day })}: ${courseMr[day - 1].title}`}
        </span>
        <span className="small">{t('course.progress', { n: Object.keys(course.done).length })}</span>
      </a>
      <a className="card accent-card drill-cta" href="#/candles">
        <b>{t('nav.candles')}</b>
        <span className="small">{t('cs.cta')}</span>
      </a>
      <a className="card accent-card drill-cta" href="#/drill">
        <b>{t('nav.drill')}</b>
        <span className="small">{t('more.drill')}</span>
      </a>
      <div className="row wrap">
        <a className="btn ghost" href="#/quiz">{t('nav.quiz')}</a>
        <a className="btn ghost" href="#/invest">{t('nav.invest')}</a>
        <a className="btn ghost" href="#/patterns"><Icon name="logo" />{t('nav.patterns')}</a>
        <a className="btn ghost" href="#/intraday">{t('nav.intraday')}</a>
        <a className="btn ghost" href="#/fno">{t('nav.fno')}</a>
        <a className="btn ghost" href="#/glossary"><Icon name="search" />{t('nav.glossary')}</a>
      </div>
      {LEVELS.map((lv) => (
        <section key={lv}>
          <h2 className="level-title">{t(`level.${lv}`)}</h2>
          <ul className="lesson-list">
            {all.filter((l) => l.level === lv).map((l) => {
              const p = lessonProgress[l.id];
              return (
                <li key={l.id}>
                  <a href={`#/learn/${l.id}`} className={p?.done ? 'done' : ''}>
                    <div className="grow">
                      <b>{l.title}</b>
                      <div className="small muted">{l.summary}</div>
                      <div className="small muted">
                        {t('learn.minutes', { n: l.minutes })}
                        {p?.done && ` · ${t('learn.score', { score: p.score ?? 0, n: l.quiz.length })}`}
                      </div>
                    </div>
                    {p?.done ? <Icon name="check" /> : <Icon name="arrow" />}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
