"use client";

import { useRef, useState, useTransition } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addGoalAction,
  addRecurringAction,
  addSavingAction,
  addTransactionAction,
  deleteFinanceRowAction,
  importTransactionsAction,
  postRecurringAction,
  saveBudgetAction,
  type FinanceResult,
  type ImportRow,
} from "@/lib/finance/actions";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, todayIST } from "@/lib/finance/format";
import type { FinanceTransaction } from "@/lib/types/database";

const fieldClass =
  "w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FinanceResult>({});

  function runAction(action: () => Promise<FinanceResult>, onSuccess?: () => void) {
    setResult({});
    startTransition(async () => {
      const next = await action();
      setResult(next);
      if (!next.error) onSuccess?.();
    });
  }

  return { pending, result, runAction };
}

function Message({ result }: { result: FinanceResult }) {
  if (result.error) return <p role="alert" className="text-sm text-danger">{result.error}</p>;
  if (result.success) return <p role="status" className="text-sm text-success">{result.success}</p>;
  return null;
}

/** Keeps typed values when saving fails; clears the form only on success. */
function ActionForm({
  action,
  submitLabel,
  children,
  onDone,
}: {
  action: (form: FormData) => Promise<FinanceResult>;
  submitLabel: string;
  children: React.ReactNode;
  onDone?: () => void;
}) {
  const { pending, result, runAction } = useAction();

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        runAction(() => action(data), () => {
          form.reset();
          onDone?.();
        });
      }}
    >
      {children}
      <Message result={result} />
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Saving..." : submitLabel}
      </Button>
    </form>
  );
}

function TypeAndCategory() {
  const [type, setType] = useState("expense");
  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="block text-sm text-muted">
        <span className="mb-2 block">Type</span>
        <select name="type" value={type} onChange={(e) => setType(e.target.value)} className={fieldClass}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </label>
      <label className="block text-sm text-muted">
        <span className="mb-2 block">Category</span>
        <select name="category" key={type} className={fieldClass}>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
    </div>
  );
}

export function TransactionForm({ onDone }: { onDone?: () => void }) {
  return (
    <ActionForm action={addTransactionAction} submitLabel="Add transaction" onDone={onDone}>
      <Input label="Amount (₹)" name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" required autoFocus={!!onDone} />
      <TypeAndCategory />
      <Input label="Date" name="occurred_on" type="date" defaultValue={todayIST()} required suppressHydrationWarning />
      <Input label="Note (optional)" name="note" />
    </ActionForm>
  );
}

export function BudgetForm() {
  return (
    <ActionForm action={saveBudgetAction} submitLabel="Save budget">
      <label className="block text-sm text-muted">
        <span className="mb-2 block">Category</span>
        <select name="category" className={fieldClass}>
          {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <Input label="Monthly limit (₹)" name="monthly_limit" type="number" step="0.01" min="0.01" required />
    </ActionForm>
  );
}

export function GoalForm() {
  return (
    <ActionForm action={addGoalAction} submitLabel="Add goal">
      <Input label="Goal name" name="name" placeholder="e.g. Emergency fund" required />
      <Input label="Target amount (₹)" name="target_amount" type="number" step="0.01" min="0.01" required />
      <Input label="Already saved (₹)" name="saved_amount" type="number" step="0.01" min="0" />
      <Input label="Target date (optional)" name="target_date" type="date" />
    </ActionForm>
  );
}

export function SavingForm({ goalId }: { goalId: string }) {
  return (
    <ActionForm action={addSavingAction.bind(null, goalId)} submitLabel="Update savings">
      <Input name="amount" type="number" step="0.01" placeholder="Add amount (use - to withdraw)" aria-label="Amount to add" required />
    </ActionForm>
  );
}

export function RecurringForm() {
  return (
    <ActionForm action={addRecurringAction} submitLabel="Add recurring item">
      <Input label="Title" name="title" placeholder="e.g. House rent" required />
      <Input label="Amount (₹)" name="amount" type="number" step="0.01" min="0.01" required />
      <TypeAndCategory />
      <Input label="Day of month" name="day_of_month" type="number" min="1" max="31" required />
    </ActionForm>
  );
}

export function PostRecurringButton({ id, done }: { id: string; done: boolean }) {
  const { pending, result, runAction } = useAction();

  return (
    <div className="flex flex-col items-end gap-1">
      <Button size="sm" variant="secondary" disabled={done || pending} onClick={() => runAction(() => postRecurringAction(id))}>
        {done ? "Recorded" : pending ? "Saving..." : "Record"}
      </Button>
      {result.error && <Message result={result} />}
    </div>
  );
}

export function DeleteButton({ table, id, label }: { table: Parameters<typeof deleteFinanceRowAction>[0]; id: string; label: string }) {
  const { pending, result, runAction } = useAction();

  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`Delete ${label}`}
      title={result.error ?? "Delete"}
      onClick={() => {
        if (window.confirm(`Delete ${label}?`)) runAction(() => deleteFinanceRowAction(table, id));
      }}
      className="rounded-md p-2 text-muted hover:bg-card-hover hover:text-danger disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

function parseCsv(source: string) {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const input = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (input[i + 1] === '"') cell += input[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === "," || char === "\n") {
      rows[rows.length - 1].push(cell);
      cell = "";
      if (char === "\n") rows.push([]);
    } else cell += char;
  }
  rows[rows.length - 1].push(cell);
  return rows.filter((row) => row.some((value) => value.trim()));
}

function csvCell(value: string | number) {
  let out = String(value);
  // Stop spreadsheet apps from running text cells as formulas.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(out)) out = `'${out}`;
  return `"${out.replace(/"/g, '""')}"`;
}

export function CsvTools({ rows, month }: { rows: FinanceTransaction[]; month: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { pending, result, runAction } = useAction();

  function download() {
    const lines = [
      ["date", "type", "amount", "category", "note"],
      ...rows.map((r) => [r.occurred_on, r.type, Number(r.amount), r.category, r.note ?? ""]),
    ].map((line) => line.map(csvCell).join(","));
    const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `expenses-${month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function upload(file: File) {
    const [head = [], ...body] = parseCsv(await file.text());
    const columns = head.map((h) => h.trim().toLowerCase());
    const keys = ["date", "type", "amount", "category", "note"] as const;
    runAction(async () => {
      if (!["date", "type", "amount"].every((k) => columns.includes(k))) {
        return { error: "CSV needs columns: date, type, amount, category, note." };
      }
      return importTransactionsAction(
        body.map((line) =>
          Object.fromEntries(keys.map((k) => [k, line[columns.indexOf(k)] ?? ""])) as ImportRow
        )
      );
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="secondary" onClick={download} disabled={rows.length === 0} className="gap-2">
        <Download className="h-4 w-4" /> Export CSV
      </Button>
      <Button size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={pending} className="gap-2">
        <Upload className="h-4 w-4" /> {pending ? "Importing..." : "Import CSV"}
      </Button>
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      <span className="text-xs text-muted">Columns: date (YYYY-MM-DD), type, amount, category, note</span>
      <Message result={result} />
    </div>
  );
}
