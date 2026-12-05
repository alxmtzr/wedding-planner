import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { ArrowLeft, DatabaseBackup, Download, User } from "lucide-react";
import { logoutAction, runBackupNowAction, updateProfileAction } from "@/app/actions";
import { Badge, Button, Card, Input, SectionHeader, Select } from "@/components/ui";
import { getServerI18n } from "@/i18n/server";
import { listUsers } from "@/server/auth";
import { getDb } from "@/server/db/client";
import { requireUser } from "@/server/session";
import { AddUserForm } from "./add-user-form";

export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const user = await requireUser();
  const { t } = await getServerI18n();
  const allUsers = listUsers(getDb());

  const dbPath = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "wedding.db");
  const backupDir = path.join(path.dirname(dbPath), "backups");
  const backups = fs.existsSync(backupDir)
    ? fs
        .readdirSync(backupDir)
        .filter((f) => f.endsWith(".db"))
        .sort()
        .reverse()
    : [];

  return (
    <div className="min-h-dvh">
      <header className="frosted sticky top-0 z-20 hairline-b">
        <div className="mx-auto max-w-3xl px-4 h-14 flex items-center justify-between">
          <Link
            href={user.lastProjectId ? `/p/${user.lastProjectId}` : "/projects"}
            className="inline-flex items-center gap-1.5 text-sm text-[var(--accent)] font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{t.common.back}</span>
          </Link>
          <form action={logoutAction}>
            <Button type="submit" variant="secondary" size="sm">
              {t.common.signOut}
            </Button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <SectionHeader title={t.settings.accountTitle} />

        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold">{t.settings.profileSection}</h2>
          <form action={updateProfileAction} className="space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input
                name="displayName"
                label={t.auth.displayName}
                defaultValue={user.displayName}
                required
              />
              <Select name="locale" label={t.common.language} defaultValue={user.locale}>
                <option value="de">{t.common.german}</option>
                <option value="en">{t.common.english}</option>
              </Select>
            </div>
            <Button type="submit" size="sm">
              {t.common.save}
            </Button>
          </form>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold">{t.settings.usersSection}</h2>
          <div className="divide-y divide-[var(--separator)]">
            {allUsers.map((u) => (
              <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-full bg-[var(--surface-subtle)] inline-flex items-center justify-center text-[var(--muted)]">
                    <User className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{u.displayName}</p>
                    <p className="text-xs text-[var(--muted)]">@{u.username}</p>
                  </div>
                </div>
                <Badge>{u.locale.toUpperCase()}</Badge>
              </div>
            ))}
          </div>

          <AddUserForm t={t} />

          <div className="pt-3 hairline-t space-y-1.5 min-w-0">
            <p className="text-xs text-[var(--muted)]">{t.settings.cliResetHint}</p>
            <code className="block max-w-full rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs font-mono overflow-x-auto whitespace-nowrap">
              docker exec wedding-planner node dist-cli/reset-password.js &lt;username&gt; &lt;new-password&gt;
            </code>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-base font-semibold">{t.settings.backupSection}</h2>
          <p className="text-sm text-[var(--muted)]">{t.settings.backupInfo}</p>
          <div className="flex flex-wrap gap-2">
            <form action={runBackupNowAction}>
              <Button type="submit" variant="secondary" size="sm">
                <DatabaseBackup className="h-4 w-4" />
                <span>{t.settings.triggerBackupNow}</span>
              </Button>
            </form>
            <a
              href="/api/export.json"
              className="min-h-9 px-3 rounded-xl bg-[var(--accent)] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--accent-hover)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.settings.exportJson}</span>
            </a>
          </div>
          {backups.length > 0 ? (
            <div className="text-xs text-[var(--muted)] pt-2">
              {backups.slice(0, 5).join(" · ")}
            </div>
          ) : null}
        </Card>
      </main>
    </div>
  );
}
