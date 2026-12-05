export const EXPENSE_CATEGORIES = [
  "Food", "Groceries", "Rent", "Transport", "Bills", "Shopping", "Health",
  "Education", "Entertainment", "Travel", "EMI", "Subscriptions", "Investment", "Other",
];

export const INCOME_CATEGORIES = ["Salary", "Freelance", "Business", "Interest", "Gift", "Other"];

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

export function formatMoney(value: number) {
  return inr.format(value);
}

/** Today as YYYY-MM-DD in India time, independent of the server's timezone. */
export function todayIST(now: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}

export function isMonth(value: string | undefined): value is string {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function monthLabel(month: string, style: "long" | "short" = "long") {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", {
    month: style,
    year: style === "long" ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

export function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Returns a positive amount rounded to paise, or null. */
export function parseAmount(value: unknown) {
  const n = Math.round(Number(String(value ?? "").replace(/[,₹\s]/g, "")) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n < 1e12 ? n : null;
}

/** Monthly saving needed to reach a goal by its date. */
export function monthlyNeeded(target: number, saved: number, targetDate: string | null, today: string) {
  const left = target - saved;
  if (left <= 0 || !targetDate) return null;
  const [ty, tm] = targetDate.split("-").map(Number);
  const [y, m] = today.split("-").map(Number);
  return left / Math.max(1, (ty - y) * 12 + (tm - m));
}
