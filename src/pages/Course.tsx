import { useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { courseMr, type CourseDay } from '../content/mr/course';
import { currentDay, EMPTY_COURSE, streak, toggle, type CourseState } from '../lib/course';
import { loadLocal, saveLocal } from '../lib/storage';

export function useCourse() {
  const [s, setS] = useState<CourseState>(() => loadLocal('smm.course', EMPTY_COURSE));
  const set = (n: CourseState) => {
    setS(n);
    saveLocal('smm.course', n);
  };
  return [s, set] as const;
}

function DayCard({ d, s, onTick }: { d: CourseDay; s: CourseState; onTick: (part: 0 | 1 | 2) => void }) {
  const parts = s.parts[d.day] ?? [false, false, false];
  const rows: { k: 0 | 1 | 2; label: string; text: string; href?: string }[] = [
    { k: 0, label: t('course.learn'), text: d.learn.label, href: d.learn.href },
    { k: 1, label: t('course.practice'), text: d.practice.label, href: d.practice.href },
    { k: 2, label: t('course.task'), text: d.task },
  ];
  return (
    <section className="card course-day">
      <h2>{t('course.day', { n: d.day })}: {d.title}</h2>
      <ol className="course-steps">
        {rows.map((r) => (
          <li key={r.k} className={parts[r.k] ? 'done' : ''}>
            <label className="check">
              <input type="checkbox" checked={parts[r.k]} onChange={() => onTick(r.k)} aria-label={`${r.label}: ${t('course.done')}`} />
              <span>
                <b>{r.label}:</b> {r.text}
              </span>
            </label>
            {r.href && <a className="btn ghost small-btn" href={r.href}>{t('course.open')}</a>}
          </li>
        ))}
      </ol>
      {s.done[d.day] && <Notice tone="ok">{t('course.dayDone', { n: d.day })}</Notice>}
    </section>
  );
}

/** 30 दिवसांचा अभ्यासक्रम with a daily streak. */
export function CoursePage() {
  const { now } = useStore();
  const [s, set] = useCourse();
  const cur = currentDay(s);
  const n = Object.keys(s.done).length;
  const st = streak(s, now);
  const [open, setOpen] = useState<number | null>(null);
  const show = open ?? Math.min(cur, 30);
  const d = courseMr[show - 1];
  return (
    <div className="page">
      <PageHeader title={t('nav.course')} sub={t('course.sub')} back="#/learn" />
      <section className="card accent-card streak-card">
        <div className="streak-flame" aria-hidden="true">🔥</div>
        <div>
          <b>{st > 0 ? t('course.streak', { n: st }) : t('course.streak.none')}</b>
          <div className="small">{t('course.progress', { n })}</div>
        </div>
      </section>
      <div className="progress" aria-label={t('course.progress', { n })}><div style={{ width: `${(n / 30) * 100}%` }} /></div>
      {cur > 30 && <Notice tone="ok">{t('course.finished')}</Notice>}
      <DayCard d={d} s={s} onTick={(p) => {
        setOpen(d.day);
        set(toggle(s, d.day, p, Date.now()));
      }} />
      <h2 className="group-title">{t('course.all')}</h2>
      <div className="day-grid">
        {courseMr.map((c) => {
          const locked = c.day > cur;
          return (
            <button
              key={c.day}
              className={`day-cell ${s.done[c.day] ? 'done' : ''} ${c.day === show ? 'on' : ''}`}
              disabled={locked}
              title={locked ? t('course.locked') : c.title}
              aria-label={`${t('course.day', { n: c.day })}: ${c.title}${locked ? ` (${t('course.locked')})` : ''}`}
              onClick={() => setOpen(c.day)}
            >
              {s.done[c.day] ? '✓' : c.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
