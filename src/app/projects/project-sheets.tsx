"use client";

import { Copy, Plus } from "lucide-react";
import { useState } from "react";
import { createProjectAction, duplicateProjectAction } from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { Button, Input } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function NewProjectSheet({
  t,
  defaultOpen = false,
}: {
  t: Dictionary;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={t.projects.newProject}
      trigger={
        <Button>
          <Plus className="h-4 w-4" />
          <span>{t.projects.newProject}</span>
        </Button>
      }
    >
      <form action={createProjectAction} className="space-y-4">
        <Input
          name="name"
          label={t.projects.projectName}
          placeholder={t.projects.projectNamePlaceholder}
          required
          autoFocus
        />
        <div className="grid grid-cols-2 gap-3">
          <Input name="partner1" label={t.projects.partner1} />
          <Input name="partner2" label={t.projects.partner2} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input name="weddingDate" type="date" label={t.projects.weddingDate} />
          <Input name="venueCity" label={t.projects.venueCity} />
        </div>
        <Input
          name="totalBudget"
          inputMode="decimal"
          label={t.projects.totalBudget}
          placeholder="25000"
        />
        <label className="flex items-center gap-2.5 text-sm rounded-2xl glass-inset px-3.5 py-2.5 cursor-pointer">
          <input
            type="checkbox"
            name="seedTasks"
            defaultChecked
            className="shrink-0"
          />
          <span>{t.projects.seedTasksLabel}</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.create}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function DuplicateProjectSheet({
  sourceId,
  sourceName,
  t,
}: {
  sourceId: string;
  sourceName: string;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={t.projects.duplicateTitle}
      trigger={
        <Button variant="secondary" size="sm">
          <Copy className="h-3.5 w-3.5" />
          <span>{t.projects.duplicate}</span>
        </Button>
      }
    >
      <form
        action={duplicateProjectAction.bind(null, sourceId)}
        className="space-y-4"
      >
        <Input
          name="name"
          label={t.projects.projectName}
          defaultValue={`${sourceName} (Copy)`}
          required
        />
        <label className="flex items-center gap-2.5 text-sm rounded-2xl glass-inset px-3.5 py-2.5 cursor-pointer">
          <input
            type="checkbox"
            name="includeOffers"
            className="shrink-0"
          />
          <span>{t.projects.includeOffers}</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.projects.duplicate}</Button>
        </div>
      </form>
    </Sheet>
  );
}
