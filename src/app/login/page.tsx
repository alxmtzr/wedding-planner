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
      <div className="animate-page w-full max-w-sm space-y-6">
        <div className="flex items-center justify-between px-1">
          <div className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight">
            <span className="h-9 w-9 rounded-[12px] btn-primary-glass inline-flex items-center justify-center">
              <Heart className="h-4 w-4 fill-white/25" />
            </span>
            <span>{t.appName}</span>
          </div>
          <LocaleToggle locale={locale} />
        </div>

        <Card className="p-6 sm:p-7 space-y-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-[-0.024em]">
              {t.auth.loginTitle}
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
              {t.auth.loginSubtitle}
            </p>
          </div>
          <LoginForm t={t} />
        </Card>
      </div>
    </main>
  );
}
