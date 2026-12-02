import { useMemo, useState } from 'react';
import { fmtNum, inr, t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { PayoffChart } from '../components/PayoffChart';
import { type Leg, type Position, type PresetId, netGreeks, preset, summarize } from '../lib/options';
import { Icon } from '../components/Icon';

const PRESETS: PresetId[] = ['longCall', 'longPut', 'bullCallSpread', 'bearPutSpread', 'shortStraddle', 'ironCondor'];
const EXAMPLE_SPOT = 24000;
const EXAMPLE_STEP = 50;

export function OptionsLab({ query }: { query: URLSearchParams }) {
  const { setups, now } = useStore();
  const fromSetup = setups.find((s) => s.id === query.get('setup'))?.option;

  const [presetId, setPresetId] = useState<PresetId | 'custom'>(fromSetup ? 'custom' : 'bullCallSpread');
  const [spot, setSpot] = useState(fromSetup ? fromSetup.spot : EXAMPLE_SPOT);
  const [days, setDays] = useState(fromSetup ? Math.max(0, Math.round(((fromSetup.expiry - now) / 86400000) * 10) / 10) : 7);
  const [lotSize, setLotSize] = useState(fromSetup ? fromSetup.lotSize : 75);
  const [iv, setIv] = useState(14);
  const [legs, setLegs] = useState<Leg[]>(() =>
    fromSetup
      ? fromSetup.legs.map((l) => ({ side: l.side, type: l.type, strike: l.strike, premium: l.premium, lots: 1, iv: l.iv ?? undefined }))
      : preset('bullCallSpread', EXAMPLE_SPOT, EXAMPLE_STEP, 0.14, 7),
  );

  const choosePreset = (p: PresetId) => {
    setPresetId(p);
    setLegs(preset(p, spot, EXAMPLE_STEP, iv / 100, Math.max(days, 0.5)));
  };
  const updateLeg = (i: number, patch: Partial<Leg>) => {
    setPresetId('custom');
    setLegs(legs.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  };

  const valid = legs.length > 0 && legs.every((l) => l.strike > 0 && l.premium >= 0 && l.lots > 0) && spot > 0 && lotSize > 0;
  const pos: Position = useMemo(
    () => ({ legs: legs.map((l) => ({ ...l, iv: l.iv ?? iv / 100 })), lotSize, spot, daysToExpiry: Math.max(days, 0), rate: 0.065 }),
    [legs, lotSize, spot, days, iv],
  );
  const sum = useMemo(() => (valid ? summarize(pos) : null), [pos, valid]);
  const g = useMemo(() => (valid ? netGreeks(pos, iv / 100) : null), [pos, valid, iv]);

  return (
    <div className="page">
      <PageHeader title={t('lab.title')} sub={t('lab.sub')} />
      {fromSetup ? (
        <Notice tone="info">{t('lab.fromSetup', { symbol: fromSetup.underlying })}</Notice>
      ) : (
        <Notice tone="warn">{t('lab.hypothetical')}</Notice>
      )}

      {!fromSetup && (
        <section className="card">
          <h2>{t('lab.presets')}</h2>
          <div className="filters">
            {PRESETS.map((p) => (
              <button key={p} className={`pill ${presetId === p ? 'on' : ''}`} onClick={() => choosePreset(p)}>
                {t(`lab.preset.${p}` as MessageKey)}
              </button>
            ))}
          </div>
          {presetId !== 'custom' && <p>{t(`lab.preset.${presetId}.desc` as MessageKey)}</p>}
        </section>
      )}

      <section className="card">
        <h2>{t('lab.inputs')}</h2>
        <div className="form-grid">
          <Field label={t('lab.spot')}><NumInput value={spot} onChange={setSpot} /></Field>
          <Field label={t('lab.days')} hint={t('lab.days.hint')}><NumInput value={days} onChange={setDays} min={0} /></Field>
          <Field label="Lot Size"><NumInput value={lotSize} onChange={setLotSize} min={1} step="1" /></Field>
          <Field label={t('lab.iv')} hint={t('lab.iv.hint')}><NumInput value={iv} onChange={setIv} min={1} /></Field>
        </div>
        <h3>{t('lab.legs')}</h3>
        <div className="legs">
          {legs.map((l, i) => (
            <div key={i} className="leg">
              <select value={l.side} onChange={(e) => updateLeg(i, { side: e.target.value as Leg['side'] })} aria-label={t('opt.col.side')}>
                <option value="BUY">{t('opt.side.BUY')}</option>
                <option value="SELL">{t('opt.side.SELL')}</option>
              </select>
              <select value={l.type} onChange={(e) => updateLeg(i, { type: e.target.value as Leg['type'] })} aria-label={t('opt.col.type')}>
                <option value="CE">Call (CE)</option>
                <option value="PE">Put (PE)</option>
              </select>
              <label className="mini"><span>Strike</span><NumInput value={l.strike} onChange={(v) => updateLeg(i, { strike: v })} /></label>
              <label className="mini"><span>Premium</span><NumInput value={l.premium} onChange={(v) => updateLeg(i, { premium: v })} /></label>
              <label className="mini"><span>{t('lab.lots')}</span><NumInput value={l.lots} onChange={(v) => updateLeg(i, { lots: v })} step="1" min={1} /></label>
              <button className="icon-btn" aria-label={t('lab.removeLeg')} onClick={() => setLegs(legs.filter((_, k) => k !== i))}><Icon name="trash" /></button>
            </div>
          ))}
        </div>
        <button
          className="btn ghost"
          onClick={() => {
            setPresetId('custom');
            setLegs([...legs, { side: 'BUY', type: 'CE', strike: Math.round(spot / EXAMPLE_STEP) * EXAMPLE_STEP, premium: 100, lots: 1 }]);
          }}
        >
          {t('lab.addLeg')}
        </button>
        {!valid && <Notice tone="error">{t('lab.invalid')}</Notice>}
      </section>

      {sum && g && (
        <>
          <section className="card">
            <h2>{t('lab.payoff')}</h2>
            <PayoffChart pos={pos} range={sum.range} breakevens={sum.breakevens} />
            <div className="stats">
              <Stat label={t('lab.maxProfit')} value={sum.maxProfit == null ? t('lab.unlimited') : inr(sum.maxProfit)} tone="gain" />
              <Stat label={t('lab.maxLoss')} value={sum.maxLoss == null ? t('lab.unlimited') : inr(sum.maxLoss)} tone="loss" />
              <Stat label="Breakeven" value={sum.breakevens.length ? sum.breakevens.map((b) => fmtNum(b, 2)).join(' / ') : '—'} />
              <Stat label={sum.netPremium >= 0 ? t('lab.credit') : t('lab.debit')} value={inr(Math.abs(sum.netPremium))} />
            </div>
          </section>
          <section className="card">
            <h2>{t('lab.explain.title')}</h2>
            <ul className="explain">
              <li>{sum.netPremium >= 0 ? t('lab.explain.credit', { amt: sum.netPremium }) : t('lab.explain.debit', { amt: -sum.netPremium })}</li>
              <li>{sum.maxLoss == null ? t('lab.explain.lossUnlimited') : t('lab.explain.lossLimited', { amt: sum.maxLoss })}</li>
              <li>{sum.maxProfit == null ? t('lab.explain.profitUnlimited') : t('lab.explain.profitLimited', { amt: sum.maxProfit })}</li>
              {sum.breakevens.length > 0 && <li>{t('lab.explain.breakeven', { list: sum.breakevens.map((b) => inr(b)).join(', ') })}</li>}
              <li>{t('lab.explain.today', { days })}</li>
              {sum.maxLoss == null && <li className="warn-text">{t('lab.explain.risk.naked')}</li>}
            </ul>
          </section>
          <section className="card">
            <h2>Greeks</h2>
            <p className="small muted">{t('lab.greeks.intro')}</p>
            <div className="table-wrap">
              <table className="tbl">
                <tbody>
                  <tr><td>Delta</td><td className="num">{fmtNum(g.delta, 2)}</td><td>{t('lab.greeks.delta', { amt: g.delta })}</td></tr>
                  <tr><td>Gamma</td><td className="num">{fmtNum(g.gamma, 4)}</td><td>{t('lab.greeks.gamma')}</td></tr>
                  <tr><td>Theta</td><td className="num">{fmtNum(g.theta, 2)}</td><td>{t(g.theta < 0 ? 'lab.greeks.thetaNeg' : 'lab.greeks.thetaPos', { amt: Math.abs(g.theta) })}</td></tr>
                  <tr><td>Vega</td><td className="num">{fmtNum(g.vega, 2)}</td><td>{t('lab.greeks.vega', { amt: g.vega })}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <p className="disclaimer-line">{t('common.disclaimerShort')}</p>
    </div>
  );
}
