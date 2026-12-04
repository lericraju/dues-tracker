const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const inr2 = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inr0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function fmt(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—';
  return `₹${inr2.format(value)}`;
}

export function fmt0(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—';
  return `₹${inr0.format(value)}`;
}

export function parseMonth(month: string): { year: number; index: number } {
  const [year, index] = month.split('-').map(Number);
  return { year, index };
}

export function monthLabel(month: string): string {
  const { year, index } = parseMonth(month);
  return `${MONTH_NAMES[index - 1]} ${year}`;
}

export function monthShort(month: string): string {
  const { index } = parseMonth(month);
  return MONTH_NAMES[index - 1];
}

export function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function addMonths(month: string, count: number): string {
  const { year, index } = parseMonth(month);
  const total = year * 12 + (index - 1) + count;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** Whole months from a to b (b - a). */
export function monthDiff(a: string, b: string): number {
  const from = parseMonth(a);
  const to = parseMonth(b);
  return to.year * 12 + to.index - (from.year * 12 + from.index);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function dateLabel(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function toNumber(input: string): number | null {
  const cleaned = input.replace(/[^0-9.]/g, '');
  if (cleaned.trim() === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

export function monthsUntil(month: string): number {
  return monthDiff(monthKey(new Date()), month);
}
