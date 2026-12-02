import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { EquityCurve } from '../components/EquityCurve';
import { MIN_TRADES, PROOF_RULES } from '../lib/proof';
import { ruleName } from './Setups';

/** "हा Setup खरंच चालतो का?": each daily rule tested on last year's real prices, after costs. */
export function ProofPage() {
  const { proofs } = useStore();
  const any = PROOF_RULES.some((r) => (proofs[r]?.symbols ?? 0) > 0);
  return (
    <div className="page">
      <PageHeader title={t('nav.proof')} sub={t('proof.sub')} back="#/" />
      {!any && <Notice tone="warn">{t('proof.none')}</Notice>}
      {any &&
        PROOF_RULES.map((r) => {
          const p = proofs[r]!;
          return (
            <section key={r} className={`card proof proof-${p.verdict}`}>
              <h2>{ruleName(r)}</h2>
              <p className={`verdict ${p.verdict}`}><b>{t(`proof.verdict.${p.verdict}`)}</b></p>
              <p className="small">{t(`proof.verdict.${p.verdict}.body`, { min: MIN_TRADES })}</p>
              <p>{t('proof.summary', { from: p.fromTs, to: p.toTs, symbols: p.symbols, trades: p.trades, win: p.winRate, r: p.avgR, net: p.net })}</p>
              <h3>{t('proof.curve')}</h3>
              <EquityCurve points={p.curve.map((c) => ({ value: c.r }))} unit="R" label={t('proof.curve.aria')} />
              {p.bySymbol.length > 0 && (
                <>
                  <h3>{t('proof.best')}</h3>
                  <ul className="mini-list">
                    {p.bySymbol.slice(0, 5).map((s) => (
                      <li key={s.symbol} className="small">{t('proof.symbolLine', { symbol: s.symbol, n: s.trades, r: s.avgR })}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          );
        })}
      <Notice tone="info">{t('proof.how')}</Notice>
      <p className="small muted">{t('proof.honest')}</p>
    </div>
  );
}
