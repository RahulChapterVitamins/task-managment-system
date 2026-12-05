import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  BudgetForm,
  CsvTools,
  DeleteButton,
  GoalForm,
  PostRecurringButton,
  RecurringForm,
  SavingForm,
  TransactionForm,
} from "@/components/finance/forms";
import { getBudgets, getGoals, getRecurring, getTransactions } from "@/lib/db/finance";
import { formatMoney, isMonth, monthLabel, monthlyNeeded, shiftMonth, todayIST } from "@/lib/finance/format";
import { cn } from "@/lib/utils/cn";
import type { FinanceTransaction } from "@/lib/types/database";

const TABS = ["overview", "transactions", "budgets", "goals", "recurring"] as const;

function total(rows: FinanceTransaction[], type: "income" | "expense") {
  return rows.reduce((sum, r) => (r.type === type ? sum + Math.round(Number(r.amount) * 100) : sum), 0) / 100;
}

function byCategory(rows: FinanceTransaction[]) {
  const map = new Map<string, number>();
  for (const r of rows) {
    if (r.type === "expense") map.set(r.category, (map.get(r.category) ?? 0) + Number(r.amount));
  }
  return [...map].sort((a, b) => b[1] - a[1]);
}

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; month?: string }>;
}) {
  const params = await searchParams;
  const today = todayIST();
  const month = isMonth(params.month) ? params.month : today.slice(0, 7);
  const tab = TABS.find((t) => t === params.tab) ?? "overview";

  let data;
  try {
    data = await Promise.all([
      getTransactions(shiftMonth(month, -5), month),
      getBudgets(),
      getGoals(),
      getRecurring(),
    ]);
  } catch (error) {
    return (
      <>
        <PageHeader title="Finance" description="Your private money tracker" />
        <div className="p-4 sm:p-8">
          <Panel title="Finance could not load">
            <p className="text-sm text-muted">
              If this is the first run, execute <code>src/supabase/migrations/007_finance.sql</code> in the Supabase SQL Editor, then refresh.
            </p>
            <p className="mt-2 text-xs text-danger">{error instanceof Error ? error.message : "Unknown error"}</p>
          </Panel>
        </div>
      </>
    );
  }

  const [history, budgets, goals, recurring] = data;
  const rows = history.filter((r) => r.occurred_on.startsWith(month));
  const income = total(rows, "income");
  const expense = total(rows, "expense");
  const categories = byCategory(rows);
  const spent = new Map(categories);
  const trend = Array.from({ length: 6 }, (_, i) => {
    const m = shiftMonth(month, i - 5);
    const inMonth = history.filter((r) => r.occurred_on.startsWith(m));
    return { month: m, income: total(inMonth, "income"), expense: total(inMonth, "expense") };
  });
  const trendMax = Math.max(1, ...trend.flatMap((t) => [t.income, t.expense]));
  const href = (t: string, m = month) => `/finance?tab=${t}&month=${m}`;

  return (
    <>
      <PageHeader
        title="Finance"
        description="Your private money tracker"
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-1">
            <Link href={href(tab, shiftMonth(month, -1))} aria-label="Previous month" className="rounded-md p-1.5 hover:bg-card-hover">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
            <Link href={href(tab, shiftMonth(month, 1))} aria-label="Next month" className="rounded-md p-1.5 hover:bg-card-hover">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        }
      />

      <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6 lg:p-8 animate-fade-in">
        <nav aria-label="Finance sections" className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1">
          {TABS.map((t) => (
            <Link
              key={t}
              href={href(t)}
              className={cn(
                "flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-center text-sm font-medium capitalize",
                t === tab ? "bg-primary text-primary-foreground shadow-sm" : "text-muted hover:text-foreground"
              )}
            >
              {t}
            </Link>
          ))}
        </nav>

        {tab === "overview" && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Income" value={formatMoney(income)} tone="text-success" />
              <Stat label="Expenses" value={formatMoney(expense)} tone="text-danger" />
              <Stat label="Net savings" value={formatMoney(income - expense)} tone={income >= expense ? "text-foreground" : "text-danger"} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Spending by category">
                {categories.length === 0 ? <Empty text="No expenses this month." /> : (
                  <ul className="space-y-3">
                    {categories.map(([name, amount]) => (
                      <li key={name}>
                        <Row left={name} right={formatMoney(amount)} />
                        <ProgressBar size="sm" value={Math.round((amount / expense) * 100)} />
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
              <Panel title="Last 6 months">
                <ul className="space-y-3">
                  {trend.map((t) => (
                    <li key={t.month}>
                      <Row left={monthLabel(t.month, "short")} right={`${formatMoney(t.income)} in · ${formatMoney(t.expense)} out`} />
                      <div className="space-y-1">
                        <div className="h-1.5 rounded-full bg-success" style={{ width: `${(t.income / trendMax) * 100}%` }} />
                        <div className="h-1.5 rounded-full bg-danger" style={{ width: `${(t.expense / trendMax) * 100}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          </>
        )}

        {tab === "transactions" && (
          <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
            <Panel title="Add transaction"><TransactionForm /></Panel>
            <Panel title={`${rows.length} transactions`}>
              <CsvTools rows={rows} month={month} />
              {rows.length === 0 ? <Empty text="Nothing recorded this month." /> : (
                <ul className="mt-3 divide-y divide-border">
                  {rows.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{r.note || r.category}</p>
                        <p className="text-xs text-muted">{r.occurred_on} · {r.category}</p>
                      </div>
                      <span className={cn("text-sm font-semibold tabular-nums", r.type === "income" ? "text-success" : "text-foreground")}>
                        {r.type === "income" ? "+" : "−"}{formatMoney(Number(r.amount))}
                      </span>
                      <DeleteButton table="finance_transactions" id={r.id} label="transaction" />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}

        {tab === "budgets" && (
          <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
            <Panel title="Set a budget"><BudgetForm /></Panel>
            <Panel title="Monthly budgets">
              {budgets.length === 0 ? <Empty text="No budgets yet." /> : (
                <ul className="space-y-4">
                  {budgets.map((b) => {
                    const used = spent.get(b.category) ?? 0;
                    const percent = Math.round((used / Number(b.monthly_limit)) * 100);
                    return (
                      <li key={b.id} className="flex items-center gap-3">
                        <div className="min-w-0 flex-1">
                          <Row left={b.category} right={`${formatMoney(used)} of ${formatMoney(Number(b.monthly_limit))}`} />
                          <ProgressBar size="sm" value={percent} />
                          {percent >= 80 && (
                            <p className={cn("mt-1 text-xs", percent > 100 ? "text-danger" : "text-warning")}>
                              {percent > 100 ? `Over budget (${percent}%)` : `${percent}% used`}
                            </p>
                          )}
                        </div>
                        <DeleteButton table="finance_budgets" id={b.id} label={`${b.category} budget`} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        )}

        {tab === "goals" && (
          <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
            <Panel title="New goal"><GoalForm /></Panel>
            <div className="grid gap-4 sm:grid-cols-2">
              {goals.length === 0 && <Panel title="Goals"><Empty text="No goals yet." /></Panel>}
              {goals.map((g) => {
                const target = Number(g.target_amount);
                const saved = Number(g.saved_amount);
                const need = monthlyNeeded(target, saved, g.target_date, today);
                return (
                  <Panel key={g.id} title={g.name} action={<DeleteButton table="finance_goals" id={g.id} label={g.name} />}>
                    <Row left={formatMoney(saved)} right={`of ${formatMoney(target)}`} />
                    <ProgressBar value={Math.round((saved / target) * 100)} showLabel />
                    <p className="my-3 text-xs text-muted">
                      {saved >= target
                        ? "Goal reached"
                        : need
                          ? `Save ${formatMoney(Math.ceil(need))} per month until ${g.target_date}${g.target_date! < today ? " (date passed)" : ""}`
                          : "No target date"}
                    </p>
                    <SavingForm goalId={g.id} />
                  </Panel>
                );
              })}
            </div>
          </div>
        )}

        {tab === "recurring" && (
          <div className="grid items-start gap-4 lg:grid-cols-[20rem_1fr]">
            <Panel title="New recurring item"><RecurringForm /></Panel>
            <Panel title="Rent, EMIs and subscriptions">
              <p className="mb-2 text-xs text-muted">“Record” adds this month’s payment, dated today.</p>
              {recurring.length === 0 ? <Empty text="Nothing recurring yet." /> : (
                <ul className="divide-y divide-border">
                  {recurring.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{r.title}</p>
                        <p className="text-xs text-muted">Day {r.day_of_month} · {r.category} · {r.type}</p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{formatMoney(Number(r.amount))}</span>
                      <PostRecurringButton id={r.id} done={!!r.last_posted_month && r.last_posted_month.slice(0, 7) >= today.slice(0, 7)} />
                      <DeleteButton table="finance_recurring" id={r.id} label={r.title} />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        )}
      </div>
    </>
  );
}

function Panel({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mac-surface min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="truncate text-sm font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="mac-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone)}>{value}</p>
    </div>
  );
}

function Row({ left, right }: { left: string; right: string }) {
  return (
    <div className="mb-1 flex justify-between gap-3 text-sm">
      <span className="truncate">{left}</span>
      <span className="text-right tabular-nums text-muted">{right}</span>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-4 text-sm text-muted">{text}</p>;
}
