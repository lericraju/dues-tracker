import { useMemo, useState } from 'react';
import { ACCOUNTS } from '../seed';
import { useStore } from '../store';
import { CURRENT_MONTH, getCell, isCellPaid, monthRows, totals } from '../lib/metrics';
import type { AccountId } from '../types';
import { addMonths, fmt, monthLabel } from '../lib/format';
import { AmountInput, Icon, SectionHead, Segmented } from '../components/ui';
import { Chart } from '../components/Chart';
import { downloadCSV } from '../lib/csv';

type AccountFilter = 'all' | AccountId;

const ACCOUNT_OPTIONS: Array<{ value: AccountFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...ACCOUNTS.map((account) => ({ value: account.id as AccountFilter, label: account.short })),
];

export function MonthlyTracker() {
  const { state, dispatch } = useStore();
  const [monthFilter, setMonthFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');

  const rows = useMemo(() => monthRows(state), [state]);
  const summary = useMemo(() => totals(state), [state]);

  const visibleAccounts =
    accountFilter === 'all' ? ACCOUNTS : ACCOUNTS.filter((account) => account.id === accountFilter);
  const visibleRows = monthFilter === 'all' ? rows : rows.filter((row) => row.month === monthFilter);

  const columnTotal = (id: AccountId) =>
    visibleRows.reduce((sum, row) => sum + row.amounts[id], 0);
  const combinedTotal = visibleRows.reduce(
    (sum, row) => sum + visibleAccounts.reduce((inner, account) => inner + row.amounts[account.id], 0),
    0,
  );
  const paidTotal = visibleRows.reduce(
    (sum, row) => sum + visibleAccounts.reduce((inner, account) => inner + row.applied[account.id], 0),
    0,
  );

  const toggleMonth = (month: string) => {
    const existing = visibleAccounts.filter((account) => getCell(state, account.id, month));
    if (!existing.length) return;
    const allPaid = existing.every((account) => isCellPaid(state, account.id, month));

    existing.forEach((account) => {
      const paid = isCellPaid(state, account.id, month);
      if (allPaid ? paid : !paid) {
        dispatch({ type: 'cell/togglePaid', account: account.id, month });
      }
    });
  };

  const sliceCells = state.schedule.slice;
  const splitTotal = sliceCells.reduce((sum, cell) => sum + cell.amount, 0);
  const splitRemaining = Math.max(state.creditUtilized - splitTotal, 0);

  const addSliceInstalment = () => {
    const last = sliceCells.map((cell) => cell.month).sort().pop();
    const month = last ? addMonths(last, 1) : CURRENT_MONTH;
    dispatch({
      type: 'cell/add',
      account: 'slice',
      month,
      amount: Math.round(splitRemaining * 100) / 100,
    });
  };

  return (
    <section id="monthly" className="section">
      <SectionHead
        eyebrow="Monthly tracker"
        title="The ledger"
        sub="Verified Snapmint totals are the source of truth. Marking a month paid settles it outright; paying an instalment from a purchase card credits the oldest unpaid month here."
      >
        <button type="button" className="btn ghost" onClick={() => dispatch({ type: 'month/append' })}>
          <Icon name="plus" size={14} />
          Extend
        </button>
        <button type="button" className="btn ghost" onClick={() => downloadCSV(state)}>
          <Icon name="download" size={14} />
          Export
        </button>
      </SectionHead>

      <div className="card chart-card">
        <div className="chart-head">
          <div>
            <h3>Commitment trend</h3>
            <p>Scheduled payments, stacked by account</p>
          </div>
          <div className="legend">
            {ACCOUNTS.map((account) => (
              <span key={account.id}>
                <i className={`legend-swatch ${account.id}`} />
                {account.short}
              </span>
            ))}
          </div>
        </div>
        <Chart rows={rows} average={summary.avg} />
      </div>

      <div className="tracker-grid">
        <div className="card table-card">
          <div className="filters">
            <label className="filter-select">
              <span className="filter-label">Month</span>
              <select
                className="select"
                value={monthFilter}
                onChange={(event) => setMonthFilter(event.target.value)}
                aria-label="Filter by month"
              >
                <option value="all">All months</option>
                {rows.map((row) => (
                  <option key={row.month} value={row.month}>
                    {monthLabel(row.month)}
                  </option>
                ))}
              </select>
            </label>
            <div className="filter-group">
              <span className="filter-label">Account</span>
              <Segmented
                label="Filter by account"
                options={ACCOUNT_OPTIONS}
                value={accountFilter}
                onChange={setAccountFilter}
              />
            </div>
          </div>

          <div className="table-wrap">
            <table className="pay-table">
              <thead>
                <tr>
                  <th>Month</th>
                  {visibleAccounts.map((account) => (
                    <th key={account.id}>
                      <span className="th-acct">
                        <i className={`dot ${account.id}`} />
                        {account.short}
                      </span>
                    </th>
                  ))}
                  <th>Total</th>
                  <th aria-label="Month actions" />
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const rowCombined = visibleAccounts.reduce(
                    (sum, account) => sum + row.amounts[account.id],
                    0,
                  );
                  const rowPaid = visibleAccounts.reduce(
                    (sum, account) => sum + row.applied[account.id],
                    0,
                  );
                  const existing = visibleAccounts.filter((account) =>
                    getCell(state, account.id, row.month),
                  );
                  const allPaid =
                    existing.length > 0 &&
                    existing.every((account) => row.paid[account.id]);

                  return (
                    <tr key={row.month} className={row.month === CURRENT_MONTH ? 'is-current' : ''}>
                      <td data-label="Month">
                        <div className="month-cell">
                          <span>{monthLabel(row.month)}</span>
                          {row.month === CURRENT_MONTH ? <span className="now-pill">Now</span> : null}
                        </div>
                      </td>
                      {visibleAccounts.map((account) => {
                        const cell = getCell(state, account.id, row.month);
                        const partial = row.partial[account.id];
                        const paid = row.paid[account.id];
                        const ratio =
                          cell && cell.amount > 0
                            ? Math.round((row.applied[account.id] / cell.amount) * 100)
                            : 0;
                        return (
                          <td key={account.id} data-label={account.short}>
                            <div className={`cell-inline ${paid ? 'is-paid' : ''}`}>
                              <button
                                type="button"
                                className={`paid-dot ${paid ? 'on' : ''} ${partial ? 'partial' : ''}`}
                                style={
                                  partial
                                    ? {
                                        background: `conic-gradient(var(--green) 0 ${ratio}%, transparent ${ratio}% 100%)`,
                                      }
                                    : undefined
                                }
                                aria-pressed={paid}
                                title={
                                  partial
                                    ? `${fmt(row.applied[account.id])} of ${fmt(cell?.amount ?? 0)} paid`
                                    : paid
                                      ? 'Paid — click to unmark'
                                      : 'Mark paid'
                                }
                                aria-label={`${paid ? 'Mark unpaid' : 'Mark paid'}: ${
                                  account.name
                                } ${monthLabel(row.month)}`}
                                onClick={() =>
                                  cell &&
                                  dispatch({
                                    type: 'cell/togglePaid',
                                    account: account.id,
                                    month: row.month,
                                  })
                                }
                              >
                                <Icon name="check" size={10} />
                              </button>
                              <AmountInput
                                value={cell?.amount ?? 0}
                                ariaLabel={`${account.name} ${monthLabel(row.month)} amount`}
                                onChange={(amount) =>
                                  dispatch({
                                    type: 'cell/setAmount',
                                    account: account.id,
                                    month: row.month,
                                    amount,
                                  })
                                }
                              />
                            </div>
                          </td>
                        );
                      })}
                      <td data-label="Total">
                        <div className="combined-cell">
                          <b>{fmt(rowCombined)}</b>
                          {rowPaid > 0.005 ? <em>{fmt(rowPaid)} paid</em> : null}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`btn tiny ${allPaid ? 'ghost' : ''}`}
                          onClick={() => toggleMonth(row.month)}
                        >
                          {allPaid ? 'Unmark' : 'Mark paid'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  {visibleAccounts.map((account) => (
                    <td key={account.id} data-label={account.short}>
                      {fmt(columnTotal(account.id))}
                    </td>
                  ))}
                  <td data-label="Total">{fmt(combinedTotal)}</td>
                  <td data-label="Paid">
                    {paidTotal > 0.005 ? `${fmt(paidTotal)} paid` : '—'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <aside className="card slice-card">
          <div className="panel-head">
            <div>
              <h3>Slice split</h3>
              <p>Adjust how the used credit is repaid.</p>
            </div>
            <span className="tag warn">Unconfirmed</span>
          </div>

          <div className="slice-list">
            {sliceCells.map((cell) => (
              <div className="slice-row" key={cell.month}>
                <span>{monthLabel(cell.month)}</span>
                <AmountInput
                  size="sm"
                  value={cell.amount}
                  ariaLabel={`Slice repayment for ${monthLabel(cell.month)}`}
                  onChange={(amount) =>
                    dispatch({
                      type: 'cell/setAmount',
                      account: 'slice',
                      month: cell.month,
                      amount,
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${monthLabel(cell.month)} repayment`}
                  onClick={() =>
                    dispatch({ type: 'cell/remove', account: 'slice', month: cell.month })
                  }
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>

          <button type="button" className="btn ghost sm" onClick={addSliceInstalment}>
            <Icon name="plus" size={14} />
            Add instalment
          </button>

          <div className="slice-foot">
            <div>
              <span>Scheduled</span>
              <b>{fmt(splitTotal)}</b>
            </div>
            <div>
              <span>Unscheduled</span>
              <b>{fmt(splitRemaining)}</b>
            </div>
          </div>

          <div className="slice-credit">
            <span>Credit utilised</span>
            <AmountInput
              size="sm"
              value={state.creditUtilized}
              ariaLabel="Slice credit utilised"
              onChange={(value) => dispatch({ type: 'slice/credit', value })}
            />
          </div>

          <p className="hint">
            An equal three-month split is assumed. Edit any month once Slice confirms the real plan.
          </p>
        </aside>
      </div>
    </section>
  );
}
