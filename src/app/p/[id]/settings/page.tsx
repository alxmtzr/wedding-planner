import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertOctagon, ChevronRight, Sliders, UserCog } from "lucide-react";
import { updateProjectAction } from "@/app/actions";
import { Button, Card, Input, SectionHeader, Select } from "@/components/ui";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { listGuestGroups, listGuests } from "@/server/services/guests";
import { getProject, listAgeGroups, listCategories } from "@/server/services/projects";
import { DeleteProjectButton } from "./delete-project-button";
import { SettingsListsClient } from "./settings-lists-client";

export const dynamic = "force-dynamic";

export default async function ProjectSettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = getDb();
  const project = getProject(db, id);
  if (!project) notFound();

  const { locale, t } = await getServerI18n();
  const ageGroups = listAgeGroups(db, id);
  const guestGroups = listGuestGroups(db, id);
  const categories = listCategories(db, id);
  const guests = listGuests(db, id);

  const guestCountByGroup = new Map<string, number>();
  const expectedByGroup = new Map<string, number>();
  const confirmedByGroup = new Map<string, number>();
  for (const g of guests) {
    guestCountByGroup.set(g.ageGroupId, (guestCountByGroup.get(g.ageGroupId) ?? 0) + 1);
    if (g.rsvp !== "no") {
      expectedByGroup.set(g.ageGroupId, (expectedByGroup.get(g.ageGroupId) ?? 0) + 1);
    }
    if (g.rsvp === "yes") {
      confirmedByGroup.set(g.ageGroupId, (confirmedByGroup.get(g.ageGroupId) ?? 0) + 1);
    }
  }

  return (
    <div className="space-y-6 min-w-0">
      <SectionHeader title={t.settings.projectTitle} />

      <div className="stagger-children space-y-6">
        {/* General details & overall budget */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Sliders className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight">
              {t.settings.generalSection}
            </h2>
          </div>
          <form action={updateProjectAction.bind(null, id)} className="space-y-4">
            <Input name="name" label={t.projects.projectName} defaultValue={project.name} required />
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                name="partner1"
                label={t.projects.partner1}
                defaultValue={project.partner1}
              />
              <Input
                name="partner2"
                label={t.projects.partner2}
                defaultValue={project.partner2}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                name="weddingDate"
                type="date"
                label={t.projects.weddingDate}
                defaultValue={project.weddingDate ?? ""}
              />
              <Input
                name="venueCity"
                label={t.projects.venueCity}
                defaultValue={project.venueCity}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                name="totalBudget"
                inputMode="decimal"
                label={t.projects.totalBudget}
                defaultValue={
                  project.totalBudgetCents !== null ? String(project.totalBudgetCents / 100) : ""
                }
              />
              <Select
                name="headcountMode"
                label={t.costs.headcountBarLabel}
                defaultValue={project.headcountMode}
              >
                <option value="guest_list">{t.dashboard.modeGuestList}</option>
                <option value="confirmed_only">{t.dashboard.modeConfirmedOnly}</option>
              </Select>
            </div>
            <Button type="submit" size="sm">
              {t.common.save}
            </Button>
          </form>
        </Card>

        <SettingsListsClient
          projectId={id}
          categories={categories.map((c) => ({
            id: c.id,
            name: c.name,
            icon: c.icon,
            budgetCents: c.budgetCents,
          }))}
          ageGroups={ageGroups.map((ag) => ({
            id: ag.id,
            name: ag.name,
            expected: expectedByGroup.get(ag.id) ?? 0,
            confirmed: confirmedByGroup.get(ag.id) ?? 0,
            canDelete: ageGroups.length > 1 && (guestCountByGroup.get(ag.id) ?? 0) === 0,
          }))}
          guestGroups={guestGroups.map((gg) => ({ id: gg.id, name: gg.name }))}
          locale={locale}
          t={t}
        />

        {/* Account, Language & Backup Link */}
        <Link href="/settings" className="block">
          <Card interactive className="p-4 sm:p-5 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-3 min-w-0">
              <span className="h-8 w-8 rounded-xl bg-[var(--surface-subtle)] text-[var(--foreground)] inline-flex items-center justify-center shrink-0">
                <UserCog className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium truncate">
                  {t.settings.accountTitle}
                </span>
                <span className="block text-xs text-[var(--muted)] truncate">
                  {t.settings.profileSection}
                </span>
              </span>
            </span>
            <ChevronRight className="h-4 w-4 text-[var(--muted)] shrink-0" />
          </Card>
        </Link>

        {/* Danger zone */}
        <Card className="p-4 sm:p-6 flex flex-wrap items-center justify-between gap-3 border-[var(--danger)]/20">
          <span className="inline-flex items-center gap-2.5 text-sm font-medium">
            <span className="h-8 w-8 rounded-xl bg-[var(--danger)]/12 text-[var(--danger)] inline-flex items-center justify-center shrink-0">
              <AlertOctagon className="h-4 w-4" />
            </span>
            <span>{t.settings.dangerZone}</span>
          </span>
          <DeleteProjectButton projectId={id} t={t} />
        </Card>
      </div>
    </div>
  );
}
