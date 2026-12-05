import { redirect } from "next/navigation";
import { Heart } from "lucide-react";
import { LocaleToggle } from "@/components/locale-toggle";
import { Card } from "@/components/ui";
import { getServerI18n } from "@/i18n/server";
import { countUsers } from "@/server/auth";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (countUsers(getDb()) === 0) redirect("/setup");
  const existing = await getCurrentUser();
  if (existing) redirect("/");

  const { locale, t } = await getServerI18n();

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 text-sm font-semibold">
            <span className="h-8 w-8 rounded-xl bg-[var(--accent)] text-white inline-flex items-center justify-center">
              <Heart className="h-4 w-4" />
            </span>
            <span>{t.appName}</span>
          </div>
          <LocaleToggle locale={locale} />
        </div>

        <Card className="p-6 space-y-5 shadow-sm">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{t.auth.loginTitle}</h1>
            <p className="text-sm text-[var(--muted)] mt-1">{t.auth.loginSubtitle}</p>
          </div>
          <LoginForm t={t} />
        </Card>
      </div>
    </main>
  );
}
