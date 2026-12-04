import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react';
import { seedState } from './seed';
import { appliedFor, openCellFor } from './lib/metrics';
import type { AccountId, AppState, Cell, Expense, Payment, Purchase } from './types';
import { addMonths, todayISO } from './lib/format';

const STORAGE_KEY = 'dues.tracker.v2';
const LEGACY_KEY = 'dues.tracker.v1';
const EPS = 0.005;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function withSchedule(state: AppState, account: AccountId, cells: Cell[]): AppState {
  return {
    ...state,
    schedule: {
      ...state.schedule,
      [account]: [...cells].sort((a, b) => a.month.localeCompare(b.month)),
    },
  };
}

/** Rebuilds the Osmo schedule from its purchase plan so edits stay in sync. */
function syncOsmo(state: AppState): AppState {
  const plans = state.purchases.filter(
    (purchase) =>
      purchase.accountId === 'osmo' && purchase.emi != null && purchase.startMonth && purchase.tenure != null,
  );
  if (!plans.length) return state;

  const amounts = new Map<string, number>();
  plans.forEach((plan) => {
    for (let index = 0; index < (plan.tenure ?? 0); index += 1) {
      const month = addMonths(plan.startMonth as string, index);
      amounts.set(month, (amounts.get(month) ?? 0) + (plan.emi ?? 0));
    }
  });

  const cells: Cell[] = [...amounts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, amount]) => ({ month, amount: round2(amount) }));

  return withSchedule(state, 'osmo', cells);
}

export type Action =
  | { type: 'cell/setAmount'; account: AccountId; month: string; amount: number }
  | { type: 'cell/togglePaid'; account: AccountId; month: string }
  | { type: 'cell/add'; account: AccountId; month: string; amount: number }
  | { type: 'cell/remove'; account: AccountId; month: string }
  | { type: 'month/append' }
  | { type: 'purchase/add'; purchase: Purchase }
  | { type: 'purchase/update'; id: string; patch: Partial<Purchase> }
  | { type: 'purchase/remove'; id: string }
  | { type: 'purchase/markPaid'; id: string }
  | { type: 'purchase/undoPaid'; id: string }
  | { type: 'payment/remove'; id: string }
  | { type: 'expense/add'; expense: Expense }
  | { type: 'expense/remove'; id: string }
  | { type: 'slice/credit'; value: number }
  | { type: 'state/reset' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'cell/setAmount': {
      const cells = state.schedule[action.account];
      const amount = round2(Math.max(action.amount, 0));
      const next = cells.some((cell) => cell.month === action.month)
        ? cells.map((cell) => (cell.month === action.month ? { ...cell, amount } : cell))
        : [...cells, { month: action.month, amount }];
      return withSchedule(state, action.account, next);
    }

    case 'cell/togglePaid': {
      const cell = state.schedule[action.account].find((item) => item.month === action.month);
      if (!cell) return state;

      const applied = appliedFor(state, action.account, action.month);
      if (cell.amount - applied <= EPS) {
        return {
          ...state,
          payments: state.payments.filter(
            (payment) =>
              !(payment.accountId === action.account && payment.month === action.month),
          ),
        };
      }

      const payment: Payment = {
        id: newId('pay'),
        accountId: action.account,
        month: action.month,
        amount: round2(cell.amount - applied),
        paidAt: todayISO(),
        kind: 'bulk',
      };
      return { ...state, payments: [...state.payments, payment] };
    }

    case 'cell/add': {
      if (state.schedule[action.account].some((cell) => cell.month === action.month)) return state;
      return withSchedule(state, action.account, [
        ...state.schedule[action.account],
        { month: action.month, amount: round2(action.amount) },
      ]);
    }

    case 'cell/remove':
      return {
        ...withSchedule(
          state,
          action.account,
          state.schedule[action.account].filter((cell) => cell.month !== action.month),
        ),
        payments: state.payments.filter(
          (payment) => !(payment.accountId === action.account && payment.month === action.month),
        ),
      };

    case 'month/append': {
      const allMonths = Object.values(state.schedule).flatMap((cells) =>
        cells.map((cell) => cell.month),
      );
      if (!allMonths.length) return state;
      const latest = allMonths.sort()[allMonths.length - 1];
      const nextMonth = addMonths(latest, 1);
      let next = state;
      (Object.keys(state.schedule) as AccountId[]).forEach((account) => {
        if (!next.schedule[account].some((cell) => cell.month === nextMonth)) {
          next = withSchedule(next, account, [
            ...next.schedule[account],
            { month: nextMonth, amount: 0 },
          ]);
        }
      });
      return next;
    }

    case 'purchase/add': {
      const next = { ...state, purchases: [...state.purchases, action.purchase] };
      return action.purchase.accountId === 'osmo' ? syncOsmo(next) : next;
    }

    case 'purchase/update': {
      const previous = state.purchases.find((purchase) => purchase.id === action.id);
      const next = {
        ...state,
        purchases: state.purchases.map((purchase) =>
          purchase.id === action.id ? { ...purchase, ...action.patch } : purchase,
        ),
      };
      return previous?.accountId === 'osmo' || action.patch.accountId === 'osmo'
        ? syncOsmo(next)
        : next;
    }

    case 'purchase/remove': {
      const previous = state.purchases.find((purchase) => purchase.id === action.id);
      const next = {
        ...state,
        purchases: state.purchases.filter((purchase) => purchase.id !== action.id),
      };
      return previous?.accountId === 'osmo' ? syncOsmo(next) : next;
    }

    case 'purchase/markPaid': {
      const purchase = state.purchases.find((item) => item.id === action.id);
      if (!purchase) return state;

      const logged = state.payments.filter((payment) => payment.purchaseId === purchase.id).length;
      if (purchase.tenure != null && purchase.paidInstalments + logged >= purchase.tenure) {
        return state;
      }

      const cell = openCellFor(state, purchase.accountId);
      if (!cell) return state;

      const outstanding = round2(cell.amount - appliedFor(state, purchase.accountId, cell.month));
      const amount = round2(Math.min(purchase.emi ?? outstanding, outstanding));
      if (amount <= 0) return state;

      const payment: Payment = {
        id: newId('pay'),
        accountId: purchase.accountId,
        month: cell.month,
        amount,
        paidAt: todayISO(),
        kind: 'instalment',
        purchaseId: purchase.id,
        purchaseName: purchase.name,
      };
      return { ...state, payments: [...state.payments, payment] };
    }

    case 'purchase/undoPaid': {
      const payments = state.payments.filter((payment) => payment.purchaseId === action.id);
      if (!payments.length) return state;
      const last = payments[payments.length - 1];
      return { ...state, payments: state.payments.filter((payment) => payment.id !== last.id) };
    }

    case 'payment/remove':
      return { ...state, payments: state.payments.filter((payment) => payment.id !== action.id) };

    case 'expense/add':
      return { ...state, expenses: [action.expense, ...state.expenses] };

    case 'expense/remove':
      return { ...state, expenses: state.expenses.filter((expense) => expense.id !== action.id) };

    case 'slice/credit':
      return { ...state, creditUtilized: Math.max(action.value, 0) };

    case 'state/reset':
      return seedState();

    default:
      return state;
  }
}

interface LegacyCell {
  month: string;
  amount: number;
  paid?: boolean;
  paidAt?: string | null;
}

function migrateLegacy(raw: unknown): AppState | null {
  const legacy = raw as {
    version?: number;
    purchases?: Purchase[];
    schedule?: Record<string, LegacyCell[]>;
    creditUtilized?: number;
    expenses?: Expense[];
  } | null;
  if (!legacy?.schedule) return null;

  const schedule: Record<AccountId, Cell[]> = { main: [], osmo: [], slice: [] };
  const payments: Payment[] = [];

  (Object.keys(schedule) as AccountId[]).forEach((account) => {
    (legacy.schedule?.[account] ?? []).forEach((cell) => {
      if (typeof cell.month !== 'string' || typeof cell.amount !== 'number') return;
      schedule[account].push({ month: cell.month, amount: cell.amount });
      if (cell.paid) {
        payments.push({
          id: newId('pay'),
          accountId: account,
          month: cell.month,
          amount: cell.amount,
          paidAt: cell.paidAt ?? todayISO(),
          kind: 'bulk',
        });
      }
    });
  });

  return {
    version: 2,
    purchases: Array.isArray(legacy.purchases)
      ? legacy.purchases.map((purchase) => ({
          ...purchase,
          paidInstalments: Math.max(purchase.paidInstalments ?? 0, 0),
        }))
      : seedState().purchases,
    schedule,
    creditUtilized: legacy.creditUtilized ?? 30000,
    expenses: legacy.expenses ?? [],
    payments,
  };
}

function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed?.version === 2 && Array.isArray(parsed.payments) && parsed.schedule) {
        return parsed;
      }
    }
    const legacy = window.localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const migrated = migrateLegacy(JSON.parse(legacy));
      if (migrated) return migrated;
    }
  } catch {
    // Fall through to a clean seed.
  }
  return seedState();
}

interface StoreValue {
  state: AppState;
  dispatch: Dispatch<Action>;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable (private mode / quota) — the session still works in memory.
    }
  }, [state]);

  const value = useMemo(() => ({ state, dispatch }), [state]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}
