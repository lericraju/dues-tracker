import { useMemo, useState, type FormEvent } from 'react';
import { ACCOUNTS } from '../seed';
import { newId, useStore } from '../store';
import { CURRENT_MONTH } from '../lib/metrics';
import { dateLabel, fmt, monthLabel, toNumber } from '../lib/format';
import { Icon, SectionHead } from '../components/ui';

export function Extras() {
  const { state, dispatch } = useStore();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState(CURRENT_MONTH);

  const expenses = useMemo(
    () => [...state.expenses].sort((a, b) => b.month.localeCompare(a.month)),
    [state.expenses],
  );
  const expenseTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0);

  const history = useMemo(
    () =>
      [...state.payments].sort(
        (a, b) => b.paidAt.localeCompare(a.paidAt) || b.month.localeCompare(a.month),
      ),
    [state.payments],
  );
  const historyTotal = history.reduce((sum, payment) => sum + payment.amount, 0);

  const addExpense = (event: FormEvent) => {
    event.preventDefault();
    const value = toNumber(amount);
    if (!name.trim() || value == null) return;
    dispatch({
      type: 'expense/add',
      expense: { id: newId('exp'), name: name.trim(), amount: value, month },
    });
    setName('');
    setAmount('');
  };

  return (
    <section id="extras" className="section">
      <SectionHead
        eyebrow="Expenses & history"
        title="Loose ends"
        sub="One-off spends sit beside your EMIs. Every payment you record — a full month or a single instalment — is kept here."
      />

      <div className="extras-grid">
        <div className="card panel">
          <div className="panel-head">
            <div>
              <h3>One-time expenses</h3>
              <p>Separate from scheduled commitments.</p>
            </div>
            <span className="tag">{expenses.length} logged</span>
          </div>

          <form className="expense-form" onSubmit={addExpense}>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="What was it for?"
              aria-label="Expense name"
            />
            <input
              className="input"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="₹ amount"
              inputMode="decimal"
              aria-label="Expense amount"
            />
            <input
              className="input"
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              aria-label="Expense month"
            />
            <button type="submit" className="btn soft" disabled={!name.trim() || !amount.trim()}>
              <Icon name="plus" size={14} />
              Add
            </button>
          </form>

          {expenses.length ? (
            <div className="list">
              {expenses.map((expense) => (
                <div className="list-row" key={expense.id}>
                  <div className="list-main">
                    <span>{expense.name}</span>
                    <em>{monthLabel(expense.month)}</em>
                  </div>
                  <b>{fmt(expense.amount)}</b>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Remove ${expense.name}`}
                    onClick={() => dispatch({ type: 'expense/remove', id: expense.id })}
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              ))}
              <div className="list-total">
                <span>Total</span>
                <b>{fmt(expenseTotal)}</b>
              </div>
            </div>
          ) : (
            <div className="empty">No one-time expenses yet.</div>
          )}
        </div>

        <div className="card panel">
          <div className="panel-head">
            <div>
              <h3>Payment history</h3>
              <p>Every rupee recorded across the three accounts.</p>
            </div>
            <span className="tag">{fmt(historyTotal)} settled</span>
          </div>

          {history.length ? (
            <div className="list">
              {history.map((payment) => {
                const account =
                  ACCOUNTS.find((item) => item.id === payment.accountId) ?? ACCOUNTS[0];
                return (
                  <div className="list-row" key={payment.id}>
                    <i className={`dot ${payment.accountId}`} />
                    <div className="list-main">
                      <span>{payment.purchaseName ?? `${account.short} · month payment`}</span>
                      <em>
                        {monthLabel(payment.month)} ·{' '}
                        {payment.kind === 'instalment' ? 'instalment' : 'full month'} ·{' '}
                        {dateLabel(payment.paidAt)}
                      </em>
                    </div>
                    <b>{fmt(payment.amount)}</b>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Remove payment of ${fmt(payment.amount)}`}
                      onClick={() => dispatch({ type: 'payment/remove', id: payment.id })}
                    >
                      <Icon name="undo" size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty">
              No payments recorded yet. Mark a month in the ledger or pay an instalment from a card.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
