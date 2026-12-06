"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CheckSquare,
  ChevronDown,
  Download,
  Edit3,
  FolderKanban,
  GripVertical,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useId, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import {
  assignGuestsGroupAction,
  createGuestAction,
  deleteGuestAction,
  householdRsvpAction,
  importGuestsCsvAction,
  quickGuestRsvpAction,
  renameGuestGroupAction,
  reorderGuestsAction,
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

const GROUP_DROPPABLE_PREFIX = "group:";

function groupDroppableId(groupName: string): string {
  return `${GROUP_DROPPABLE_PREFIX}${groupName}`;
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

function DroppableGroupCard({
  groupName,
  isEmptyDropZone,
  emptyLabel,
  children,
}: {
  groupName: string;
  isEmptyDropZone: boolean;
  emptyLabel: string;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: groupDroppableId(groupName) });

  return (
    <div ref={setNodeRef} className="min-w-0">
      <Card
        className={`overflow-hidden transition-all duration-200 ${
          isOver ? "ring-2 ring-[var(--accent)] bg-[var(--accent-soft)]/30" : ""
        }`}
      >
        {isEmptyDropZone ? (
          <div className="py-5 px-4 text-center text-xs text-[var(--muted)] border border-dashed border-[var(--accent)]/30 rounded-[21px] m-1">
            {emptyLabel}
          </div>
        ) : (
          <div className="divide-y divide-[var(--separator)]">{children}</div>
        )}
      </Card>
    </div>
  );
}

function EmptyGroupDropChip({
  groupName,
  displayTitle,
  hint,
}: {
  groupName: string;
  displayTitle: string;
  hint: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: groupDroppableId(groupName) });
  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl border border-dashed px-4 py-3 text-xs transition-all duration-150 ${
        isOver
          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold scale-[1.02]"
          : "border-[var(--glass-border)] glass-inset text-[var(--muted)]"
      }`}
    >
      <p className="font-semibold text-[var(--foreground)] truncate">{displayTitle}</p>
      <p className="text-[11px] truncate mt-0.5">{hint}</p>
    </div>
  );
}

function SortableGuestItem({
  id,
  handleLabel,
  disabled,
  children,
}: {
  id: string;
  handleLabel: string;
  disabled: boolean;
  children: (handle: React.ReactNode | null, isDragging: boolean) => React.ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition ?? "transform 220ms cubic-bezier(0.32, 0.72, 0, 1)",
  };

  const handle = disabled ? null : (
    <button
      ref={setActivatorNodeRef}
      type="button"
      aria-label={handleLabel}
      {...attributes}
      {...listeners}
      className="pressable touch-none p-1.5 -ml-1 rounded-xl text-[var(--muted)]/60 hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-grab active:cursor-grabbing shrink-0"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? "opacity-35 bg-[var(--accent-soft)]/40" : ""}
    >
      {children(handle, isDragging)}
    </div>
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
  const dndId = useId();
  const [optimisticGuests, setOptimisticGuests] = useOptimistic(guests);
  const [dragItems, setDragItems] = useState<GuestView[] | null>(null);
  const dragItemsRef = useRef<GuestView[] | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [dragStartGroups, setDragStartGroups] = useState<string[]>([]);

  const workingGuests = dragItems ?? optimisticGuests;

  const hasAnyGroup = useMemo(
    () => workingGuests.some((g) => g.groupName.trim() !== ""),
    [workingGuests],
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

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const collisionDetection: CollisionDetection = (args) => {
    const pointerHits = pointerWithin(args);
    if (pointerHits.length > 0) {
      const guestHit = pointerHits.find(
        (c) => !String(c.id).startsWith(GROUP_DROPPABLE_PREFIX),
      );
      return guestHit ? [guestHit] : pointerHits;
    }
    return closestCorners(args);
  };

  const groupNameById = useMemo(
    () => new Map(ageGroups.map((g) => [g.id, g.name])),
    [ageGroups],
  );

  const groupSuggestions = useMemo(() => {
    const ordered: string[] = [];
    const seen = new Set<string>();
    for (const g of preconfiguredGroups) {
      const trimmed = g.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        ordered.push(trimmed);
      }
    }
    const extras: string[] = [];
    for (const g of workingGuests) {
      const trimmed = g.groupName.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        extras.push(trimmed);
      }
    }
    extras.sort((a, b) => a.localeCompare(b, "de"));
    return [...ordered, ...extras];
  }, [preconfiguredGroups, workingGuests]);

  const hasActiveFilter = Boolean(
    search.trim() || rsvpFilter || ageFilter || mealFilter || customGroupFilter,
  );

  // Dragging is enabled whenever we're not in multi-select checkbox mode and not filtering a subset.
  const dragEnabled = !selecting && !hasActiveFilter;

  const visible = useMemo(
    () =>
      filterGuests(workingGuests, {
        search,
        rsvp: rsvpFilter || null,
        ageGroupId: ageFilter || null,
        meal: mealFilter || null,
        groupName: customGroupFilter || null,
      }),
    [workingGuests, search, rsvpFilter, ageFilter, mealFilter, customGroupFilter],
  );

  const buckets = useMemo(
    () =>
      groupGuests(visible, {
        groupOrder: groupSuggestions,
        extraGroups: activeDragId ? dragStartGroups : undefined,
      }),
    [visible, groupSuggestions, activeDragId, dragStartGroups],
  );

  const emptyDropTargets = useMemo(() => {
    if (!activeDragId) return [];
    const shown = new Set(buckets.map((b) => b.groupName));
    return [...groupSuggestions, ""].filter((g) => !shown.has(g));
  }, [activeDragId, buckets, groupSuggestions]);

  const activeDraggedGuest = useMemo(
    () => (activeDragId ? workingGuests.find((g) => g.id === activeDragId) ?? null : null),
    [activeDragId, workingGuests],
  );

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    const snapshot = optimisticGuests.map((g) => ({ ...g }));
    const initialGroups = [
      ...new Set(snapshot.map((g) => g.groupName.trim())),
    ];
    dragItemsRef.current = snapshot;
    setDragItems(snapshot);
    setDragStartGroups(initialGroups);
    setActiveDragId(id);
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (viewMode !== "grouped") return;
    const current = dragItemsRef.current;
    if (!current || !event.over) return;

    const activeId = String(event.active.id);
    const overId = String(event.over.id);
    if (activeId === overId) return;

    const activeIndex = current.findIndex((g) => g.id === activeId);
    if (activeIndex === -1) return;
    const activeGuest = current[activeIndex]!;

    if (overId.startsWith(GROUP_DROPPABLE_PREFIX)) {
      const targetGroup = overId.slice(GROUP_DROPPABLE_PREFIX.length);
      if (activeGuest.groupName === targetGroup) return;
      const updated = { ...activeGuest, groupName: targetGroup };
      const without = current.filter((g) => g.id !== activeId);
      let insertAt = without.length;
      for (let i = without.length - 1; i >= 0; i--) {
        if (without[i]!.groupName === targetGroup) {
          insertAt = i + 1;
          break;
        }
      }
      const next = [...without.slice(0, insertAt), updated, ...without.slice(insertAt)];
      dragItemsRef.current = next;
      setDragItems(next);
      return;
    }

    const overIndex = current.findIndex((g) => g.id === overId);
    if (overIndex === -1) return;
    const overGuest = current[overIndex]!;
    if (activeGuest.groupName === overGuest.groupName) return;

    const updated = { ...activeGuest, groupName: overGuest.groupName };
    const without = current.filter((g) => g.id !== activeId);
    const targetIdx = without.findIndex((g) => g.id === overId);
    const next = [
      ...without.slice(0, targetIdx),
      updated,
      ...without.slice(targetIdx),
    ];
    dragItemsRef.current = next;
    setDragItems(next);
  };

  const handleDragCancel = () => {
    dragItemsRef.current = null;
    setDragItems(null);
    setActiveDragId(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const current = dragItemsRef.current ?? optimisticGuests;
    const { active, over } = event;
    dragItemsRef.current = null;
    setDragItems(null);
    setActiveDragId(null);

    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    let next = current;
    if (!overId.startsWith(GROUP_DROPPABLE_PREFIX) && activeId !== overId) {
      const oldIndex = current.findIndex((g) => g.id === activeId);
      const newIndex = current.findIndex((g) => g.id === overId);
      if (oldIndex !== -1 && newIndex !== -1) {
        const targetGroup =
          viewMode === "grouped"
            ? current[newIndex]!.groupName
            : current[oldIndex]!.groupName;
        const moved = arrayMove(current, oldIndex, newIndex);
        next = moved.map((g) =>
          g.id === activeId ? { ...g, groupName: targetGroup } : g,
        );
      }
    } else if (overId.startsWith(GROUP_DROPPABLE_PREFIX) && viewMode === "grouped") {
      const targetGroup = overId.slice(GROUP_DROPPABLE_PREFIX.length);
      const activeGuest = current.find((g) => g.id === activeId);
      if (activeGuest && activeGuest.groupName !== targetGroup) {
        const updated = { ...activeGuest, groupName: targetGroup };
        const without = current.filter((g) => g.id !== activeId);
        next = [...without, updated];
      }
    }

    const changed = next.some(
      (g, i) =>
        g.id !== optimisticGuests[i]?.id ||
        g.groupName !== optimisticGuests[i]?.groupName,
    );
    if (!changed) return;

    startTransition(async () => {
      setOptimisticGuests(next);
      await reorderGuestsAction(
        projectId,
        next.map((g) => ({ id: g.id, groupName: g.groupName })),
      );
    });
  };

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

  const renderGuestRowContent = (
    g: GuestView,
    showGroupBadge: boolean,
    handle: React.ReactNode | null,
  ) => {
    const initials = `${g.firstName.charAt(0)}${g.lastName.charAt(0)}`.toUpperCase() || "•";
    return (
      <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors">
        <div className="flex items-center gap-2.5 min-w-0 flex-1 basis-48">
          {handle}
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

      {/* Guest list rendering: Grouped vs Flat with Multi-Container Drag & Drop */}
      {visible.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--muted)]">
          {t.guests.noGuestsYet}
        </Card>
      ) : (
        <DndContext
          id={dndId}
          sensors={sensors}
          collisionDetection={collisionDetection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragCancel={handleDragCancel}
          onDragEnd={handleDragEnd}
        >
          {viewMode === "grouped" ? (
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

                    <SortableContext
                      items={bucket.guests.map((g) => g.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <DroppableGroupCard
                        groupName={bucket.groupName}
                        isEmptyDropZone={bucket.guests.length === 0}
                        emptyLabel={t.guests.dropGuestHere}
                      >
                        {bucket.guests.map((g) => (
                          <SortableGuestItem
                            key={g.id}
                            id={g.id}
                            handleLabel={t.help.dragReorderHint}
                            disabled={!dragEnabled}
                          >
                            {(handle) => renderGuestRowContent(g, false, handle)}
                          </SortableGuestItem>
                        ))}
                      </DroppableGroupCard>
                    </SortableContext>
                  </section>
                );
              })}

              {emptyDropTargets.length > 0 ? (
                <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                  {emptyDropTargets.map((grp) => (
                    <EmptyGroupDropChip
                      key={grp || "__ungrouped_drop__"}
                      groupName={grp}
                      displayTitle={grp || t.guests.ungrouped}
                      hint={t.guests.dropGuestHere}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <SortableContext
              items={visible.map((g) => g.id)}
              strategy={verticalListSortingStrategy}
            >
              <Card className="overflow-hidden divide-y divide-[var(--separator)]">
                {visible.map((g) => (
                  <SortableGuestItem
                    key={g.id}
                    id={g.id}
                    handleLabel={t.help.dragReorderHint}
                    disabled={!dragEnabled}
                  >
                    {(handle) => renderGuestRowContent(g, true, handle)}
                  </SortableGuestItem>
                ))}
              </Card>
            </SortableContext>
          )}

          <DragOverlay dropAnimation={{ duration: 200, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }}>
            {activeDraggedGuest ? (
              <div className="liquid-glass rounded-2xl px-4 py-3 flex items-center gap-2.5 ring-2 ring-[var(--accent)]/40 shadow-2xl">
                <GripVertical className="h-4 w-4 text-[var(--accent)] shrink-0" />
                <span className="text-sm font-semibold tracking-tight">
                  {activeDraggedGuest.firstName} {activeDraggedGuest.lastName}
                </span>
                <Badge tone="accent">
                  {activeDraggedGuest.groupName || t.guests.ungrouped}
                </Badge>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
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
