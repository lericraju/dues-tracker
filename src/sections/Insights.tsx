import { useMemo, useState } from 'react';
import { ACCOUNTS } from '../seed';
import { useStore } from '../store';
import {
  CURRENT_MONTH,
  accountOutstanding,
  accountScheduled,
  lastMonthWithAmount,
  payoffPlan,
  purchaseStats,
  totals,
} from '../lib/metrics';
import type { AccountId } from '../types';
import { fmt, fmt0, monthLabel, monthsUntil } from '../lib/format';
import { Icon, ProgressBar, SectionHead, StatusPill } from '../components/ui';

export function Insights() {
  const { state } = useStore();
  const summary = useMemo(() => totals(state), [state]);
  const monthOptions = summary.rows.filter((row) => row.month >= CURRENT_MONTH);

  const [account, setAccount] = useState<AccountId>('main');
  const [fromMonth, setFromMonth] = useState(monthOptions[0]?.month ?? CURRENT_MONTH);
  const activeMonth = monthOptions.some((row) => row.month === fromMonth)
    ? fromMonth
    : monthOptions[0]?.month ?? CURRENT_MONTH;
  const plan = payoffPlan(state, account, activeMonth);

  const breakdown = useMemo(
    () =>
      state.purchases
        .map((purchase) => ({ purchase, stats: purchaseStats(state, purchase) }))
        .sort((a, b) => (b.stats.totalCost ?? 0) - (a.stats.totalCost ?? 0)),
    [state],
  );

  return (
    <section id="insights" className="section">
      <SectionHead
        eyebrow="Insights"
        title="The exit"
        sub="What each account costs, when it clears, and what changes if you settle early."
      />

      <div className="insight-grid">
        {ACCOUNTS.map((item) => {
          const end = lastMonthWithAmount(state, item.id);
          const outstanding = accountOutstanding(state, item.id);
          const scheduled = accountScheduled(state, item.id);
          const progress = scheduled > 0 ? (scheduled - outstanding) / scheduled : null;
          const left = end ? Math.max(monthsUntil(end), 0) : 0;

          return (
            <article className="card insight-card" key={item.id}>
              <div className="metric-head">
                <span className="acct-tag">
                  <i className={`dot ${item.id}`} />
                  {item.name}
                </span>
                <span className="stat-ico">
                  <Icon name="calendar" size={14} />
                </span>
              </div>
              <div className="insight-value">
                {end ? `Clears ${monthLabel(end)}` : 'No schedule'}
              </div>
              <ProgressBar value={progress} tone={progress === 1 ? 'green' : 'orange'} />
              <p className="metric-note">
                {fmt0(outstanding)} outstanding · {end ? `${left} months left` : 'nothing scheduled'}
              </p>
            </article>
          );
        })}
      </div>

      <div className="card payoff-card">
        <div className="panel-head">
          <div>
            <h3>What if I pay early?</h3>
            <p>Clear one account in a single payment and see what stops coming out.</p>
          </div>
          <span className="stat-ico">
            <Icon name="bolt" size={15} />
          </span>
        </div>

        <div className="payoff-controls">
          <label className="filter-select">
            <span className="filter-label">Account</span>
            <select
              className="select"
              value={account}
              onChange={(event) => setAccount(event.target.value as AccountId)}
              aria-label="Account to settle early"
            >
              {ACCOUNTS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-select">
            <span className="filter-label">Pay from</span>
            <select
              className="select"
              value={activeMonth}
              onChange={(event) => setFromMonth(event.target.value)}
              aria-label="Month of early settlement"
            >
              {monthOptions.map((row) => (
                <option key={row.month} value={row.month}>
                  {monthLabel(row.month)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="payoff-results">
          <div className="result">
            <span>Lump sum</span>
            <b>{fmt(plan.lumpSum)}</b>
          </div>
          <div className="result">
            <span>Peak before</span>
            <b>{fmt0(plan.peakBefore)}</b>
          </div>
          <div className="result">
            <span>Peak after</span>
            <b>{fmt0(plan.peakAfter)}</b>
          </div>
          <div className="result">
            <span>Months removed</span>
            <b>{plan.monthsRemoved}</b>
          </div>
        </div>

        <div className="sim-list">
          {plan.rows.map((row) => (
            <div className="sim-row" key={row.month}>
              <span>{monthLabel(row.month)}</span>
              <b>{fmt0(row.before)}</b>
              <b>{fmt0(row.after)}</b>
              <span>{row.before - row.after > 0 ? `−${fmt0(row.before - row.after)}` : '—'}</span>
            </div>
          ))}
        </div>

        <p className="hint">
          Assumes every remaining scheduled instalment for this account is settled at once, with no
          prepayment penalty or interest adjustment.
        </p>
      </div>

      <div className="card table-card">
        <div className="panel-head">
          <div>
            <h3>Purchase breakdown</h3>
            <p>What each purchase costs across its full repayment period.</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="pay-table breakdown-table">
            <thead>
              <tr>
                <th>Purchase</th>
                <th>Account</th>
                <th>EMI</th>
                <th>Instalments</th>
                <th>Over term</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map(({ purchase, stats }) => (
                <tr key={purchase.id}>
                  <td data-label="Purchase">
                    {purchase.name}
                    {stats.totalCost == null ? <span className="cell-hint">total unknown</span> : null}
                  </td>
                  <td data-label="Account">
                    {ACCOUNTS.find((item) => item.id === purchase.accountId)?.short ?? '—'}
                  </td>
                  <td data-label="EMI">{fmt(purchase.emi)}</td>
                  <td data-label="Instalments">
                    {purchase.tenure != null ? purchase.tenure : '—'}
                    {stats.remaining != null ? ` · ${stats.remaining} left` : ''}
                  </td>
                  <td data-label="Over term">
                    {stats.totalCost != null ? fmt0(stats.totalCost) : 'Unknown'}
                  </td>
                  <td data-label="Status">
                    <StatusPill status={stats.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
