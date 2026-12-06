import { notFound } from "next/navigation";
import { InfoPopover } from "@/components/info-popover";
import { Badge, Card, SectionHeader } from "@/components/ui";
import { summarizeGuests } from "@/domain/guests";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { listGuestGroups, listGuests, listHouseholds } from "@/server/services/guests";
import { getProject, listAgeGroups } from "@/server/services/projects";
import { GuestsClient } from "./guests-client";

export const dynamic = "force-dynamic";

export default async function GuestsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = getDb();
  const project = getProject(db, id);
  if (!project) notFound();

  const { t } = await getServerI18n();
  const ageGroups = listAgeGroups(db, id);
  const preconfiguredGroups = listGuestGroups(db, id).map((g) => g.name);
  const rawHouseholds = listHouseholds(db, id);
  const rawGuests = listGuests(db, id);
  const hhNameById = new Map(rawHouseholds.map((h) => [h.id, h.name]));

  const summary = summarizeGuests(rawGuests);
  const totalCount = summary.rsvp.yes + summary.rsvp.pending + summary.rsvp.no;
  const yesPct = totalCount > 0 ? (summary.rsvp.yes / totalCount) * 100 : 0;
  const pendingPct = totalCount > 0 ? (summary.rsvp.pending / totalCount) * 100 : 0;

  const guestViews = rawGuests.map((g) => ({
    id: g.id,
    firstName: g.firstName,
    lastName: g.lastName,
    groupName: g.groupName,
    ageGroupId: g.ageGroupId,
    householdId: g.householdId,
    householdName: g.householdId ? (hhNameById.get(g.householdId) ?? null) : null,
    rsvp: g.rsvp,
    meal: g.meal,
    glutenFree: g.glutenFree,
    allergies: g.allergies,
    side: g.side,
    circle: g.circle,
    phone: g.phone,
    email: g.email,
    invitationSent: g.invitationSent,
    notes: g.notes,
  }));

  const householdViews = rawHouseholds.map((h) => ({
    id: h.id,
    name: h.name,
    address: h.address,
    memberCount: rawGuests.filter((g) => g.householdId === h.id).length,
  }));

  return (
    <div className="space-y-5 min-w-0">
      <SectionHeader
        title={t.guests.title}
        subtitle={t.guests.subtitle}
        info={
          <InfoPopover
            title={t.help.guestGroupVsHouseholdTitle}
            text={t.help.guestGroup}
          />
        }
      />

      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="text-sm font-semibold tracking-tight">
              {tr(t.guests.summaryLine, {
                expected: summary.expected,
                yes: summary.rsvp.yes,
                pending: summary.rsvp.pending,
                no: summary.rsvp.no,
              })}
            </p>
            <p className="text-xs text-[var(--muted)]">
              {tr(t.guests.dietaryLine, {
                veg: summary.meals.vegetarian,
                vegan: summary.meals.vegan,
                gf: summary.glutenFree,
                unknown: summary.meals.unknown,
              })}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ageGroups.map((ag) => (
              <Badge key={ag.id} tone="accent">
                {ag.name}: {summary.byAgeGroup[ag.id] ?? 0}
              </Badge>
            ))}
          </div>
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
      </Card>

      <GuestsClient
        projectId={id}
        guests={guestViews}
        ageGroups={ageGroups}
        preconfiguredGroups={preconfiguredGroups}
        households={householdViews}
        t={t}
      />
    </div>
  );
}
