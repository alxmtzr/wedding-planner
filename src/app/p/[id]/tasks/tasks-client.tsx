"use client";

import { ListChecks, Plus, Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import {
  applyTaskTemplateAction,
  createTaskAction,
  deleteTaskAction,
  reorderTasksAction,
  toggleTaskDoneAction,
} from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { ComboSelect } from "@/components/combo-select";
import { Sheet } from "@/components/sheet";
import { SortableList } from "@/components/sortable-list";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import type { TaskBucket } from "@/domain/schedule";
import type { Dictionary } from "@/i18n";

export interface TaskView {
  id: string;
  title: string;
  notes: string;
  effectiveDue: string | null;
  assigneeName: string | null;
  done: boolean;
  bucket: TaskBucket;
}

export function NewTaskSheet({
  projectId,
  users,
  t,
}: {
  projectId: string;
  users: { id: string; displayName: string }[];
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={t.tasks.addTask}
      trigger={
        <Button size="sm">
          <Plus className="h-4 w-4" />
          <span>{t.tasks.addTask}</span>
        </Button>
      }
    >
      <form
        action={async (fd) => {
          await createTaskAction(projectId, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input
          name="title"
          label={t.tasks.taskTitle}
          placeholder={t.tasks.taskPlaceholder}
          required
          autoFocus
        />
        <div className="grid sm:grid-cols-2 gap-3">
          <Input name="dueDate" type="date" label={t.tasks.explicitDueDate} />
          <ComboSelect
            name="relativeOffsetDays"
            label={t.pickers.offsetLabel}
            labelExtra={
              <InfoPopover
                title={t.help.relativeTaskDueTitle}
                text={t.help.relativeTaskDue}
              />
            }
            options={Object.entries(t.pickers.offsets).map(([value, label]) => ({
              value,
              label,
            }))}
            emptyLabel={t.pickers.offsetNone}
            newLabel={t.pickers.offsetCustom}
            newPlaceholder={t.pickers.offsetCustomPlaceholder}
            newInputType="number"
          />
        </div>
        <Select name="assigneeId" label={t.tasks.assignee} defaultValue="">
          <option value="">{t.tasks.unassigned}</option>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.displayName}
            </option>
          ))}
        </Select>
        <Textarea name="notes" rows={2} label={t.common.notes} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.save}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function TasksClient({
  projectId,
  tasks,
  t,
}: {
  projectId: string;
  tasks: TaskView[];
  t: Dictionary;
}) {
  const [localTasks, setOptimisticTasks] = useOptimistic(tasks);
  const [pending, startTransition] = useTransition();

  const buckets: TaskBucket[] = ["overdue", "soon", "later", "no_date", "done"];

  if (localTasks.length === 0) {
    return (
      <Card className="p-10 text-center space-y-3">
        <p className="text-sm text-[var(--muted)]">{t.tasks.noTasksYet}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={() => startTransition(() => applyTaskTemplateAction(projectId))}
        >
          <ListChecks className="h-4 w-4" />
          <span>{t.tasks.applyTemplate}</span>
        </Button>
      </Card>
    );
  }

  const handleReorderBucket = (bucket: TaskBucket, reorderedBucketItems: TaskView[]) => {
    // Replace items of this bucket in-place with their new relative order, then persist full order.
    let cursor = 0;
    const nextAll = localTasks.map((tk) => {
      if (tk.bucket !== bucket) return tk;
      const replacement = reorderedBucketItems[cursor]!;
      cursor += 1;
      return replacement;
    });
    startTransition(async () => {
      setOptimisticTasks(nextAll);
      await reorderTasksAction(
        projectId,
        nextAll.map((tk) => tk.id),
      );
    });
  };

  return (
    <div className="space-y-6 min-w-0">
      {buckets.map((bucket) => {
        const items = localTasks.filter((tk) => tk.bucket === bucket);
        if (items.length === 0) return null;
        return (
          <section key={bucket} className="space-y-2 min-w-0">
            <h2
              className={`text-xs font-semibold uppercase tracking-wider px-1 ${
                bucket === "overdue" ? "text-[var(--danger)]" : "text-[var(--muted)]"
              }`}
            >
              {t.tasks.buckets[bucket]} ({items.length})
            </h2>
            <Card>
              <SortableList
                items={items}
                onReorder={(next) => handleReorderBucket(bucket, next)}
                handleLabel={t.help.dragReorderHint}
                renderItem={(tk, handle) => (
                  <div className="p-3 sm:p-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 min-w-0">
                    <div className="flex items-start gap-2 min-w-0 flex-1 basis-52">
                      {handle}
                      <label className="flex items-start gap-2.5 min-w-0 flex-1 cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          checked={tk.done}
                          disabled={pending}
                          onChange={(e) =>
                            startTransition(() =>
                              toggleTaskDoneAction(projectId, tk.id, e.target.checked),
                            )
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 rounded-full accent-[var(--accent)] cursor-pointer transition-transform active:scale-125"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-medium break-words transition-colors ${
                              tk.done ? "line-through text-[var(--muted)]" : ""
                            }`}
                          >
                            {tk.title}
                          </p>
                          {tk.notes ? (
                            <p className="text-xs text-[var(--muted)] break-words">
                              {tk.notes}
                            </p>
                          ) : null}
                        </div>
                      </label>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                      {tk.assigneeName ? <Badge>{tk.assigneeName}</Badge> : null}
                      {tk.effectiveDue ? (
                        <Badge
                          tone={
                            bucket === "overdue"
                              ? "danger"
                              : bucket === "soon"
                                ? "warn"
                                : "neutral"
                          }
                        >
                          {tk.effectiveDue}
                        </Badge>
                      ) : null}
                      <button
                        type="button"
                        aria-label={t.common.delete}
                        disabled={pending}
                        onClick={() => startTransition(() => deleteTaskAction(projectId, tk.id))}
                        className="pressable p-1.5 text-[var(--muted)] hover:text-[var(--danger)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              />
            </Card>
          </section>
        );
      })}
    </div>
  );
}
