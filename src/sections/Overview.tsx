import { ACCOUNTS } from '../seed';
import { useStore } from '../store';
import { CURRENT_MONTH, accountOutstanding, purchaseStats, totals } from '../lib/metrics';
import { fmt, fmt0, monthLabel, monthsUntil } from '../lib/format';
import { Icon } from '../components/ui';

export function Overview() {
  const { state } = useStore();
  const summary = totals(state);
  const current = summary.rows.find((row) => row.month === CURRENT_MONTH) ?? summary.rows[0];
  const paidPct = summary.scheduled > 0 ? (summary.paid / summary.scheduled) * 100 : 0;
  const monthsLeft = summary.last ? Math.max(monthsUntil(summary.last.month), 0) : 0;
  const activeCounts = ACCOUNTS.map((account) => ({
    account,
    count: state.purchases.filter(
      (purchase) =>
        purchase.accountId === account.id && purchaseStats(state, purchase).status !== 'paid',
    ).length,
  }));

  return (
    <section id="overview" className="section">
      <div className="card metrics">
        <div className="metric">
          <div className="metric-head">
            <span className="metric-label">Total outstanding</span>
            <Icon name="wallet" size={15} />
          </div>
          <div className="metric-value">{fmt(summary.outstanding)}</div>
          <p className="metric-note">
            {fmt(summary.paid)} paid of {fmt(summary.scheduled)}
          </p>
          <div className="progress thin" aria-hidden="true">
            <span className="progress-fill green" style={{ width: `${paidPct}%` }} />
          </div>
          <div className="metric-list">
            {ACCOUNTS.map((account) => (
              <div key={account.id} className="metric-row">
                <i className={`dot ${account.id}`} />
                <span>{account.short}</span>
                <b>{fmt0(accountOutstanding(state, account.id))}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="metric">
          <div className="metric-head">
            <span className="metric-label">This month</span>
            <Icon name="calendar" size={15} />
          </div>
          <div className="metric-value">{fmt(current?.total ?? 0)}</div>
          <p className="metric-note">
            {current ? monthLabel(current.month) : '—'} · {fmt0(summary.avg)} average
          </p>
          <div className="metric-list">
            {ACCOUNTS.map((account) => (
              <div key={account.id} className="metric-row">
                <i className={`dot ${account.id}`} />
                <span>{account.short}</span>
                <b>{fmt0(current?.amounts[account.id] ?? 0)}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="metric">
          <div className="metric-head">
            <span className="metric-label">Active plans</span>
            <Icon name="trend" size={15} />
          </div>
          <div className="metric-value">
            {summary.activePlans}
            <span className="metric-unit">plans</span>
          </div>
          <p className="metric-note">
            {state.purchases.length} tracked · {summary.activeMonths} active months
          </p>
          <div className="metric-list">
            {activeCounts.map(({ account, count }) => (
              <div key={account.id} className="metric-row">
                <i className={`dot ${account.id}`} />
                <span>{account.short}</span>
                <b>{count} live</b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card metrics compact">
        <div className="metric mini">
          <span className="metric-label">Next payment</span>
          <div className="metric-value sm">{summary.next ? fmt0(summary.next.total) : '—'}</div>
          <p className="metric-note">
            {summary.next
              ? `${monthLabel(summary.next.month)} · ${
                  summary.next.month === CURRENT_MONTH ? 'due this month' : 'next scheduled'
                }`
              : 'Nothing left to pay'}
          </p>
        </div>
        <div className="metric mini">
          <span className="metric-label">Highest month</span>
          <div className="metric-value sm">{summary.peak ? monthLabel(summary.peak.month) : '—'}</div>
          <p className="metric-note">
            {summary.peak ? `${fmt0(summary.peak.total)} committed` : 'No commitments'}
          </p>
        </div>
        <div className="metric mini">
          <span className="metric-label">Debt-free by</span>
          <div className="metric-value sm">{summary.last ? monthLabel(summary.last.month) : '—'}</div>
          <p className="metric-note">
            {summary.last ? `${monthsLeft} months remaining` : 'All accounts clear'}
          </p>
        </div>
      </div>
    </section>
  );
}
