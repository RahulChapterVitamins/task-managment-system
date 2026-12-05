import { PageHeader } from "@/components/layout/page-header";
import { CreateSessionForm } from "@/components/sessions/create-session-form";
import { SessionDetail } from "@/components/sessions/session-detail";
import { MyDayBoard } from "@/components/day/my-day-board";
import { getTodayStreak } from "@/lib/db/daily";
import { getAvailableTasksForToday, getTodayTasksWithProgress } from "@/lib/db/queries";
import { getSessionItemsBySessionIds, calculateSessionProgress, getSessions } from "@/lib/db/sessions";
import { getSessionView } from "@/lib/db/session-view";
import { getTasks } from "@/lib/db/tasks";
import { todayIST } from "@/lib/finance/format";

export default async function MyDayPage({
  searchParams,
}: {
  searchParams: Promise<{ session?: string }>;
}) {
  const { session: requested } = await searchParams;
  const date = todayIST();

  const [todayTasks, availableTasks, streak, sessions, officeTasks, personalTasks] =
    await Promise.all([
      getTodayTasksWithProgress(date),
      getAvailableTasksForToday(date),
      getTodayStreak(date),
      getSessions(),
      getTasks("office"),
      getTasks("personal"),
    ]);

  // Open sessions, plus the ones you started and finished today.
  const visible = sessions.filter(
    (s) => s.status === "active" || todayIST(new Date(s.created_at)) === date
  );
  const selected =
    visible.find((s) => s.id === requested) ??
    visible.find((s) => s.status === "active") ??
    visible[0];

  const [items, view] = await Promise.all([
    getSessionItemsBySessionIds(visible.map((s) => s.id)),
    selected ? getSessionView(selected.id, [...officeTasks, ...personalTasks]) : null,
  ]);

  const chips = visible.map((s) => ({
    id: s.id,
    title: s.title,
    done: s.status === "done",
    progress: calculateSessionProgress(items.filter((i) => i.session_id === s.id)),
  }));

  const label = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

  return (
    <>
      <PageHeader
        title="My Day"
        description={`${label} · today’s tasks and focus sessions together`}
        actions={<CreateSessionForm tasks={[...officeTasks, ...personalTasks]} existingSessions={sessions} />}
      />
      <div className="min-w-0 flex-1 px-3 py-4 sm:px-6 lg:px-8">
        <MyDayBoard
          date={date}
          tasks={todayTasks}
          available={availableTasks}
          streak={streak}
          sessions={chips}
          selectedId={selected?.id ?? null}
        >
          {view && (
            <SessionDetail
              key={view.session.id}
              session={view.session}
              tree={view.tree}
              progress={view.progress}
              linkedTasks={view.linkedTasks}
              pickableSubtasks={view.pickableSubtasks}
            />
          )}
        </MyDayBoard>
      </div>
    </>
  );
}
