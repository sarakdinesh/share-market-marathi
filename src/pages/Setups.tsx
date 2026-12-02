import { useState } from 'react';
import { t, type MessageKey } from '../i18n';
import { useStore } from '../store';
import type { Category, RuleId, Status } from '../lib/setups';
import { Notice, PageHeader, StatusBadge } from '../components/ui';
import { M } from '../components/Msg';

export const ruleName = (r: RuleId) => t(`rule.${r}.name` as MessageKey);

const CATS: (Category | 'all')[] = ['all', 'equity', 'futures', 'options'];
const STATUSES: (Status | 'all')[] = ['all', 'matched', 'watch', 'invalidated', 'needsData'];

export function SetupsPage({ query }: { query: URLSearchParams }) {
  const { setups } = useStore();
  const [cat, setCat] = useState<Category | 'all'>((query.get('cat') as Category) || 'all');
  const [st, setSt] = useState<Status | 'all'>('all');
  const list = setups.filter((s) => (cat === 'all' || s.category === cat) && (st === 'all' || s.status === st));

  return (
    <div className="page">
      <PageHeader title={t('setups.title')} sub={t('setups.sub')} />
      <div className="filters" role="group" aria-label={t('setups.filter.cat')}>
        {CATS.map((c) => (
          <button key={c} className={`pill ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
            {t(`cat.${c}`)}
          </button>
        ))}
      </div>
      <div className="filters" role="group" aria-label={t('setups.filter.status')}>
        {STATUSES.map((s) => (
          <button key={s} className={`pill small ${st === s ? 'on' : ''}`} onClick={() => setSt(s)}>
            {s === 'all' ? t('cat.all') : t(`status.${s}`)}
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="muted">{t('setups.empty')}</p>}
      <ul className="setup-list">
        {list.map((s) => (
          <li key={s.id} className={`setup-card st-${s.status}`}>
            <a href={`#/setups/${encodeURIComponent(s.id)}`}>
              <div className="setup-top">
                <div>
                  <b className="mono">{s.symbol}</b>
                  <span className="chip">{t(`cat.${s.category}`)}</span>
                  {s.bias && <span className={`chip bias-${s.bias}`}>{t(`bias.${s.bias}`)}</span>}
                </div>
                <StatusBadge s={s.status} />
              </div>
              <div className="setup-rule">{ruleName(s.rule)}</div>
              <p><M m={s.summary} /></p>
              {s.dataNotes.map((n, k) => (
                <Notice key={k} tone="warn"><M m={n} /></Notice>
              ))}
              {s.confirms.length > 0 && (
                <div className="small muted">
                  {t('setups.confirmCount', { ok: s.confirms.filter((c) => c.ok).length, n: s.confirms.length })}
                </div>
              )}
            </a>
          </li>
        ))}
      </ul>
      <section className="card">
        <h2>{t('setups.rules.title')}</h2>
        {(['pdhBreakout', 'high20Breakout', 'rsiPullback', 'futBuildup', 'optSpread'] as RuleId[]).map((r) => (
          <details key={r} className="rule-info">
            <summary>{ruleName(r)}</summary>
            <p>{t(`rule.${r}.desc` as MessageKey)}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
