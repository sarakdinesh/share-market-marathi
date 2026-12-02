import { t } from '../i18n';
import { useStore } from '../store';
import { Notice, PageHeader } from '../components/ui';
import { VariantRules } from '../components/VariantRules';
import type { LabResult, Side } from '../lib/lab';

function SideCard({ side, r }: { side: Side; r: LabResult }) {
  const b = r.baseline;
  return (
    <section className={`card proof ${r.best ? 'proof-works' : 'proof-weak'}`}>
      <h2>{t(`lab.side.${side}`)}</h2>
      {b && <p className="small">{t('lab.baseline', { n: b.all.n, win: b.all.winRate, r: b.all.avgR })}</p>}
      {!r.best ? (
        <p className="verdict weak"><b>{t('lab.none')}</b></p>
      ) : (
        <>
          <h3>{t('lab.best')}</h3>
          <VariantRules v={r.best.v} />
          <p className="verdict works"><b>{t('lab.best.line', { n: r.best.all.n, win: r.best.all.winRate, r: r.best.all.avgR })}</b></p>
          <p className="small muted">{t('lab.halves', { n1: r.best.h1.n, r1: r.best.h1.avgR, n2: r.best.h2.n, r2: r.best.h2.avgR })}</p>
          {r.robust.length > 1 && (
            <details>
              <summary>{t('lab.others', { n: r.robust.length - 1 })}</summary>
              {r.robust.slice(1).map((x) => (
                <div key={x.v.id} className="lab-alt">
                  <VariantRules v={x.v} />
                  <p className="small muted">{t('lab.halves', { n1: x.h1.n, r1: x.h1.avgR, n2: x.h2.n, r2: x.h2.avgR })}</p>
                </div>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}

/** Setup प्रयोगशाळा: which version of the daily rule held up in both halves of the year. */
export function LabPage() {
  const { lab } = useStore();
  return (
    <div className="page">
      <PageHeader title={t('nav.lab')} sub={t('lab.sub')} back="#/" />
      {!lab && <Notice tone="info">{t('lab.running')}</Notice>}
      {lab && !lab.long.symbols && <Notice tone="warn">{t('lab.none.data')}</Notice>}
      {lab && lab.long.symbols > 0 && (
        <>
          <p className="small">{t('lab.scope', { symbols: lab.long.symbols, from: lab.long.fromTs, to: lab.long.toTs, tested: lab.long.tested + lab.short.tested, split: lab.long.splitTs })}</p>
          <SideCard side="long" r={lab.long} />
          <SideCard side="short" r={lab.short} />
          <Notice tone="warn">{t('lab.honest')}</Notice>
        </>
      )}
    </div>
  );
}
