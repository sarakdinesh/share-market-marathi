import { useState } from 'react';
import { t } from '../i18n';
import { monthReport, monthStart } from '../lib/monthReport';
import type { JournalEntry } from '../lib/journal';

/** महिन्याचा अहवाल: the month's result and what each mistake cost. */
export function MonthReportCard({ entries, now }: { entries: JournalEntry[]; now: number }) {
  const [off, setOff] = useState(0);
  const from = monthStart(now, off);
  const r = monthReport(entries, from);
  return (
    <section className="card review">
      <div className="card-head">
        <h2>{t('mon.title')}</h2>
      </div>
      <div className="week-nav">
        <button className="btn ghost" onClick={() => setOff(off - 1)}>{t('mon.prev')}</button>
        <span className="small">{t('mon.range', { from: r.from, to: r.to - 86400000 })}</span>
        <button className="btn ghost" disabled={off >= 0} onClick={() => setOff(off + 1)}>{t('mon.next')}</button>
      </div>
      {r.closed === 0 ? (
        <p className="muted">{t('mon.none')}</p>
      ) : (
        <>
          <p>{t('mon.summary', { n: r.closed, net: r.net, win: r.winRate, r: r.avgR })}</p>
          {r.bySegment.length > 1 && (
            <>
              <h3>{t('mon.bySegment')}</h3>
              <ul className="read">
                {r.bySegment.map((s) => <li key={s.segment}>{t('mon.segLine', { name: `seg.short.${s.segment}`, n: s.n, net: s.net })}</li>)}
              </ul>
            </>
          )}
          <h3>{t('mon.mistakes')}</h3>
          {r.mistakes.length === 0 ? (
            <p className="small muted">{t('mon.noMistakes')}</p>
          ) : (
            <>
              <ul className="read">
                {r.mistakes.map((m) => <li key={m.mistake} className={m.net < 0 ? 'loss' : ''}>{t('mon.mistake', { name: `mk.${m.mistake}`, n: m.n, net: m.net })}</li>)}
              </ul>
              <p className="small">{t('mon.clean', { n: r.clean.n, net: r.clean.net })}</p>
              {r.worst && <p className="focus"><b>{t('mon.worst', { name: `mk.${r.worst.mistake}` })}</b></p>}
            </>
          )}
        </>
      )}
    </section>
  );
}
