import { createClient } from "@/lib/supabase/server";
import { assertList } from "@/lib/db/utils";
import { shiftMonth } from "@/lib/finance/format";
import type { FinanceTransaction } from "@/lib/types/database";

const PAGE = 1000;

/** Transactions from the start of `fromMonth` up to the end of `toMonth`. */
export async function getTransactions(
  fromMonth: string,
  toMonth: string
): Promise<FinanceTransaction[]> {
  const supabase = await createClient();
  const rows: FinanceTransaction[] = [];

  // Supabase caps each response, so read in pages to keep totals correct.
  for (let start = 0; ; start += PAGE) {
    const result = await supabase
      .from("finance_transactions")
      .select("*")
      .gte("occurred_on", `${fromMonth}-01`)
      .lt("occurred_on", `${shiftMonth(toMonth, 1)}-01`)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(start, start + PAGE - 1);
    const page = assertList("getTransactions", result);
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function getBudgets() {
  const supabase = await createClient();
  return assertList(
    "getBudgets",
    await supabase.from("finance_budgets").select("*").order("category")
  );
}

export async function getGoals() {
  const supabase = await createClient();
  return assertList(
    "getGoals",
    await supabase.from("finance_goals").select("*").order("created_at")
  );
}

export async function getRecurring() {
  const supabase = await createClient();
  return assertList(
    "getRecurring",
    await supabase.from("finance_recurring").select("*").order("day_of_month")
  );
}
