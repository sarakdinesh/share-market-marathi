import { t, type MessageKey } from '../i18n';
import { PageHeader } from '../components/ui';
import { Icon } from '../components/Icon';

const ITEMS: { href: string; icon: string; title: MessageKey; desc: MessageKey }[] = [
  { href: '#/import', icon: 'upload', title: 'nav.import', desc: 'more.import' },
  { href: '#/strategy', icon: 'build', title: 'nav.strategy', desc: 'more.strategy' },
  { href: '#/backtest', icon: 'flask', title: 'nav.backtest', desc: 'more.backtest' },
  { href: '#/journal', icon: 'journal', title: 'nav.journal', desc: 'more.journal' },
  { href: '#/options', icon: 'curve', title: 'nav.optionsLab', desc: 'more.options' },
  { href: '#/patterns', icon: 'logo', title: 'nav.patterns', desc: 'more.patterns' },
  { href: '#/glossary', icon: 'search', title: 'nav.glossary', desc: 'more.glossary' },
  { href: '#/settings', icon: 'gear', title: 'nav.settings', desc: 'more.settings' },
];

export function MorePage() {
  return (
    <div className="page">
      <PageHeader title={t('nav.more')} />
      <ul className="menu">
        {ITEMS.map((i) => (
          <li key={i.href}>
            <a href={i.href}>
              <Icon name={i.icon} />
              <div className="grow">
                <b>{t(i.title)}</b>
                <div className="small muted">{t(i.desc)}</div>
              </div>
              <Icon name="arrow" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
