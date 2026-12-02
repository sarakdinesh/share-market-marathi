import { fmtDate, t, weekday } from '../i18n';
import { useStore } from '../store';
import { Notice } from '../components/ui';
import { M } from '../components/Msg';
import { datasetFreshness } from '../lib/freshness';
import { isPublishedSource } from '../lib/bhavcopy';
import { marketMood, todayPicks, watchList, type Pick } from '../lib/today';
import { PublishedCard } from '../components/PublishedCard';
import { PathCard } from '../components/PathCard';
import { InstallCard } from '../components/InstallCard';
import type { JournalEntry } from '../lib/journal';
import { ruleName } from './Setups';
import { marketAbove, testedIdeas, type TestedIdea } from '../lib/tested';
import { riskGuard } from '../lib/riskGuard';
import { GuardCard } from '../components/GuardCard';
import { VariantRules } from '../components/VariantRules';

/** "आज": market mood, sized trade ideas from today's setups, and the learning path. */
export function Home() {
  const { setups, data, now, settings, journal, saveJournal, published, autoClosed, proofs, strength, lab, sectors } = useStore();
  const { capital, riskPct } = settings.costs;
  const mood = marketMood(data);
  const rsMap = new Map(strength.map((x) => [x.symbol, x.rs]));
  const above = marketAbove(data);
  const allPicks = todayPicks(setups, settings.costs, 5, { proofs, rs: rsMap });
  // NIFTY below its 20-day average: no new buy ideas (the Lab found buying only worked with the market rising)
  const best = lab?.long.best?.v;
  const ideas = best && above !== false ? testedIdeas(data, best, settings.costs) : [];
  const inTested = new Set(ideas.map((x) => x.symbol));
  const shown = above === false ? allPicks.filter((p) => p.setup.bias !== 'long') : allPicks;
  const hiddenLong = allPicks.length - shown.length;
  // a share already in the tested list is not repeated below
  const picks = shown.filter((p) => !inTested.has(p.setup.symbol));
  const paper = journal.filter((j) => j.mode !== 'real');
  const strongest = strength.slice(0, 5);
  const watch = watchList(setups);
  const stale = data.datasets.filter((d) => !isPublishedSource(d.source)).map((d) => datasetFreshness(d, now)).filter((f) => f.stale);
  const noData = data.datasets.length === 0 && published.status !== 'loading';
  const practicing = new Set(journal.filter((j) => j.status === 'open' && j.setupId).map((j) => j.setupId));

  const ideaId = (x: TestedIdea) => `lab:${x.symbol}:${x.asOf}`;
  const practiceIdea = (x: TestedIdea) => {
    const e: JournalEntry = {
      id: `j-${Date.now()}`,
      symbol: x.symbol,
      side: x.side,
      qty: x.qty,
      entry: x.entry,
      stop: x.stop,
      target: x.target,
      openedAt: x.asOf,
      setupId: ideaId(x),
      reason: t('nav.lab'),
      status: 'open',
      mode: 'paper',
      autoTrack: true,
      segment: 'delivery',
    };
    saveJournal([e, ...journal]);
  };

  const practice = (p: Pick) => {
    const e: JournalEntry = {
      id: `j-${Date.now()}`,
      symbol: p.setup.symbol,
      side: p.setup.bias === 'short' ? 'short' : 'long',
      qty: p.qty,
      entry: p.entry,
      stop: p.stop,
      target: p.target,
      openedAt: p.setup.asOf ?? Date.now(),
      setupId: p.setup.id,
      reason: ruleName(p.setup.rule),
      status: 'open',
      mode: 'paper',
      autoTrack: true,
    };
    saveJournal([e, ...journal]);
  };

  return (
    <div className="page">
      <section className="hero">
        <p className="muted small">{t('home.today', { day: weekday(now), date: fmtDate(now) })}</p>
        <h1>{t('today.title')}</h1>
        <p className="small">
          {t('today.capital', { capital, pct: riskPct, risk: (capital * riskPct) / 100 })} · <a href="#/settings">{t('today.capital.edit')}</a>
        </p>
      </section>

      {noData && (
        <Notice tone="warn">
          {t('home.noData')} <a href="#/import">{t('home.noData.link')}</a>
        </Notice>
      )}
      {stale.length > 0 && <Notice tone="warn"><M m={stale[0].msg!} /></Notice>}
      {autoClosed > 0 && <Notice tone="ok">{t('today.autoClosed', { n: autoClosed })} <a href="#/journal">{t('nav.practice')}</a></Notice>}

      <section className={`card mood mood-${mood.mood}`}>
        <h2>{t('today.mood.title')}</h2>
        <p><M m={mood.msg} /></p>
      </section>

      <section className="card tested">
        <div className="card-head">
          <h2>{t('tested.title')}</h2>
          <a href="#/lab" className="link">{t('tested.lab')}</a>
        </div>
        {!lab && <p className="muted small">{t('lab.running')}</p>}
        {lab && above === false && <Notice tone="warn">{t('tested.marketDown')}</Notice>}
        {lab && above === false && !lab.short.best && <p className="small">{t('tested.noShort')}</p>}
        {lab && !best && <p className="small">{t('tested.noRule')}</p>}
        {lab && best && above !== false && ideas.length === 0 && <p className="muted small">{t('tested.none')}</p>}
        {ideas.map((x) => {
          const g = riskGuard(paper, settings.costs.capital, now, settings.guard, { symbol: x.symbol, riskRs: x.riskRs }, sectors);
          const added = practicing.has(ideaId(x));
          return (
            <article key={x.symbol} className="pick">
              <div className="pick-head">
                <b className="mono">{x.symbol}</b>
                <span className={`chip bias-${x.side}`}>{t(`bias.${x.side}`)}</span>
              </div>
              <p className="pick-levels">{t('tested.levels', { entry: x.entry, stop: x.stop, target: x.target })}</p>
              <p className="small"><b>{t('tested.size', { qty: x.qty, need: x.capitalNeeded, risk: x.riskRs })}</b></p>
              {!added && !g.ok && <p className="small loss">{t('guard.blocked')}</p>}
              <div className="row">
                {added ? (
                  <span className="btn ghost done grow" aria-disabled="true">{t('tested.added')}</span>
                ) : (
                  <button className="btn primary grow" disabled={!g.ok} onClick={() => practiceIdea(x)}>{t('tested.practice')}</button>
                )}
              </div>
            </article>
          );
        })}
        {best && (
          <details className="small">
            <summary>{t('tested.rule')}</summary>
            <VariantRules v={best} />
          </details>
        )}
      </section>

      <GuardCard compact />

      <section className="card">
        <div className="card-head">
          <h2>{t('today.picks.otherTitle', { n: picks.length })}</h2>
          <a href="#/setups" className="link">{t('nav.allSetups')}</a>
        </div>
        <Notice tone="info">{t('today.honest', { pct: riskPct })}</Notice>
        <p className="small muted">{t('today.picks.otherNote')}</p>
        {hiddenLong > 0 && <Notice tone="warn">{t('today.picks.hiddenLong', { n: hiddenLong })}</Notice>}
        {picks.length === 0 && <p className="muted">{t('today.picks.none')}</p>}
        {picks.map((p) => (
          <article key={p.setup.id} className="pick">
            <div className="pick-head">
              <b className="mono">{p.setup.symbol}</b>
              <span className="small muted">{ruleName(p.setup.rule)}</span>
              {p.confirmsTotal > 0 && <span className={`chip ${p.confirmsOk === p.confirmsTotal ? 'ok' : ''}`}>{t('today.pick.confirms', { ok: p.confirmsOk, total: p.confirmsTotal })}</span>}
            </div>
            <div className="row wrap chips">
              {p.proof && p.proof.trades > 0 && (
                <a href="#/proof" className={`chip ${p.proof.verdict === 'weak' ? 'warn' : p.proof.verdict === 'works' ? 'ok' : ''}`}>
                  {p.proof.verdict === 'weak' ? t('proof.chip.weak') : t('proof.chip', { r: p.proof.avgR, n: p.proof.trades })}
                </a>
              )}
              {p.rs != null && (
                <span className={`chip ${p.rs >= 0 ? 'ok' : ''}`}>{t('rs.chip', { rs: Math.abs(p.rs), dir: t(p.rs >= 0 ? 'rs.stronger' : 'rs.weaker') })}</span>
              )}
            </div>
            <p className="pick-levels">{t('today.pick.levels', { entry: p.entry, stop: p.stop, target: p.target })}</p>
            <p className="small"><b>{t('today.pick.size', { qty: p.qty, need: p.capitalNeeded })}</b></p>
            <p className="small">{t('today.pick.risk', { risk: p.riskRs, reward: p.rewardRs, rr: p.rr })}</p>
            {p.cappedByCapital && <p className="small muted">{t('today.pick.capped')}</p>}
            <div className="row">
              <a className="btn ghost" href={`#/setups/${encodeURIComponent(p.setup.id)}`}>{t('today.pick.details')}</a>
              {practicing.has(p.setup.id) ? (
                <span className="btn ghost done grow" aria-disabled="true">{t('today.pick.practicing')}</span>
              ) : (
                <button className="btn primary grow" onClick={() => practice(p)}>{t('today.pick.practice')}</button>
              )}
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <h2>{t('today.watch.title')}</h2>
        {watch.length === 0 && <p className="muted small">{t('today.watch.none')}</p>}
        <ul className="mini-list">
          {watch.map((s) => (
            <li key={s.id}>
              <a href={`#/setups/${encodeURIComponent(s.id)}`}>
                <div className="grow">
                  <b className="mono">{s.symbol}</b> <span className="muted small">{ruleName(s.rule)}</span>
                  <div className="small"><M m={s.summary} /></div>
                </div>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {strongest.length > 0 && (
        <section className="card">
          <h2>{t('rs.title')}</h2>
          <ul className="mini-list">
            {strongest.map((x) => (
              <li key={x.symbol} className="rs-row">
                <b className="mono">{x.symbol}</b>
                <span className="small">{t('rs.line', { ret: x.ret, rs: x.rs })}</span>
              </li>
            ))}
          </ul>
          <p className="small muted">{t('rs.why')}</p>
        </section>
      )}

      <a className="card accent-card drill-cta" href="#/lab">
        <b>{t('nav.lab')}</b>
        <span className="small">{t('more.lab')}</span>
      </a>
      <a className="card accent-card drill-cta" href="#/proof">
        <b>{t('nav.proof')}</b>
        <span className="small">{t('proof.sub')}</span>
      </a>

      <PathCard />
      <InstallCard />
      <PublishedCard />
      <p className="disclaimer-line">{t('common.disclaimerShort')}</p>
    </div>
  );
}
