import { useMemo } from 'react';
import { inr, t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader, StatusBadge } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { M } from '../components/Msg';
import { Icon } from '../components/Icon';
import { toDaily } from '../lib/indicators';
import { explainChart } from '../lib/chartExplain';
import { sizeForRisk } from '../lib/journal';
import type { Bar } from '../lib/types';
import type { RuleId } from '../lib/setups';
import { ruleName } from './Setups';

const BACKTEST_TPL: Partial<Record<RuleId, string>> = {
  high20Breakout: 'tpl-breakout20',
  rsiPullback: 'tpl-rsiPullback',
};

export function SetupDetail({ id }: { id: string }) {
  const { setups, data, settings } = useStore();
  const s = setups.find((x) => x.id === id);

  const chartBars = useMemo((): { bars: Bar[]; start: number } | null => {
    if (!s?.chart) return null;
    const [dsId, mode] = s.chart.datasetId.split('#');
    const ds = data.datasets.find((d) => d.id === dsId);
    if (!ds) return null;
    const bars = mode === 'daily' ? toDaily(ds.bars) : ds.bars;
    const from = bars.findIndex((b) => b.ts >= s.chart!.fromTs);
    const warm = Math.max(0, from - 60);
    return { bars: bars.slice(warm), start: from - warm };
  }, [s, data]);

  if (!s) {
    return (
      <div className="page">
        <PageHeader title={t('setup.notFound')} back="#/setups" />
        <p className="muted">{t('setup.notFound.body')}</p>
      </div>
    );
  }

  const explanation = chartBars ? explainChart(s, chartBars.bars) : [];
  const lv = s.levels;
  const qty = lv ? sizeForRisk(settings.costs.capital, settings.costs.riskPct, lv.entry, lv.stop) : 0;
  const side = s.bias === 'short' ? 'short' : 'long';
  const journalHref = lv
    ? `#/journal?new=1&symbol=${encodeURIComponent(s.symbol)}&side=${side}&entry=${lv.entry}&stop=${lv.stop}&target=${lv.target}&qty=${qty}&setup=${encodeURIComponent(s.id)}`
    : '';
  const tpl = BACKTEST_TPL[s.rule];
  const dsForBt = s.chart?.datasetId.split('#')[0];

  return (
    <div className="page">
      <PageHeader title={`${s.symbol} · ${ruleName(s.rule)}`} sub={s.asOf ? t('setup.asOf', { ts: s.asOf }) : undefined} back="#/setups" />
      <div className="row wrap">
        <StatusBadge s={s.status} />
        <span className="chip">{t(`cat.${s.category}`)}</span>
        {s.bias && <span className={`chip bias-${s.bias}`}>{t(`bias.${s.bias}`)}</span>}
      </div>
      <p className="lead"><M m={s.summary} /></p>
      {s.dataNotes.map((n, k) => (
        <Notice key={k} tone="warn">
          <M m={n} />
          {n.key === 'setup.data.noFreshPremium' && (
            <div><a href="#/options">{t('setup.openLabExample')}</a></div>
          )}
          {(n.key === 'setup.data.eodOnly' || n.key === 'setup.data.need15mOther') && (
            <div><a href="#/import">{t('home.noData.link')}</a></div>
          )}
        </Notice>
      ))}

      {chartBars && s.chart && (
        <section className="card">
          <h2>{t('setup.chart.title')}</h2>
          <CandleChart
            bars={chartBars.bars}
            startIndex={chartBars.start}
            intraday={s.chart.intraday}
            lines={s.chart.lines}
            notes={s.chart.notes}
            showVwap={s.chart.showVwap}
            smaPeriod={s.chart.showSma}
          />
          <h3>{t('setup.explain.title')}</h3>
          <ul className="explain">
            {explanation.map((m, k) => (
              <li key={k}>
                <M m={m} />
                {m.key === 'explain.pattern' && (
                  <> <a href={`#/patterns?id=${m.params?.id}`}>{t('pat.open')}</a></>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.why.length > 0 && (
        <section className="card">
          <h2>{t('setup.why.title')}</h2>
          <ul className="reasons">{s.why.map((m, k) => <li key={k}><M m={m} /></li>)}</ul>
        </section>
      )}

      {s.confirms.length > 0 && (
        <section className="card">
          <h2>{t('setup.confirm.title')}</h2>
          <ul className="confirms">
            {s.confirms.map((c, k) => (
              <li key={k} className={c.ok === null ? 'unknown' : c.ok ? 'ok' : 'no'}>
                <Icon name={c.ok === null ? 'info' : c.ok ? 'check' : 'x'} />
                <span><M m={c.msg} /></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {s.invalidation.length > 0 && (
        <section className="card">
          <h2>{t(s.status === 'invalidated' ? 'setup.inv.titleDone' : 'setup.inv.title')}</h2>
          <ul className="reasons">{s.invalidation.map((m, k) => <li key={k}><M m={m} /></li>)}</ul>
        </section>
      )}

      {lv && (
        <section className="card">
          <h2>{t('setup.levels.title')}</h2>
          <div className="levels">
            <div><span>Entry</span><b>{inr(lv.entry)}</b></div>
            <div><span>Stop Loss</span><b className="loss">{inr(lv.stop)}</b></div>
            <div><span>Target</span><b className="gain">{inr(lv.target)}</b></div>
          </div>
          <p>{t('setup.risk.body', { capital: settings.costs.capital, pct: settings.costs.riskPct, qty, risk: qty * Math.abs(lv.entry - lv.stop) })}</p>
          {s.category === 'futures' && <p className="small muted">{t('setup.risk.futures')}</p>}
          {s.status !== 'invalidated' && (
            <a className="btn primary" href={journalHref}>{t('setup.paperTrade')}</a>
          )}
        </section>
      )}

      {s.option && (
        <section className="card">
          <h2>{t('setup.opt.title')}</h2>
          <div className="table-wrap">
            <table className="tbl">
              <thead>
                <tr><th>{t('opt.col.side')}</th><th>Strike Price</th><th>{t('opt.col.type')}</th><th>Premium</th><th>Bid/Ask</th><th>IV</th></tr>
              </thead>
              <tbody>
                {s.option.legs.map((l, k) => (
                  <tr key={k}>
                    <td>{t(`opt.side.${l.side}`)}</td>
                    <td>{l.strike}</td>
                    <td>{l.type === 'CE' ? 'Call (CE)' : 'Put (PE)'}</td>
                    <td>{inr(l.premium)}</td>
                    <td>{l.bid != null && l.ask != null ? `${inr(l.bid)} / ${inr(l.ask)}` : '—'}</td>
                    <td>{l.iv != null ? `${(l.iv * 100).toFixed(1)}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>{t('setup.opt.summaryLine', { debit: s.option.netDebit, lot: s.option.lotSize, loss: s.option.maxLoss, profit: s.option.maxProfit, be: s.option.breakeven, exp: s.option.expiry })}</p>
          <a className="btn primary" href={`#/options?setup=${encodeURIComponent(s.id)}`}>{t('setup.opt.openLab')}</a>
        </section>
      )}

      {tpl && dsForBt && (
        <a className="btn block" href={`#/backtest?strategy=${tpl}&ds=${encodeURIComponent(dsForBt)}`}>
          <Icon name="flask" />{t('setup.backtestRule')}
        </a>
      )}
      <p className="disclaimer-line">{t('common.disclaimerShort')}</p>
    </div>
  );
}
