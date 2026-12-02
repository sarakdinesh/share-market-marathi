import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { collectHits, isRight, makeQuestion, type Question } from '../lib/quiz';
import { PATTERNS, type PatternId } from '../lib/patterns';
import { patternGuideMr } from '../content/mr/patternGuide';
import { candleStepsMr } from '../content/mr/candleSchool';
import { loadLocal, saveLocal } from '../lib/storage';

const look = (id: PatternId) => patternGuideMr.find((g) => g.id === id)?.look ?? [];
const step = (id: PatternId) => candleStepsMr.findIndex((c) => c.id === id) + 1;

/** "हा कोणता पॅटर्न?": name the pattern on a real chart, then see why. */
export function QuizPage() {
  const { data } = useStore();
  const hits = useMemo(() => collectHits(data), [data]);
  const [q, setQ] = useState<Question | null>(() => makeQuestion(hits));
  const [pick, setPick] = useState<PatternId | null>(null);
  const [score, setScore] = useState<{ n: number; right: number }>(() => loadLocal('smm.quiz', { n: 0, right: 0 }));
  const question = q ?? makeQuestion(hits);
  if (!question) {
    return (
      <div className="page">
        <PageHeader title={t('nav.quiz')} sub={t('pq.sub')} back="#/learn" />
        <Notice tone="warn">{t('pq.none')}</Notice>
      </div>
    );
  }
  const h = question.hit;
  const from = Math.max(0, h.start - 15);
  const bars = h.bars.slice(from, h.end + 1);
  const answer = (id: PatternId) => {
    if (pick) return;
    setPick(id);
    const next = { n: score.n + 1, right: score.right + (isRight(question, id) ? 1 : 0) };
    setScore(next);
    saveLocal('smm.quiz', next);
  };
  const ok = pick ? isRight(question, pick) : false;
  const others = h.also.filter((x) => x !== h.id);
  return (
    <div className="page">
      <PageHeader title={t('nav.quiz')} sub={t('pq.sub')} back="#/learn" />
      <section className="card">
        <CandleChart bars={bars} intraday={false} height={220} compact highlight={[h.start - from, h.end - from]} />
        <p className="caption">{t('pq.where', { symbol: h.symbol, date: h.bars[h.end].ts })}</p>
        <div className="quiz-options">
          {question.options.map((o) => {
            const cls = !pick ? '' : isRight(question, o) ? 'right' : o === pick ? 'wrong' : '';
            return (
              <button key={o} className={`btn quiz-opt ${cls}`} onClick={() => answer(o)} disabled={!!pick && o !== pick && !isRight(question, o)}>
                {PATTERNS[o].term}
              </button>
            );
          })}
        </div>
        {pick && (
          <div aria-live="polite">
            <Notice tone={ok ? 'ok' : 'error'}>{t(ok ? 'pq.right' : 'pq.wrong', { name: PATTERNS[h.id].term })}</Notice>
            <p className="small"><b>{t('pq.howRight', { name: PATTERNS[h.id].term })}</b></p>
            <ol className="read">{look(h.id).map((l) => <li key={l}>{l}</li>)}</ol>
            {!ok && (
              <>
                <p className="small"><b>{t('pq.yourPick', { name: PATTERNS[pick].term })}</b></p>
                <ol className="read">{look(pick).map((l) => <li key={l}>{l}</li>)}</ol>
              </>
            )}
            {others.length > 0 && <p className="small muted">{t('pq.also', { names: others.map((x) => PATTERNS[x].term).join(', ') })}</p>}
            <div className="row wrap">
              <a className="btn ghost" href={`#/candles?step=${step(h.id)}`}>{t('pq.learn')}</a>
              <button
                className="btn primary grow"
                onClick={() => {
                  setPick(null);
                  setQ(makeQuestion(hits));
                }}
              >
                {t('pq.next')}
              </button>
            </div>
          </div>
        )}
      </section>
      {score.n > 0 && (
        <section className="card">
          <p>{t('pq.score', score)}</p>
          <button className="btn ghost" onClick={() => { const z = { n: 0, right: 0 }; setScore(z); saveLocal('smm.quiz', z); }}>{t('pq.reset')}</button>
        </section>
      )}
    </div>
  );
}
