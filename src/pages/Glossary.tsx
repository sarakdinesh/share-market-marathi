import { useState } from 'react';
import { t } from '../i18n';
import { glossary } from '../content';
import { PageHeader } from '../components/ui';

export function GlossaryPage({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const n = q.trim().toLowerCase();
  const list = glossary()
    .filter((g) => !n || [g.term, g.mr, g.explain, ...(g.aliases ?? [])].some((s) => s.toLowerCase().includes(n)))
    .sort((a, b) => {
      // exact term matches first
      const ea = a.term.toLowerCase() === n || a.aliases?.some((x) => x.toLowerCase() === n) ? 0 : 1;
      const eb = b.term.toLowerCase() === n || b.aliases?.some((x) => x.toLowerCase() === n) ? 0 : 1;
      return ea - eb || a.term.localeCompare(b.term);
    });
  return (
    <div className="page">
      <PageHeader title={t('nav.glossary')} sub={t('glossary.sub', { n: glossary().length })} back="#/learn" />
      <input
        type="search"
        className="search"
        placeholder={t('glossary.search')}
        aria-label={t('glossary.search')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {list.length === 0 && <p className="muted">{t('glossary.none', { q })}</p>}
      <dl className="glossary">
        {list.map((g) => (
          <div key={g.term} className="g-item">
            <dt>
              <b>{g.term}</b>
              {g.aliases && <span className="muted small"> ({g.aliases.join(', ')})</span>}
              <div className="muted small">{g.mr}</div>
            </dt>
            <dd>
              <p>{g.explain}</p>
              <p className="example small"><b>{t('glossary.example')}:</b> {g.example}</p>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
