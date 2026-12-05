import { notFound } from "next/navigation";
import { ProjectShell } from "@/components/project-shell";
import { getServerI18n } from "@/i18n/server";
import { updateUserPreferences } from "@/server/auth";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { getProject, listProjects } from "@/server/services/projects";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const db = getDb();
  const project = getProject(db, id);
  if (!project) notFound();

  if (user.lastProjectId !== project.id) {
    updateUserPreferences(db, user.id, { lastProjectId: project.id });
  }

  const { locale, t } = await getServerI18n();
  const allProjects = listProjects(db, false).map((p) => ({ id: p.id, name: p.name }));

  return (
    <ProjectShell
      project={{ id: project.id, name: project.name }}
      allProjects={allProjects}
      userDisplayName={user.displayName}
      locale={locale}
      t={t}
    >
      {children}
    </ProjectShell>
  );
}
