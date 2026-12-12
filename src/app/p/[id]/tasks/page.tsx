import { notFound } from "next/navigation";
import { ListChecks } from "lucide-react";
import { applyTaskTemplateAction } from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { Button, SectionHeader } from "@/components/ui";
import { todayIso } from "@/domain/dates";
import { resolveTaskDueDate, taskBucket } from "@/domain/schedule";
import { getServerI18n } from "@/i18n/server";
import { listUsers } from "@/server/auth";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProject } from "@/server/services/projects";
import { listTasks } from "@/server/services/tasks";
import { NewTaskSheet, TasksClient, type TaskView } from "./tasks-client";

export const dynamic = "force-dynamic";

export default async function TasksPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = getDb();
  const project = getProject(db, id);
  if (!project) notFound();

  const { t } = await getServerI18n();
  const users = listUsers(db);
  const userNameById = new Map(users.map((u) => [u.id, u.displayName]));
  const today = todayIso();

  // Keep `sortOrder` from DB so drag-and-drop manual ordering persists cleanly.
  const rawTasks = listTasks(db, id);
  const views: TaskView[] = rawTasks.map((tk) => ({
    id: tk.id,
    title: tk.title,
    notes: tk.notes,
    dueDate: tk.dueDate,
    relativeOffsetDays: tk.relativeOffsetDays,
    effectiveDue: resolveTaskDueDate(tk, project.weddingDate),
    assigneeId: tk.assigneeId,
    assigneeName: tk.assigneeId ? (userNameById.get(tk.assigneeId) ?? null) : null,
    done: Boolean(tk.doneAt),
    bucket: taskBucket(tk, project.weddingDate, today),
  }));

  const userOptions = users.map((u) => ({ id: u.id, displayName: u.displayName }));

  return (
    <div className="space-y-5 min-w-0">
      <SectionHeader
        title={t.tasks.title}
        subtitle={t.tasks.subtitle}
        info={
          <InfoPopover
            title={t.help.relativeTaskDueTitle}
            text={`${t.help.dragReorderHint}. ${t.help.swipeDeleteHint}. ${t.help.relativeTaskDue}`}
          />
        }
        action={
          <div className="flex items-center gap-2">
            <form action={applyTaskTemplateAction.bind(null, id)}>
              <Button type="submit" variant="secondary" size="sm">
                <ListChecks className="h-4 w-4" />
                <span className="hidden sm:inline">{t.tasks.applyTemplate}</span>
              </Button>
            </form>
            <NewTaskSheet projectId={id} users={userOptions} t={t} />
          </div>
        }
      />

      <TasksClient projectId={id} tasks={views} users={userOptions} t={t} />
    </div>
  );
}
