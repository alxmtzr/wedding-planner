"use client";

import {
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import {
  createGuestAction,
  deleteGuestAction,
  householdRsvpAction,
  importGuestsCsvAction,
  quickGuestRsvpAction,
  updateGuestAction,
} from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import { filterGuests } from "@/domain/guests";
import type { AgeGroup, Circle, Meal, Rsvp, Side } from "@/domain/types";
import type { Dictionary } from "@/i18n";

export interface GuestView {
  id: string;
  firstName: string;
  lastName: string;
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
  existing,
  t,
  trigger,
}: {
  projectId: string;
  ageGroups: AgeGroup[];
  households: HouseholdView[];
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

        <div className="grid grid-cols-2 gap-3">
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
        </div>

        <div className="grid grid-cols-2 gap-3">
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

          <div>
            <Input
              name="householdName"
              list="household-options"
              label={t.guests.household}
              placeholder={t.guests.householdPlaceholder}
              defaultValue={existing?.householdName ?? ""}
            />
            <datalist id="household-options">
              {households.map((h) => (
                <option key={h.id} value={h.name} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              name="glutenFree"
              defaultChecked={existing?.glutenFree ?? false}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            <span>{t.guests.glutenFree}</span>
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              name="invitationSent"
              defaultChecked={existing?.invitationSent ?? false}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            <span>{t.guests.invitationSent}</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          className="text-xs font-medium text-[var(--accent)] cursor-pointer"
        >
          {more ? t.common.lessDetails : t.common.moreDetails}
        </button>

        {more && (
          <div className="space-y-3 pt-1">
            <Input
              name="allergies"
              label={t.guests.allergies}
              defaultValue={existing?.allergies ?? ""}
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

export function GuestsClient({
  projectId,
  guests,
  ageGroups,
  households,
  t,
}: {
  projectId: string;
  guests: GuestView[];
  ageGroups: AgeGroup[];
  households: HouseholdView[];
  t: Dictionary;
}) {
  const [search, setSearch] = useState("");
  const [rsvpFilter, setRsvpFilter] = useState<Rsvp | "">("");
  const [groupFilter, setGroupFilter] = useState<string>("");
  const [mealFilter, setMealFilter] = useState<Meal | "">("");
  const [importOpen, setImportOpen] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const groupNameById = useMemo(
    () => new Map(ageGroups.map((g) => [g.id, g.name])),
    [ageGroups],
  );

  const visible = useMemo(
    () =>
      filterGuests(guests, {
        search,
        rsvp: rsvpFilter || null,
        ageGroupId: groupFilter || null,
        meal: mealFilter || null,
      }),
    [guests, search, rsvpFilter, groupFilter, mealFilter],
  );

  return (
    <div className="space-y-5">
      {/* Toolbar: search + filters + add/CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-52">
          <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.common.search}
            className="w-full min-h-10 pl-9 pr-3.5 rounded-xl bg-[var(--surface)] border border-[var(--separator)] text-sm focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/projects/${projectId}/guests.csv`}
            className="min-h-9 px-3 rounded-xl bg-[var(--surface-subtle)] inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-85"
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
                className="block w-full text-xs text-[var(--muted)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--surface-subtle)] file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
              <Textarea
                name="csvText"
                rows={4}
                placeholder={"first_name;last_name;household;age_group;rsvp;meal\nAnna;Müller;Familie Müller;Erwachsener;yes;vegetarian"}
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

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(["", "yes", "pending", "no"] as const).map((val) => (
          <button
            key={val || "all"}
            type="button"
            onClick={() => setRsvpFilter(val)}
            className={`px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              rsvpFilter === val
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--surface)] border border-[var(--separator)] text-[var(--muted)]"
            }`}
          >
            {val === "" ? t.common.all : t.guests.rsvps[val]}
          </button>
        ))}

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="h-7 px-2.5 rounded-full bg-[var(--surface)] border border-[var(--separator)] text-xs text-[var(--muted)]"
        >
          <option value="">{t.guests.ageGroup}: {t.common.all}</option>
          {ageGroups.map((ag) => (
            <option key={ag.id} value={ag.id}>
              {ag.name}
            </option>
          ))}
        </select>

        <select
          value={mealFilter}
          onChange={(e) => setMealFilter(e.target.value as Meal | "")}
          className="h-7 px-2.5 rounded-full bg-[var(--surface)] border border-[var(--separator)] text-xs text-[var(--muted)]"
        >
          <option value="">{t.guests.meal}: {t.common.all}</option>
          {(["unknown", "regular", "vegetarian", "vegan"] as Meal[]).map((m) => (
            <option key={m} value={m}>
              {t.guests.meals[m]}
            </option>
          ))}
        </select>
      </div>

      {/* Guest list card */}
      {visible.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--muted)]">
          {t.guests.noGuestsYet}
        </Card>
      ) : (
        <Card className="divide-y divide-[var(--separator)]">
          {visible.map((g) => (
            <div
              key={g.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold">
                    {g.firstName} {g.lastName}
                  </span>
                  <Badge>{groupNameById.get(g.ageGroupId) ?? ""}</Badge>
                  {g.householdName ? (
                    <Badge tone="accent">{g.householdName}</Badge>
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
                  <p className="text-xs text-[var(--muted)]">
                    {[g.allergies, g.notes].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Inline segmented RSVP switcher */}
                <div className="inline-flex rounded-xl bg-[var(--surface-subtle)] p-0.5 text-[11px] font-medium">
                  {(["yes", "pending", "no"] as Rsvp[]).map((state) => {
                    const active = g.rsvp === state;
                    const activeColor =
                      state === "yes"
                        ? "bg-[var(--ok)] text-white"
                        : state === "no"
                          ? "bg-[var(--danger)] text-white"
                          : "bg-[var(--surface)] text-[var(--foreground)] shadow-xs";
                    return (
                      <button
                        key={state}
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          startTransition(() =>
                            quickGuestRsvpAction(projectId, g.id, state),
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                          active ? activeColor : "text-[var(--muted)]"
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
                  existing={g}
                  t={t}
                  trigger={
                    <button
                      type="button"
                      aria-label={t.common.edit}
                      className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-pointer"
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
                  className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {/* Households bulk-RSVP helper */}
      {households.length > 0 ? (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-semibold">{t.guests.householdsSection}</h2>
          <div className="divide-y divide-[var(--separator)]">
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
        </Card>
      ) : null}
    </div>
  );
}
