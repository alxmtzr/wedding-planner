import fs from "node:fs";
import path from "node:path";
import { DatabaseBackup, Download, ShieldCheck, User } from "lucide-react";
import { logoutAction, runBackupNowAction, updateProfileAction } from "@/app/actions";
import { BackPill, Badge, Button, Card, Input, SectionHeader, Select } from "@/components/ui";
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
      <div className="sticky top-3 z-20 px-3 sm:px-4">
        <header className="mx-auto max-w-3xl rounded-full liquid-glass px-3 h-13 flex items-center justify-between gap-2">
          <BackPill href={user.lastProjectId ? `/p/${user.lastProjectId}` : "/projects"}>
            {t.common.back}
          </BackPill>
          <form action={logoutAction}>
            <Button type="submit" variant="secondary" size="sm">
              {t.common.signOut}
            </Button>
          </form>
        </header>
      </div>

      <main className="animate-page mx-auto max-w-3xl px-4 py-8 space-y-6 min-w-0">
        <SectionHeader title={t.settings.accountTitle} />

        <div className="stagger-children space-y-6">
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center">
                <User className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold tracking-tight">
                {t.settings.profileSection}
              </h2>
            </div>
            <form action={updateProfileAction} className="space-y-3.5">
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

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold tracking-tight">
                {t.settings.usersSection}
              </h2>
            </div>
            <div className="divide-y divide-[var(--separator)]">
              {allUsers.map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-9 w-9 shrink-0 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold inline-flex items-center justify-center">
                      {u.displayName.trim().charAt(0).toUpperCase() || "•"}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{u.displayName}</p>
                      <p className="text-xs text-[var(--muted)] truncate">@{u.username}</p>
                    </div>
                  </div>
                  <Badge>{u.locale.toUpperCase()}</Badge>
                </div>
              ))}
            </div>

            <AddUserForm t={t} />

            <div className="pt-3 hairline-t space-y-1.5 min-w-0">
              <p className="text-xs text-[var(--muted)]">{t.settings.cliResetHint}</p>
              <code className="block max-w-full rounded-2xl glass-inset px-3.5 py-2.5 text-xs font-mono overflow-x-auto whitespace-nowrap">
                docker exec wedding-planner node dist-cli/reset-password.js &lt;username&gt; &lt;new-password&gt;
              </code>
            </div>
          </Card>

          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-[var(--ok)]/12 text-[var(--ok)] inline-flex items-center justify-center">
                <DatabaseBackup className="h-4 w-4" />
              </span>
              <h2 className="text-base font-semibold tracking-tight">
                {t.settings.backupSection}
              </h2>
            </div>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              {t.settings.backupInfo}
            </p>
            <div className="flex flex-wrap gap-2">
              <form action={runBackupNowAction}>
                <Button type="submit" variant="secondary" size="sm">
                  <DatabaseBackup className="h-4 w-4" />
                  <span>{t.settings.triggerBackupNow}</span>
                </Button>
              </form>
              <a
                href="/api/export.json"
                className="pressable min-h-9 px-4 rounded-full btn-primary-glass text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.settings.exportJson}</span>
              </a>
            </div>
            {backups.length > 0 ? (
              <div className="text-xs text-[var(--muted)] pt-1 break-words">
                {backups.slice(0, 5).join(" · ")}
              </div>
            ) : null}
          </Card>
        </div>
      </main>
    </div>
  );
}
