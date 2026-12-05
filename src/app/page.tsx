import { redirect } from "next/navigation";
import { countUsers } from "@/server/auth";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/session";
import { getProject, listProjects } from "@/server/services/projects";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const db = getDb();
  if (countUsers(db) === 0) redirect("/setup");
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.lastProjectId && getProject(db, user.lastProjectId)) {
    redirect(`/p/${user.lastProjectId}`);
  }
  const active = listProjects(db, false);
  if (active.length === 1) {
    redirect(`/p/${active[0].id}`);
  }
  redirect("/projects");
}
