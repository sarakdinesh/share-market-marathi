import { useMemo, useState } from 'react';
import { fmtDate, fmtNum, inr, pct, t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { EquityChart } from '../components/PayoffChart';
import { M } from '../components/Msg';
import { runBacktest } from '../lib/backtest';
import { describeStrategy } from '../lib/strategyText';
import type { Costs } from '../lib/strategy';
import { strategyName } from './Strategy';

export function BacktestPage({ query }: { query: URLSearchParams }) {
  const { strategies, data, settings, updateSettings } = useStore();
  const [sid, setSid] = useState(query.get('strategy') ?? strategies[0]?.id ?? '');
  const [dsId, setDsId] = useState(query.get('ds') ?? data.datasets.find((d) => d.interval === '1d')?.id ?? data.datasets[0]?.id ?? '');
  const [costs, setCosts] = useState<Costs>(settings.costs);
  const strategy = strategies.find((s) => s.id === sid);
  const ds = data.datasets.find((d) => d.id === dsId);
  const costsValid = Object.values(costs).every((v) => Number.isFinite(v) && v >= 0) && costs.capital > 0 && costs.riskPct > 0;

  const res = useMemo(() => (strategy && ds && costsValid ? runBacktest(strategy, ds.bars, costs) : null), [strategy, ds, costs, costsValid]);
  const setC = (p: Partial<Costs>) => setCosts({ ...costs, ...p });

  return (
    <div className="page">
      <PageHeader title={t('bt.title')} sub={t('bt.sub')} back="#/more" />
      {data.datasets.length === 0 && (
        <Notice tone="warn">{t('bt.noData')} <a href="#/import">{t('home.noData.link')}</a></Notice>
      )}
      <section className="card">
        <Field label={t('bt.strategy')}>
          <select value={sid} onChange={(e) => setSid(e.target.value)}>
            {strategies.map((s) => <option key={s.id} value={s.id}>{strategyName(s)}</option>)}
          </select>
        </Field>
        <Field label={t('bt.data')}>
          <select value={dsId} onChange={(e) => setDsId(e.target.value)}>
            {data.datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.symbol} · {t(d.interval === '1d' ? 'interval.1d' : 'interval.min', { n: parseInt(d.interval) || 0 })} · {t('bt.bars', { n: d.bars.length })}
              </option>
            ))}
          </select>
        </Field>
        {strategy && (
          <details>
            <summary>{t('bt.rules')}</summary>
            <ul className="explain small">{describeStrategy(strategy).map((m, k) => <li key={k}><M m={m} /></li>)}</ul>
          </details>
        )}
        <details>
          <summary>{t('bt.costs')}</summary>
          <div className="form-grid">
            <Field label={t('bt.capital')}><NumInput value={costs.capital} onChange={(v) => setC({ capital: v })} /></Field>
            <Field label={t('bt.riskPct')}><NumInput value={costs.riskPct} onChange={(v) => setC({ riskPct: v })} /></Field>
            <Field label={t('bt.brokerage')}><NumInput value={costs.brokeragePerOrder} onChange={(v) => setC({ brokeragePerOrder: v })} /></Field>
            <Field label={t('bt.charges')}><NumInput value={costs.chargesPct} onChange={(v) => setC({ chargesPct: v })} /></Field>
            <Field label={t('bt.slippage')}><NumInput value={costs.slippagePct} onChange={(v) => setC({ slippagePct: v })} /></Field>
          </div>
          <button className="btn ghost" disabled={!costsValid} onClick={() => updateSettings({ costs })}>{t('bt.saveDefaults')}</button>
        </details>
        {!costsValid && <Notice tone="error">{t('bt.costsInvalid')}</Notice>}
      </section>

      {res && ds && (
        <>
          <section className="card" data-testid="bt-result">
            <h2>{t('bt.result')}</h2>
            {res.trades.length === 0 ? (
              <Notice tone="info">{t('bt.noTrades', { n: ds.bars.length })}</Notice>
            ) : (
              <p className="lead">{t('bt.summary', { n: res.trades.length })}</p>
            )}
            <div className="stats">
              <Stat label={t('bt.net')} value={inr(res.netPnl)} tone={res.netPnl >= 0 ? 'gain' : 'loss'} />
              <Stat label={t('bt.return')} value={pct(res.returnPct)} tone={res.returnPct >= 0 ? 'gain' : 'loss'} />
              <Stat label={t('bt.gross')} value={inr(res.grossPnl)} />
              <Stat label={t('bt.chargesTotal')} value={inr(-res.totalCharges)} tone="loss" />
              <Stat label={t('bt.slippageTotal')} value={inr(-res.totalSlippage)} tone="loss" />
              <Stat label={t('bt.winRate')} value={pct(res.winRate, 1)} />
              <Stat label={t('bt.avgR')} value={`${fmtNum(res.avgR, 2)}R`} />
              <Stat label="Max Drawdown" value={`${inr(-res.maxDrawdown)} (${pct(res.maxDrawdownPct, 1)})`} tone="loss" />
              <Stat label="Profit Factor" value={res.profitFactor == null ? '—' : fmtNum(res.profitFactor, 2)} />
            </div>
            <ul className="explain">
              <li>{t('bt.explain.net', { gross: res.grossPnl, charges: res.totalCharges, slip: res.totalSlippage, net: res.netPnl })}</li>
              <li>{t('bt.explain.dd', { dd: res.maxDrawdown, pct: res.maxDrawdownPct })}</li>
              <li>{t('bt.explain.period', { from: ds.bars[0].ts, to: ds.bars[ds.bars.length - 1].ts })}</li>
              {res.sameBarStopAndTarget > 0 && <li>{t('bt.explain.sameBar', { n: res.sameBarStopAndTarget })}</li>}
              {res.trades.length > 0 && res.trades.length < 30 && <li className="warn-text">{t('bt.explain.few')}</li>}
            </ul>
            <EquityChart points={res.equity} start={costs.capital} />
          </section>
          {res.trades.length > 0 && (
            <section className="card">
              <h2>{t('bt.trades')}</h2>
              <div className="table-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Entry</th><th>Exit</th><th>{t('bt.col.qty')}</th><th>{t('bt.col.reason')}</th><th>{t('bt.col.net')}</th><th>R</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.trades.map((tr, k) => (
                      <tr key={k}>
                        <td>{fmtDate(tr.entryTs)}<br /><span className="small">{inr(tr.entry)}</span></td>
                        <td>{fmtDate(tr.exitTs)}<br /><span className="small">{inr(tr.exit)}</span></td>
                        <td className="num">{tr.qty}</td>
                        <td>{t(`bt.reason.${tr.reason}` as MessageKey)}</td>
                        <td className={`num ${tr.net >= 0 ? 'gain' : 'loss'}`}>{inr(tr.net)}</td>
                        <td className="num">{fmtNum(tr.rMultiple, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <Notice tone="info">{t('bt.method')}</Notice>
        </>
      )}
    </div>
  );
}
