"use server";

import { revalidatePath } from "next/cache";
import {
  addDailyPriority,
  getDailyPriorityTaskIds,
  getIncompleteDailyTaskIds,
  removeDailyPriority,
  reorderDailyPriorities,
} from "@/lib/db/daily";
import { createTask, getNextTaskSortOrder } from "@/lib/db/tasks";
import { createSubtask } from "@/lib/db/subtasks";
import { createSession } from "@/lib/db/sessions";
import { getWeekFridayInputValue } from "@/lib/utils/dates";
import type { Workspace } from "@/lib/types/app";

function revalidateTodayPaths(date: string) {
  revalidatePath("/today");
  revalidatePath("/day");
  revalidatePath("/");
  revalidatePath(`/today?date=${date.slice(0, 10)}`);
}

function previousDay(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function addTaskToTodayAction(date: string, taskId: string) {
  try {
    await addDailyPriority(date, taskId);
    revalidateTodayPaths(date);
  } catch (error) {
    throw error instanceof Error ? error : new Error("Failed to add task to today.");
  }
}

export async function removeTaskFromTodayAction(date: string, taskId: string) {
  try {
    await removeDailyPriority(date, taskId);
    revalidateTodayPaths(date);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to remove task from today.");
  }
}

export async function reorderTodayTasksAction(date: string, taskIds: string[]) {
  try {
    await reorderDailyPriorities(date, taskIds);
    revalidateTodayPaths(date);
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to reorder today's tasks.");
  }
}

export async function carryOverYesterdayAction(
  date: string
): Promise<{ added: number }> {
  try {
    const priorityDate = date.slice(0, 10);
    const yesterday = previousDay(priorityDate);

    const [incompleteYesterdayIds, todayIds] = await Promise.all([
      getIncompleteDailyTaskIds(yesterday),
      getDailyPriorityTaskIds(priorityDate),
    ]);

    const todaySet = new Set(todayIds);
    const toAdd = incompleteYesterdayIds.filter((taskId) => !todaySet.has(taskId));

    for (const taskId of toAdd) {
      await addDailyPriority(priorityDate, taskId);
    }

    if (toAdd.length > 0) {
      revalidateTodayPaths(priorityDate);
    }

    return { added: toAdd.length };
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error("Failed to carry over yesterday's tasks.");
  }
}

/** Creates a task and puts it on today's list without leaving the page. */
export async function createTodayTaskAction(
  date: string,
  workspace: Workspace,
  title: string
): Promise<{ error?: string }> {
  const name = title.trim();
  if (!name) {
    return { error: "Title is required." };
  }

  try {
    const task = await createTask({
      workspace,
      title: name,
      purpose: null,
      expected_result: null,
      timeline_start: date,
      timeline_end: getWeekFridayInputValue(new Date(`${date}T12:00:00`)),
      status: "pending",
      category: null,
      sort_order: await getNextTaskSortOrder(workspace, null),
    });
    await createSubtask({ task_id: task.id, parent_subtask_id: null, title: name, sort_order: 0 });
    await addDailyPriority(date, task.id);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to add task." };
  }

  revalidatePath(`/${workspace}`);
  revalidatePath("/monthly");
  revalidateTodayPaths(date);
  return {};
}

/** One-click session, optionally linked to a task. Returns its id. */
export async function quickStartSessionAction(
  title: string
): Promise<{ id?: string; error?: string }> {
  try {
    const session = await createSession({ title: title.trim() || "Focus session" });
    revalidatePath("/sessions");
    revalidatePath("/day");
    return { id: session.id };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to start session." };
  }
}
