import { useState } from 'react';
import { has, t } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader } from '../components/ui';
import { M } from '../components/Msg';
import { Icon } from '../components/Icon';
import { STRATEGY_TEMPLATES, type EntryRule, type Filter, type Strategy } from '../lib/strategy';
import { describeStrategy } from '../lib/strategyText';
import { go } from '../router';

export const strategyName = (s: Strategy) => (has(s.name) ? t(s.name) : s.name);

const ENTRY_DEFAULTS: Record<EntryRule['kind'], EntryRule> = {
  breakoutHigh: { kind: 'breakoutHigh', lookback: 20 },
  breakdownLow: { kind: 'breakdownLow', lookback: 20 },
  closeAboveSma: { kind: 'closeAboveSma', period: 50 },
  emaCross: { kind: 'emaCross', fast: 9, slow: 21 },
  rsiCrossUp: { kind: 'rsiCrossUp', period: 14, level: 40 },
  rsiCrossDown: { kind: 'rsiCrossDown', period: 14, level: 60 },
};

export function StrategyPage({ editId }: { editId?: string }) {
  const { strategies, saveStrategies } = useStore();
  if (editId) {
    const base = editId === 'new' ? { ...STRATEGY_TEMPLATES[0], id: `s-${Date.now()}`, name: t('sb.newName') } : strategies.find((s) => s.id === editId);
    if (!base) return <PageHeader title={t('sb.notFound')} back="#/strategy" />;
    return (
      <Editor
        initial={base}
        onSave={(s) => {
          const exists = strategies.some((x) => x.id === s.id);
          saveStrategies(exists ? strategies.map((x) => (x.id === s.id ? s : x)) : [...strategies, s]);
          go('/strategy');
        }}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title={t('sb.title')} sub={t('sb.sub')} back="#/more" />
      <a className="btn primary" href="#/strategy/new">{t('sb.new')}</a>
      <ul className="strategy-list">
        {strategies.map((s) => (
          <li key={s.id} className="card">
            <div className="card-head">
              <h2>{strategyName(s)}</h2>
              <span className={`chip bias-${s.direction}`}>{t(`bias.${s.direction}`)}</span>
            </div>
            <ul className="explain small">
              {describeStrategy(s).map((m, k) => <li key={k}><M m={m} /></li>)}
            </ul>
            <div className="row wrap">
              <a className="btn" href={`#/backtest?strategy=${s.id}`}><Icon name="flask" />{t('sb.backtest')}</a>
              <a className="btn ghost" href={`#/strategy/${s.id}`}>{t('sb.edit')}</a>
              {!s.id.startsWith('tpl-') && (
                <button className="btn ghost danger" onClick={() => saveStrategies(strategies.filter((x) => x.id !== s.id))}>{t('common.delete')}</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Editor({ initial, onSave }: { initial: Strategy; onSave: (s: Strategy) => void }) {
  const isTpl = initial.id.startsWith('tpl-');
  const [s, setS] = useState<Strategy>(() => (isTpl ? { ...initial, id: `s-${Date.now()}`, name: strategyName(initial) } : initial));
  const set = (p: Partial<Strategy>) => setS({ ...s, ...p });
  const hasFilter = (k: Filter['kind']) => s.filters.find((f) => f.kind === k);
  const toggleFilter = (f: Filter) => set({ filters: hasFilter(f.kind) ? s.filters.filter((x) => x.kind !== f.kind) : [...s.filters, f] });
  const updFilter = (f: Filter) => set({ filters: s.filters.map((x) => (x.kind === f.kind ? f : x)) });
  const e = s.entry;
  const vol = hasFilter('volumeAbove') as Extract<Filter, { kind: 'volumeAbove' }> | undefined;
  const trend = hasFilter('trendSma') as Extract<Filter, { kind: 'trendSma' }> | undefined;
  const rsiF = hasFilter('rsiBetween') as Extract<Filter, { kind: 'rsiBetween' }> | undefined;
  const nums = [
    'lookback' in e ? e.lookback : 1,
    'period' in e ? e.period : 1,
    s.maxHoldBars,
    s.stop.kind === 'atr' ? s.stop.mult : s.stop.pct,
    s.target.kind === 'rMultiple' ? s.target.r : s.target.pct,
  ];
  const valid = s.name.trim() !== '' && nums.every((n) => Number.isFinite(n) && n > 0) && (e.kind !== 'emaCross' || e.fast < e.slow);

  return (
    <div className="page">
      <PageHeader title={t('sb.editor.title')} back="#/strategy" />
      {isTpl && <Notice tone="info">{t('sb.editor.fromTpl')}</Notice>}
      <section className="card">
        <Field label={t('sb.name')}><input value={s.name} onChange={(ev) => set({ name: ev.target.value })} /></Field>
        <Field label={t('sb.direction')}>
          <select value={s.direction} onChange={(ev) => set({ direction: ev.target.value as Strategy['direction'] })}>
            <option value="long">{t('bias.long')}</option>
            <option value="short">{t('bias.short')}</option>
          </select>
        </Field>
      </section>
      <section className="card">
        <h2>{t('sb.entry')}</h2>
        <Field label={t('sb.entry.rule')}>
          <select value={e.kind} onChange={(ev) => set({ entry: ENTRY_DEFAULTS[ev.target.value as EntryRule['kind']] })}>
            {Object.keys(ENTRY_DEFAULTS).map((k) => (
              <option key={k} value={k}>{t(`sb.entry.${k as EntryRule['kind']}`)}</option>
            ))}
          </select>
        </Field>
        <div className="form-grid">
          {'lookback' in e && <Field label={t('sb.p.lookback')}><NumInput value={e.lookback} step="1" onChange={(v) => set({ entry: { ...e, lookback: v } })} /></Field>}
          {'period' in e && <Field label={t('sb.p.period')}><NumInput value={e.period} step="1" onChange={(v) => set({ entry: { ...e, period: v } as EntryRule })} /></Field>}
          {'level' in e && <Field label={t('sb.p.level')}><NumInput value={e.level} onChange={(v) => set({ entry: { ...e, level: v } as EntryRule })} /></Field>}
          {e.kind === 'emaCross' && (
            <>
              <Field label={t('sb.p.fast')}><NumInput value={e.fast} step="1" onChange={(v) => set({ entry: { ...e, fast: v } })} /></Field>
              <Field label={t('sb.p.slow')}><NumInput value={e.slow} step="1" onChange={(v) => set({ entry: { ...e, slow: v } })} /></Field>
            </>
          )}
        </div>
      </section>
      <section className="card">
        <h2>{t('sb.filters')}</h2>
        <label className="check">
          <input type="checkbox" checked={!!vol} onChange={() => toggleFilter({ kind: 'volumeAbove', mult: 1.5, lookback: 20 })} />
          <span>{t('sb.f.volume')}</span>
        </label>
        {vol && (
          <div className="form-grid">
            <Field label={t('sb.p.mult')}><NumInput value={vol.mult} onChange={(v) => updFilter({ ...vol, mult: v })} /></Field>
            <Field label={t('sb.p.lookback')}><NumInput value={vol.lookback} step="1" onChange={(v) => updFilter({ ...vol, lookback: v })} /></Field>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={!!trend} onChange={() => toggleFilter({ kind: 'trendSma', period: 50 })} />
          <span>{t('sb.f.trend')}</span>
        </label>
        {trend && (
          <div className="form-grid">
            <Field label={t('sb.p.period')}><NumInput value={trend.period} step="1" onChange={(v) => updFilter({ ...trend, period: v })} /></Field>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={!!rsiF} onChange={() => toggleFilter({ kind: 'rsiBetween', period: 14, min: 50, max: 70 })} />
          <span>{t('sb.f.rsi')}</span>
        </label>
        {rsiF && (
          <div className="form-grid">
            <Field label={t('sb.p.min')}><NumInput value={rsiF.min} onChange={(v) => updFilter({ ...rsiF, min: v })} /></Field>
            <Field label={t('sb.p.max')}><NumInput value={rsiF.max} onChange={(v) => updFilter({ ...rsiF, max: v })} /></Field>
          </div>
        )}
      </section>
      <section className="card">
        <h2>{t('sb.exit')}</h2>
        <div className="form-grid">
          <Field label="Stop Loss">
            <select value={s.stop.kind} onChange={(ev) => set({ stop: ev.target.value === 'atr' ? { kind: 'atr', mult: 1.5, period: 14 } : { kind: 'percent', pct: 2 } })}>
              <option value="atr">{t('sb.stop.atr')}</option>
              <option value="percent">{t('sb.stop.pct')}</option>
            </select>
          </Field>
          {s.stop.kind === 'atr' ? (
            <Field label={t('sb.p.atrMult')}><NumInput value={s.stop.mult} onChange={(v) => set({ stop: { kind: 'atr', period: 14, mult: v } })} /></Field>
          ) : (
            <Field label={t('sb.p.pct')}><NumInput value={s.stop.pct} onChange={(v) => set({ stop: { kind: 'percent', pct: v } })} /></Field>
          )}
          <Field label="Target">
            <select value={s.target.kind} onChange={(ev) => set({ target: ev.target.value === 'rMultiple' ? { kind: 'rMultiple', r: 2 } : { kind: 'percent', pct: 4 } })}>
              <option value="rMultiple">{t('sb.target.r')}</option>
              <option value="percent">{t('sb.target.pct')}</option>
            </select>
          </Field>
          {s.target.kind === 'rMultiple' ? (
            <Field label={t('sb.p.r')}><NumInput value={s.target.r} onChange={(v) => set({ target: { kind: 'rMultiple', r: v } })} /></Field>
          ) : (
            <Field label={t('sb.p.pct')}><NumInput value={s.target.pct} onChange={(v) => set({ target: { kind: 'percent', pct: v } })} /></Field>
          )}
          <Field label={t('sb.p.maxHold')}><NumInput value={s.maxHoldBars} step="1" onChange={(v) => set({ maxHoldBars: v })} /></Field>
        </div>
      </section>
      <section className="card accent-card">
        <h2>{t('sb.summary')}</h2>
        <ul className="explain">{describeStrategy(s).map((m, k) => <li key={k}><M m={m} /></li>)}</ul>
      </section>
      {!valid && <Notice tone="error">{t('sb.invalid')}</Notice>}
      <button className="btn primary block" disabled={!valid} onClick={() => onSave(s)}>{t('common.save')}</button>
    </div>
  );
}
