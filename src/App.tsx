import { useEffect } from 'react';
import { useStore } from './store';
import { useRoute } from './router';
import { t, type MessageKey } from './i18n';
import { Onboarding } from './pages/Onboarding';
import { Home } from './pages/Home';
import { ImportPage } from './pages/Import';
import { SetupsPage } from './pages/Setups';
import { SetupDetail } from './pages/SetupDetail';
import { LearnPage } from './pages/Learn';
import { LessonPage } from './pages/Lesson';
import { GlossaryPage } from './pages/Glossary';
import { StrategyPage } from './pages/Strategy';
import { BacktestPage } from './pages/Backtest';
import { JournalPage } from './pages/Journal';
import { OptionsLab } from './pages/OptionsLab';
import { MorePage } from './pages/More';
import { SettingsPage } from './pages/Settings';
import { PatternsPage } from './pages/Patterns';
import { PositionSizePage } from './pages/PositionSize';
import { DrillPage } from './pages/Drill';
import { ProofPage } from './pages/Proof';
import { CandleSchoolPage } from './pages/CandleSchool';
import { IntradayPage } from './pages/IntradayPicks';
import { FnoStartPage } from './pages/FnoStart';
import { LabPage } from './pages/Lab';
import { SearchPage } from './pages/Search';
import { CoursePage } from './pages/Course';
import { QuizPage } from './pages/Quiz';
import { InvestPage } from './pages/Invest';
import { Icon } from './components/Icon';

const TABS: { path: string; key: MessageKey; icon: string; match: string[] }[] = [
  { path: '/', key: 'nav.today', icon: 'home', match: ['', 'setups', 'proof', 'lab'] },
  { path: '/journal', key: 'nav.practice', icon: 'journal', match: ['journal'] },
  { path: '/learn', key: 'nav.learn', icon: 'book', match: ['learn', 'glossary', 'patterns', 'drill', 'candles', 'course', 'quiz', 'invest'] },
  { path: '/more', key: 'nav.more', icon: 'grid', match: ['more', 'import', 'strategy', 'backtest', 'settings', 'options', 'size', 'intraday', 'fno'] },
];

export function App() {
  const { settings, ready } = useStore();
  const route = useRoute();
  const top = route.parts[0] ?? '';

  useEffect(() => {
    document.title = t('app.name');
  }, []);

  if (!ready) return <div className="loading">{t('common.loading')}</div>;
  if (!settings.onboarded) return <Onboarding />;

  let page: JSX.Element;
  switch (top) {
    case '':
      page = <Home />;
      break;
    case 'import':
      page = <ImportPage />;
      break;
    case 'setups':
      page = route.parts[1] ? <SetupDetail id={route.parts[1]} /> : <SetupsPage query={route.query} />;
      break;
    case 'learn':
      page = route.parts[1] ? <LessonPage id={route.parts[1]} /> : <LearnPage />;
      break;
    case 'glossary':
      page = <GlossaryPage initial={route.query.get('q') ?? ''} />;
      break;
    case 'patterns':
      page = <PatternsPage focus={route.query.get('id') ?? undefined} />;
      break;
    case 'strategy':
      page = <StrategyPage editId={route.parts[1]} />;
      break;
    case 'backtest':
      page = <BacktestPage query={route.query} />;
      break;
    case 'journal':
      page = <JournalPage query={route.query} />;
      break;
    case 'options':
      page = <OptionsLab query={route.query} />;
      break;
    case 'size':
      page = <PositionSizePage />;
      break;
    case 'search':
      page = <SearchPage symbol={route.query.get('s') ?? undefined} />;
      break;
    case 'course':
      page = <CoursePage />;
      break;
    case 'quiz':
      page = <QuizPage />;
      break;
    case 'invest':
      page = <InvestPage />;
      break;
    case 'lab':
      page = <LabPage />;
      break;
    case 'proof':
      page = <ProofPage />;
      break;
    case 'candles':
      page = <CandleSchoolPage step={Number(route.query.get('step') ?? 0)} />;
      break;
    case 'intraday':
      page = <IntradayPage />;
      break;
    case 'fno':
      page = <FnoStartPage />;
      break;
    case 'drill':
      page = <DrillPage />;
      break;
    case 'more':
      page = <MorePage />;
      break;
    case 'settings':
      page = <SettingsPage />;
      break;
    default:
      page = <Home />;
  }

  return (
    <div className="app">
      <header className="topbar">
        <a href="#/" className="brand">
          <Icon name="logo" />
          <span>{t('app.name')}</span>
        </a>
        <a href="#/search" className="top-action search-action" aria-label={t('nav.search')}>
          <Icon name="search" />
          <span>{t('nav.search')}</span>
        </a>
        <a href="#/import" className="top-action icon-only" aria-label={t('nav.import')}>
          <Icon name="upload" />
        </a>
      </header>
      <main className="content">{page}</main>
      <nav className="tabbar" aria-label={t('nav.aria')}>
        {TABS.map((tab) => {
          const on = tab.match.includes(top);
          return (
            <a
              key={tab.path}
              href={`#${tab.path}`}
              className={on ? 'active' : ''}
              aria-current={on ? 'page' : undefined}
              onClick={() => {
                // like a phone app: tapping a tab opens its first screen at the top
                if (on && location.hash === `#${tab.path}`) window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <span className="tab-icon"><Icon name={tab.icon} size={22} /></span>
              <span>{t(tab.key)}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
