import { useState } from 'react';
import { fmtDateTime, fmtNum, inr, pct, t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { type JournalEntry, type Mistake, type TradeSegment, MISTAKES, SEGMENTS, journalStats, pnl, rMultiple, rewardAmount, riskAmount, sizeForRisk, validateTrade } from '../lib/journal';
import { MonthReportCard } from '../components/MonthReportCard';
import { BackupCard } from '../components/BackupCard';
import { GuardCard, useGuard } from '../components/GuardCard';
import { M } from '../components/Msg';
import { go } from '../router';
import { PathCard, usePath } from '../components/PathCard';
import { EquityCurve } from '../components/EquityCurve';
import { WeekReviewCard } from '../components/WeekReviewCard';
import { equityCurve, isReal, maxDrawdown } from '../lib/readiness';

const MOODS: NonNullable<JournalEntry['mood']>[] = ['calm', 'fearful', 'greedy', 'impatient'];

export function JournalPage({ query }: { query: URLSearchParams }) {
  const { journal, saveJournal, settings, now } = useStore();
  const prefill = query.get('new') === '1';
  const [showForm, setShowForm] = useState(prefill);
  const [closing, setClosing] = useState<string | null>(null);
  const [mode, setMode] = useState<'paper' | 'real'>('paper');
  const path = usePath();
  const mine = journal.filter((j) => (mode === 'real') === isReal(j));
  const stats = journalStats(mine);
  const curve = equityCurve(mine);
  const open = mine.filter((j) => j.status === 'open');
  const closed = mine.filter((j) => j.status === 'closed').sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));

  return (
    <div className="page">
      <PageHeader title={t('pr.title')} sub={t('pr.sub')} />
      <PathCard full />
      <div className="filters" role="tablist">
        {(['paper', 'real'] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`pill ${mode === m ? 'on' : ''}`} onClick={() => setMode(m)}>{t(`pr.tab.${m}`)}</button>
        ))}
      </div>
      {mode === 'real' && <Notice tone="info">{t('pr.realNote')}</Notice>}
      <div className="stats">
        <Stat label={t('jr.stat.net')} value={inr(stats.net)} tone={stats.net >= 0 ? 'gain' : 'loss'} />
        <Stat label={t('jr.stat.closed')} value={String(stats.closed)} />
        <Stat label={t('bt.winRate')} value={pct(stats.winRate, 1)} />
        <Stat label={t('bt.avgR')} value={`${fmtNum(stats.avgR, 2)}R`} />
        <Stat label={t('jr.stat.plan')} value={pct(stats.planRate, 0)} />
        <Stat label={t('pr.drawdown')} value={inr(maxDrawdown(curve))} />
      </div>
      <GuardCard mode={mode} compact />
      <WeekReviewCard entries={mine} now={now} />
      <MonthReportCard entries={mine} now={now} />
      <section className="card">
        <h2>{t('pr.curve')}</h2>
        <EquityCurve points={curve} />
      </section>
      {!showForm && <button className="btn primary" onClick={() => setShowForm(true)}>{t('jr.add')}</button>}
      {showForm && (
        <NewTrade
          query={prefill ? query : new URLSearchParams()}
          capital={settings.costs.capital}
          riskPct={settings.costs.riskPct}
          defaultMode={mode}
          ready={path.stage === 3}
          onCancel={() => {
            setShowForm(false);
            if (prefill) go('/journal');
          }}
          onSave={(e) => {
            saveJournal([e, ...journal]);
            setShowForm(false);
            if (prefill) go('/journal');
          }}
        />
      )}

      <section className="card">
        <h2>{t('jr.open', { n: open.length })}</h2>
        {open.length === 0 && <p className="muted">{t('jr.open.none')}</p>}
        {open.map((e) => (
          <div key={e.id} className="trade">
            <TradeHead e={e} />
            <p className="small">{t('jr.riskLine', { risk: riskAmount(e), reward: rewardAmount(e), pct: (riskAmount(e) / settings.costs.capital) * 100 })}</p>
            {e.reason && <p className="small muted">{t('jr.reasonLabel', { text: e.reason })}</p>}
            {e.autoTrack && <p className="small muted">{t('pr.auto')}</p>}
            {closing === e.id ? (
              <CloseForm
                e={e}
                onCancel={() => setClosing(null)}
                onSave={(c) => {
                  saveJournal(journal.map((x) => (x.id === e.id ? c : x)));
                  setClosing(null);
                }}
              />
            ) : (
              <div className="row">
                <button className="btn" onClick={() => setClosing(e.id)}>{t('jr.close')}</button>
                <button className="btn ghost danger" onClick={() => saveJournal(journal.filter((x) => x.id !== e.id))}>{t('common.delete')}</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="card">
        <h2>{t('jr.closed', { n: closed.length })}</h2>
        {closed.length === 0 && <p className="muted">{t('jr.closed.none')}</p>}
        {closed.map((e) => {
          const p = pnl(e)!;
          const r = rMultiple(e);
          return (
            <div key={e.id} className="trade">
              <TradeHead e={e} />
              <p className={p >= 0 ? 'gain' : 'loss'}>
                {t('jr.result', { exit: e.exit!, pnl: p, r: r ?? 0 })}
              </p>
              <p className="small muted">
                {e.exitReason === 'stop' || e.exitReason === 'target' ? `${t(`pr.exit.${e.exitReason}`, { ts: e.closedAt! })} · ` : ''}
                {t(e.followedPlan ? 'jr.followed.yes' : 'jr.followed.no')}
                {e.mood && ` · ${t(`jr.mood.${e.mood}`)}`}
              </p>
              {e.mistakes && e.mistakes.length > 0 && (
                <div className="row wrap chips">{e.mistakes.map((m) => <span key={m} className="chip warn">{t(`mk.${m}`)}</span>)}</div>
              )}
              {e.lesson && <p className="small">{t('jr.lessonLabel', { text: e.lesson })}</p>}
            </div>
          );
        })}
      </section>
      <BackupCard />
      <Notice tone="info">{t('jr.paperNote')}</Notice>
    </div>
  );
}

function TradeHead({ e }: { e: JournalEntry }) {
  return (
    <div className="trade-head">
      <b className="mono">{e.symbol}</b>
      <span className={`chip bias-${e.side}`}>{t(`bias.${e.side}`)}</span>
      {e.segment && <span className="chip">{t(`seg.short.${e.segment}`)}</span>}
      <span className="small muted">{fmtDateTime(e.openedAt)}</span>
      <div className="small">
        Entry {inr(e.entry)} · Stop Loss {inr(e.stop)} · Target {inr(e.target)} · {t('jr.qtyShort', { n: e.qty })}
      </div>
    </div>
  );
}

function NewTrade({ query, capital, riskPct, defaultMode, ready, onSave, onCancel }: { query: URLSearchParams; capital: number; riskPct: number; defaultMode: 'paper' | 'real'; ready: boolean; onSave: (e: JournalEntry) => void; onCancel: () => void }) {
  const [mode, setMode] = useState<'paper' | 'real'>(defaultMode);
  const [auto, setAuto] = useState(true);
  const n = (k: string) => (query.get(k) != null ? Number(query.get(k)) : NaN);
  const [symbol, setSymbol] = useState(query.get('symbol') ?? '');
  const [side, setSide] = useState<'long' | 'short'>((query.get('side') as 'long' | 'short') ?? 'long');
  const [entry, setEntry] = useState(n('entry'));
  const [stop, setStop] = useState(n('stop'));
  const [target, setTarget] = useState(n('target'));
  const [qty, setQty] = useState(n('qty'));
  const [reason, setReason] = useState('');
  const [segment, setSegment] = useState<TradeSegment>((query.get('seg') as TradeSegment) ?? 'delivery');
  const [checks, setChecks] = useState<boolean[]>([false, false, false, false, false]);
  const [errors, setErrors] = useState<string[]>([]);
  const suggested = Number.isFinite(entry) && Number.isFinite(stop) ? sizeForRisk(capital, riskPct, entry, stop) : 0;
  const riskRs = Number.isFinite(entry) && Number.isFinite(stop) && qty > 0 ? Math.abs(entry - stop) * qty : 0;
  const guard = useGuard(mode, symbol.trim() ? { symbol: symbol.trim().toUpperCase(), riskRs } : undefined);
  const allChecked = checks.every(Boolean);

  const save = () => {
    const e: JournalEntry = {
      id: `j-${Date.now()}`,
      symbol: symbol.trim(),
      side,
      qty,
      entry,
      stop,
      target,
      openedAt: Date.now(),
      setupId: query.get('setup') ?? undefined,
      reason: reason.trim(),
      status: 'open',
      mode,
      autoTrack: mode === 'paper' && auto && segment !== 'intraday',
      segment,
      checklist: allChecked,
    };
    const errs = validateTrade(e);
    setErrors(errs);
    if (!errs.length && allChecked && guard.ok) onSave(e);
  };

  return (
    <section className="card">
      <h2>{t('jr.new')}</h2>
      {query.get('setup') && <Notice tone="info">{t('jr.fromSetup')}</Notice>}
      <Field label={t('pr.mode')}>
        <select value={mode} onChange={(ev) => setMode(ev.target.value as 'paper' | 'real')}>
          <option value="paper">{t('pr.mode.paper')}</option>
          <option value="real">{t('pr.mode.real')}</option>
        </select>
      </Field>
      {mode === 'real' && !ready && <Notice tone="warn">{t('pr.realNotReady')}</Notice>}
      <Field label={t('seg.label')}>
        <select value={segment} onChange={(ev) => setSegment(ev.target.value as TradeSegment)}>
          {SEGMENTS.map((s) => <option key={s} value={s}>{t(`seg.${s}`)}</option>)}
        </select>
      </Field>
      {segment === 'fno' && <p className="small muted">{t('seg.fnoHint')}</p>}
      {side === 'short' && segment === 'delivery' && <Notice tone="warn">{t('seg.shortHint')}</Notice>}
      <div className="form-grid">
        <Field label={t('jr.symbol')}><input value={symbol} onChange={(e) => setSymbol(e.target.value)} className="mono" /></Field>
        <Field label={t('sb.direction')}>
          <select value={side} onChange={(e) => setSide(e.target.value as 'long' | 'short')}>
            <option value="long">{t('bias.long')}</option>
            <option value="short">{t('bias.short')}</option>
          </select>
        </Field>
        <Field label="Entry"><NumInput value={entry} onChange={setEntry} /></Field>
        <Field label="Stop Loss"><NumInput value={stop} onChange={setStop} /></Field>
        <Field label="Target"><NumInput value={target} onChange={setTarget} /></Field>
        <Field label={t('jr.qty')} hint={suggested > 0 ? t('jr.qty.hint', { n: suggested, pct: riskPct }) : undefined}>
          <NumInput value={qty} onChange={setQty} step="1" min={1} />
        </Field>
      </div>
      {mode === 'paper' && segment !== 'intraday' && (
        <label className="check">
          <input type="checkbox" checked={auto} onChange={(ev) => setAuto(ev.target.checked)} />
          <span>{t('pr.auto')}</span>
        </label>
      )}
      <Field label={t('jr.reason')}><textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder={t('jr.reason.ph')} /></Field>
      <fieldset className="checklist">
        <legend>{t('ck.title')}</legend>
        {(['ck.q1', 'ck.q2', 'ck.q3', 'ck.q4', 'ck.q5'] as const).map((k, i) => (
          <label key={k} className="check">
            <input type="checkbox" checked={checks[i]} onChange={(ev) => setChecks(checks.map((c, j) => (j === i ? ev.target.checked : c)))} />
            <span>{t(k)}</span>
          </label>
        ))}
        {!allChecked && <p className="small muted">{t('ck.missing')}</p>}
      </fieldset>
      {!guard.ok && (
        <Notice tone="error">
          {t('guard.blocked')}
          <ul className="guard-list">{guard.checks.filter((c) => !c.ok).map((c) => <li key={c.msg.key}><M m={c.msg} /></li>)}</ul>
        </Notice>
      )}
      {errors.map((k) => <Notice key={k} tone="error">{t(k as MessageKey)}</Notice>)}
      <div className="row">
        <button className="btn ghost" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn primary grow" disabled={!allChecked || !guard.ok} onClick={save}>{t('common.save')}</button>
      </div>
    </section>
  );
}

function CloseForm({ e, onSave, onCancel }: { e: JournalEntry; onSave: (e: JournalEntry) => void; onCancel: () => void }) {
  const [exit, setExit] = useState(NaN);
  const [followed, setFollowed] = useState(true);
  const [mood, setMood] = useState<JournalEntry['mood']>('calm');
  const [lesson, setLesson] = useState('');
  const [mistakes, setMistakes] = useState<Mistake[]>([]);
  const ok = Number.isFinite(exit) && exit > 0;
  return (
    <div className="close-form">
      <Field label={t('jr.exit')}><NumInput value={exit} onChange={setExit} /></Field>
      <label className="check">
        <input type="checkbox" checked={followed} onChange={(ev) => setFollowed(ev.target.checked)} />
        <span>{t('jr.followed.q')}</span>
      </label>
      <Field label={t('jr.mood')}>
        <select value={mood} onChange={(ev) => setMood(ev.target.value as JournalEntry['mood'])}>
          {MOODS.map((m) => <option key={m} value={m}>{t(`jr.mood.${m}`)}</option>)}
        </select>
      </Field>
      <fieldset className="mistakes">
        <legend>{t('mk.title')}</legend>
        <div className="row wrap">
          {MISTAKES.map((m) => {
            const on = mistakes.includes(m);
            return (
              <button key={m} type="button" className={`pill ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => setMistakes(on ? mistakes.filter((x) => x !== m) : [...mistakes, m])}>
                {t(`mk.${m}`)}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Field label={t('jr.lesson')}><textarea rows={2} value={lesson} onChange={(ev) => setLesson(ev.target.value)} placeholder={t('jr.lesson.ph')} /></Field>
      {!ok && <p className="small muted">{t('jr.exit.hint')}</p>}
      <div className="row">
        <button className="btn ghost" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn primary grow" disabled={!ok} onClick={() => onSave({ ...e, status: 'closed', exit, closedAt: Date.now(), followedPlan: followed, mood, lesson: lesson.trim(), exitReason: 'manual', mistakes })}>
          {t('jr.closeSave')}
        </button>
      </div>
    </div>
  );
}
