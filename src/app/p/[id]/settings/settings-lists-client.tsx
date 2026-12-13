"use client";

import { ChevronRight, FolderKanban, Plus, Tags, Trash2, Users } from "lucide-react";
import { useState, useTransition } from "react";
import {
  createAgeGroupAction,
  createCategoryAction,
  createGuestGroupAction,
  deleteAgeGroupAction,
  deleteCategoryAction,
  deleteGuestGroupAction,
  renameGuestGroupFormAction,
  updateAgeGroupAction,
  updateCategoryAction,
} from "@/app/actions";
import { CategoryIcon, ICON_KEYS } from "@/components/category-icon";
import { ComboSelect } from "@/components/combo-select";
import { InfoPopover } from "@/components/info-popover";
import { Sheet } from "@/components/sheet";
import { Button, Card, Input, Select } from "@/components/ui";
import { formatMoney } from "@/domain/money";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface SettingsCategoryItem {
  id: string;
  name: string;
  icon: string;
  budgetCents: number | null;
}

export interface SettingsAgeGroupItem {
  id: string;
  name: string;
  expected: number;
  confirmed: number;
  canDelete: boolean;
}

export interface SettingsGuestGroupItem {
  id: string;
  name: string;
}

function CategoryRowSheet({
  projectId,
  category,
  locale,
  t,
}: {
  projectId: string;
  category: SettingsCategoryItem;
  locale: Locale;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [deleting, startDelete] = useTransition();

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.settings.editCategory}
      trigger={
        <button
          type="button"
          className="pressable w-full py-3 px-1 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/45 rounded-xl transition-colors cursor-pointer min-w-0"
        >
          <span className="inline-flex items-center gap-3 min-w-0">
            <span className="h-9 w-9 shrink-0 rounded-xl bg-[var(--accent-soft)] inline-flex items-center justify-center text-[var(--accent)]">
              <CategoryIcon icon={category.icon} />
            </span>
            <span className="text-sm font-medium truncate">{category.name}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] tabular shrink-0">
            <span>
              {category.budgetCents !== null
                ? formatMoney(category.budgetCents, locale, false)
                : t.settings.noBudgetLimit}
            </span>
            <ChevronRight className="h-4 w-4 opacity-65" />
          </span>
        </button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await updateCategoryAction(projectId, category.id, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input name="name" label={t.costs.categoryName} defaultValue={category.name} required />
        <div className="grid sm:grid-cols-2 gap-3">
          <Select name="icon" label={t.pickers.iconLabel} defaultValue={category.icon}>
            {ICON_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.pickers.icons[key] ?? key}
              </option>
            ))}
          </Select>
          <Input
            name="budget"
            inputMode="decimal"
            label={t.costs.categoryBudget}
            placeholder="0"
            defaultValue={category.budgetCents !== null ? String(category.budgetCents / 100) : ""}
          />
        </div>
        <div className="flex items-center justify-between pt-2 hairline-t">
          <button
            type="button"
            disabled={deleting}
            onClick={() => {
              if (confirm(t.common.confirmDelete)) {
                startDelete(async () => {
                  await deleteCategoryAction(projectId, category.id);
                  setOpen(false);
                });
              }
            }}
            className="pressable text-xs font-medium text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t.common.delete}</span>
          </button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}

function AddCategorySettingsSheet({ projectId, t }: { projectId: string; t: Dictionary }) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.costs.newCategory}
      trigger={
        <Button variant="secondary" size="sm">
          <Plus className="h-3.5 w-3.5" />
          <span>{t.common.add}</span>
        </Button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await createCategoryAction(projectId, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input name="name" label={t.costs.categoryName} required autoFocus />
        <div className="grid sm:grid-cols-2 gap-3">
          <Select name="icon" label={t.pickers.iconLabel} defaultValue="tag">
            {ICON_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.pickers.icons[key] ?? key}
              </option>
            ))}
          </Select>
          <Input name="budget" inputMode="decimal" label={t.costs.categoryBudget} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.create}</Button>
        </div>
      </form>
    </Sheet>
  );
}

function AgeGroupRowSheet({
  projectId,
  item,
  t,
}: {
  projectId: string;
  item: SettingsAgeGroupItem;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [deleting, startDelete] = useTransition();

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.settings.editAgeGroup}
      trigger={
        <button
          type="button"
          className="pressable w-full py-3 px-1 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/45 rounded-xl transition-colors cursor-pointer min-w-0"
        >
          <span className="text-sm font-medium truncate">{item.name}</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)] tabular shrink-0">
            <span>
              {tr(t.settings.ageGroupGuestsCount, {
                expected: item.expected,
                confirmed: item.confirmed,
              })}
            </span>
            <ChevronRight className="h-4 w-4 opacity-65" />
          </span>
        </button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await updateAgeGroupAction(projectId, item.id, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input name="name" label={t.guests.ageGroup} defaultValue={item.name} required autoFocus />
        <div
          className={`flex items-center pt-2 ${
            item.canDelete ? "justify-between hairline-t" : "justify-end"
          }`}
        >
          {item.canDelete ? (
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (confirm(t.common.confirmDelete)) {
                  startDelete(async () => {
                    await deleteAgeGroupAction(projectId, item.id);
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
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}

function AddAgeGroupSheet({ projectId, t }: { projectId: string; t: Dictionary }) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.settings.addAgeGroup}
      trigger={
        <Button variant="secondary" size="sm">
          <Plus className="h-3.5 w-3.5" />
          <span>{t.common.add}</span>
        </Button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await createAgeGroupAction(projectId, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <ComboSelect
          name="name"
          label={t.settings.addAgeGroup}
          required
          options={Object.values(t.pickers.ageGroupPresets).map((p) => ({
            value: p,
            label: p,
          }))}
          newLabel={t.pickers.ageGroupCustom}
          newPlaceholder={t.pickers.ageGroupCustomPlaceholder}
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.create}</Button>
        </div>
      </form>
    </Sheet>
  );
}

function GuestGroupRowSheet({
  projectId,
  item,
  t,
}: {
  projectId: string;
  item: SettingsGuestGroupItem;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [deleting, startDelete] = useTransition();

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.settings.editGuestGroup}
      trigger={
        <button
          type="button"
          className="pressable w-full py-3 px-1 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-subtle)]/45 rounded-xl transition-colors cursor-pointer min-w-0"
        >
          <span className="text-sm font-medium truncate">{item.name}</span>
          <ChevronRight className="h-4 w-4 text-[var(--muted)] opacity-65 shrink-0" />
        </button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await renameGuestGroupFormAction(projectId, item.name, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input name="name" label={t.guests.groupLabel} defaultValue={item.name} required autoFocus />
        <div className="flex items-center justify-between pt-2 hairline-t">
          <button
            type="button"
            disabled={deleting}
            onClick={() => {
              if (confirm(t.common.confirmDelete)) {
                startDelete(async () => {
                  await deleteGuestGroupAction(projectId, item.id);
                  setOpen(false);
                });
              }
            }}
            className="pressable text-xs font-medium text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t.common.delete}</span>
          </button>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}

function AddGuestGroupSheet({ projectId, t }: { projectId: string; t: Dictionary }) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        if (v) setSessionKey((k) => k + 1);
        setOpen(v);
      }}
      title={t.settings.addGuestGroup}
      trigger={
        <Button variant="secondary" size="sm">
          <Plus className="h-3.5 w-3.5" />
          <span>{t.common.add}</span>
        </Button>
      }
    >
      <form
        key={sessionKey}
        action={async (fd) => {
          await createGuestGroupAction(projectId, fd);
          setOpen(false);
        }}
        className="space-y-4"
      >
        <Input
          name="name"
          label={t.settings.addGuestGroup}
          placeholder={t.pickers.newGroupPlaceholder}
          required
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.create}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function SettingsListsClient({
  projectId,
  categories,
  ageGroups,
  guestGroups,
  locale,
  t,
}: {
  projectId: string;
  categories: SettingsCategoryItem[];
  ageGroups: SettingsAgeGroupItem[];
  guestGroups: SettingsGuestGroupItem[];
  locale: Locale;
  t: Dictionary;
}) {
  return (
    <>
      {/* Categories & per-category budgets — calm iOS Inset Grouped List */}
      <Card className="p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Tags className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight truncate">
              {t.settings.categoriesSection}
            </h2>
            <InfoPopover
              title={t.help.costsArchitectureTitle}
              text={t.help.costsArchitecture}
            />
          </div>
          <AddCategorySettingsSheet projectId={projectId} t={t} />
        </div>

        <div className="divide-y divide-[var(--separator)]">
          {categories.map((cat) => (
            <CategoryRowSheet
              key={cat.id}
              projectId={projectId}
              category={cat}
              locale={locale}
              t={t}
            />
          ))}
        </div>
      </Card>

      {/* Age groups — calm iOS Inset Grouped List */}
      <Card className="p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight truncate">
              {t.settings.ageGroupsSection}
            </h2>
          </div>
          <AddAgeGroupSheet projectId={projectId} t={t} />
        </div>

        <div className="divide-y divide-[var(--separator)]">
          {ageGroups.map((ag) => (
            <AgeGroupRowSheet key={ag.id} projectId={projectId} item={ag} t={t} />
          ))}
        </div>
      </Card>

      {/* Preconfigured Guest Groups — calm iOS Inset Grouped List */}
      <Card className="p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <FolderKanban className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight truncate">
              {t.settings.guestGroupsSection}
            </h2>
            <InfoPopover
              title={t.help.guestGroupVsHouseholdTitle}
              text={t.help.guestGroup}
            />
          </div>
          <AddGuestGroupSheet projectId={projectId} t={t} />
        </div>

        {guestGroups.length > 0 ? (
          <div className="divide-y divide-[var(--separator)]">
            {guestGroups.map((gg) => (
              <GuestGroupRowSheet key={gg.id} projectId={projectId} item={gg} t={t} />
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--muted)] py-1">{t.common.none}</p>
        )}
      </Card>
    </>
  );
}
