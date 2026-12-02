import { t } from '../i18n';
import { useStore } from '../store';
import { riskGuard, type Candidate, type GuardStatus } from '../lib/riskGuard';
import { isReal } from '../lib/readiness';
import { M } from './Msg';

export function useGuard(mode: 'paper' | 'real', candidate?: Candidate): GuardStatus {
  const { journal, settings, now, sectors } = useStore();
  const mine = journal.filter((j) => (mode === 'real') === isReal(j));
  return riskGuard(mine, settings.costs.capital, now, settings.guard, candidate, sectors);
}

/** धोका-रक्षक: green when every limit is fine, otherwise the limits that are crossed. */
export function GuardCard({ mode = 'paper', compact }: { mode?: 'paper' | 'real'; compact?: boolean }) {
  const g = useGuard(mode);
  const bad = g.checks.filter((c) => !c.ok);
  return (
    <section className={`card guard ${g.ok ? 'guard-ok' : 'guard-stop'}`}>
      <div className="card-head">
        <h2>{t('guard.title')}</h2>
        <a href="#/settings" className="link small">{t('guard.settings')}</a>
      </div>
      <p><b>{t(g.ok ? 'guard.ok' : 'guard.stop')}</b></p>
      <ul className="guard-list">
        {(compact ? (g.ok ? g.checks.slice(0, 3) : bad) : g.checks).map((c) => (
          <li key={c.msg.key} className={c.ok ? 'ok' : 'bad'}>
            <span aria-hidden="true">{c.ok ? '✓' : '✕'}</span> <M m={c.msg} />
          </li>
        ))}
      </ul>
    </section>
  );
}
