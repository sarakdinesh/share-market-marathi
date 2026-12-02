import { useMemo, useState } from 'react';
import { fmtNum, t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { findDrills, type Drill } from '../lib/drill';
import { loadLocal, saveLocal } from '../lib/storage';

interface Score {
  n: number;
  mine: number;
  all: number;
}

/** "तुम्ही काय कराल?": decide on a real past breakout, then see what happened. */
export function DrillPage() {
  const { data } = useStore();
  const drills = useMemo(() => findDrills(data), [data]);
  const [k, setK] = useState(() => Math.floor(Math.random() * 1e6));
  const [choice, setChoice] = useState<'take' | 'skip' | null>(null);
  const [score, setScore] = useState<Score>(() => loadLocal('smm.drill', { n: 0, mine: 0, all: 0 }));
  if (!drills.length) {
    return (
      <div className="page">
        <PageHeader title={t('drill.title')} sub={t('drill.sub')} back="#/learn" />
        <Notice tone="warn">{t('drill.none')}</Notice>
      </div>
    );
  }
  const d: Drill = drills[k % drills.length];
  const bars = data.datasets.find((x) => x.id === d.datasetId)!.bars;
  const from = Math.max(0, d.i - 40);
  const shown = bars.slice(from, (choice ? d.exitIndex : d.i) + 1);
  const days = d.exitIndex - d.i;
  const decide = (c: 'take' | 'skip') => {
    setChoice(c);
    const next = { n: score.n + 1, mine: score.mine + (c === 'take' ? d.r : 0), all: score.all + d.r };
    setScore(next);
    saveLocal('smm.drill', next);
  };
  const lines = [
    { price: d.entry, label: { key: 'chart.line.entry' as const, params: { price: d.entry } }, tone: 'entry' as const },
    { price: d.stop, label: { key: 'chart.line.stop' as const, params: { price: d.stop } }, tone: 'stop' as const },
    { price: d.target, label: { key: 'chart.line.target' as const, params: { price: d.target } }, tone: 'target' as const },
  ];
  return (
    <div className="page">
      <PageHeader title={t('drill.title')} sub={t('drill.sub')} back="#/learn" />
      <section className="card">
        <p>
          {t('drill.question', {
            symbol: d.symbol,
            ts: bars[d.i].ts,
            level: d.level,
            entry: d.entry,
            vol: d.volX != null ? fmtNum(d.volX, 1) : '—',
            rsi: d.rsi != null ? fmtNum(d.rsi, 0) : '—',
          })}
        </p>
        <CandleChart
          bars={shown}
          intraday={false}
          height={240}
          lines={lines}
          highlight={choice ? [d.i - from + 1, shown.length - 1] : undefined}
        />
        <p className="small">{t('drill.plan', { entry: d.entry, stop: d.stop, target: d.target })}</p>
        {!choice ? (
          <div className="row">
            <button className="btn ghost grow" onClick={() => decide('skip')}>{t('drill.skip')}</button>
            <button className="btn primary grow" onClick={() => decide('take')}>{t('drill.take')}</button>
          </div>
        ) : (
          <div className="drill-result" aria-live="polite">
            <Notice tone={d.outcome === 'target' ? 'ok' : d.outcome === 'stop' ? 'error' : 'info'}>
              {t(`drill.res.${d.outcome}`, { n: days, r: d.outcome === 'open' ? d.r : Math.abs(d.r), exit: d.exit })}
            </Notice>
            <p><b>{choice === 'take' ? t('drill.you.take', { r: d.r }) : t('drill.you.skip')}</b></p>
            {d.volX != null && d.volX < 1.5 && <p className="small">{t('drill.tip.vol')}</p>}
            {d.rsi != null && d.rsi > 75 && <p className="small">{t('drill.tip.rsi')}</p>}
            <button
              className="btn primary"
              onClick={() => {
                setChoice(null);
                setK((x) => x + 1 + Math.floor(Math.random() * Math.max(1, drills.length - 1)));
              }}
            >
              {t('drill.next')}
            </button>
          </div>
        )}
      </section>
      {score.n > 0 && (
        <section className="card">
          <p className="small">{t('drill.score', { n: score.n, r: score.mine, all: score.all })}</p>
          <button
            className="btn ghost"
            onClick={() => {
              const z = { n: 0, mine: 0, all: 0 };
              setScore(z);
              saveLocal('smm.drill', z);
            }}
          >
            {t('drill.reset')}
          </button>
        </section>
      )}
      <p className="small muted">{t('drill.honest')}</p>
    </div>
  );
}
