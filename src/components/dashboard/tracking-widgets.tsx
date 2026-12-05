import Link from "next/link";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getDailyPriorities, getIncompleteDailyTaskIds, getTodayStreak } from "@/lib/db/daily";
import { getBudgets, getTransactions } from "@/lib/db/finance";
import { formatMoney, todayIST } from "@/lib/finance/format";

export async function TrackingWidgets() {
  const today = todayIST();
  const month = today.slice(0, 7);
  // Same date rule as the Today page, so both show the same priorities.
  const taskDate = new Date().toISOString().slice(0, 10);

  const [tasks, money] = await Promise.all([
    Promise.all([getDailyPriorities(taskDate), getIncompleteDailyTaskIds(taskDate), getTodayStreak(taskDate)]).catch(() => null),
    Promise.all([getTransactions(month, month), getBudgets()]).catch(() => null),
  ]);

  const planned = tasks?.[0].length ?? 0;
  const done = planned - (tasks?.[1].length ?? 0);
  const expenses = money?.[0].filter((r) => r.type === "expense") ?? [];
  const sum = (rows: typeof expenses) => rows.reduce((s, r) => s + Math.round(Number(r.amount) * 100), 0) / 100;
  const spent = sum(expenses);
  const budget = money?.[1].reduce((s, b) => s + Number(b.monthly_limit), 0) ?? 0;
  const budgeted = new Set(money?.[1].map((b) => b.category));
  const budgetSpent = sum(expenses.filter((r) => budgeted.has(r.category)));

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <Widget
        href="/today"
        label={tasks ? `Today’s priorities · ${tasks[2]} day streak` : "Today’s priorities"}
        value={tasks ? `${done} / ${planned} done` : "Unavailable"}
        percent={planned ? Math.round((done / planned) * 100) : 0}
      />
      <Widget
        href="/finance"
        label="Spent this month"
        value={money ? formatMoney(spent) : "Set up Finance"}
      />
      <Widget
        href="/finance?tab=budgets"
        label="Budget used"
        value={!money ? "Set up Finance" : budget ? `${Math.round((budgetSpent / budget) * 100)}% of ${formatMoney(budget)}` : "No budget yet"}
        percent={budget ? Math.round((budgetSpent / budget) * 100) : 0}
      />
    </div>
  );
}

function Widget({ href, label, value, percent }: { href: string; label: string; value: string; percent?: number }) {
  return (
    <Link href={href} className="mac-surface block min-w-0 p-4 hover:border-primary">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold tabular-nums">{value}</p>
      {percent !== undefined && <ProgressBar size="sm" value={percent} className="mt-2" />}
    </Link>
  );
}
