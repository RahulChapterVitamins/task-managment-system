"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckSquare, IndianRupee, Search, SunMoon, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TransactionForm } from "@/components/finance/forms";
import { useTheme } from "@/components/theme/theme-provider";
import { createTaskAction, type ActionState } from "@/lib/tasks/actions";
import { mainNav } from "@/lib/navigation";
import { cn } from "@/lib/utils/cn";
import type { Workspace } from "@/lib/types/app";

export const OPEN_PALETTE_EVENT = "taskflow:palette";

type View = "closed" | "search" | "expense" | "task";
type Command = { label: string; hint?: string; icon: LucideIcon; run: () => void };

export function CommandPalette() {
  const router = useRouter();
  const { toggleTheme } = useTheme();
  const [view, setView] = useState<View>("closed");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const close = useCallback(() => setView("closed"), []);

  const open = useCallback((next: View) => {
    setQuery("");
    setIndex(0);
    setView(next);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        open("search");
        return;
      }
      const target = event.target as HTMLElement;
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (target.closest("input, textarea, select, [contenteditable=true], [role=dialog]")) return;
      if (document.querySelector("[role=dialog]")) return;
      const key = event.key.toLowerCase();
      if (key === "e" || key === "t") {
        event.preventDefault();
        open(key === "e" ? "expense" : "task");
      }
    }
    const onOpen = () => open("search");
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
    };
  }, [open]);

  const commands: Command[] = [
    { label: "Add expense or income", hint: "E", icon: IndianRupee, run: () => open("expense") },
    { label: "Add task", hint: "T", icon: CheckSquare, run: () => open("task") },
    ...mainNav.map((item) => ({
      label: `Go to ${item.label}`,
      icon: item.icon,
      run: () => {
        close();
        router.push(item.href);
      },
    })),
    { label: "Toggle light / dark", icon: SunMoon, run: () => { toggleTheme(); close(); } },
  ];
  const matches = commands.filter((c) => c.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <Modal open={view === "search"} onClose={close} title="Quick actions">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <Input
            autoFocus
            aria-label="Search actions"
            placeholder="Type a command..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                const step = e.key === "ArrowDown" ? 1 : -1;
                setIndex((i) => (i + step + matches.length) % Math.max(1, matches.length));
              } else if (e.key === "Enter") {
                e.preventDefault();
                matches[index]?.run();
              }
            }}
          />
        </div>
        <ul className="mt-3 space-y-0.5">
          {matches.length === 0 && <li className="px-3 py-2 text-sm text-muted">No matches</li>}
          {matches.map(({ label, hint, icon: Icon, run }, i) => (
            <li key={label}>
              <button
                type="button"
                onClick={run}
                onMouseEnter={() => setIndex(i)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm",
                  i === index ? "bg-primary text-primary-foreground" : "text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{label}</span>
                {hint && <kbd className="text-xs opacity-70">{hint}</kbd>}
              </button>
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={view === "expense"} onClose={close} title="New transaction" size="sm">
        <TransactionForm onDone={close} />
      </Modal>

      <Modal open={view === "task"} onClose={close} title="New task" size="sm">
        <QuickTaskForm onDone={close} />
      </Modal>
    </>
  );
}

function QuickTaskForm({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState<ActionState>({});
  const [pending, setPending] = useState(false);

  return (
    <form
      className="space-y-3"
      action={async (form) => {
        setPending(true);
        const workspace = String(form.get("workspace")) as Workspace;
        // A successful create redirects to the new task and returns nothing.
        const result = await createTaskAction(workspace, {}, form);
        setPending(false);
        if (result?.error) setState(result);
        else onDone();
      }}
    >
      <Input label="Title" name="title" required autoFocus />
      <label className="block text-sm text-muted">
        <span className="mb-2 block">Workspace</span>
        <select name="workspace" className="w-full rounded-lg border border-border bg-background px-4 py-3 text-foreground">
          <option value="office">Office</option>
          <option value="personal">Personal</option>
        </select>
      </label>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creating..." : "Create task"}
      </Button>
    </form>
  );
}
