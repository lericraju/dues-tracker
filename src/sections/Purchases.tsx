import { useMemo, useState } from 'react';
import { ACCOUNTS } from '../seed';
import { useStore } from '../store';
import { mainReconciliation, openCellFor, purchaseStats } from '../lib/metrics';
import type { AccountId, PaymentStatus, Purchase } from '../types';
import { fmt, fmt0, monthLabel } from '../lib/format';
import { AmountInput, Icon, ProgressBar, SectionHead, Segmented, StatusPill } from '../components/ui';
import { PurchaseDialog } from '../components/PurchaseDialog';

type AccountFilter = 'all' | AccountId;

function PurchaseCard({ purchase, onEdit }: { purchase: Purchase; onEdit: () => void }) {
  const { state, dispatch } = useStore();
  const account = ACCOUNTS.find((item) => item.id === purchase.accountId) ?? ACCOUNTS[0];
  const stats = purchaseStats(state, purchase);
  const done = stats.status === 'paid';
  const canPay = !done && Boolean(openCellFor(state, purchase.accountId));

  const remove = () => {
    if (!window.confirm(`Remove “${purchase.name}”? Its recorded payments stay in history.`)) return;
    dispatch({ type: 'purchase/remove', id: purchase.id });
  };

  const facts: Array<[string, string]> = [
    ['Total amount', purchase.totalAmount != null ? fmt0(purchase.totalAmount) : 'Not set'],
    ['Instalments', purchase.tenure != null ? String(purchase.tenure) : 'Not set'],
    ['Remaining', stats.remaining != null ? String(stats.remaining) : 'Unknown'],
    ['Starts', purchase.startMonth ? monthLabel(purchase.startMonth) : '—'],
    ['Ends', stats.endMonth ? monthLabel(stats.endMonth) : 'Unknown'],
    ['Over term', stats.totalCost != null ? fmt0(stats.totalCost) : 'Unverified'],
  ];

  return (
    <article className={`card pcard acct-${purchase.accountId}`}>
      <header className="pcard-head">
        <span className="acct-tag">
          <i className={`dot ${purchase.accountId}`} />
          {account.short}
        </span>
        <StatusPill status={stats.status} />
      </header>

      <h3 className="pcard-name">{purchase.name}</h3>

      <div className="pcard-emi">
        <AmountInput
          size="lg"
          value={purchase.emi}
          placeholder="Set EMI"
          ariaLabel={`${purchase.name} monthly EMI`}
          onChange={(emi) => dispatch({ type: 'purchase/update', id: purchase.id, patch: { emi } })}
        />
        <span className="permo">/ month</span>
      </div>

      <div className="pcard-tags">
        <span className={`tag ${purchase.verified ? 'ok' : 'warn'}`}>
          {purchase.verified ? 'Verified' : 'Unverified'}
        </span>
        {purchase.tenure == null ? <span className="tag">Tenure unknown</span> : null}
      </div>

      <dl className="pmeta">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <ProgressBar
        value={stats.progress}
        tone={done ? 'green' : 'orange'}
        label={
          purchase.tenure != null
            ? `${stats.paid} of ${purchase.tenure} instalments paid`
            : `${stats.paid} instalment${stats.paid === 1 ? '' : 's'} logged`
        }
      />

      {purchase.note ? (
        <p className="pcard-note">
          <Icon name="info" size={13} />
          {purchase.note}
        </p>
      ) : null}

      <div className="pcard-actions">
        <button
          type="button"
          className="btn soft sm"
          onClick={() => dispatch({ type: 'purchase/markPaid', id: purchase.id })}
          disabled={!canPay}
        >
          <Icon name="check" size={13} />
          {done ? 'Fully paid' : 'Pay instalment'}
        </button>
        {stats.logged > 0 ? (
          <button
            type="button"
            className="icon-btn"
            aria-label={`Undo last payment for ${purchase.name}`}
            title="Undo last payment"
            onClick={() => dispatch({ type: 'purchase/undoPaid', id: purchase.id })}
          >
            <Icon name="undo" size={15} />
          </button>
        ) : null}
        <span className="spacer" />
        <button
          type="button"
          className="icon-btn"
          onClick={onEdit}
          aria-label={`Edit ${purchase.name}`}
        >
          <Icon name="pencil" size={15} />
        </button>
        <button
          type="button"
          className="icon-btn danger"
          onClick={remove}
          aria-label={`Remove ${purchase.name}`}
        >
          <Icon name="trash" size={15} />
        </button>
      </div>
    </article>
  );
}

const ACCOUNT_OPTIONS: Array<{ value: AccountFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...ACCOUNTS.map((account) => ({ value: account.id as AccountFilter, label: account.short })),
];

const STATUS_OPTIONS: Array<{ value: 'all' | PaymentStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'paid', label: 'Paid' },
];

export function Purchases() {
  const { state } = useStore();
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all');
  const [editing, setEditing] = useState<Purchase | null>(null);
  const [creating, setCreating] = useState(false);

  const recon = mainReconciliation(state);
  const items = useMemo(
    () =>
      state.purchases
        .map((purchase) => ({ purchase, stats: purchaseStats(state, purchase) }))
        .sort((a, b) => {
          const rank: Record<PaymentStatus, number> = { pending: 0, upcoming: 1, paid: 2 };
          return (
            rank[a.stats.status] - rank[b.stats.status] ||
            (b.purchase.emi ?? 0) - (a.purchase.emi ?? 0)
          );
        }),
    [state],
  );

  const filtered = items.filter(
    ({ purchase }) => accountFilter === 'all' || purchase.accountId === accountFilter,
  );
  const visible = filtered.filter(
    ({ stats }) => statusFilter === 'all' || stats.status === statusFilter,
  );

  return (
    <section id="purchases" className="section">
      <SectionHead
        eyebrow="Individual purchases"
        title="Plans"
        sub="Edit any amount straight from a card. Fields the statement did not confirm stay blank and flagged."
      >
        <button type="button" className="btn primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={15} />
          New plan
        </button>
      </SectionHead>

      <div className="explainer">
        <Icon name="info" size={17} />
        <p>
          <strong>Cards itemise, the schedule settles.</strong> A card describes one plan and its EMI.
          Money is tracked in the monthly ledger, so paying an instalment here credits that account's
          oldest unpaid month — the card progress and the outstanding balance both update.
        </p>
      </div>

      {recon && Math.abs(recon.gap) >= 0.5 ? (
        <div className="notice">
          <Icon name="info" size={16} />
          <div>
            <strong>Itemised EMIs do not reconcile with the verified total.</strong>
            <p>
              Listed purchases add up to {fmt(recon.itemised)} in {monthLabel(recon.month)}, while the
              verified Snapmint total is {fmt(recon.verified)} — a difference of {fmt(Math.abs(recon.gap))}.
              Verify the flagged amounts; the monthly totals remain the source of truth until then.
            </p>
          </div>
        </div>
      ) : null}

      <div className="purchase-filters">
        <Segmented
          label="Filter purchases by account"
          options={ACCOUNT_OPTIONS}
          value={accountFilter}
          onChange={setAccountFilter}
        />
        <Segmented
          label="Filter purchases by status"
          options={STATUS_OPTIONS}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      {visible.length ? (
        <div className="purchase-grid">
          {visible.map(({ purchase }) => (
            <PurchaseCard key={purchase.id} purchase={purchase} onEdit={() => setEditing(purchase)} />
          ))}
        </div>
      ) : (
        <div className="empty">No plans match this filter.</div>
      )}

      {creating ? <PurchaseDialog onClose={() => setCreating(false)} /> : null}
      {editing ? <PurchaseDialog initial={editing} onClose={() => setEditing(null)} /> : null}
    </section>
  );
}
