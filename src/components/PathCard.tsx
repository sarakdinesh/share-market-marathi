import { t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { lessons } from '../content';
import { pathStatus, PRACTICE_MIN_TRADES } from '../lib/readiness';
import { Icon } from './Icon';
import { M } from './Msg';
import { Notice } from './ui';

export function usePath() {
  const { journal, lessonProgress } = useStore();
  const beginner = lessons().filter((l) => l.level === 'beginner').map((l) => l.id);
  return pathStatus(journal, beginner, lessonProgress);
}

/** The three steps शिका → सराव → छोटे खरे व्यवहार, with where the user is now. */
export function PathCard({ full = false }: { full?: boolean }) {
  const p = usePath();
  const now: { key: MessageKey; params?: Record<string, number> } =
    p.stage === 1 ? { key: 'path.now.1', params: { done: p.learn.done, total: p.learn.total } }
    : p.stage === 2 ? { key: 'path.now.2', params: { n: p.practice.closed, min: PRACTICE_MIN_TRADES } }
    : { key: 'path.now.3' };
  return (
    <section className="card path-card">
      <h2>{t('path.title')}</h2>
      <ol className="path-steps">
        {([1, 2, 3] as const).map((n) => (
          <li key={n} className={n < p.stage ? 'done' : n === p.stage ? 'now' : ''}>
            <span className="dot">{n < p.stage ? <Icon name="check" /> : n}</span>
            <span>{t(`path.step.${n}`)}</span>
          </li>
        ))}
      </ol>
      <p className="small">{t(now.key, now.params)}</p>
      {full && (
        <ul className="confirms">
          {p.practice.checks.map((c, k) => (
            <li key={k} className={c.ok ? 'ok' : 'no'}>
              <Icon name={c.ok ? 'check' : 'x'} />
              <span><M m={c.msg} /></span>
            </li>
          ))}
        </ul>
      )}
      {p.real.warn && <Notice tone="warn">{t('path.realWarn', { r: p.real.avgR })}</Notice>}
      {!full && <a className="small" href="#/journal">{t('path.open')}</a>}
    </section>
  );
}
