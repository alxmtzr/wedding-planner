import { notFound } from "next/navigation";
import { ListChecks } from "lucide-react";
import { applyTaskTemplateAction } from "@/app/actions";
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

  const rawTasks = listTasks(db, id);
  const views: TaskView[] = rawTasks
    .map((tk) => ({
      id: tk.id,
      title: tk.title,
      notes: tk.notes,
      effectiveDue: resolveTaskDueDate(tk, project.weddingDate),
      assigneeName: tk.assigneeId ? (userNameById.get(tk.assigneeId) ?? null) : null,
      done: Boolean(tk.doneAt),
      bucket: taskBucket(tk, project.weddingDate, today),
    }))
    .sort((a, b) => (a.effectiveDue ?? "9999").localeCompare(b.effectiveDue ?? "9999"));

  return (
    <div className="space-y-5">
      <SectionHeader
        title={t.tasks.title}
        subtitle={t.tasks.subtitle}
        action={
          <div className="flex items-center gap-2">
            <form action={applyTaskTemplateAction.bind(null, id)}>
              <Button type="submit" variant="secondary" size="sm">
                <ListChecks className="h-4 w-4" />
                <span className="hidden sm:inline">{t.tasks.applyTemplate}</span>
              </Button>
            </form>
            <NewTaskSheet
              projectId={id}
              users={users.map((u) => ({ id: u.id, displayName: u.displayName }))}
              t={t}
            />
          </div>
        }
      />

      <TasksClient projectId={id} tasks={views} t={t} />
    </div>
  );
}
