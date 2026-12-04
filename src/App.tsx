import { useEffect, useState } from 'react';
import { ACCOUNTS } from './seed';
import { useStore } from './store';
import { CURRENT_MONTH, accountOutstanding, lastMonthWithAmount, totals } from './lib/metrics';
import { fmt0, monthLabel, monthsUntil } from './lib/format';
import { downloadCSV } from './lib/csv';
import { AddPurchaseButton } from './components/PurchaseDialog';
import { Icon } from './components/ui';
import { Overview } from './sections/Overview';
import { MonthlyTracker } from './sections/MonthlyTracker';
import { Purchases } from './sections/Purchases';
import { Extras } from './sections/Extras';
import { Insights } from './sections/Insights';

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'grid' },
  { id: 'monthly', label: 'Monthly', icon: 'calendar' },
  { id: 'purchases', label: 'Purchases', icon: 'bag' },
  { id: 'extras', label: 'History', icon: 'receipt' },
  { id: 'insights', label: 'Insights', icon: 'chart' },
];

function Sidebar() {
  const { state } = useStore();
  const [active, setActive] = useState('overview');
  const summary = totals(state);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: '-20% 0px -65% 0px' },
    );
    NAV.forEach((item) => {
      const element = document.getElementById(item.id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">₹</span>
        <div>
          <strong>Dues</strong>
          <span>Personal finance</span>
        </div>
      </div>

      <nav className="nav" aria-label="Sections">
        {NAV.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            className={active === item.id ? 'active' : ''}
            aria-current={active === item.id ? 'true' : undefined}
          >
            <Icon name={item.icon} size={17} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      <div className="side-accounts">
        <span className="side-label">Accounts</span>
        {ACCOUNTS.map((account) => {
          const end = lastMonthWithAmount(state, account.id);
          return (
            <div className="side-account" key={account.id}>
              <i className={`dot ${account.id}`} />
              <div>
                <span>{account.name}</span>
                <em>{end ? `clears ${monthLabel(end)}` : 'no schedule'}</em>
              </div>
              <b>{fmt0(accountOutstanding(state, account.id))}</b>
            </div>
          );
        })}
      </div>

      <div className="side-foot">
        <span className="side-label">Debt-free</span>
        <p>
          {summary.last
            ? `Last payment in ${monthLabel(summary.last.month)}. Changes are saved in this browser.`
            : 'Nothing scheduled.'}
        </p>
      </div>
    </aside>
  );
}

function Header() {
  const { state } = useStore();
  const summary = totals(state);
  const left = summary.last ? Math.max(monthsUntil(summary.last.month), 0) : 0;
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return (
    <header className="topbar">
      <div>
        <span className="eyebrow">{today}</span>
        <h1>Overview</h1>
        <p className="lede">
          {fmt0(summary.outstanding)} outstanding · {left} months of payments left
        </p>
      </div>
      <div className="topbar-actions">
        <button type="button" className="btn ghost" onClick={() => downloadCSV(state)}>
          <Icon name="download" size={15} />
          Export
        </button>
        <AddPurchaseButton label="Add purchase" />
      </div>
    </header>
  );
}

export function App() {
  const { dispatch } = useStore();

  const reset = () => {
    if (
      window.confirm(
        'Reset every edit back to the verified source data? This clears your local changes.',
      )
    ) {
      dispatch({ type: 'state/reset' });
    }
  };

  return (
    <div className="app">
      <Sidebar />
      <main className="content">
        <div className="wrap">
          <Header />
          <Overview />
          <MonthlyTracker />
          <Purchases />
          <Extras />
          <Insights />
          <footer className="foot">
            <p>
              Seeded from the verified Snapmint totals. Unknown tenures stay blank until you confirm
              them · {monthLabel(CURRENT_MONTH)} onward.
            </p>
            <button type="button" className="btn ghost sm" onClick={reset}>
              Reset data
            </button>
          </footer>
        </div>
      </main>
    </div>
  );
}
