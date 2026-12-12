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
import * as Popover from "@radix-ui/react-popover";
import {
  Check,
  CheckSquare,
  ChevronDown,
  Download,
  Edit3,
  FolderKanban,
  GripVertical,
  List,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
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
import { SwipeToDelete } from "@/components/swipe-to-delete";
import {
  Badge,
  Button,
  Card,
  Input,
  SectionHeader,
  Select,
  Textarea,
} from "@/components/ui";
import {
  filterGuests,
  groupGuests,
  UNGROUPED_FILTER,
  type GuestSummary,
} from "@/domain/guests";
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

function inferSideFromGroup(groupName: string | undefined, p1: string, p2: string): Side {
  const g = (groupName ?? "").trim().toLowerCase();
  if (!g) return "both";
  const n1 = p1.trim().toLowerCase();
  const n2 = p2.trim().toLowerCase();
  if ((n1 && g.includes(n1)) || /\bbraut\b|\bbride\b/.test(g)) return "bride";
  if ((n2 && g.includes(n2)) || /bräutigam|\bgroom\b/.test(g)) return "groom";
  return "both";
}

function GuestFormSheet({
  projectId,
  partner1 = "",
  partner2 = "",
  ageGroups,
  households,
  groupSuggestions,
  defaultGroupName,
  existing,
  t,
  trigger,
}: {
  projectId: string;
  partner1?: string;
  partner2?: string;
  ageGroups: AgeGroup[];
  households: HouseholdView[];
  groupSuggestions: string[];
  defaultGroupName?: string;
  existing?: GuestView;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [more, setMore] = useState(false);
  const [deleting, startDelete] = useTransition();
  const defaultAdultId = ageGroups[ageGroups.length - 1]?.id ?? "";
  const initialSide =
    existing?.side ?? inferSideFromGroup(defaultGroupName, partner1, partner2);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setSessionKey((k) => k + 1);
          setMore(false);
        }
        setOpen(nextOpen);
      }}
      title={existing ? t.common.edit : t.guests.addGuest}
      trigger={trigger}
    >
      <form
        key={`${existing?.id ?? "new"}-${sessionKey}`}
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Select
            name="side"
            label={t.guests.side}
            defaultValue={initialSide}
          >
            {(["bride", "groom", "both"] as Side[]).map((s) => (
              <option key={s} value={s}>
                {t.guests.sides[s]}
              </option>
            ))}
          </Select>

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
                    await deleteGuestAction(projectId, existing.id);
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
          className="pressable p-1 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-pointer"
        >
          <Edit3 className="h-3 w-3" />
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
        className="appearance-none h-9 pl-3 pr-7 rounded-full btn-secondary-glass text-base sm:text-xs text-[var(--muted)] font-medium max-w-full focus:outline-none focus:ring-2 focus:ring-[var(--accent-ring)] cursor-pointer"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none h-3.5 w-3.5 text-[var(--muted)] absolute right-2.5 top-1/2 -translate-y-1/2" />
    </span>
  );
}

function MobileRsvpPill({
  rsvp,
  disabled,
  labels,
  onSelect,
}: {
  rsvp: Rsvp;
  disabled: boolean;
  labels: Record<Rsvp, string>;
  onSelect: (next: Rsvp) => void;
}) {
  const [open, setOpen] = useState(false);

  const pillTone =
    rsvp === "yes"
      ? "bg-[var(--ok)]/14 text-[var(--ok)] border-[var(--ok)]/25"
      : rsvp === "no"
        ? "bg-[var(--danger)]/13 text-[var(--danger)] border-[var(--danger)]/22"
        : "bg-[var(--surface-subtle)] text-[var(--muted)] border-[var(--glass-border)]";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={`sm:hidden pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer shrink-0 ${pillTone}`}
        >
          <span>{labels[rsvp]}</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="popover-content liquid-glass z-50 min-w-36 rounded-2xl p-1.5 shadow-xl focus:outline-none"
        >
          {(["yes", "pending", "no"] as Rsvp[]).map((state) => {
            const active = rsvp === state;
            return (
              <button
                key={state}
                type="button"
                onClick={() => {
                  setOpen(false);
                  if (state !== rsvp) onSelect(state);
                }}
                className={`pressable w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "text-[var(--foreground)] hover:bg-[var(--surface-subtle)]"
                }`}
              >
                <span>{labels[state]}</span>
                {active ? <Check className="h-3.5 w-3.5" /> : null}
              </button>
            );
          })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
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
      data-dnd-handle="true"
      aria-label={handleLabel}
      {...attributes}
      {...listeners}
      className="pressable touch-none p-1.5 -ml-1.5 rounded-xl text-[var(--muted)]/55 hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-grab active:cursor-grabbing shrink-0"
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
  partner1 = "",
  partner2 = "",
  guests,
  summary,
  ageGroups,
  preconfiguredGroups,
  households,
  t,
}: {
  projectId: string;
  partner1?: string;
  partner2?: string;
  guests: GuestView[];
  summary: GuestSummary;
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
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [rsvpFilter, setRsvpFilter] = useState<Rsvp | "">("");
  const [sideFilter, setSideFilter] = useState<Side | "">("");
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

  const defaultAdultGroupId = ageGroups[ageGroups.length - 1]?.id ?? "";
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

  const activeFilterCount =
    (rsvpFilter ? 1 : 0) +
    (sideFilter ? 1 : 0) +
    (customGroupFilter ? 1 : 0) +
    (ageFilter ? 1 : 0) +
    (mealFilter ? 1 : 0);

  const hasActiveFilter = Boolean(search.trim() || activeFilterCount > 0);
  const dragEnabled = !selecting && !hasActiveFilter;

  const visible = useMemo(
    () =>
      filterGuests(workingGuests, {
        search,
        rsvp: rsvpFilter || null,
        side: sideFilter || null,
        ageGroupId: ageFilter || null,
        meal: mealFilter || null,
        groupName: customGroupFilter || null,
      }),
    [workingGuests, search, rsvpFilter, sideFilter, ageFilter, mealFilter, customGroupFilter],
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
      setSelecting(false);
      if (targetGroup.trim()) setViewMode("grouped");
    });
  };

  const resetAllFilters = () => {
    setRsvpFilter("");
    setSideFilter("");
    setCustomGroupFilter("");
    setAgeFilter("");
    setMealFilter("");
  };

  const renderGuestRowContent = (
    g: GuestView,
    showGroupBadge: boolean,
    handle: React.ReactNode | null,
  ) => {
    const initials = `${g.firstName.charAt(0)}${g.lastName.charAt(0)}`.toUpperCase() || "•";
    const isNonDefaultAge = g.ageGroupId !== defaultAdultGroupId;
    const subMeta = [g.householdName, g.allergies, g.notes].filter(Boolean).join(" · ");

    return (
      <SwipeToDelete
        deleteLabel={t.common.delete}
        ariaLabel={`${t.common.delete} ${g.firstName} ${g.lastName}`.trim()}
        disabled={pending || selecting || Boolean(activeDragId)}
        onDelete={() =>
          startTransition(async () => {
            setOptimisticGuests(optimisticGuests.filter((x) => x.id !== g.id));
            await deleteGuestAction(projectId, g.id);
          })
        }
      >
      <div className="px-3.5 py-2.5 sm:px-4 sm:py-3.5 flex items-center justify-between gap-2 sm:gap-3 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {handle}
          {selecting ? (
            <input
              type="checkbox"
              checked={selectedIds.includes(g.id)}
              onChange={() => toggleSelectOne(g.id)}
              className="shrink-0"
            />
          ) : (
            <span className="hidden sm:inline-flex h-8 w-8 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold items-center justify-center">
              {initials}
            </span>
          )}

          <GuestFormSheet
            projectId={projectId}
            partner1={partner1}
            partner2={partner2}
            ageGroups={ageGroups}
            households={households}
            groupSuggestions={groupSuggestions}
            existing={g}
            t={t}
            trigger={
              <button
                type="button"
                className="text-left min-w-0 flex-1 py-0.5 cursor-pointer group"
              >
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-sm font-medium tracking-tight group-hover:text-[var(--accent)] transition-colors truncate">
                    {g.firstName} {g.lastName}
                  </span>
                  {isNonDefaultAge ? (
                    <Badge>{groupNameById.get(g.ageGroupId) ?? ""}</Badge>
                  ) : null}
                  {showGroupBadge && g.groupName ? (
                    <Badge tone="accent">{g.groupName}</Badge>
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
                {subMeta ? (
                  <p className="text-[11px] text-[var(--muted)] truncate mt-0.5">
                    {subMeta}
                  </p>
                ) : null}
              </button>
            }
          />
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Compact 1-pill RSVP selector on mobile */}
          <MobileRsvpPill
            rsvp={g.rsvp}
            disabled={pending}
            labels={t.guests.rsvps}
            onSelect={(state) =>
              startTransition(() => quickGuestRsvpAction(projectId, g.id, state))
            }
          />

          {/* Full 3-segment RSVP control on tablet/desktop */}
          <div className="hidden sm:inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium">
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
        </div>
      </div>
      </SwipeToDelete>
    );
  };

  const totalCount = summary.rsvp.yes + summary.rsvp.pending + summary.rsvp.no;
  const yesPct = totalCount > 0 ? (summary.rsvp.yes / totalCount) * 100 : 0;
  const pendingPct = totalCount > 0 ? (summary.rsvp.pending / totalCount) * 100 : 0;

  const nonZeroAges = ageGroups
    .map((ag) => ({ name: ag.name, count: summary.byAgeGroup[ag.id] ?? 0 }))
    .filter((x) => x.count > 0);

  const hasDietaryHighlights =
    summary.meals.vegetarian > 0 || summary.meals.vegan > 0 || summary.glutenFree > 0;

  return (
    <div className="space-y-4 min-w-0">
      <SectionHeader
        title={t.guests.title}
        info={
          <InfoPopover
            title={t.help.guestGroupVsHouseholdTitle}
            text={t.help.guestGroup}
          />
        }
        action={
          <div className="flex items-center gap-2">
            {/* Secondary actions tucked cleanly into an iOS "More" (⋯) popover */}
            <Popover.Root open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  aria-label={t.common.actions}
                  className="pressable h-9 w-9 rounded-full btn-secondary-glass inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  side="bottom"
                  align="end"
                  sideOffset={8}
                  collisionPadding={16}
                  className="popover-content liquid-glass z-50 w-56 rounded-2xl p-1.5 shadow-xl text-xs focus:outline-none"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setSelecting((v) => !v);
                      setSelectedIds([]);
                    }}
                    className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] text-left cursor-pointer"
                  >
                    <CheckSquare className="h-4 w-4 text-[var(--accent)] shrink-0" />
                    <span>
                      {selecting ? t.guests.doneSelecting : t.guests.selectToGroup}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setImportOpen(true);
                    }}
                    className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)] text-left cursor-pointer"
                  >
                    <Upload className="h-4 w-4 text-[var(--accent)] shrink-0" />
                    <span>{t.guests.importCsv}</span>
                  </button>

                  <a
                    href={`/api/projects/${projectId}/guests.csv`}
                    onClick={() => setMoreMenuOpen(false)}
                    className="pressable w-full px-3 py-2.5 rounded-xl font-medium flex items-center gap-2.5 hover:bg-[var(--surface-subtle)]"
                  >
                    <Download className="h-4 w-4 text-[var(--accent)] shrink-0" />
                    <span>{t.guests.exportCsv}</span>
                  </a>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            <GuestFormSheet
              projectId={projectId}
              partner1={partner1}
              partner2={partner2}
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
        }
      />

      {/* CSV Import Sheet (triggered from the ⋯ menu) */}
      <Sheet open={importOpen} onOpenChange={setImportOpen} title={t.guests.importCsv}>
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

      {/* Calm, compact KPI summary card */}
      <Card className="px-4 py-3.5 space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-semibold tracking-tight tabular">
            {summary.expected}{" "}
            <span className="font-normal text-xs text-[var(--muted)]">
              · {summary.rsvp.yes} {t.guests.rsvps.yes}, {summary.rsvp.pending}{" "}
              {t.guests.rsvps.pending}
              {summary.rsvp.no > 0 ? `, ${summary.rsvp.no} ${t.guests.rsvps.no}` : ""}
            </span>
          </p>

          {nonZeroAges.length > 0 ? (
            <p className="text-xs text-[var(--muted)] tabular">
              {nonZeroAges.map((a) => `${a.count} ${a.name}`).join(" · ")}
            </p>
          ) : null}
        </div>

        {totalCount > 0 ? (
          <div className="h-1.5 w-full rounded-full bg-[var(--surface-subtle)] overflow-hidden flex">
            <div
              className="h-full bg-[var(--ok)] transition-all duration-500"
              style={{ width: `${yesPct}%` }}
            />
            <div
              className="h-full bg-[var(--warn)]/75 transition-all duration-500"
              style={{ width: `${pendingPct}%` }}
            />
          </div>
        ) : null}

        {/* Bride vs. Groom side breakdown (tap to filter) */}
        {summary.expected > 0 ? (
          <div
            data-testid="guests-side-breakdown"
            className="flex flex-wrap items-center gap-1.5 pt-0.5"
          >
            <button
              type="button"
              data-testid="side-pill-bride"
              onClick={() => setSideFilter((prev) => (prev === "bride" ? "" : "bride"))}
              className={`pressable px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular cursor-pointer transition-colors ${
                sideFilter === "bride"
                  ? "btn-primary-glass text-white"
                  : "btn-secondary-glass text-[var(--foreground)]"
              }`}
            >
              {tr(t.guests.brideSideCount, { count: summary.expectedBySide.bride })}
            </button>
            <button
              type="button"
              data-testid="side-pill-groom"
              onClick={() => setSideFilter((prev) => (prev === "groom" ? "" : "groom"))}
              className={`pressable px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular cursor-pointer transition-colors ${
                sideFilter === "groom"
                  ? "btn-primary-glass text-white"
                  : "btn-secondary-glass text-[var(--foreground)]"
              }`}
            >
              {tr(t.guests.groomSideCount, { count: summary.expectedBySide.groom })}
            </button>
            {summary.expectedBySide.both > 0 || sideFilter === "both" ? (
              <button
                type="button"
                data-testid="side-pill-both"
                onClick={() => setSideFilter((prev) => (prev === "both" ? "" : "both"))}
                className={`pressable px-2.5 py-0.5 rounded-full text-[11px] font-medium tabular cursor-pointer transition-colors ${
                  sideFilter === "both"
                    ? "btn-primary-glass text-white"
                    : "btn-secondary-glass text-[var(--muted)]"
                }`}
              >
                {tr(t.guests.bothSideCount, { count: summary.expectedBySide.both })}
              </button>
            ) : null}
          </div>
        ) : null}

        {hasDietaryHighlights ? (
          <p className="text-[11px] text-[var(--muted)]">
            {[
              summary.meals.vegetarian > 0
                ? `${summary.meals.vegetarian} ${t.guests.meals.vegetarian}`
                : null,
              summary.meals.vegan > 0
                ? `${summary.meals.vegan} ${t.guests.meals.vegan}`
                : null,
              summary.glutenFree > 0
                ? `${summary.glutenFree} ${t.guests.glutenFree}`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        ) : null}
      </Card>

      {/* Streamlined single-row Search + Filter toggle + View switcher */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="relative flex-1 min-w-0">
          <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full min-h-9.5 pl-9.5 pr-3.5 rounded-full btn-secondary-glass text-base sm:text-sm focus:border-[var(--accent)]/60 focus:bg-[var(--surface-solid)] focus:ring-4 focus:ring-[var(--accent-ring)] focus:outline-none transition-all duration-200"
          />
        </div>

        <button
          type="button"
          aria-label={t.guests.filters}
          onClick={() => setFiltersOpen((v) => !v)}
          className={`pressable h-9.5 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer ${
            filtersOpen || activeFilterCount > 0
              ? "bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/25"
              : "btn-secondary-glass text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.guests.filters}</span>
          {activeFilterCount > 0 ? (
            <span className="h-4 min-w-4 px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-semibold inline-flex items-center justify-center tabular">
              {activeFilterCount}
            </span>
          ) : null}
        </button>

        <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-xs font-medium shrink-0">
          <button
            type="button"
            aria-label={t.guests.viewGrouped}
            onClick={() => setViewMode("grouped")}
            title={t.guests.viewGrouped}
            className={`pressable px-2.5 sm:px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
              viewMode === "grouped"
                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted)]"
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.guests.viewGrouped}</span>
          </button>
          <button
            type="button"
            aria-label={t.guests.viewList}
            onClick={() => setViewMode("list")}
            title={t.guests.viewList}
            className={`pressable px-2.5 sm:px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all duration-200 ${
              viewMode === "list"
                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--muted)]"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.guests.viewList}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Filter Drawer (closed by default to keep mobile clean) */}
      {filtersOpen ? (
        <Card className="animate-expand p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(["", "yes", "pending", "no"] as const).map((val) => (
                <button
                  key={val || "all"}
                  type="button"
                  onClick={() => setRsvpFilter(val)}
                  className={`pressable px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-all duration-200 ${
                    rsvpFilter === val
                      ? "btn-primary-glass"
                      : "btn-secondary-glass text-[var(--muted)] hover:text-[var(--foreground)]"
                  }`}
                >
                  {val === "" ? t.common.all : t.guests.rsvps[val]}
                </button>
              ))}
            </div>
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                {t.guests.resetFilters}
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              value={sideFilter}
              onChange={(v) => setSideFilter(v as Side | "")}
            >
              <option value="">
                {t.guests.side}: {t.common.all}
              </option>
              {(["bride", "groom", "both"] as Side[]).map((s) => (
                <option key={s} value={s}>
                  {t.guests.sides[s]}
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
        </Card>
      ) : null}

      {/* Bulk group assignment bar (only visible when activated from ⋯ menu) */}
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

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setSelecting(false);
                setSelectedIds([]);
              }}
            >
              {t.guests.doneSelecting}
            </Button>
          </div>
        </Card>
      ) : null}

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
            <div className="stagger-children space-y-4">
              {buckets.map((bucket) => {
                const title = bucket.groupName || t.guests.ungrouped;
                return (
                  <section key={bucket.groupName || "__ungrouped__"} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <h2 className="text-sm font-semibold tracking-tight truncate">
                          {title}
                        </h2>
                        <span className="text-xs text-[var(--muted)] tabular shrink-0">
                          {bucket.expected}
                        </span>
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
                          partner1={partner1}
                          partner2={partner2}
                          ageGroups={ageGroups}
                          households={households}
                          groupSuggestions={groupSuggestions}
                          defaultGroupName={bucket.groupName}
                          t={t}
                          trigger={
                            <button
                              type="button"
                              aria-label={`${t.guests.addGuest} (${bucket.groupName})`}
                              className="pressable h-7 w-7 rounded-full inline-flex items-center justify-center text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
                            >
                              <Plus className="h-4 w-4" />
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

      {/* Households bulk-RSVP helper — progressively disclosed so large weddings stay calm */}
      {households.length > 0 ? (
        <Card className="px-4 py-3.5 sm:px-5 sm:py-4">
          <details className="group">
            <summary className="list-none cursor-pointer flex items-center justify-between gap-2 text-sm font-semibold tracking-tight select-none">
              <span className="inline-flex items-center gap-2">
                <span>{t.guests.householdsSection}</span>
                <Badge>{households.length}</Badge>
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--muted)] transition-transform duration-200 group-open:rotate-180 shrink-0" />
            </summary>
            <div className="divide-y divide-[var(--separator)] pt-2 mt-2.5 hairline-t">
              {households.map((hh) => (
                <div
                  key={hh.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-2"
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
          </details>
        </Card>
      ) : null}
    </div>
  );
}
