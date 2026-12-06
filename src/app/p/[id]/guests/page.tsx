import { notFound } from "next/navigation";
import { summarizeGuests } from "@/domain/guests";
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
    <GuestsClient
      projectId={id}
      partner1={project.partner1}
      partner2={project.partner2}
      guests={guestViews}
      summary={summary}
      ageGroups={ageGroups}
      preconfiguredGroups={preconfiguredGroups}
      households={householdViews}
      t={t}
    />
  );
}
