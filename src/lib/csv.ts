import { ACCOUNTS } from '../seed';
import type { AppState } from '../types';
import { appliedFor, monthRows, purchaseStats } from './metrics';
import { monthKey } from './format';

const HEADERS = [
  'Type',
  'Account',
  'Item',
  'Month',
  'Amount (INR)',
  'Status',
  'Paid on',
  'Notes',
];

const EPS = 0.005;

function escapeCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildCSV(state: AppState): string {
  const rows: Array<Array<string | number>> = [HEADERS];
  const accountName = (id: string) => ACCOUNTS.find((account) => account.id === id)?.name ?? id;

  ACCOUNTS.forEach((account) => {
    state.schedule[account.id].forEach((cell) => {
      const applied = appliedFor(state, account.id, cell.month);
      const status =
        cell.amount - applied <= EPS ? 'Paid' : applied > EPS ? 'Part paid' : 'Unpaid';
      rows.push([
        'Scheduled payment',
        account.name,
        `${account.short} monthly commitment`,
        cell.month,
        cell.amount.toFixed(2),
        status,
        '',
        applied > EPS ? `Paid ${applied.toFixed(2)}` : '',
      ]);
    });
  });

  state.payments.forEach((payment) => {
    rows.push([
      'Payment',
      accountName(payment.accountId),
      payment.purchaseName ?? 'Month payment',
      payment.month,
      payment.amount.toFixed(2),
      payment.kind === 'instalment' ? 'Instalment' : 'Month',
      payment.paidAt,
      payment.kind === 'instalment' ? 'Credited to the oldest unpaid month' : 'Full month marked paid',
    ]);
  });

  state.purchases.forEach((purchase) => {
    const stats = purchaseStats(state, purchase);
    rows.push([
      'Purchase',
      accountName(purchase.accountId),
      purchase.name,
      purchase.startMonth ?? '',
      purchase.emi != null ? purchase.emi.toFixed(2) : '',
      purchase.verified ? 'Verified' : 'Unverified',
      '',
      [
        `Total: ${purchase.totalAmount ?? 'unknown'}`,
        `Tenure: ${purchase.tenure ?? 'unknown'}`,
        `Instalments paid: ${stats.paid}`,
        purchase.note ?? '',
      ]
        .filter(Boolean)
        .join(' | '),
    ]);
  });

  state.expenses.forEach((expense) => {
    rows.push([
      'One-time expense',
      '—',
      expense.name,
      expense.month,
      expense.amount.toFixed(2),
      'Expense',
      '',
      '',
    ]);
  });

  const summaryRows = monthRows(state);
  const scheduled = summaryRows.reduce((sum, row) => sum + row.total, 0);
  const paid = summaryRows.reduce((sum, row) => sum + row.paidTotal, 0);

  rows.push([]);
  rows.push(['Summary', '', 'Total scheduled', '', scheduled.toFixed(2), '', '', '']);
  rows.push(['Summary', '', 'Paid', '', paid.toFixed(2), '', '', '']);
  rows.push(['Summary', '', 'Outstanding', '', (scheduled - paid).toFixed(2), '', '', '']);
  rows.push([
    'Summary',
    '',
    'One-time expenses',
    '',
    state.expenses.reduce((sum, expense) => sum + expense.amount, 0).toFixed(2),
    '',
    '',
  ]);

  return rows.map((row) => row.map(escapeCell).join(',')).join('\r\n');
}

export function downloadCSV(state: AppState): void {
  const csv = buildCSV(state);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `dues-payments-${monthKey(new Date())}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
