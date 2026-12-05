import { getSubtasksByTaskIds } from "@/lib/db/subtasks";
import {
  buildSessionItemTree,
  calculateSessionProgress,
  getSession,
  getSessionItems,
  getSessionLinkedTasks,
} from "@/lib/db/sessions";
import type { Task } from "@/lib/types/database";

/** Everything the session checklist needs. `tasks` is used when nothing is linked. */
export async function getSessionView(sessionId: string, tasks: Task[]) {
  const session = await getSession(sessionId);

  if (!session) {
    return null;
  }

  const [items, linkedTasks] = await Promise.all([
    getSessionItems(sessionId),
    getSessionLinkedTasks(sessionId),
  ]);

  const allTasks =
    linkedTasks.length > 0
      ? linkedTasks
      : tasks.filter((task) => task.status !== "done");
  const subtasks = await getSubtasksByTaskIds(allTasks.map((task) => task.id));
  const taskMap = new Map(allTasks.map((task) => [task.id, task]));

  const childrenByParent = new Map<string | null, typeof subtasks>();
  for (const subtask of subtasks) {
    const key = subtask.parent_subtask_id ?? null;
    const list = childrenByParent.get(key) ?? [];
    list.push(subtask);
    childrenByParent.set(key, list);
  }

  const orderedSubtasks: { subtask: (typeof subtasks)[number]; depth: number }[] = [];
  const walk = (parentId: string | null, depth: number) => {
    for (const subtask of childrenByParent.get(parentId) ?? []) {
      orderedSubtasks.push({ subtask, depth });
      walk(subtask.id, depth + 1);
    }
  };
  walk(null, 0);

  const pickableSubtasks = orderedSubtasks
    .map(({ subtask, depth }) => {
      const task = taskMap.get(subtask.task_id);
      return {
        ...subtask,
        depth,
        taskTitle: task?.title ?? "Task",
        workspace: task?.workspace ?? "office",
        category: task?.category ?? null,
      };
    })
    .filter((item) => taskMap.has(item.task_id));

  const tree = buildSessionItemTree(items);
  const progress = calculateSessionProgress(items);

  return { session, tree, progress, linkedTasks, pickableSubtasks };
}
