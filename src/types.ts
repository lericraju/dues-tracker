export type AccountId = 'main' | 'osmo' | 'slice';

export interface AccountMeta {
  id: AccountId;
  name: string;
  short: string;
  provider: string;
}

/** A scheduled commitment for one account in one month. Money paid lives in the ledger. */
export interface Cell {
  month: string; // YYYY-MM
  amount: number;
}

export type PaymentKind = 'bulk' | 'instalment';

/** Every rupee paid is recorded here — either a whole month or a single instalment. */
export interface Payment {
  id: string;
  accountId: AccountId;
  month: string;
  amount: number;
  paidAt: string;
  kind: PaymentKind;
  purchaseId?: string;
  purchaseName?: string;
}

export interface Purchase {
  id: string;
  accountId: AccountId;
  name: string;
  emi: number | null;
  totalAmount: number | null;
  tenure: number | null;
  /** Instalments paid before this tracker started. Ledger payments are added on top. */
  paidInstalments: number;
  startMonth: string | null;
  endMonth: string | null;
  verified: boolean;
  note?: string;
}

export interface Expense {
  id: string;
  name: string;
  amount: number;
  month: string;
}

export interface AppState {
  version: 2;
  purchases: Purchase[];
  schedule: Record<AccountId, Cell[]>;
  creditUtilized: number;
  expenses: Expense[];
  payments: Payment[];
}

export type PaymentStatus = 'paid' | 'pending' | 'upcoming';
