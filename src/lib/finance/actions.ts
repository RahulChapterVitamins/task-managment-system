"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { assertNoError } from "@/lib/db/utils";
import { isDate, parseAmount, todayIST } from "@/lib/finance/format";

export type FinanceResult = { error?: string; success?: string };

export type ImportRow = {
  date: string;
  type: string;
  amount: string;
  category: string;
  note: string;
};

type Table = "finance_transactions" | "finance_budgets" | "finance_goals" | "finance_recurring";

const TABLES: Table[] = ["finance_transactions", "finance_budgets", "finance_goals", "finance_recurring"];

async function run(work: () => Promise<FinanceResult>): Promise<FinanceResult> {
  try {
    const result = await work();
    if (!result.error) {
      revalidatePath("/finance");
      revalidatePath("/");
    }
    return result;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Something went wrong." };
  }
}

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const kind = (value: string) => (value === "income" ? "income" : "expense");

export async function addTransactionAction(form: FormData) {
  return run(async () => {
    const amount = parseAmount(form.get("amount"));
    const category = text(form, "category");
    const date = text(form, "occurred_on");
    if (!amount) return { error: "Enter an amount above 0." };
    if (!category) return { error: "Category is required." };
    if (!isDate(date)) return { error: "Pick a valid date." };

    const supabase = await createClient();
    const { error } = await supabase.from("finance_transactions").insert({
      type: kind(text(form, "type")),
      amount,
      category,
      occurred_on: date,
      note: text(form, "note") || null,
    });
    assertNoError("addTransaction", { data: null, error });
    return { success: "Saved." };
  });
}

export async function importTransactionsAction(rows: ImportRow[]) {
  return run(async () => {
    if (rows.length === 0) return { error: "The file has no rows." };
    if (rows.length > 2000) return { error: "Import up to 2000 rows at a time." };

    const values = [];
    for (const [index, row] of rows.entries()) {
      const amount = parseAmount(row.amount);
      const type = row.type.trim().toLowerCase();
      if (!amount || !isDate(row.date.trim()) || (type !== "income" && type !== "expense")) {
        return { error: `Row ${index + 2} is invalid. Nothing was imported.` };
      }
      values.push({
        type: kind(type),
        amount,
        occurred_on: row.date.trim(),
        category: row.category.trim() || "Other",
        note: row.note.trim() || null,
      } as const);
    }

    const supabase = await createClient();
    const { error } = await supabase.from("finance_transactions").insert(values);
    assertNoError("importTransactions", { data: null, error });
    return { success: `Imported ${values.length} rows.` };
  });
}

export async function saveBudgetAction(form: FormData) {
  return run(async () => {
    const limit = parseAmount(form.get("monthly_limit"));
    const category = text(form, "category");
    if (!limit || !category) return { error: "Category and limit are required." };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Please sign in again." };

    const { error } = await supabase
      .from("finance_budgets")
      .upsert({ user_id: user.id, category, monthly_limit: limit }, { onConflict: "user_id,category" });
    assertNoError("saveBudget", { data: null, error });
    return { success: "Budget saved." };
  });
}

export async function addGoalAction(form: FormData) {
  return run(async () => {
    const target = parseAmount(form.get("target_amount"));
    const name = text(form, "name");
    const date = text(form, "target_date");
    if (!target || !name) return { error: "Name and target amount are required." };
    if (date && !isDate(date)) return { error: "Pick a valid date." };

    const supabase = await createClient();
    const { error } = await supabase.from("finance_goals").insert({
      name,
      target_amount: target,
      saved_amount: parseAmount(form.get("saved_amount")) ?? 0,
      target_date: date || null,
    });
    assertNoError("addGoal", { data: null, error });
    return { success: "Goal added." };
  });
}

export async function addSavingAction(goalId: string, form: FormData) {
  return run(async () => {
    const raw = Number(text(form, "amount"));
    if (!Number.isFinite(raw) || raw === 0) return { error: "Enter an amount." };

    const supabase = await createClient();
    const goal = await supabase.from("finance_goals").select("saved_amount").eq("id", goalId).single();
    if (goal.error) return { error: goal.error.message };

    const saved = Math.max(0, Math.round((Number(goal.data.saved_amount) + raw) * 100) / 100);
    const { error } = await supabase.from("finance_goals").update({ saved_amount: saved }).eq("id", goalId);
    assertNoError("addSaving", { data: null, error });
    return { success: "Updated." };
  });
}

export async function addRecurringAction(form: FormData) {
  return run(async () => {
    const amount = parseAmount(form.get("amount"));
    const title = text(form, "title");
    const category = text(form, "category");
    const day = Number(text(form, "day_of_month"));
    if (!amount || !title || !category) return { error: "Title, amount and category are required." };
    if (!Number.isInteger(day) || day < 1 || day > 31) return { error: "Day must be 1 to 31." };

    const supabase = await createClient();
    const { error } = await supabase.from("finance_recurring").insert({
      title,
      category,
      amount,
      day_of_month: day,
      type: kind(text(form, "type")),
    });
    assertNoError("addRecurring", { data: null, error });
    return { success: "Added." };
  });
}

/** Records this month's payment once, even if clicked twice. */
export async function postRecurringAction(id: string) {
  return run(async () => {
    const today = todayIST();
    const monthStart = `${today.slice(0, 7)}-01`;
    const supabase = await createClient();

    const before = await supabase.from("finance_recurring").select("*").eq("id", id).single();
    if (before.error) return { error: before.error.message };

    const claim = await supabase
      .from("finance_recurring")
      .update({ last_posted_month: monthStart })
      .eq("id", id)
      .or(`last_posted_month.is.null,last_posted_month.lt.${monthStart}`)
      .select("id");
    if (claim.error) return { error: claim.error.message };
    if (!claim.data?.length) return { error: "Already recorded this month." };

    const item = before.data;
    const { error } = await supabase.from("finance_transactions").insert({
      type: item.type,
      amount: item.amount,
      category: item.category,
      note: item.title,
      occurred_on: today,
      recurring_id: item.id,
    });

    if (error) {
      await supabase
        .from("finance_recurring")
        .update({ last_posted_month: item.last_posted_month })
        .eq("id", id);
      return { error: error.message };
    }
    return { success: "Recorded." };
  });
}

export async function deleteFinanceRowAction(table: Table, id: string) {
  return run(async () => {
    if (!TABLES.includes(table)) return { error: "Unknown item." };
    const supabase = await createClient();
    const { error } = await supabase.from(table).delete().eq("id", id);
    assertNoError("deleteFinanceRow", { data: null, error });
    return { success: "Deleted." };
  });
}
