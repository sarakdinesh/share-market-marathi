import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { intradayList } from '../lib/intraday';
import { intradayFitMr, intradayRulesMr } from '../content/mr/fnoGuide';

/** Which shares suit Intraday, from real daily data, with the beginner rules next to the list. */
export function IntradayPage() {
  const { data } = useStore();
  const rows = useMemo(() => intradayList(data), [data]);
  const [all, setAll] = useState(false);
  const good = rows.filter((r) => r.fit === 'good').length;
  const shown = all ? rows : rows.slice(0, 10);
  return (
    <div className="page">
      <PageHeader title={t('nav.intraday')} sub={t('intra.sub')} back="#/more" />
      <Notice tone="warn">{t('intra.truth')}</Notice>
      <section className="card">
        <h2>{t('intra.how')}</h2>
        <ol className="read">
          <li>{intradayFitMr.turnover}</li>
          <li>{intradayFitMr.price}</li>
          <li>{intradayFitMr.move}</li>
          <li>{intradayFitMr.trend}</li>
        </ol>
      </section>
      <section className="card">
        <h2>{t('intra.list')}</h2>
        {!rows.length ? (
          <Notice tone="warn">{t('intra.none')}</Notice>
        ) : (
          <>
            <p className="small">{t('intra.count', { good, n: rows.length })}</p>
            <div className="table-wrap">
              <table className="tbl intra-tbl">
                <thead>
                  <tr>
                    <th>{t('intra.col.symbol')}</th>
                    <th className="num">{t('intra.col.turnover')}</th>
                    <th className="num">{t('intra.col.move')}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.symbol}>
                      <td>
                        <b>{r.symbol}</b>
                        <div><span className={`chip fit ${r.fit === 'good' ? 'ok' : 'warn'}`}>{t(`intra.fit.${r.fit}`)}</span></div>
                      </td>
                      <td className="num">{t('intra.cr', { n: r.turnoverCr })}</td>
                      <td className="num">{t('intra.move', { atr: r.atr, pct: r.atrPct })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!all && rows.length > shown.length && (
              <button className="btn ghost block" onClick={() => setAll(true)}>{t('intra.more', { n: rows.length - shown.length })}</button>
            )}
            <p className="small muted">{t('intra.list.note')}</p>
          </>
        )}
      </section>
      <section className="card accent-card">
        <h2>{t('intra.practice.title')}</h2>
        <ol className="read">
          <li>{t('intra.practice.1')}</li>
          <li>{t('intra.practice.2')}</li>
          <li>{t('intra.practice.3')}</li>
          <li>{t('intra.practice.4')}</li>
        </ol>
        <p className="small muted">{t('seg.shortHint')}</p>
      </section>
      <section className="card">
        <h2>{t('intra.rules')}</h2>
        <ol className="read">{intradayRulesMr.map((r) => <li key={r}>{r}</li>)}</ol>
      </section>
      <div className="row wrap">
        <a className="btn ghost" href="#/size">{t('nav.size')}</a>
        <a className="btn ghost" href="#/journal">{t('nav.practice')}</a>
      </div>
    </div>
  );
}
