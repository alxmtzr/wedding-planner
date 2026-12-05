import { addDays, daysBetween } from "./dates";
import type { Cents, Id, IsoDate } from "./types";

export interface TaskLike {
  id: Id;
  /** Explicit due date; wins over the relative offset. */
  dueDate: IsoDate | null;
  /** Days relative to the wedding date (negative = before). */
  relativeOffsetDays: number | null;
  doneAt: string | null;
}

/** Resolves the effective due date of a task. */
export function resolveTaskDueDate(task: TaskLike, weddingDate: IsoDate | null): IsoDate | null {
  if (task.dueDate) return task.dueDate;
  if (task.relativeOffsetDays !== null && weddingDate) {
    return addDays(weddingDate, task.relativeOffsetDays);
  }
  return null;
}

export type TaskBucket = "overdue" | "soon" | "later" | "no_date" | "done";

/** Days ahead that count as "soon". */
export const SOON_DAYS = 14;

export function taskBucket(task: TaskLike, weddingDate: IsoDate | null, today: IsoDate): TaskBucket {
  if (task.doneAt) return "done";
  const due = resolveTaskDueDate(task, weddingDate);
  if (!due) return "no_date";
  const diff = daysBetween(today, due);
  if (diff < 0) return "overdue";
  if (diff <= SOON_DAYS) return "soon";
  return "later";
}

/** Open tasks that are overdue or due soon, sorted by due date. */
export function upcomingTasks<T extends TaskLike>(
  tasks: readonly T[],
  weddingDate: IsoDate | null,
  today: IsoDate,
): (T & { due: IsoDate; overdue: boolean })[] {
  return tasks
    .map((t) => ({ t, bucket: taskBucket(t, weddingDate, today) }))
    .filter(({ bucket }) => bucket === "overdue" || bucket === "soon")
    .map(({ t, bucket }) => ({
      ...t,
      due: resolveTaskDueDate(t, weddingDate)!,
      overdue: bucket === "overdue",
    }))
    .sort((a, b) => a.due.localeCompare(b.due));
}

export interface PaymentLike {
  id: Id;
  amountCents: Cents;
  dueDate: IsoDate | null;
  paidAt: string | null;
}

/** Unpaid payments due within `days` (including overdue ones), sorted by due date. */
export function upcomingPayments<T extends PaymentLike>(
  payments: readonly T[],
  today: IsoDate,
  days = 30,
): (T & { overdue: boolean })[] {
  return payments
    .filter((p) => !p.paidAt && p.dueDate && daysBetween(today, p.dueDate) <= days)
    .map((p) => ({ ...p, overdue: daysBetween(today, p.dueDate!) < 0 }))
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
}
