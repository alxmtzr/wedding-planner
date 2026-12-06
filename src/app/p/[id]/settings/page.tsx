import { notFound } from "next/navigation";
import {
  AlertOctagon,
  FolderKanban,
  Plus,
  Sliders,
  Tags,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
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
  updateProjectAction,
} from "@/app/actions";
import { CategoryIcon, ICON_KEYS } from "@/components/category-icon";
import { ComboSelect } from "@/components/combo-select";
import { InfoPopover } from "@/components/info-popover";
import { Button, Card, Input, SectionHeader, Select } from "@/components/ui";
import { tr } from "@/i18n";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { listGuestGroups, listGuests } from "@/server/services/guests";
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
        <Card className="p-4 sm:p-6 space-y-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
                <UserCheck className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold tracking-tight">
                {t.settings.headcountSection}
              </h2>
              <InfoPopover
                title={t.help.headcountBasisTitle}
                text={t.help.headcountBasis}
              />
            </div>
            <p className="text-xs text-[var(--muted)] mt-1.5 leading-relaxed">
              {t.settings.headcountHelp}
            </p>
          </div>
          <form action={updateProjectAction.bind(null, id)} className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-80 min-w-0">
              <Select name="headcountMode" defaultValue={project.headcountMode}>
                <option value="guest_list">{t.dashboard.modeGuestList}</option>
                <option value="confirmed_only">{t.dashboard.modeConfirmedOnly}</option>
              </Select>
            </div>
            <Button type="submit" size="sm">
              {t.common.save}
            </Button>
          </form>
        </Card>

        {/* Age groups (default: Baby, Kind, Erwachsener, extendable) */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Users className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight">
              {t.settings.ageGroupsSection}
            </h2>
          </div>
          <div className="divide-y divide-[var(--separator)]">
            {ageGroups.map((ag) => {
              const canDelete = ageGroups.length > 1 && (guestCountByGroup.get(ag.id) ?? 0) === 0;
              return (
                <div key={ag.id} className="py-3 flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                  <form
                    action={updateAgeGroupAction.bind(null, id, ag.id)}
                    className="flex flex-1 min-w-0 flex-wrap sm:flex-nowrap items-center gap-2"
                  >
                    <div className="flex-1 min-w-0 basis-32">
                      <Input name="name" defaultValue={ag.name} required />
                    </div>
                    <span className="text-xs text-[var(--muted)] tabular shrink-0 px-2">
                      {tr(t.settings.ageGroupGuestsCount, {
                        expected: expectedByGroup.get(ag.id) ?? 0,
                        confirmed: confirmedByGroup.get(ag.id) ?? 0,
                      })}
                    </span>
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
            <div className="flex-1 min-w-0 basis-48">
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
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" />
              <span>{t.common.add}</span>
            </Button>
          </form>
        </Card>

        {/* Preconfigured Guest Groups */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <FolderKanban className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight">
              {t.settings.guestGroupsSection}
            </h2>
            <InfoPopover
              title={t.help.guestGroupVsHouseholdTitle}
              text={t.help.guestGroup}
            />
          </div>
          {guestGroups.length > 0 ? (
            <div className="divide-y divide-[var(--separator)]">
              {guestGroups.map((gg) => (
                <div
                  key={gg.id}
                  className="py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0"
                >
                  <form
                    action={renameGuestGroupFormAction.bind(null, id, gg.name)}
                    className="flex flex-1 min-w-0 items-center gap-2"
                  >
                    <div className="flex-1 min-w-0">
                      <Input name="name" defaultValue={gg.name} required />
                    </div>
                    <Button type="submit" variant="secondary" size="sm">
                      {t.common.save}
                    </Button>
                  </form>
                  <form action={deleteGuestGroupAction.bind(null, id, gg.id)}>
                    <Button type="submit" variant="ghost" size="sm" title={t.common.delete}>
                      <Trash2 className="h-4 w-4 text-[var(--muted)] hover:text-[var(--danger)]" />
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          ) : null}

          <form
            action={createGuestGroupAction.bind(null, id)}
            className="pt-3 hairline-t flex flex-wrap items-end gap-2"
          >
            <div className="flex-1 min-w-0 basis-48">
              <Input
                name="name"
                label={t.settings.addGuestGroup}
                placeholder={t.pickers.newGroupPlaceholder}
                required
              />
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" />
              <span>{t.common.add}</span>
            </Button>
          </form>
        </Card>

        {/* Categories & per-category budgets */}
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center shrink-0">
              <Tags className="h-4 w-4" />
            </span>
            <h2 className="text-base font-semibold tracking-tight">
              {t.settings.categoriesSection}
            </h2>
            <InfoPopover
              title={t.help.costsArchitectureTitle}
              text={t.help.costsArchitecture}
            />
          </div>
          <div className="divide-y divide-[var(--separator)]">
            {categories.map((cat) => (
              <div key={cat.id} className="py-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                <span className="h-9 w-9 shrink-0 rounded-xl bg-[var(--accent-soft)] inline-flex items-center justify-center text-[var(--accent)]">
                  <CategoryIcon icon={cat.icon} />
                </span>
                <form
                  action={updateCategoryAction.bind(null, id, cat.id)}
                  className="flex flex-1 min-w-0 flex-wrap sm:flex-nowrap items-center gap-2"
                >
                  <div className="flex-1 min-w-0 basis-36">
                    <Input name="name" defaultValue={cat.name} required />
                  </div>
                  <div className="w-36 shrink-0">
                    <Select name="icon" aria-label={t.pickers.iconLabel} defaultValue={cat.icon}>
                      {ICON_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {t.pickers.icons[key] ?? key}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="w-32 shrink-0">
                    <Input
                      name="budget"
                      inputMode="decimal"
                      placeholder={t.costs.categoryBudget}
                      defaultValue={cat.budgetCents !== null ? String(cat.budgetCents / 100) : ""}
                      className="tabular"
                    />
                  </div>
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
            <div className="flex-1 min-w-0 basis-40">
              <Input name="name" label={t.costs.categoryName} required />
            </div>
            <div className="w-36 shrink-0">
              <Select name="icon" label={t.pickers.iconLabel} defaultValue="tag">
                {ICON_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {t.pickers.icons[key] ?? key}
                  </option>
                ))}
              </Select>
            </div>
            <div className="w-36 shrink-0">
              <Input
                name="budget"
                inputMode="decimal"
                label={t.costs.categoryBudget}
              />
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-4 w-4" />
              <span>{t.common.add}</span>
            </Button>
          </form>
        </Card>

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
