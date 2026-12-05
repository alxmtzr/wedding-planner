import { notFound } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import {
  createAgeGroupAction,
  createCategoryAction,
  deleteAgeGroupAction,
  deleteCategoryAction,
  updateAgeGroupAction,
  updateCategoryAction,
  updateProjectAction,
} from "@/app/actions";
import { CategoryIcon } from "@/components/category-icon";
import { Button, Card, Input, SectionHeader, Select } from "@/components/ui";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { listGuests } from "@/server/services/guests";
import { getProject, listAgeGroups, listCategories } from "@/server/services/projects";
import { DeleteProjectButton } from "./delete-project-button";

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

  const { t } = await getServerI18n();
  const ageGroups = listAgeGroups(db, id);
  const categories = listCategories(db, id);
  const guests = listGuests(db, id);
  const guestCountByGroup = new Map<string, number>();
  for (const g of guests) {
    guestCountByGroup.set(g.ageGroupId, (guestCountByGroup.get(g.ageGroupId) ?? 0) + 1);
  }

  return (
    <div className="space-y-6">
      <SectionHeader title={t.settings.projectTitle} />

      {/* General details & overall budget */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold">{t.settings.generalSection}</h2>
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
          <div className="grid sm:grid-cols-3 gap-3">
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
            <Input
              name="totalBudget"
              inputMode="decimal"
              label={t.projects.totalBudget}
              defaultValue={
                project.totalBudgetCents !== null ? String(project.totalBudgetCents / 100) : ""
              }
            />
          </div>
          <Button type="submit" size="sm">
            {t.common.save}
          </Button>
        </form>
      </Card>

      {/* Headcount calculation mode */}
      <Card className="p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold">{t.settings.headcountSection}</h2>
          <p className="text-xs text-[var(--muted)] mt-1">{t.settings.headcountHelp}</p>
        </div>
        <form action={updateProjectAction.bind(null, id)} className="flex flex-wrap items-end gap-3">
          <div className="min-w-60">
            <Select name="headcountMode" defaultValue={project.headcountMode}>
              <option value="planned">{t.dashboard.modePlanned}</option>
              <option value="guest_list">{t.dashboard.modeGuestList}</option>
            </Select>
          </div>
          <Button type="submit" size="sm">
            {t.common.save}
          </Button>
        </form>
      </Card>

      {/* Age groups (default: Baby, Kind, Erwachsener, extendable) */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold">{t.settings.ageGroupsSection}</h2>
        <div className="divide-y divide-[var(--separator)]">
          {ageGroups.map((ag) => {
            const canDelete = ageGroups.length > 1 && (guestCountByGroup.get(ag.id) ?? 0) === 0;
            return (
              <div key={ag.id} className="py-3 flex flex-wrap items-center gap-2">
                <form
                  action={updateAgeGroupAction.bind(null, id, ag.id)}
                  className="flex flex-1 flex-wrap items-center gap-2"
                >
                  <Input name="name" defaultValue={ag.name} className="max-w-48" required />
                  <Input
                    name="plannedCount"
                    type="number"
                    min={0}
                    defaultValue={ag.plannedCount}
                    className="w-28 tabular"
                  />
                  <Button type="submit" variant="secondary" size="sm">
                    {t.common.save}
                  </Button>
                </form>
                {canDelete ? (
                  <form action={deleteAgeGroupAction.bind(null, id, ag.id)}>
                    <Button type="submit" variant="ghost" size="sm" title={t.common.delete}>
                      <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                    </Button>
                  </form>
                ) : null}
              </div>
            );
          })}
        </div>

        <form
          action={createAgeGroupAction.bind(null, id)}
          className="pt-3 hairline-t flex flex-wrap items-end gap-2"
        >
          <Input name="name" label={t.settings.addAgeGroup} placeholder="z. B. Kleinkind" required />
          <Input
            name="plannedCount"
            type="number"
            min={0}
            label={t.settings.plannedCount}
            defaultValue={0}
            className="w-28"
          />
          <Button type="submit" size="sm">
            <Plus className="h-4 w-4" />
            <span>{t.common.add}</span>
          </Button>
        </form>
      </Card>

      {/* Categories & per-category budgets */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold">{t.settings.categoriesSection}</h2>
        <div className="divide-y divide-[var(--separator)]">
          {categories.map((cat) => (
            <div key={cat.id} className="py-2.5 flex flex-wrap items-center gap-2">
              <span className="h-8 w-8 rounded-lg bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--muted)]">
                <CategoryIcon icon={cat.icon} />
              </span>
              <form
                action={updateCategoryAction.bind(null, id, cat.id)}
                className="flex flex-1 flex-wrap items-center gap-2"
              >
                <Input name="name" defaultValue={cat.name} className="flex-1 min-w-40" required />
                <Input
                  name="budget"
                  inputMode="decimal"
                  placeholder={t.costs.categoryBudget}
                  defaultValue={cat.budgetCents !== null ? String(cat.budgetCents / 100) : ""}
                  className="w-36 tabular"
                />
                <Button type="submit" variant="secondary" size="sm">
                  {t.common.save}
                </Button>
              </form>
              <form action={deleteCategoryAction.bind(null, id, cat.id)}>
                <Button type="submit" variant="ghost" size="sm" title={t.common.delete}>
                  <Trash2 className="h-4 w-4 text-[var(--muted)] hover:text-[var(--danger)]" />
                </Button>
              </form>
            </div>
          ))}
        </div>

        <form
          action={createCategoryAction.bind(null, id)}
          className="pt-3 hairline-t flex flex-wrap items-end gap-2"
        >
          <Input name="name" label={t.costs.categoryName} required />
          <Input
            name="budget"
            inputMode="decimal"
            label={t.costs.categoryBudget}
            className="w-40"
          />
          <Button type="submit" size="sm">
            <Plus className="h-4 w-4" />
            <span>{t.common.add}</span>
          </Button>
        </form>
      </Card>

      {/* Danger zone */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm font-medium">{t.settings.dangerZone}</span>
        <DeleteProjectButton projectId={id} t={t} />
      </Card>
    </div>
  );
}
