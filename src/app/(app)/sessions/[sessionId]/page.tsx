import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { SessionDetail } from "@/components/sessions/session-detail";
import { Button } from "@/components/ui/button";
import { getTasks } from "@/lib/db/tasks";
import { getSessionView } from "@/lib/db/session-view";

type SessionPageProps = {
  params: Promise<{ sessionId: string }>;
};

export default async function SessionPage({ params }: SessionPageProps) {
  const { sessionId } = await params;
  const [officeTasks, personalTasks] = await Promise.all([
    getTasks("office"),
    getTasks("personal"),
  ]);
  const view = await getSessionView(sessionId, [...officeTasks, ...personalTasks]);

  if (!view) {
    notFound();
  }

  const { session, tree, progress, linkedTasks, pickableSubtasks } = view;

  return (
    <>
      <PageHeader
        title={session.title}
        description={
          session.status === "done"
            ? "This session is marked complete."
            : "Check off items as you go. Linked subtasks sync to your main tasks."
        }
        actions={
          <Link href="/sessions">
            <Button type="button" variant="secondary" size="sm" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              All sessions
            </Button>
          </Link>
        }
      />

      <div className="flex min-w-0 flex-1 flex-col px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8 animate-fade-in">
        <SessionDetail
          session={session}
          tree={tree}
          progress={progress}
          linkedTasks={linkedTasks}
          pickableSubtasks={pickableSubtasks}
        />
      </div>
    </>
  );
}
