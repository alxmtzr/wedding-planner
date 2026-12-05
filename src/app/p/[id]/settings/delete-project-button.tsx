"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { deleteProjectAction } from "@/app/actions";
import { Button } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function DeleteProjectButton({
  projectId,
  t,
}: {
  projectId: string;
  t: Dictionary;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <Button type="button" variant="danger" size="sm" onClick={() => setConfirming(true)}>
        <Trash2 className="h-4 w-4" />
        <span>{t.settings.deleteProject}</span>
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[var(--danger)] font-medium">{t.common.confirmDelete}</span>
      <Button
        type="button"
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={() => startTransition(() => deleteProjectAction(projectId))}
      >
        {t.common.delete}
      </Button>
      <Button type="button" variant="secondary" size="sm" onClick={() => setConfirming(false)}>
        {t.common.cancel}
      </Button>
    </div>
  );
}
