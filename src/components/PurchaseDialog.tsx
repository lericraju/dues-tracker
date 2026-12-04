import { useState } from 'react';
import { ACCOUNTS } from '../seed';
import { newId, useStore } from '../store';
import type { AccountId, Purchase } from '../types';
import { addMonths, monthLabel, toNumber } from '../lib/format';
import { Field, Icon, Modal } from './ui';

export function PurchaseDialog({
  initial,
  onClose,
}: {
  initial?: Purchase;
  onClose: () => void;
}) {
  const { dispatch } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [accountId, setAccountId] = useState<AccountId>(initial?.accountId ?? 'main');
  const [emi, setEmi] = useState(initial?.emi != null ? String(initial.emi) : '');
  const [total, setTotal] = useState(initial?.totalAmount != null ? String(initial.totalAmount) : '');
  const [tenure, setTenure] = useState(initial?.tenure != null ? String(initial.tenure) : '');
  const [paid, setPaid] = useState(initial ? String(initial.paidInstalments) : '0');
  const [start, setStart] = useState(initial?.startMonth ?? '');
  const [end, setEnd] = useState(initial?.endMonth ?? '');
  const [verified, setVerified] = useState(initial?.verified ?? false);
  const [note, setNote] = useState(initial?.note ?? '');

  const tenureNumber = toNumber(tenure);
  const startMonth = start || null;
  const computedEnd =
    startMonth && tenureNumber != null && tenureNumber > 0
      ? addMonths(startMonth, Math.floor(tenureNumber) - 1)
      : null;

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;

    const tenureValue = tenureNumber != null ? Math.max(Math.floor(tenureNumber), 1) : null;
    const purchase: Purchase = {
      id: initial?.id ?? newId('plan'),
      accountId,
      name: trimmed,
      emi: toNumber(emi),
      totalAmount: toNumber(total),
      tenure: tenureValue,
      paidInstalments: Math.max(Math.floor(toNumber(paid) ?? 0), 0),
      startMonth,
      endMonth: end || (startMonth && tenureValue ? addMonths(startMonth, tenureValue - 1) : null),
      verified,
      note: note.trim() || undefined,
    };

    if (initial) {
      dispatch({ type: 'purchase/update', id: initial.id, patch: purchase });
    } else {
      dispatch({ type: 'purchase/add', purchase });
    }
    onClose();
  };

  const remove = () => {
    if (!initial) return;
    if (!window.confirm(`Remove “${initial.name}”? Its amounts stay in the monthly schedule.`)) return;
    dispatch({ type: 'purchase/remove', id: initial.id });
    onClose();
  };

  return (
    <Modal
      title={initial ? 'Edit plan' : 'New purchase or EMI'}
      subtitle={
        initial
          ? 'Update amounts, tenure or prior instalments. Unknown fields can stay blank.'
          : 'Add any commitment. Leave the tenure blank if you have not confirmed it.'
      }
      onClose={onClose}
      footer={
        <div className="modal-actions">
          {initial ? (
            <button type="button" className="btn danger ghost" onClick={remove}>
              Delete plan
            </button>
          ) : (
            <span />
          )}
          <div className="modal-actions-right">
            <button type="button" className="btn ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={save} disabled={!name.trim()}>
              {initial ? 'Save changes' : 'Add purchase'}
            </button>
          </div>
        </div>
      }
    >
      <div className="form-grid">
        <div className="span-2">
          <Field label="Purchase name">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. iPhone 16 on EMI"
              autoFocus
            />
          </Field>
        </div>

        <Field label="Account">
          <select value={accountId} onChange={(event) => setAccountId(event.target.value as AccountId)}>
            {ACCOUNTS.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Monthly EMI (₹)" hint="Editable any time from the card.">
          <input
            value={emi}
            onChange={(event) => setEmi(event.target.value)}
            inputMode="decimal"
            placeholder="0.00"
          />
        </Field>

        <Field label="Total purchase amount (₹)" hint="Leave blank if unknown.">
          <input
            value={total}
            onChange={(event) => setTotal(event.target.value)}
            inputMode="decimal"
            placeholder="Unknown"
          />
        </Field>

        <Field label="Number of instalments" hint="Tenure is not assumed for you.">
          <input
            value={tenure}
            onChange={(event) => setTenure(event.target.value)}
            inputMode="numeric"
            placeholder="Unknown"
          />
        </Field>

        <Field label="Already paid before tracking" hint="Payments made from a card are added on top.">
          <input
            value={paid}
            onChange={(event) => setPaid(event.target.value)}
            inputMode="numeric"
            placeholder="0"
          />
        </Field>

        <Field label="Start month">
          <input type="month" value={start} onChange={(event) => setStart(event.target.value)} />
        </Field>

        <Field
          label="End month"
          hint={
            computedEnd && !end ? `Will save as ${monthLabel(computedEnd)} from start + tenure.` : undefined
          }
        >
          <input type="month" value={end} onChange={(event) => setEnd(event.target.value)} />
        </Field>

        <div className="span-2">
          <label className="check-row">
            <input
              type="checkbox"
              checked={verified}
              onChange={(event) => setVerified(event.target.checked)}
            />
            <span>
              Amounts verified against the provider statement
              <em>Unverified items are flagged on the card and excluded from nothing — they simply carry a badge.</em>
            </span>
          </label>
        </div>

        <div className="span-2">
          <Field label="Notes">
            <textarea
              rows={2}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Anything to confirm later…"
            />
          </Field>
        </div>
      </div>

      {accountId === 'osmo' ? (
        <p className="form-note">
          <Icon name="info" size={14} />
          Osmo schedule rebuilds from this plan's EMI, start month and tenure.
        </p>
      ) : null}
    </Modal>
  );
}

export function AddPurchaseButton({ variant = 'primary', label = 'New plan' }: { variant?: 'primary' | 'ghost'; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`btn ${variant}`} onClick={() => setOpen(true)}>
        <Icon name="plus" size={15} />
        {label}
      </button>
      {open ? <PurchaseDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
