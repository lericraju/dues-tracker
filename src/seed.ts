import type { AccountId, AccountMeta, AppState, Cell, Purchase } from './types';

export const ACCOUNTS: AccountMeta[] = [
  { id: 'main', name: 'Main Snapmint', short: 'Main', provider: 'Snapmint' },
  { id: 'osmo', name: 'Snapmint · Osmo Pocket 3', short: 'Osmo', provider: 'Snapmint' },
  { id: 'slice', name: 'Slice Credit UPI', short: 'Slice', provider: 'Slice' },
];

/** Verified Snapmint monthly totals — the source of truth for account 1. */
const MAIN_SCHEDULE: Array<[string, number]> = [
  ['2026-12', 19147.2],
  ['2027-01', 10841.24],
  ['2027-02', 10841.24],
  ['2027-03', 5472.24],
  ['2027-04', 5472.24],
  ['2027-05', 4408.12],
  ['2027-06', 1336.04],
  ['2027-07', 1336.04],
  ['2027-08', 1336.04],
];

const OSMO_MONTHS = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'];
const SLICE_MONTHS = ['2026-12', '2027-01', '2027-02'];

function cell(month: string, amount: number): Cell {
  return { month, amount };
}

const MAIN_PURCHASES: Array<Pick<Purchase, 'id' | 'name' | 'emi' | 'note'>> = [
  { id: 'iqoo-z7-pro', name: 'iQOO Z7 Pro 5G (256 GB)', emi: 1336.04 },
  { id: 'honor-7x', name: 'Honor 7X (32 GB)', emi: 333 },
  { id: 'osmo-action-4', name: 'DJI Osmo Action 4 Standard Combo', emi: 3072.08 },
  {
    id: 'chelsea-boots',
    name: 'Classic Chelsea Boots',
    emi: 562.25,
    note: 'Amount flagged for verification: itemised EMIs total ₹22.00 more than the verified December figure.',
  },
  { id: 'virtual-plan-1', name: 'Virtual… Plan 1', emi: 1065.12, note: 'Name truncated in the source screenshot.' },
  { id: 'personal-loan', name: 'Personal Loan', emi: 1904.71 },
  { id: 'virtual-plan-2', name: 'Virtual… Plan 2', emi: 3696, note: 'Name truncated in the source screenshot.' },
  { id: 'aoc-monitor', name: 'AOC 21.5-inch Monitor', emi: 870 },
  { id: 'zepto-pay-later', name: 'Zepto Pay Later', emi: 6330 },
];

export function seedState(): AppState {
  const mainPurchases: Purchase[] = MAIN_PURCHASES.map((purchase) => ({
    id: purchase.id,
    accountId: 'main',
    name: purchase.name,
    emi: purchase.emi,
    totalAmount: null,
    tenure: null,
    paidInstalments: 0,
    startMonth: '2026-12',
    endMonth: null,
    verified: false,
    note: purchase.note,
  }));

  const osmoPurchase: Purchase = {
    id: 'osmo-pocket-3',
    accountId: 'osmo',
    name: 'DJI Osmo Pocket 3',
    emi: 4766,
    totalAmount: 28596,
    tenure: 6,
    paidInstalments: 0,
    startMonth: '2026-12',
    endMonth: '2027-05',
    verified: true,
    note: 'Six instalments of ₹4,766, December 2026 to May 2027.',
  };

  const slicePurchase: Purchase = {
    id: 'slice-utilised',
    accountId: 'slice',
    name: 'Slice Credit UPI · Utilised',
    emi: 10000,
    totalAmount: 30000,
    tenure: 3,
    paidInstalments: 0,
    startMonth: '2026-12',
    endMonth: '2027-02',
    verified: false,
    note: 'Repayment split is unconfirmed. Equal split assumed — edit the monthly split in the tracker.',
  };

  const schedule: Record<AccountId, Cell[]> = {
    main: MAIN_SCHEDULE.map(([month, amount]) => cell(month, amount)),
    osmo: OSMO_MONTHS.map((month) => cell(month, 4766)),
    slice: SLICE_MONTHS.map((month) => cell(month, 10000)),
  };

  return {
    version: 2,
    purchases: [...mainPurchases, osmoPurchase, slicePurchase],
    schedule,
    creditUtilized: 30000,
    expenses: [],
    payments: [],
  };
}
