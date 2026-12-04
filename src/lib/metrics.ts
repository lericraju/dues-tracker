import { ACCOUNTS } from '../seed';
import type { AccountId, AppState, Cell, PaymentStatus, Purchase } from '../types';
import { addMonths, monthDiff, monthKey } from './format';

export const CURRENT_MONTH = monthKey(new Date());
const EPS = 0.005;

export interface MonthRow {
  month: string;
  amounts: Record<AccountId, number>;
  applied: Record<AccountId, number>;
  paid: Record<AccountId, boolean>;
  partial: Record<AccountId, boolean>;
  total: number;
  paidTotal: number;
}

export function getCell(state: AppState, account: AccountId, month: string): Cell | undefined {
  return state.schedule[account].find((cell) => cell.month === month);
}

export function appliedFor(state: AppState, account: AccountId, month: string): number {
  const cell = getCell(state, account, month);
  if (!cell || cell.amount <= 0) return 0;
  const paid = state.payments.reduce(
    (sum, payment) =>
      payment.accountId === account && payment.month === month ? sum + payment.amount : sum,
    0,
  );
  return Math.min(paid, cell.amount);
}

export function remainingFor(state: AppState, account: AccountId, month: string): number {
  const cell = getCell(state, account, month);
  if (!cell) return 0;
  return Math.max(cell.amount - appliedFor(state, account, month), 0);
}

export function isCellPaid(state: AppState, account: AccountId, month: string): boolean {
  const cell = getCell(state, account, month);
  if (!cell || cell.amount <= 0) return false;
  return cell.amount - appliedFor(state, account, month) <= EPS;
}

export function isCellPartial(state: AppState, account: AccountId, month: string): boolean {
  const applied = appliedFor(state, account, month);
  return applied > EPS && !isCellPaid(state, account, month);
}

/** The oldest month on an account that still has money left to pay. */
export function openCellFor(state: AppState, account: AccountId): Cell | null {
  const cells = [...state.schedule[account]].sort((a, b) => a.month.localeCompare(b.month));
  return cells.find((cell) => cell.amount - appliedFor(state, account, cell.month) > EPS) ?? null;
}

export function monthRows(state: AppState): MonthRow[] {
  const months = [
    ...new Set(ACCOUNTS.flatMap((account) => state.schedule[account.id].map((c) => c.month))),
  ].sort();

  return months.map((month) => {
    const amounts: Record<AccountId, number> = { main: 0, osmo: 0, slice: 0 };
    const applied: Record<AccountId, number> = { main: 0, osmo: 0, slice: 0 };
    const paid: Record<AccountId, boolean> = { main: false, osmo: false, slice: false };
    const partial: Record<AccountId, boolean> = { main: false, osmo: false, slice: false };
    let total = 0;
    let paidTotal = 0;

    ACCOUNTS.forEach((account) => {
      const cell = getCell(state, account.id, month);
      const amount = cell?.amount ?? 0;
      const payment = appliedFor(state, account.id, month);
      amounts[account.id] = amount;
      applied[account.id] = payment;
      paid[account.id] = Boolean(cell && amount > 0 && amount - payment <= EPS);
      partial[account.id] = payment > EPS && !paid[account.id];
      total += amount;
      paidTotal += payment;
    });

    return { month, amounts, applied, paid, partial, total, paidTotal };
  });
}

export function lastMonthWithAmount(state: AppState, account: AccountId): string | null {
  const months = state.schedule[account]
    .filter((cell) => cell.amount > 0)
    .map((cell) => cell.month)
    .sort();
  return months.length ? months[months.length - 1] : null;
}

export function accountOutstanding(state: AppState, account: AccountId): number {
  return state.schedule[account].reduce(
    (sum, cell) => sum + Math.max(cell.amount - appliedFor(state, account, cell.month), 0),
    0,
  );
}

export function accountScheduled(state: AppState, account: AccountId): number {
  return state.schedule[account].reduce((sum, cell) => sum + cell.amount, 0);
}

export interface Totals {
  rows: MonthRow[];
  scheduled: number;
  paid: number;
  outstanding: number;
  peak: MonthRow | undefined;
  next: MonthRow | undefined;
  last: MonthRow | undefined;
  avg: number;
  activePlans: number;
  activeMonths: number;
}

export interface PurchaseStats {
  remaining: number | null;
  totalCost: number | null;
  progress: number | null;
  status: PaymentStatus;
  endMonth: string | null;
  paid: number;
  logged: number;
}

export function purchaseStats(state: AppState, purchase: Purchase): PurchaseStats {
  const logged = state.payments.filter((payment) => payment.purchaseId === purchase.id).length;
  const paid = Math.max(purchase.paidInstalments, 0) + logged;
  const remaining = purchase.tenure != null ? Math.max(purchase.tenure - paid, 0) : null;
  const totalCost =
    purchase.tenure != null && purchase.emi != null
      ? purchase.tenure * purchase.emi
      : purchase.totalAmount;
  const progress =
    purchase.tenure != null && purchase.tenure > 0 ? Math.min(paid / purchase.tenure, 1) : null;
  const endMonth =
    purchase.endMonth ??
    (purchase.startMonth && purchase.tenure != null
      ? addMonths(purchase.startMonth, purchase.tenure - 1)
      : null);

  let status: PaymentStatus = 'pending';
  if (purchase.tenure != null && paid >= purchase.tenure) status = 'paid';
  else if (purchase.startMonth && purchase.startMonth > CURRENT_MONTH) status = 'upcoming';

  return { remaining, totalCost, progress, status, endMonth, paid, logged };
}

export function totals(state: AppState): Totals {
  const rows = monthRows(state);
  const scheduled = rows.reduce((sum, row) => sum + row.total, 0);
  const paid = rows.reduce((sum, row) => sum + row.paidTotal, 0);
  const activeMonths = rows.filter((row) => row.total > 0);

  const peak = activeMonths.reduce<MonthRow | undefined>(
    (best, row) => (!best || row.total > best.total ? row : best),
    undefined,
  );
  const next = rows.find(
    (row) => row.month >= CURRENT_MONTH && row.total - row.paidTotal > EPS,
  );
  const last = activeMonths.length ? activeMonths[activeMonths.length - 1] : undefined;

  return {
    rows,
    scheduled,
    paid,
    outstanding: scheduled - paid,
    peak,
    next,
    last,
    avg: activeMonths.length ? scheduled / activeMonths.length : 0,
    activePlans: state.purchases.filter((purchase) => purchaseStats(state, purchase).status !== 'paid')
      .length,
    activeMonths: activeMonths.length,
  };
}

export interface Reconciliation {
  month: string;
  itemised: number;
  verified: number;
  gap: number;
}

/** Compares itemised Snapmint EMIs with the verified monthly total for their busiest month. */
export function mainReconciliation(state: AppState): Reconciliation | null {
  const mainCells = state.schedule.main.filter((cell) => cell.amount > 0);
  if (!mainCells.length) return null;
  const busiest = mainCells.reduce((best, cell) => (cell.amount > best.amount ? cell : best));
  const itemised = state.purchases
    .filter((purchase) => purchase.accountId === 'main')
    .reduce((sum, purchase) => sum + (purchase.emi ?? 0), 0);

  return {
    month: busiest.month,
    itemised,
    verified: busiest.amount,
    gap: itemised - busiest.amount,
  };
}

export interface PayoffPlan {
  account: AccountId;
  fromMonth: string;
  lumpSum: number;
  monthsRemoved: number;
  peakAfter: number;
  peakBefore: number;
  rows: Array<{ month: string; before: number; after: number }>;
}

export function payoffPlan(state: AppState, account: AccountId, fromMonth: string): PayoffPlan {
  const rows = monthRows(state).filter((row) => row.month >= fromMonth);
  const lumpSum = state.schedule[account]
    .filter((cell) => cell.month >= fromMonth)
    .reduce((sum, cell) => sum + remainingFor(state, account, cell.month), 0);

  const projected = rows.map((row) => ({
    month: row.month,
    before: row.total,
    after: Math.max(row.total - row.amounts[account], 0),
  }));

  return {
    account,
    fromMonth,
    lumpSum,
    monthsRemoved: rows.filter((row) => row.amounts[account] > 0).length,
    peakBefore: rows.reduce((max, row) => Math.max(max, row.total), 0),
    peakAfter: projected.reduce((max, row) => Math.max(max, row.after), 0),
    rows: projected,
  };
}

export function debtFreeMonths(state: AppState): number | null {
  const summary = totals(state);
  if (!summary.last) return null;
  return Math.max(monthDiff(CURRENT_MONTH, summary.last.month), 0);
}
