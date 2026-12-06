"use client";

import {
  CheckSquare,
  ChevronDown,
  Download,
  Edit3,
  FolderKanban,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  assignGuestsGroupAction,
  createGuestAction,
  deleteGuestAction,
  householdRsvpAction,
  importGuestsCsvAction,
  quickGuestRsvpAction,
  renameGuestGroupAction,
  updateGuestAction,
} from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { ComboSelect } from "@/components/combo-select";
import { Sheet } from "@/components/sheet";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import { filterGuests, groupGuests, UNGROUPED_FILTER } from "@/domain/guests";
import type { AgeGroup, Circle, Meal, Rsvp, Side } from "@/domain/types";
import { tr, type Dictionary } from "@/i18n";

export interface GuestView {
  id: string;
  firstName: string;
  lastName: string;
  groupName: string;
  ageGroupId: string;
  householdId: string | null;
  householdName: string | null;
  rsvp: Rsvp;
  meal: Meal;
  glutenFree: boolean;
  allergies: string;
  side: Side;
  circle: Circle;
  phone: string;
  email: string;
  invitationSent: boolean;
  notes: string;
}

export interface HouseholdView {
  id: string;
  name: string;
  address: string;
  memberCount: number;
}

function GuestFormSheet({
  projectId,
  ageGroups,
  households,
  groupSuggestions,
  defaultGroupName,
  existing,
  t,
  trigger,
}: {
  projectId: string;
  ageGroups: AgeGroup[];
  households: HouseholdView[];
  groupSuggestions: string[];
  defaultGroupName?: string;
  existing?: GuestView;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const defaultAdultId = ageGroups[ageGroups.length - 1]?.id ?? "";

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={existing ? t.common.edit : t.guests.addGuest}
      trigger={trigger}
    >
      <form
        action={async (fd) => {
          if (existing) {
            await updateGuestAction(projectId, existing.id, fd);
          } else {
            await createGuestAction(projectId, fd);
          }
          setOpen(false);
        }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-3">
          <Input
            name="firstName"
            label={t.guests.firstName}
            defaultValue={existing?.firstName ?? ""}
            required
            autoFocus
          />
          <Input
            name="lastName"
            label={t.guests.lastName}
            defaultValue={existing?.lastName ?? ""}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <ComboSelect
            name="groupName"
            label={t.guests.groupLabel}
            labelExtra={
              <InfoPopover
                title={t.help.guestGroupVsHouseholdTitle}
                text={t.help.guestGroup}
              />
            }
            options={groupSuggestions.map((g) => ({ value: g, label: g }))}
            defaultValue={existing?.groupName ?? defaultGroupName ?? ""}
            emptyLabel={t.pickers.noGroup}
            newLabel={t.pickers.newGroup}
            newPlaceholder={t.pickers.newGroupPlaceholder}
          />

          <ComboSelect
            name="householdName"
            label={t.guests.household}
            labelExtra={
              <InfoPopover
                title={t.help.guestGroupVsHouseholdTitle}
                text={t.help.guestGroup}
              />
            }
            options={households.map((h) => ({ value: h.name, label: h.name }))}
            defaultValue={existing?.householdName ?? ""}
            emptyLabel={t.pickers.noHousehold}
            newLabel={t.pickers.newHousehold}
            newPlaceholder={t.pickers.newHouseholdPlaceholder}
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <Select
            name="ageGroupId"
            label={t.guests.ageGroup}
            defaultValue={existing?.ageGroupId ?? defaultAdultId}
          >
            {ageGroups.map((ag) => (
              <option key={ag.id} value={ag.id}>
                {ag.name}
              </option>
            ))}
          </Select>

          <Select
            name="rsvp"
            label={t.guests.rsvp}
            defaultValue={existing?.rsvp ?? "pending"}
          >
            {(["pending", "yes", "no"] as Rsvp[]).map((r) => (
              <option key={r} value={r}>
                {t.guests.rsvps[r]}
              </option>
            ))}
          </Select>

          <Select
            name="meal"
            label={t.guests.meal}
            defaultValue={existing?.meal ?? "unknown"}
          >
            {(["unknown", "regular", "vegetarian", "vegan"] as Meal[]).map((m) => (
              <option key={m} value={m}>
                {t.guests.meals[m]}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              name="glutenFree"
              defaultChecked={existing?.glutenFree ?? false}
            />
            <span>{t.guests.glutenFree}</span>
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              name="invitationSent"
              defaultChecked={existing?.invitationSent ?? false}
            />
            <span>{t.guests.invitationSent}</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          className="text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline"
        >
          {more ? t.common.lessDetails : t.common.moreDetails}
        </button>

        {more && (
          <div className="animate-expand space-y-3 pt-1">
            <ComboSelect
              name="allergies"
              label={t.guests.allergies}
              options={Object.values(t.pickers.allergies).map((a) => ({
                value: a,
                label: a,
              }))}
              defaultValue={existing?.allergies ?? ""}
              emptyLabel={t.pickers.allergyNone}
              newLabel={t.pickers.allergyCustom}
              newPlaceholder={t.pickers.allergyCustomPlaceholder}
            />
            <div className="grid grid-cols-2 gap-3">
              <Select
                name="side"
                label={t.guests.side}
                defaultValue={existing?.side ?? "both"}
              >
                {(["both", "bride", "groom"] as Side[]).map((s) => (
                  <option key={s} value={s}>
                    {t.guests.sides[s]}
                  </option>
                ))}
              </Select>
              <Select
                name="circle"
                label={t.guests.circle}
                defaultValue={existing?.circle ?? "friends"}
              >
                {(["family", "friends", "colleagues", "other"] as Circle[]).map((c) => (
                  <option key={c} value={c}>
                    {t.guests.circles[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input name="phone" label="Phone" defaultValue={existing?.phone ?? ""} />
              <Input
                name="email"
                type="email"
                label="E-Mail"
                defaultValue={existing?.email ?? ""}
              />
            </div>
            {!existing ? (
              <Input name="householdAddress" label={t.guests.address} />
            ) : null}
            <Textarea
              name="notes"
              rows={2}
              label={t.common.notes}
              defaultValue={existing?.notes ?? ""}
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.save}</Button>
        </div>
      </form>
    </Sheet>
  );
}

function RenameGroupSheet({
  projectId,
  groupName,
  t,
}: {
  projectId: string;
  groupName: string;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [nextName, setNextName] = useState(groupName);
  const [pending, startTransition] = useTransition();

  return (
    <Sheet
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setNextName(groupName);
      }}
      title={t.guests.renameGroup}
      trigger={
        <button
          type="button"
          aria-label={t.guests.renameGroup}
          className="pressable p-1.5 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
        </button>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            await renameGuestGroupAction(projectId, groupName, nextName);
            setOpen(false);
          });
        }}
        className="space-y-4"
      >
        <Input
          label={t.guests.groupLabel}
          value={nextName}
          onChange={(e) => setNextName(e.target.value)}
          placeholder={t.guests.groupPlaceholder}
          autoFocus
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit" disabled={pending}>
            {t.common.save}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

function FilterSelect({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (next: string) => void;
  children: React.ReactNode;
}) {
  return (
    <span className="relative inline-flex items-center max-w-full">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none h-8.5 pl-3 pr-7 rounded-full btn-secondary-glass text-base sm:text-xs text-[var(--muted)] font-medium max-w-full focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] cursor-pointer"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none h-3.5 w-3.5 text-[var(--muted)] absolute right-2.5 top-1/2 -translate-y-1/2" />
    </span>
  );
}

export function GuestsClient({
  projectId,
  guests,
  ageGroups,
  preconfiguredGroups,
  households,
  t,
}: {
  projectId: string;
  guests: GuestView[];
  ageGroups: AgeGroup[];
  preconfiguredGroups: string[];
  households: HouseholdView[];
  t: Dictionary;
}) {
  const hasAnyGroup = useMemo(
    () => guests.some((g) => g.groupName.trim() !== ""),
    [guests],
  );
  const [viewMode, setViewMode] = useState<"grouped" | "list">(
    hasAnyGroup ? "grouped" : "list",
  );
  const [search, setSearch] = useState("");
  const [rsvpFilter, setRsvpFilter] = useState<Rsvp | "">("");
  const [ageFilter, setAgeFilter] = useState<string>("");
  const [mealFilter, setMealFilter] = useState<Meal | "">("");
  const [customGroupFilter, setCustomGroupFilter] = useState<string>("");
  const [importOpen, setImportOpen] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  // Bulk group assignment state
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkGroupInput, setBulkGroupInput] = useState("");
  const [bulkResetKey, setBulkResetKey] = useState(0);
  const [pending, startTransition] = useTransition();

  const groupNameById = useMemo(
    () => new Map(ageGroups.map((g) => [g.id, g.name])),
    [ageGroups],
  );

  const groupSuggestions = useMemo(() => {
    const set = new Set<string>(preconfiguredGroups);
    for (const g of guests) {
      const trimmed = g.groupName.trim();
      if (trimmed) set.add(trimmed);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "de"));
  }, [preconfiguredGroups, guests]);

  const visible = useMemo(
    () =>
      filterGuests(guests, {
        search,
        rsvp: rsvpFilter || null,
        ageGroupId: ageFilter || null,
        meal: mealFilter || null,
        groupName: customGroupFilter || null,
      }),
    [guests, search, rsvpFilter, ageFilter, mealFilter, customGroupFilter],
  );

  const buckets = useMemo(() => groupGuests(visible), [visible]);

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleSelectAllVisible = () => {
    const visibleIds = visible.map((g) => g.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  };

  const applyBulkGroup = (targetGroup: string) => {
    if (selectedIds.length === 0) return;
    startTransition(async () => {
      await assignGuestsGroupAction(projectId, selectedIds, targetGroup);
      setSelectedIds([]);
      setBulkGroupInput("");
      setBulkResetKey((k) => k + 1);
      if (targetGroup.trim()) setViewMode("grouped");
    });
  };

  const renderGuestRow = (g: GuestView, showGroupBadge: boolean) => {
    const initials = `${g.firstName.charAt(0)}${g.lastName.charAt(0)}`.toUpperCase() || "•";
    return (
      <div
        key={g.id}
        className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1 basis-48">
          {selecting ? (
            <input
              type="checkbox"
              checked={selectedIds.includes(g.id)}
              onChange={() => toggleSelectOne(g.id)}
              className="shrink-0"
            />
          ) : (
            <span className="hidden sm:inline-flex h-8.5 w-8.5 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold items-center justify-center">
              {initials}
            </span>
          )}

          <div className="min-w-0 space-y-1 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight break-words">
                {g.firstName} {g.lastName}
              </span>
              <Badge>{groupNameById.get(g.ageGroupId) ?? ""}</Badge>
              {showGroupBadge && g.groupName ? (
                <Badge tone="accent">{g.groupName}</Badge>
              ) : null}
              {g.householdName ? (
                <Badge tone="neutral">{g.householdName}</Badge>
              ) : null}
              {g.meal !== "unknown" ? (
                <Badge
                  tone={
                    g.meal === "vegan" || g.meal === "vegetarian" ? "ok" : "neutral"
                  }
                >
                  {t.guests.meals[g.meal]}
                </Badge>
              ) : null}
              {g.glutenFree ? <Badge tone="warn">{t.guests.glutenFree}</Badge> : null}
            </div>
            {g.allergies || g.notes ? (
              <p className="text-xs text-[var(--muted)] break-words">
                {[g.allergies, g.notes].filter(Boolean).join(" · ")}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
          <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium">
            {(["yes", "pending", "no"] as Rsvp[]).map((state) => {
              const active = g.rsvp === state;
              const activeColor =
                state === "yes"
                  ? "bg-[var(--ok)] text-white shadow-xs"
                  : state === "no"
                    ? "bg-[var(--danger)] text-white shadow-xs"
                    : "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs";
              return (
                <button
                  key={state}
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    startTransition(() => quickGuestRsvpAction(projectId, g.id, state))
                  }
                  className={`pressable px-2.5 py-1 rounded-full transition-all duration-200 cursor-pointer ${
                    active ? activeColor : "text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {t.guests.rsvps[state]}
                </button>
              );
            })}
          </div>

          <GuestFormSheet
            projectId={projectId}
            ageGroups={ageGroups}
            households={households}
            groupSuggestions={groupSuggestions}
            existing={g}
            t={t}
            trigger={
              <button
                type="button"
                aria-label={t.common.edit}
                className="pressable p-1.5 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            }
          />

          <button
            type="button"
            aria-label={t.common.delete}
            disabled={pending}
            onClick={() => startTransition(() => deleteGuestAction(projectId, g.id))}
            className="pressable p-1.5 rounded-full text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-subtle)] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Toolbar: search + view switch + bulk group + CSV + add */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
        <div className="relative flex-1 basis-56 min-w-0">
          <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full min-h-10 pl-9.5 pr-4 rounded-full btn-secondary-glass text-base sm:text-sm focus:border-[var(--accent)]/60 focus:bg-[var(--surface-solid)] focus:ring-4 focus:ring-[var(--accent-ring)] focus:outline-none transition-all duration-200"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          {/* Grouped vs Flat List switcher */}
          <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              className={`pressable px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
                viewMode === "grouped"
                  ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted)]"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>{t.guests.viewGrouped}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`pressable px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
                viewMode === "list"
                  ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs"
                  : "text-[var(--muted)]"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>{t.guests.viewList}</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <Button
              type="button"
              variant={selecting ? "primary" : "secondary"}
              size="sm"
              onClick={() => {
                setSelecting((v) => !v);
                setSelectedIds([]);
              }}
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>{selecting ? t.guests.doneSelecting : t.guests.selectToGroup}</span>
            </Button>
            <InfoPopover title={t.help.bulkGroupTitle} text={t.help.bulkGroup} />
          </div>

          <a
            href={`/api/projects/${projectId}/guests.csv`}
            className="pressable min-h-9 px-3.5 rounded-full btn-secondary-glass inline-flex items-center gap-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.guests.exportCsv}</span>
          </a>

          <Sheet
            open={importOpen}
            onOpenChange={setImportOpen}
            title={t.guests.importCsv}
            trigger={
              <Button variant="secondary" size="sm">
                <Upload className="h-3.5 w-3.5" />
                <span>{t.guests.importCsv}</span>
              </Button>
            }
          >
            <form
              action={async (fd) => {
                const res = await importGuestsCsvAction(projectId, fd);
                setImportMsg(`Imported ${res.imported} (${res.errors.length} errors)`);
                if (res.errors.length === 0) setImportOpen(false);
              }}
              className="space-y-4"
            >
              <p className="text-xs text-[var(--muted)]">{t.guests.importHint}</p>
              <input
                type="file"
                name="csvFile"
                accept=".csv,text/csv"
                className="block w-full text-xs text-[var(--muted)] file:mr-3 file:rounded-full file:border-0 file:bg-[var(--surface-subtle)] file:px-3.5 file:py-1.5 file:text-xs file:font-medium"
              />
              <Textarea
                name="csvText"
                rows={4}
                placeholder={
                  "first_name;last_name;household;age_group;rsvp;meal;group\nAnna;Müller;Familie Müller;Erwachsener;yes;vegetarian;Familie Braut"
                }
              />
              {importMsg ? <p className="text-xs text-[var(--accent)]">{importMsg}</p> : null}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setImportOpen(false)}>
                  {t.common.close}
                </Button>
                <Button type="submit">{t.guests.importAction}</Button>
              </div>
            </form>
          </Sheet>

          <GuestFormSheet
            projectId={projectId}
            ageGroups={ageGroups}
            households={households}
            groupSuggestions={groupSuggestions}
            t={t}
            trigger={
              <Button size="sm">
                <Plus className="h-4 w-4" />
                <span>{t.guests.addGuest}</span>
              </Button>
            }
          />
        </div>
      </div>

      {/* Bulk group assignment bar */}
      {selecting ? (
        <Card className="animate-expand p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 ring-1 ring-[var(--accent)]/35">
          <div className="flex items-center gap-3 text-xs font-medium">
            <span>{tr(t.guests.selectedCount, { count: selectedIds.length })}</span>
            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className="text-[var(--accent)] hover:underline cursor-pointer"
            >
              {t.guests.selectAllVisible} ({visible.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="w-full sm:w-64 min-w-0">
              <ComboSelect
                key={bulkResetKey}
                name="bulkGroup"
                options={groupSuggestions.map((g) => ({ value: g, label: g }))}
                emptyLabel={t.pickers.chooseGroup}
                newLabel={t.pickers.newGroup}
                newPlaceholder={t.pickers.newGroupPlaceholder}
                onValueChange={setBulkGroupInput}
              />
            </div>

            <Button
              type="button"
              size="sm"
              disabled={pending || selectedIds.length === 0 || !bulkGroupInput.trim()}
              onClick={() => applyBulkGroup(bulkGroupInput)}
            >
              {t.guests.assignGroupAction}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending || selectedIds.length === 0}
              onClick={() => applyBulkGroup("")}
            >
              {t.guests.clearGroup}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["", "yes", "pending", "no"] as const).map((val) => (
          <button
            key={val || "all"}
            type="button"
            onClick={() => setRsvpFilter(val)}
            className={`pressable px-3.5 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 ${
              rsvpFilter === val
                ? "btn-primary-glass"
                : "btn-secondary-glass text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {val === "" ? t.common.all : t.guests.rsvps[val]}
          </button>
        ))}

        {groupSuggestions.length > 0 ? (
          <FilterSelect value={customGroupFilter} onChange={setCustomGroupFilter}>
            <option value="">
              {t.guests.groupLabel}: {t.common.all}
            </option>
            {groupSuggestions.map((grp) => (
              <option key={grp} value={grp}>
                {grp}
              </option>
            ))}
            <option value={UNGROUPED_FILTER}>{t.guests.ungrouped}</option>
          </FilterSelect>
        ) : null}

        <FilterSelect value={ageFilter} onChange={setAgeFilter}>
          <option value="">
            {t.guests.ageGroup}: {t.common.all}
          </option>
          {ageGroups.map((ag) => (
            <option key={ag.id} value={ag.id}>
              {ag.name}
            </option>
          ))}
        </FilterSelect>

        <FilterSelect
          value={mealFilter}
          onChange={(v) => setMealFilter(v as Meal | "")}
        >
          <option value="">
            {t.guests.meal}: {t.common.all}
          </option>
          {(["unknown", "regular", "vegetarian", "vegan"] as Meal[]).map((m) => (
            <option key={m} value={m}>
              {t.guests.meals[m]}
            </option>
          ))}
        </FilterSelect>
      </div>

      {/* Guest list rendering: Grouped vs Flat */}
      {visible.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--muted)]">
          {t.guests.noGuestsYet}
        </Card>
      ) : viewMode === "grouped" ? (
        <div className="stagger-children space-y-5">
          {buckets.map((bucket) => {
            const title = bucket.groupName || t.guests.ungrouped;
            return (
              <section key={bucket.groupName || "__ungrouped__"} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold tracking-tight">{title}</h2>
                    <Badge tone={bucket.groupName ? "accent" : "neutral"}>
                      {bucket.expected} · {bucket.rsvp.yes} {t.guests.rsvps.yes},{" "}
                      {bucket.rsvp.pending} {t.guests.rsvps.pending}
                    </Badge>
                    {bucket.groupName ? (
                      <RenameGroupSheet
                        projectId={projectId}
                        groupName={bucket.groupName}
                        t={t}
                      />
                    ) : null}
                  </div>

                  {bucket.groupName ? (
                    <GuestFormSheet
                      projectId={projectId}
                      ageGroups={ageGroups}
                      households={households}
                      groupSuggestions={groupSuggestions}
                      defaultGroupName={bucket.groupName}
                      t={t}
                      trigger={
                        <button
                          type="button"
                          className="pressable text-xs font-medium text-[var(--accent)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{t.guests.addGuest}</span>
                        </button>
                      }
                    />
                  ) : null}
                </div>

                <Card className="overflow-hidden divide-y divide-[var(--separator)]">
                  {bucket.guests.map((g) => renderGuestRow(g, false))}
                </Card>
              </section>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden divide-y divide-[var(--separator)]">
          {visible.map((g) => renderGuestRow(g, true))}
        </Card>
      )}

      {/* Households bulk-RSVP helper */}
      {households.length > 0 ? (
        <Card className="p-5 sm:p-6 space-y-3.5">
          <h2 className="text-sm font-semibold tracking-tight">
            {t.guests.householdsSection}
          </h2>
          <div className="divide-y divide-[var(--separator)]">
            {households.map((hh) => (
              <div
                key={hh.id}
                className="py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="text-sm font-medium">{hh.name}</span>
                  <span className="text-xs text-[var(--muted)] ml-2">
                    ({hh.memberCount})
                  </span>
                  {hh.address ? (
                    <p className="text-xs text-[var(--muted)]">{hh.address}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={pending}
                    onClick={() =>
                      startTransition(() => householdRsvpAction(projectId, hh.id, "yes"))
                    }
                  >
                    {t.guests.confirmAllHousehold}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    onClick={() =>
                      startTransition(() => householdRsvpAction(projectId, hh.id, "no"))
                    }
                  >
                    {t.guests.declineAllHousehold}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
