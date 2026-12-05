"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { createCategoryAction } from "@/app/actions";
import { ICON_KEYS } from "@/components/category-icon";
import { Sheet } from "@/components/sheet";
import { Button, Input, Select } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function NewCategorySheet({
  projectId,
  t,
}: {
  projectId: string;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={t.costs.newCategory}
      trigger={
        <Button variant="secondary" size="sm">
          <Plus className="h-4 w-4" />
          <span>{t.costs.newCategory}</span>
        </Button>
      }
    >
      <form
        action={async (fd) => {
          await createCategoryAction(projectId, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input name="name" label={t.costs.categoryName} required autoFocus />
        <Input name="budget" inputMode="decimal" label={t.costs.categoryBudget} />
        <Select name="icon" label={t.pickers.iconLabel} defaultValue="tag">
          {ICON_KEYS.map((key) => (
            <option key={key} value={key}>
              {t.pickers.icons[key] ?? key}
            </option>
          ))}
        </Select>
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
