import { useState } from 'react';
import { fmtDateTime, fmtNum, inr, pct, t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { Field, Notice, NumInput, PageHeader, Stat } from '../components/ui';
import { type JournalEntry, journalStats, pnl, rMultiple, rewardAmount, riskAmount, sizeForRisk, validateTrade } from '../lib/journal';
import { go } from '../router';

const MOODS: NonNullable<JournalEntry['mood']>[] = ['calm', 'fearful', 'greedy', 'impatient'];

export function JournalPage({ query }: { query: URLSearchParams }) {
  const { journal, saveJournal, settings } = useStore();
  const prefill = query.get('new') === '1';
  const [showForm, setShowForm] = useState(prefill);
  const [closing, setClosing] = useState<string | null>(null);
  const stats = journalStats(journal);
  const open = journal.filter((j) => j.status === 'open');
  const closed = journal.filter((j) => j.status === 'closed').sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0));

  return (
    <div className="page">
      <PageHeader title={t('jr.title')} sub={t('jr.sub')} back="#/more" />
      <div className="stats">
        <Stat label={t('jr.stat.net')} value={inr(stats.net)} tone={stats.net >= 0 ? 'gain' : 'loss'} />
        <Stat label={t('jr.stat.closed')} value={String(stats.closed)} />
        <Stat label={t('bt.winRate')} value={pct(stats.winRate, 1)} />
        <Stat label={t('bt.avgR')} value={`${fmtNum(stats.avgR, 2)}R`} />
        <Stat label={t('jr.stat.plan')} value={pct(stats.planRate, 0)} />
      </div>
      {!showForm && <button className="btn primary" onClick={() => setShowForm(true)}>{t('jr.add')}</button>}
      {showForm && (
        <NewTrade
          query={prefill ? query : new URLSearchParams()}
          capital={settings.costs.capital}
          riskPct={settings.costs.riskPct}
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
                {t(e.followedPlan ? 'jr.followed.yes' : 'jr.followed.no')}
                {e.mood && ` · ${t(`jr.mood.${e.mood}`)}`}
              </p>
              {e.lesson && <p className="small">{t('jr.lessonLabel', { text: e.lesson })}</p>}
            </div>
          );
        })}
      </section>
      <Notice tone="info">{t('jr.paperNote')}</Notice>
    </div>
  );
}

function TradeHead({ e }: { e: JournalEntry }) {
  return (
    <div className="trade-head">
      <b className="mono">{e.symbol}</b>
      <span className={`chip bias-${e.side}`}>{t(`bias.${e.side}`)}</span>
      <span className="small muted">{fmtDateTime(e.openedAt)}</span>
      <div className="small">
        Entry {inr(e.entry)} · Stop Loss {inr(e.stop)} · Target {inr(e.target)} · {t('jr.qtyShort', { n: e.qty })}
      </div>
    </div>
  );
}

function NewTrade({ query, capital, riskPct, onSave, onCancel }: { query: URLSearchParams; capital: number; riskPct: number; onSave: (e: JournalEntry) => void; onCancel: () => void }) {
  const n = (k: string) => (query.get(k) != null ? Number(query.get(k)) : NaN);
  const [symbol, setSymbol] = useState(query.get('symbol') ?? '');
  const [side, setSide] = useState<'long' | 'short'>((query.get('side') as 'long' | 'short') ?? 'long');
  const [entry, setEntry] = useState(n('entry'));
  const [stop, setStop] = useState(n('stop'));
  const [target, setTarget] = useState(n('target'));
  const [qty, setQty] = useState(n('qty'));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const suggested = Number.isFinite(entry) && Number.isFinite(stop) ? sizeForRisk(capital, riskPct, entry, stop) : 0;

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
    };
    const errs = validateTrade(e);
    setErrors(errs);
    if (!errs.length) onSave(e);
  };

  return (
    <section className="card">
      <h2>{t('jr.new')}</h2>
      {query.get('setup') && <Notice tone="info">{t('jr.fromSetup')}</Notice>}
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
      <Field label={t('jr.reason')}><textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} placeholder={t('jr.reason.ph')} /></Field>
      {errors.map((k) => <Notice key={k} tone="error">{t(k as MessageKey)}</Notice>)}
      <div className="row">
        <button className="btn ghost" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn primary grow" onClick={save}>{t('common.save')}</button>
      </div>
    </section>
  );
}

function CloseForm({ e, onSave, onCancel }: { e: JournalEntry; onSave: (e: JournalEntry) => void; onCancel: () => void }) {
  const [exit, setExit] = useState(NaN);
  const [followed, setFollowed] = useState(true);
  const [mood, setMood] = useState<JournalEntry['mood']>('calm');
  const [lesson, setLesson] = useState('');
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
      <Field label={t('jr.lesson')}><textarea rows={2} value={lesson} onChange={(ev) => setLesson(ev.target.value)} placeholder={t('jr.lesson.ph')} /></Field>
      {!ok && <p className="small muted">{t('jr.exit.hint')}</p>}
      <div className="row">
        <button className="btn ghost" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn primary grow" disabled={!ok} onClick={() => onSave({ ...e, status: 'closed', exit, closedAt: Date.now(), followedPlan: followed, mood, lesson: lesson.trim() })}>
          {t('jr.closeSave')}
        </button>
      </div>
    </div>
  );
}
