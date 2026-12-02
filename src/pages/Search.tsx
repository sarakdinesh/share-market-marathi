import { useMemo, useState } from 'react';
import { t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { CandleChart } from '../components/CandleChart';
import { M } from '../components/Msg';
import { analyze, matchSymbols, searchable, type Analysis } from '../lib/analyze';
import { PATTERNS } from '../lib/patterns';
import { candleStepsMr } from '../content/mr/candleSchool';
import { loadLocal, saveLocal } from '../lib/storage';
import { riskGuard } from '../lib/riskGuard';
import type { JournalEntry } from '../lib/journal';

const open = (s: string) => {
  location.hash = `#/search?s=${encodeURIComponent(s)}`;
};

function Report({ a }: { a: Analysis }) {
  const { journal, saveJournal, settings, now, sectors } = useStore();
  const shown = a.bars.slice(-63);
  const lines = [
    ...(a.support != null ? [{ price: a.support, label: 'Support', tone: 'stop' as const }] : []),
    ...(a.resistance != null ? [{ price: a.resistance, label: 'Resistance', tone: 'target' as const }] : []),
  ];
  const rsiMeaning: MessageKey = a.rsi == null ? 'an.rsi.mid' : a.rsi > 70 ? 'an.rsi.hot' : a.rsi < 30 ? 'an.rsi.cold' : 'an.rsi.mid';
  const paper = journal.filter((j) => j.mode !== 'real');
  const guard = a.plan ? riskGuard(paper, settings.costs.capital, now, settings.guard, { symbol: a.symbol, riskRs: a.plan.risk }, sectors) : null;
  const practice = () => {
    if (!a.plan) return;
    const e: JournalEntry = {
      id: `j-${Date.now()}`,
      symbol: a.symbol,
      side: a.call === 'short' ? 'short' : 'long',
      qty: a.plan.qty,
      entry: a.plan.trigger,
      stop: a.plan.stop,
      target: a.plan.target,
      openedAt: Date.now(),
      reason: t('nav.search'),
      status: 'open',
      mode: 'paper',
      segment: 'intraday',
    };
    saveJournal([e, ...journal]);
    location.hash = '#/journal';
  };

  return (
    <>
      <section className="card">
        <div className="card-head">
          <h2 className="mono">{a.symbol}</h2>
          <span className={`chip ${a.trend === 'up' ? 'ok' : a.trend === 'down' ? 'warn' : ''}`}>{t(`an.trend.${a.trend}`)}</span>
        </div>
        <p className="big">{t('an.price', { close: a.close, change: a.changePct })}</p>
        <p className="small muted">{t('an.asOf', { date: a.asOf })}</p>
      </section>

      <section className={`card call call-${a.call}`}>
        <h2>{t('an.call.title')}</h2>
        <p className="verdict"><b>{t(`an.call.${a.call}`)}</b></p>
        <ul className="read">{a.reasons.map((r, k) => <li key={k}><M m={r} /></li>)}</ul>
        {a.plan && (
          <>
            <h3>{t('an.plan.title')}</h3>
            <p><b>{t(a.call === 'buy' ? 'an.plan.buy' : 'an.plan.short', { trigger: a.plan.trigger })}</b></p>
            <p className="pick-levels">{t('an.plan.levels', { stop: a.plan.stop, target: a.plan.target })}</p>
            <p className="small">{t('an.plan.size', { qty: a.plan.qty, risk: a.plan.risk })}</p>
            <p className="small muted">{t('an.plan.rules')}</p>
            {guard && !guard.ok && <p className="small loss">{t('guard.blocked')}</p>}
            <button className="btn primary block" disabled={!guard?.ok || a.plan.qty < 1} onClick={practice}>{t('an.practice')}</button>
          </>
        )}
      </section>

      <section className="card">
        <h2>{t('an.swing.title')}</h2>
        <p><M m={a.swing} /></p>
      </section>

      <section className="card">
        <h2>{t('an.chart')}</h2>
        <CandleChart bars={shown} intraday={false} height={260} lines={lines} smaPeriod={20} />
      </section>

      <section className="card">
        <h2>{t('an.sec.trend')}</h2>
        <ul className="read">
          {a.sma20 != null && a.sma50 != null && <li>{t('an.sma', { s20: a.sma20, s50: a.sma50 })}</li>}
          {a.sma200 != null && <li>{t('an.sma200', { s200: a.sma200, side: a.close > a.sma200 ? 'an.above' : 'an.below' })}</li>}
          {a.marketUp != null && <li>{t(a.marketUp ? 'an.market.up' : 'an.market.down')}</li>}
        </ul>
        <h3>{t('an.sec.levels')}</h3>
        <ul className="read">
          <li>{a.resistance != null ? t('an.resistance', { p: a.resistance }) : t('an.noResistance')}</li>
          <li>{a.support != null ? t('an.support', { p: a.support }) : t('an.noSupport')}</li>
          <li>{t('an.prevHL', { h: a.prevHigh, l: a.prevLow })}</li>
          <li>{t('an.year', { h: a.yearHigh, l: a.yearLow, pct: a.fromHighPct })}</li>
        </ul>
      </section>

      <section className="card">
        <h2>{t('an.sec.strength')}</h2>
        <ul className="read">
          <li>{a.rs != null ? t('an.rs', { rs: Math.abs(a.rs), dir: a.rs >= 0 ? 'rs.stronger' : 'rs.weaker' }) : t('an.rs.none')}</li>
          {a.rsi != null && <li>{t('an.rsi', { v: a.rsi, meaning: rsiMeaning })}</li>}
        </ul>
        <h3>{t('an.sec.move')}</h3>
        <ul className="read">
          <li>{t('an.atr', { atr: a.atr, pct: a.atrPct })}</li>
          <li>{t('an.gapAvg', { pct: a.gapPct })}</li>
          {a.turnoverCr != null && <li>{t('an.turnover', { cr: a.turnoverCr })}</li>}
          {a.volRatio != null && <li>{t('an.volRatio', { x: a.volRatio })}</li>}
          {a.fit && <li>{t('an.fit', { fit: `intra.fit.${a.fit}` })}</li>}
        </ul>
      </section>

      <section className="card">
        <h2>{t('an.sec.patterns')}</h2>
        {a.patterns.length === 0 ? (
          <p className="muted small">{t('an.noPattern')}</p>
        ) : (
          <ul className="read">
            {a.patterns.map((p) => {
              const step = candleStepsMr.findIndex((c) => c.id === p.id) + 1;
              return (
                <li key={`${p.id}-${p.end}`}>
                  <b>{PATTERNS[p.id].term}</b> · <span className={`bias-${p.bias}`}>{t(`pat.bias.${p.bias}`)}</span> ·{' '}
                  <a href={`#/candles?step=${step}`}>{t('an.pattern.learn')}</a>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <Notice tone="warn">{t('an.honest')}</Notice>
    </>
  );
}

/** शेअर शोधा: type a symbol, get the full study of that share. */
export function SearchPage({ symbol }: { symbol?: string }) {
  const { data, settings, lab } = useStore();
  const all = useMemo(() => searchable(data), [data]);
  const [q, setQ] = useState(symbol ?? '');
  const [recent, setRecent] = useState<string[]>(() => loadLocal('smm.recentSearch', []));
  const sym = symbol?.toUpperCase();
  const a = useMemo(
    () => (sym ? analyze(data, sym, { capital: settings.costs.capital, riskPct: settings.costs.riskPct, tested: lab?.long.best?.v ?? null }) : null),
    [data, sym, settings.costs, lab],
  );
  const matches = matchSymbols(all, q);
  const go = (s: string) => {
    const next = [s, ...recent.filter((x) => x !== s)].slice(0, 6);
    setRecent(next);
    saveLocal('smm.recentSearch', next);
    setQ(s);
    open(s);
  };

  return (
    <div className="page">
      <PageHeader title={t('nav.search')} sub={t('an.sub')} />
      <form
        className="card search-box"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const exact = all.find((x) => x === q.trim().toUpperCase());
          go(exact ?? matches[0] ?? q.trim().toUpperCase());
        }}
      >
        <label className="sr-label" htmlFor="share-q">{t('an.label')}</label>
        <input
          id="share-q"
          type="search"
          inputMode="search"
          autoCapitalize="characters"
          autoComplete="off"
          placeholder={t('an.placeholder')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="mono"
        />
        {q && !all.includes(q.trim().toUpperCase()) && matches.length > 0 && (
          <ul className="suggest">
            {matches.map((m) => (
              <li key={m}><button type="button" onClick={() => go(m)}>{m}</button></li>
            ))}
          </ul>
        )}
        <p className="small muted">{t('an.scope', { n: all.length })}</p>
        {recent.length > 0 && !sym && (
          <div className="row wrap chips">
            <span className="small muted">{t('an.recent')}:</span>
            {recent.map((r) => <button key={r} type="button" className="pill" onClick={() => go(r)}>{r}</button>)}
          </div>
        )}
      </form>
      {sym && !a && <Notice tone="warn">{t('an.notFound', { q: sym })}</Notice>}
      {a && <Report a={a} />}
    </div>
  );
}
