import { useState } from 'react';
import { t, type MessageKey } from '../i18n';
import type { JournalEntry } from '../lib/journal';
import { pnl } from '../lib/journal';
import { weekReview, weekStart } from '../lib/review';
import { DAY_MS } from '../lib/time';
import { M } from './Msg';

/** This week's practice in numbers, and one or two things to work on next week. */
export function WeekReviewCard({ entries, now }: { entries: JournalEntry[]; now: number }) {
  const [offset, setOffset] = useState(0);
  const r = weekReview(entries, weekStart(now, offset));
  return (
    <section className="card review">
      <div className="card-head">
        <h2>{t('rv.title')}</h2>
      </div>
      <div className="row week-nav">
        <button className="btn ghost" onClick={() => setOffset(offset - 1)}>{t('rv.prev')}</button>
        <span className="small grow center">{t('rv.week', { from: r.from, to: r.to - DAY_MS })}</span>
        <button className="btn ghost" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}>{t('rv.next')}</button>
      </div>
      {r.closed === 0 ? (
        <p className="muted small">{t('rv.empty')}</p>
      ) : (
        <>
          <p className={r.net >= 0 ? 'gain' : 'loss'}><b>{t('rv.summary', { n: r.closed, net: r.net, win: r.winRate, r: r.avgR })}</b></p>
          {r.best && <p className="small">{t('rv.best', { symbol: r.best.symbol, pnl: pnl(r.best)! })}</p>}
          {r.worst && <p className="small">{t('rv.worst', { symbol: r.worst.symbol, pnl: pnl(r.worst)! })}</p>}
          <ul className="mini-list small">
            {r.byRule.map((b) => (
              <li key={b.rule}>
                {b.rule === 'manual'
                  ? t('rv.manual', { n: b.trades, net: b.net })
                  : t('rv.rule', { rule: `rule.${b.rule}.name` as MessageKey, n: b.trades, net: b.net })}
              </li>
            ))}
          </ul>
        </>
      )}
      {r.focus.length > 0 && (
        <div className="focus">
          <h3>{t('rv.focusTitle')}</h3>
          <ul className="reasons">{r.focus.map((m, k) => <li key={k}><M m={m} /></li>)}</ul>
        </div>
      )}
    </section>
  );
}
