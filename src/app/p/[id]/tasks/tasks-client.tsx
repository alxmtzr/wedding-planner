"use client";

import { ChevronDown, ListChecks, Plus, Search, Trash2, X } from "lucide-react";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  applyTaskTemplateAction,
  createTaskAction,
  deleteTaskAction,
  reorderTasksAction,
  toggleTaskDoneAction,
  updateTaskAction,
} from "@/app/actions";
import { ComboSelect } from "@/components/combo-select";
import { MotionBar, MotionCollapse } from "@/components/motion-primitives";
import { SegmentedControl } from "@/components/segmented-control";
import { Sheet } from "@/components/sheet";
import { SortableList } from "@/components/sortable-list";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import { formatShortDate } from "@/domain/dates";
import type { TaskBucket } from "@/domain/schedule";
import type { Dictionary, Locale } from "@/i18n";

export interface TaskView {
  id: string;
  title: string;
  notes: string;
  dueDate: string | null;
  relativeOffsetDays: number | null;
  effectiveDue: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  done: boolean;
  bucket: TaskBucket;
}

type StatusFilter = "all" | "open" | "overdue" | "soon" | "done";

function TaskFormSheet({
  projectId,
  users,
  existing,
  locale,
  t,
  trigger,
}: {
  projectId: string;
  users: { id: string; displayName: string }[];
  existing?: TaskView;
  locale: Locale;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [dueMode, setDueMode] = useState<"fixed" | "relative">(
    existing?.relativeOffsetDays !== null &&
      existing?.relativeOffsetDays !== undefined &&
      !existing?.dueDate
      ? "relative"
      : "fixed",
  );
  const [deleting, startDelete] = useTransition();

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setSessionKey((k) => k + 1);
          setDueMode(
            existing?.relativeOffsetDays !== null &&
              existing?.relativeOffsetDays !== undefined &&
              !existing?.dueDate
              ? "relative"
              : "fixed",
          );
        }
        setOpen(nextOpen);
      }}
      title={existing ? t.tasks.editTask : t.tasks.addTask}
      trigger={trigger}
    >
      <form
        key={`${existing?.id ?? "new"}-${sessionKey}`}
        action={async (fd) => {
          if (existing) {
            await updateTaskAction(projectId, existing.id, fd);
          } else {
            await createTaskAction(projectId, fd);
          }
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input
          name="title"
          label={t.tasks.taskTitle}
          placeholder={t.tasks.taskPlaceholder}
          defaultValue={existing?.title ?? ""}
          required
        />
        <div className="space-y-2.5">
          <SegmentedControl<"fixed" | "relative">
            value={dueMode}
            onChange={setDueMode}
            options={[
              { key: "fixed", label: locale === "de" ? "Festes Datum" : "Fixed date" },
              {
                key: "relative",
                label: locale === "de" ? "Relativ zur Hochzeit" : "Relative to wedding",
              },
            ]}
          />
          {dueMode === "fixed" ? (
            <>
              <input type="hidden" name="relativeOffsetDays" value="" />
              <Input
                name="dueDate"
                type="date"
                defaultValue={existing?.dueDate ?? ""}
              />
            </>
          ) : (
            <>
              <input type="hidden" name="dueDate" value="" />
              <ComboSelect
                name="relativeOffsetDays"
                options={Object.entries(t.pickers.offsets).map(([value, label]) => ({
                  value,
                  label,
                }))}
                defaultValue={
                  existing?.relativeOffsetDays !== null &&
                  existing?.relativeOffsetDays !== undefined
                    ? String(existing.relativeOffsetDays)
                    : ""
                }
                emptyLabel={t.pickers.offsetNone}
                newLabel={t.pickers.offsetCustom}
                newPlaceholder={t.pickers.offsetCustomPlaceholder}
                newInputType="number"
              />
            </>
          )}
        </div>
        {users.length > 1 ? (
          <Select
            name="assigneeId"
            label={t.tasks.assignee}
            defaultValue={existing?.assigneeId ?? ""}
          >
            <option value="">{t.tasks.unassigned}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.displayName}
              </option>
            ))}
          </Select>
        ) : null}
        <Textarea
          name="notes"
          rows={2}
          label={t.common.notes}
          defaultValue={existing?.notes ?? ""}
        />
        <div
          className={`flex items-center pt-2 ${
            existing ? "justify-between hairline-t" : "justify-end"
          }`}
        >
          {existing ? (
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (confirm(t.common.confirmDelete)) {
                  startDelete(async () => {
                    await deleteTaskAction(projectId, existing.id);
                    setOpen(false);
                  });
                }
              }}
              className="pressable text-xs font-medium text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.common.delete}</span>
            </button>
          ) : null}
          <Button type="submit">{t.common.save}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function NewTaskSheet({
  projectId,
  users,
  locale,
  t,
}: {
  projectId: string;
  users: { id: string; displayName: string }[];
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <TaskFormSheet
      projectId={projectId}
      users={users}
      locale={locale}
      t={t}
      trigger={
        <Button size="sm">
          <Plus className="h-4 w-4" />
          <span>{t.tasks.addTask}</span>
        </Button>
      }
    />
  );
}

export function TasksClient({
  projectId,
  tasks,
  users,
  locale,
  t,
}: {
  projectId: string;
  tasks: TaskView[];
  users: { id: string; displayName: string }[];
  locale: Locale;
  t: Dictionary;
}) {
  const [localTasks, setOptimisticTasks] = useOptimistic(tasks);
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("");
  const [doneExpanded, setDoneExpanded] = useState(false);

  const buckets: TaskBucket[] = ["overdue", "soon", "later", "no_date", "done"];

  const counts = useMemo(() => {
    let open = 0;
    let overdue = 0;
    let soon = 0;
    let done = 0;
    for (const tk of localTasks) {
      if (tk.done) {
        done += 1;
      } else {
        open += 1;
        if (tk.bucket === "overdue") overdue += 1;
        if (tk.bucket === "soon") soon += 1;
      }
    }
    return { total: localTasks.length, open, overdue, soon, done };
  }, [localTasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return localTasks.filter((tk) => {
      if (statusFilter === "open" && tk.done) return false;
      if (statusFilter === "done" && !tk.done) return false;
      if (statusFilter === "overdue" && tk.bucket !== "overdue") return false;
      if (statusFilter === "soon" && tk.bucket !== "soon") return false;

      if (assigneeFilter === "__none__" && tk.assigneeId !== null) return false;
      if (
        assigneeFilter &&
        assigneeFilter !== "__none__" &&
        tk.assigneeId !== assigneeFilter
      ) {
        return false;
      }

      if (q) {
        const hay = `${tk.title} ${tk.notes} ${tk.assigneeName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [localTasks, search, statusFilter, assigneeFilter]);

  const hasActiveFilter =
    search.trim() !== "" || statusFilter !== "all" || assigneeFilter !== "";

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setAssigneeFilter("");
  };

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

  const donePct = Math.round((counts.done / localTasks.length) * 100);

  const handleReorderBucket = (bucket: TaskBucket, reorderedBucketItems: TaskView[]) => {
    const reorderedIds = new Set(reorderedBucketItems.map((x) => x.id));
    let cursor = 0;
    const nextAll = localTasks.map((tk) => {
      if (tk.bucket !== bucket || !reorderedIds.has(tk.id)) return tk;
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

  const handleDeleteTask = (taskId: string) => {
    startTransition(async () => {
      setOptimisticTasks(localTasks.filter((tk) => tk.id !== taskId));
      await deleteTaskAction(projectId, taskId);
    });
  };

  const filterPills: { key: StatusFilter; label: string; count: number; warn?: boolean }[] = [
    { key: "all", label: t.tasks.filterAll, count: counts.total },
    { key: "open", label: t.tasks.filterOpen, count: counts.open },
    ...(counts.overdue > 0
      ? [{ key: "overdue" as const, label: t.tasks.buckets.overdue, count: counts.overdue, warn: true }]
      : []),
    ...(counts.soon > 0
      ? [{ key: "soon" as const, label: t.tasks.buckets.soon, count: counts.soon }]
      : []),
    { key: "done", label: t.tasks.buckets.done, count: counts.done },
  ];

  const isDoneBucketVisible =
    doneExpanded || statusFilter === "done" || search.trim() !== "" || counts.open === 0;

  return (
    <div className="space-y-4 min-w-0">
      {/* Slim 1-line progress bar */}
      <div className="space-y-1.5 px-0.5">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[var(--muted)] tabular">
            {counts.done} / {localTasks.length}
          </span>
          <span className="tabular font-semibold text-[var(--accent)]">{donePct}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden">
          <MotionBar pct={donePct} />
        </div>
      </div>

      {/* Compact search + assignee + sliding segmented filter */}
      <div className="space-y-2.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              data-testid="tasks-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.search}
              className="w-full h-9 pl-9 pr-8 rounded-full glass-input text-base sm:text-sm focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {users.length > 1 ? (
            <select
              aria-label={t.tasks.assignee}
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-9 px-3 rounded-full glass-input text-base sm:text-xs font-medium text-[var(--foreground)] focus:outline-none max-w-36 shrink-0 truncate"
            >
              <option value="">{t.tasks.filterAllAssignees}</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName}
                </option>
              ))}
              <option value="__none__">{t.tasks.unassigned}</option>
            </select>
          ) : null}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <SegmentedControl
            value={statusFilter}
            onChange={(next) => setStatusFilter(next as StatusFilter)}
            options={filterPills.map((pill) => ({
              key: pill.key,
              label: (
                <span className={pill.warn && statusFilter !== pill.key ? "text-[var(--danger)]" : ""}>
                  {pill.label}{" "}
                  <span className="tabular opacity-70">{pill.count}</span>
                </span>
              ),
            }))}
          />

          {hasActiveFilter ? (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[var(--accent)] hover:underline px-2 py-1 cursor-pointer shrink-0"
            >
              {t.tasks.resetFilters}
            </button>
          ) : null}
        </div>
      </div>

      {filteredTasks.length === 0 ? (
        <Card className="p-8 text-center space-y-2.5">
          <p className="text-sm text-[var(--muted)]">{t.tasks.noMatchingTasks}</p>
          <Button type="button" variant="secondary" size="sm" onClick={resetFilters}>
            {t.tasks.resetFilters}
          </Button>
        </Card>
      ) : (
        <div className="stagger-children space-y-6">
          {buckets.map((bucket) => {
            const items = filteredTasks.filter((tk) => tk.bucket === bucket);
            if (items.length === 0) return null;
            const isCollapsibleDone =
              bucket === "done" && statusFilter !== "done" && search.trim() === "" && counts.open > 0;

            return (
              <section key={bucket} className="space-y-2 min-w-0">
                {isCollapsibleDone ? (
                  <button
                    type="button"
                    data-testid="toggle-done-tasks"
                    onClick={() => setDoneExpanded((v) => !v)}
                    className="pressable inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider px-1 py-0.5 text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    <span>
                      {t.tasks.buckets[bucket]} ({items.length})
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isDoneBucketVisible ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                ) : (
                  <h2
                    className={`text-xs font-semibold uppercase tracking-wider px-1 ${
                      bucket === "overdue" ? "text-[var(--danger)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {t.tasks.buckets[bucket]} ({items.length})
                  </h2>
                )}

                <MotionCollapse open={bucket !== "done" || isDoneBucketVisible}>
                  <Card className="overflow-hidden">
                    <SortableList
                      items={items}
                      onReorder={(next) => handleReorderBucket(bucket, next)}
                      handleLabel={t.help.dragReorderHint}
                      renderItem={(tk, handle) => (
                        <SwipeToDelete
                          deleteLabel={t.common.delete}
                          ariaLabel={`${t.common.delete} ${tk.title}`}
                          rightLabel={t.tasks.buckets.done}
                          disabled={pending}
                          onSwipeRight={() => {
                            const nextDone = !tk.done;
                            startTransition(async () => {
                              await toggleTaskDoneAction(projectId, tk.id, nextDone);
                              toast.success(nextDone ? t.tasks.buckets.done : t.tasks.filterOpen);
                            });
                          }}
                          onDelete={() => handleDeleteTask(tk.id)}
                        >
                          <div className="p-3.5 sm:p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1 basis-52">
                              {handle}
                              <input
                                type="checkbox"
                                checked={tk.done}
                                aria-label={tk.title}
                                disabled={pending}
                                onChange={(e) =>
                                  startTransition(() =>
                                    toggleTaskDoneAction(projectId, tk.id, e.target.checked),
                                  )
                                }
                                className="mt-1 shrink-0 rounded-full"
                              />
                              <TaskFormSheet
                                projectId={projectId}
                                users={users}
                                existing={tk}
                                locale={locale}
                                t={t}
                                trigger={
                                  <button
                                    type="button"
                                    className="text-left min-w-0 flex-1 cursor-pointer group pt-0.5"
                                  >
                                    <p
                                      className={`text-sm font-medium break-words group-hover:text-[var(--accent)] transition-colors ${
                                        tk.done ? "line-through text-[var(--muted)] opacity-75" : ""
                                      }`}
                                    >
                                      {tk.title}
                                    </p>
                                    {tk.notes ? (
                                      <p className="text-xs text-[var(--muted)] break-words mt-0.5">
                                        {tk.notes}
                                      </p>
                                    ) : null}
                                  </button>
                                }
                              />
                            </div>

                            {(tk.assigneeName || tk.effectiveDue) ? (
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
                                    {formatShortDate(tk.effectiveDue, locale)}
                                  </Badge>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </SwipeToDelete>
                      )}
                    />
                  </Card>
                </MotionCollapse>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
