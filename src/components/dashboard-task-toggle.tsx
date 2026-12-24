"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toggleTaskDoneAction } from "@/app/actions";
import { Badge } from "@/components/ui";

export function DashboardTaskRow({
  projectId,
  taskId,
  title,
  dueLabel,
  overdue,
}: {
  projectId: string;
  taskId: string;
  title: string;
  dueLabel: string;
  overdue: boolean;
}) {
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="py-2.5 flex items-center justify-between gap-2.5 min-w-0">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <input
          type="checkbox"
          checked={done}
          disabled={pending}
          aria-label={title}
          onChange={(e) => {
            const next = e.target.checked;
            setDone(next);
            startTransition(() => toggleTaskDoneAction(projectId, taskId, next));
          }}
          className="rounded-full shrink-0"
        />
        <Link
          href={`/p/${projectId}/tasks`}
          className={`text-sm truncate min-w-0 hover:opacity-75 transition-opacity ${
            done ? "line-through text-[var(--muted)] opacity-60" : ""
          }`}
        >
          {title}
        </Link>
      </div>
      <Badge tone={overdue ? "danger" : "neutral"} className="shrink-0 tabular">
        {dueLabel}
      </Badge>
    </div>
  );
}
