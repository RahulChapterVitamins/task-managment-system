"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, CheckCircle2, Circle, Flame, History, Play, Plus, X } from "lucide-react";
import { TaskStatusSelect } from "@/components/tasks/task-status-select";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  addTaskToTodayAction,
  carryOverYesterdayAction,
  createTodayTaskAction,
  quickStartSessionAction,
  removeTaskFromTodayAction,
  reorderTodayTasksAction,
} from "@/lib/daily/actions";
import { updateTaskStatusAction } from "@/lib/tasks/actions";
import type { TaskListItem } from "@/lib/db/queries";
import type { Workspace } from "@/lib/types/app";
import { cn } from "@/lib/utils/cn";

type SessionChip = { id: string; title: string; done: boolean; progress: number };

type Props = {
  date: string;
  tasks: TaskListItem[];
  available: TaskListItem[];
  streak: number;
  sessions: SessionChip[];
  selectedId: string | null;
  children: React.ReactNode;
};

const fieldClass =
  "min-w-0 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30";

export function MyDayBoard({ date, tasks, available, streak, sessions, selectedId, children }: Props) {
  const router = useRouter();
  const [panel, setPanel] = useState<"tasks" | "session">("tasks");
  const [filter, setFilter] = useState<"all" | Workspace>("all");
  const [workspace, setWorkspace] = useState<Workspace>("office");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const shown = tasks.filter((t) => filter === "all" || t.workspace === filter);
  const open = shown.filter((t) => t.status !== "done");
  const finished = shown.filter((t) => t.status === "done");
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  function run(work: () => Promise<unknown>) {
    setMessage("");
    startTransition(async () => {
      try {
        await work();
      } catch {
        setMessage("That didn’t save. Please try again.");
      }
    });
  }

  function addNew(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || pending) return;
    run(async () => {
      const result = await createTodayTaskAction(date, workspace, title);
      if (result.error) setMessage(result.error);
      else setTitle("");
    });
  }

  /** Swaps with the neighbouring open task in the same workspace. */
  function move(task: TaskListItem, step: -1 | 1) {
    const peers = tasks.filter((t) => t.workspace === task.workspace && t.status !== "done");
    const other = peers[peers.findIndex((t) => t.id === task.id) + step];
    if (!other) return;
    const ids = tasks.filter((t) => t.workspace === task.workspace).map((t) => t.id);
    const a = ids.indexOf(task.id);
    const b = ids.indexOf(other.id);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    run(() => reorderTodayTasksAction(date, ids));
  }

  function startSession(name?: string) {
    run(async () => {
      const time = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
      const result = await quickStartSessionAction(name ? `${name} · ${time}` : `Session · ${time}`);
      if (!result.id) {
        setMessage(result.error ?? "Failed to start session.");
        return;
      }
      setPanel("session");
      router.push(`/day?session=${result.id}`, { scroll: false });
    });
  }

  function row(task: TaskListItem) {
    const done = task.status === "done";
    return (
      <li key={task.id} className="flex items-start gap-2 py-2.5">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => updateTaskStatusAction(task.workspace, task.id, done ? "pending" : "done"))}
          aria-label={done ? `Reopen ${task.title}` : `Mark ${task.title} done`}
          className="mt-0.5 shrink-0 text-muted hover:text-success"
        >
          {done ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Circle className="h-5 w-5" />}
        </button>
        <div className="min-w-0 flex-1">
          <Link
            href={`/${task.workspace}/${task.id}`}
            scroll={false}
            className={cn("block break-words text-sm font-medium hover:text-accent", done && "text-muted line-through")}
          >
            {task.title}
          </Link>
          <p className="mt-0.5 text-xs capitalize text-muted">
            {task.workspace}
            {task.category ? ` · ${task.category}` : ""} · {task.progress}%
          </p>
          {!done && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              <TaskStatusSelect workspace={task.workspace} taskId={task.id} status={task.status} compact />
              <IconButton label={`Start a session for ${task.title}`} disabled={pending} onClick={() => startSession(task.title)}>
                <Play className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label={`Move ${task.title} up`} disabled={pending} onClick={() => move(task, -1)}>
                <ArrowUp className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label={`Move ${task.title} down`} disabled={pending} onClick={() => move(task, 1)}>
                <ArrowDown className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          )}
        </div>
        <IconButton label={`Remove ${task.title} from today`} disabled={pending} onClick={() => run(() => removeTaskFromTodayAction(date, task.id))}>
          <X className="h-3.5 w-3.5" />
        </IconButton>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      <div className="mac-surface flex flex-wrap items-center gap-3 p-3 sm:px-4">
        <p className="text-sm font-semibold">{doneCount} of {tasks.length} tasks done</p>
        <ProgressBar value={percent} size="sm" className="min-w-32 flex-1" />
        {streak > 0 && (
          <span className="flex items-center gap-1 text-xs font-semibold text-warning">
            <Flame className="h-3.5 w-3.5" /> {streak} day streak
          </span>
        )}
      </div>

      <Segmented
        className="lg:hidden"
        value={panel}
        onChange={setPanel}
        options={[["tasks", `Tasks (${tasks.length - doneCount})`], ["session", "Session"]]}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section aria-label="Today’s tasks" className={cn("mac-surface min-w-0 p-3 sm:p-4", panel !== "tasks" && "hidden lg:block")}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Today’s tasks</h2>
            <Segmented value={filter} onChange={setFilter} options={[["all", "All"], ["office", "Office"], ["personal", "Personal"]]} />
          </div>

          <form onSubmit={addNew} className="flex flex-wrap gap-2">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task for today..." aria-label="New task title" className={cn(fieldClass, "flex-1 basis-40")} />
            <select value={workspace} onChange={(e) => setWorkspace(e.target.value as Workspace)} aria-label="Workspace" className={fieldClass}>
              <option value="office">Office</option>
              <option value="personal">Personal</option>
            </select>
            <Button type="submit" size="sm" disabled={pending || !title.trim()} aria-label="Add task">
              <Plus className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-2 flex flex-wrap gap-2">
            <select
              value=""
              disabled={pending || available.length === 0}
              onChange={(e) => {
                const id = e.target.value;
                if (id) run(() => addTaskToTodayAction(date, id));
              }}
              aria-label="Add an existing task"
              className={cn(fieldClass, "flex-1 basis-40")}
            >
              <option value="">{available.length ? "+ Add an existing task..." : "No other open tasks"}</option>
              {(["office", "personal"] as const).map((w) => (
                <optgroup key={w} label={w === "office" ? "Office" : "Personal"}>
                  {available.filter((t) => t.workspace === w).map((t) => (
                    <option key={t.id} value={t.id}>{t.category ? `${t.category} · ` : ""}{t.title}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            <Button
              size="sm"
              variant="secondary"
              disabled={pending}
              className="gap-1.5"
              onClick={() => run(async () => {
                const { added } = await carryOverYesterdayAction(date);
                setMessage(added ? `Added ${added} from yesterday.` : "Nothing unfinished from yesterday.");
              })}
            >
              <History className="h-4 w-4" /> Yesterday
            </Button>
          </div>

          {message && <p role="status" className="mt-2 text-xs text-muted">{message}</p>}

          {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">Nothing planned yet. Add your first task above.</p>}
          <ul className={cn("mt-2 divide-y divide-border", pending && "opacity-70")}>{open.map(row)}</ul>
          {finished.length > 0 && (
            <details className="mt-2 border-t border-border pt-2">
              <summary className="cursor-pointer text-xs font-medium text-muted">Completed ({finished.length})</summary>
              <ul className="divide-y divide-border">{finished.map(row)}</ul>
            </details>
          )}
        </section>

        <section aria-label="Focus session" className={cn("mac-surface min-w-0 p-3 sm:p-4", panel !== "session" && "hidden lg:block")}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Focus session</h2>
            <Button size="sm" disabled={pending} onClick={() => startSession()} className="gap-1.5">
              <Play className="h-3.5 w-3.5" /> Quick start
            </Button>
          </div>
          {sessions.length > 0 && (
            <nav aria-label="Sessions" className="mb-4 flex gap-2 overflow-x-auto pb-1">
              {sessions.map((s) => (
                <Link
                  key={s.id}
                  href={`/day?session=${s.id}`}
                  scroll={false}
                  aria-current={s.id === selectedId ? "true" : undefined}
                  className={cn(
                    "flex max-w-56 shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium",
                    s.id === selectedId ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted hover:text-foreground"
                  )}
                >
                  {s.done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{s.title}</span>
                  <span className="opacity-70">{s.progress}%</span>
                </Link>
              ))}
            </nav>
          )}
          {children ?? <p className="py-6 text-center text-sm text-muted">No session yet. Press Quick start to begin one.</p>}
        </section>
      </div>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: [T, string][];
  className?: string;
}) {
  return (
    <div className={cn("flex gap-1 rounded-lg border border-border bg-background p-0.5", className)}>
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn("flex-1 rounded-md px-3 py-1 text-xs font-medium", value === id ? "bg-primary text-primary-foreground" : "text-muted")}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-card-hover hover:text-foreground disabled:opacity-50"
    >
      {children}
    </button>
  );
}
