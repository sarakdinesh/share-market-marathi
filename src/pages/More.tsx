import { t, type MessageKey } from '../i18n';
import { Notice, PageHeader } from '../components/ui';
import { Icon } from '../components/Icon';

type Item = { href: string; icon: string; title: MessageKey; desc: MessageKey };
const TOOLS: Item[] = [
  { href: '#/lab', icon: 'flask', title: 'nav.lab', desc: 'more.lab' },
  { href: '#/setups', icon: 'radar', title: 'nav.allSetups', desc: 'more.setups' },
  { href: '#/size', icon: 'build', title: 'nav.size', desc: 'more.size' },
  { href: '#/import', icon: 'upload', title: 'nav.import', desc: 'more.import' },
  { href: '#/backtest', icon: 'flask', title: 'nav.backtest', desc: 'more.backtest' },
  { href: '#/strategy', icon: 'build', title: 'nav.strategy', desc: 'more.strategy' },
  { href: '#/settings', icon: 'gear', title: 'nav.settings', desc: 'more.settings' },
];
const GUIDES: Item[] = [
  { href: '#/course', icon: 'book', title: 'nav.course', desc: 'more.course' },
  { href: '#/search', icon: 'search', title: 'nav.search', desc: 'more.search' },
  { href: '#/candles', icon: 'logo', title: 'nav.candles', desc: 'more.candles' },
  { href: '#/intraday', icon: 'radar', title: 'nav.intraday', desc: 'more.intraday' },
  { href: '#/fno', icon: 'curve', title: 'nav.fno', desc: 'more.fno' },
  { href: '#/quiz', icon: 'logo', title: 'nav.quiz', desc: 'more.quiz' },
  { href: '#/invest', icon: 'curve', title: 'nav.invest', desc: 'more.invest' },
];
const ADVANCED: Item[] = [{ href: '#/options', icon: 'curve', title: 'nav.optionsLab', desc: 'more.options' }];

function Menu({ items }: { items: Item[] }) {
  return (
    <ul className="menu">
      {items.map((i) => (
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
  );
}

export function MorePage() {
  return (
    <div className="page">
      <PageHeader title={t('nav.more')} />
      <h2 className="group-title">{t('more.group.guides')}</h2>
      <Menu items={GUIDES} />
      <h2 className="group-title">{t('more.group.tools')}</h2>
      <Menu items={TOOLS} />
      <h2 className="group-title">{t('more.group.advanced')}</h2>
      <Notice tone="warn">{t('more.advancedNote')}</Notice>
      <Menu items={ADVANCED} />
    </div>
  );
}
