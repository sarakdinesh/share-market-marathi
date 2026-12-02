import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { lessons, parseTerms } from '../content';
import type { GlossaryEntry, LessonChart } from '../content/types';
import { Notice, PageHeader } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { TermIntro, TermText, useTermPopover } from '../components/Terms';
import { istToMs } from '../lib/time';
import type { Bar } from '../lib/types';

function chartBars(c: LessonChart): Bar[] {
  if (c.intraday) {
    const base = istToMs(2026, 12, 1, 9, 15);
    return c.bars.map(([o, h, l, cl, v], i) => ({ ts: base + i * 15 * 60000, open: o, high: h, low: l, close: cl, volume: v }));
  }
  // consecutive weekdays from 2 Nov 2026
  const out: Bar[] = [];
  let d = 0;
  c.bars.forEach(([o, h, l, cl, v]) => {
    let ts = istToMs(2026, 11, 2 + d);
    while ([0, 6].includes(new Date(ts + 330 * 60000).getUTCDay())) {
      d++;
      ts = istToMs(2026, 11, 2 + d);
    }
    out.push({ ts, open: o, high: h, low: l, close: cl, volume: v });
    d++;
  });
  return out;
}

export function LessonPage({ id }: { id: string }) {
  const { lessonProgress, setLessonProgress } = useStore();
  const all = lessons();
  const idx = all.findIndex((l) => l.id === id);
  const lesson = all[idx];
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [pop, openTerm] = useTermPopover();

  // Which terms are introduced (first appearance) in which block.
  const intro = useMemo(() => {
    const seen = new Set<string>();
    return (lesson?.blocks ?? []).map((b) => {
      const fresh: GlossaryEntry[] = [];
      if (b.type !== 'chart') {
        for (const p of parseTerms(b.text)) {
          if (p.kind === 'term' && p.entry && !seen.has(p.entry.term)) {
            seen.add(p.entry.term);
            fresh.push(p.entry);
          }
        }
      }
      return fresh;
    });
  }, [lesson]);

  if (!lesson) return <PageHeader title={t('lesson.notFound')} back="#/learn" />;
  const score = lesson.quiz.reduce((a, q, k) => a + (answers[k] === q.correct ? 1 : 0), 0);
  const allAnswered = Object.keys(answers).length === lesson.quiz.length;
  const next = all[idx + 1];

  return (
    <div className="page lesson">
      <PageHeader title={lesson.title} sub={`${t(`level.${lesson.level}`)} · ${t('learn.minutes', { n: lesson.minutes })}`} back="#/learn" />
      {lesson.blocks.map((b, k) => {
        if (b.type === 'chart') {
          const bars = chartBars(b.chart);
          return (
            <section key={k} className="card">
              <CandleChart
                title={b.chart.title}
                bars={bars}
                intraday={!!b.chart.intraday}
                lines={b.chart.lines}
                notes={b.chart.notes?.map((n) => ({ ts: bars[n.i].ts, price: n.price, label: n.label, tone: n.tone }))}
                showVwap={b.chart.showVwap}
                smaPeriod={b.chart.sma}
                highlight={b.chart.highlight}
                height={240}
              />
              <p className="caption">{b.chart.caption}</p>
            </section>
          );
        }
        const introduce = new Set(intro[k].map((e) => e.term));
        const body = <TermText text={b.text} introduce={introduce} onOpen={openTerm} />;
        return (
          <div key={k}>
            {b.type === 'h' && <h2>{body}</h2>}
            {b.type === 'p' && <p className="lesson-p">{body}</p>}
            {b.type === 'tip' && <Notice tone="info">{body}</Notice>}
            {b.type === 'warn' && <Notice tone="warn">{body}</Notice>}
            {b.type === 'example' && <div className="example"><b>{t('lesson.example')}</b> {body}</div>}
            {intro[k].map((e) => <TermIntro key={e.term} e={e} />)}
          </div>
        );
      })}

      <section className="card quiz">
        <h2>{t('quiz.title')}</h2>
        {lesson.quiz.map((q, qi) => {
          const a = answers[qi];
          return (
            <fieldset key={qi} className="question">
              <legend>{qi + 1}. {q.q}</legend>
              {q.options.map((o, oi) => {
                const state = a == null ? '' : oi === q.correct ? 'correct' : oi === a ? 'wrong' : '';
                return (
                  <label key={oi} className={`option ${state}`}>
                    <input type="radio" name={`q${qi}`} disabled={a != null} checked={a === oi} onChange={() => setAnswers({ ...answers, [qi]: oi })} />
                    <span>{o}</span>
                  </label>
                );
              })}
              {a != null && (
                <div className={`answer ${a === q.correct ? 'ok' : 'no'}`} role="status">
                  <b>{a === q.correct ? t('quiz.correct') : t('quiz.wrong', { answer: q.options[q.correct] })}</b>
                  <p>{q.explain}</p>
                </div>
              )}
            </fieldset>
          );
        })}
        {allAnswered && (
          <>
            <p className="lead">{t('quiz.score', { score, n: lesson.quiz.length })}</p>
            <button className="btn primary block" onClick={() => setLessonProgress(lesson.id, { done: true, score })}>
              {lessonProgress[lesson.id]?.done ? t('quiz.saved') : t('quiz.finish')}
            </button>
            <button className="btn ghost" onClick={() => setAnswers({})}>{t('quiz.retry')}</button>
          </>
        )}
      </section>
      {next && <a className="btn block" href={`#/learn/${next.id}`}>{t('lesson.next', { title: next.title })}</a>}
      {pop}
    </div>
  );
}
