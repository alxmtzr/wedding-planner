"use client";

import { useActionState } from "react";
import { setupAction } from "@/app/actions";
import { Button, Input } from "@/components/ui";
import type { Dictionary, Locale } from "@/i18n";

export function SetupForm({ t, locale }: { t: Dictionary; locale: Locale }) {
  const [state, action, pending] = useActionState(setupAction, null);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="locale" value={locale} />
      <Input
        name="displayName"
        label={t.auth.displayName}
        placeholder={t.auth.displayNamePlaceholder}
        required
        autoFocus
      />
      <Input
        name="username"
        label={t.auth.username}
        hint={t.auth.usernameHint}
        placeholder="sam"
        autoCapitalize="none"
        autoCorrect="off"
        required
      />
      <Input
        name="password"
        type="password"
        label={t.auth.password}
        hint={t.auth.passwordHint}
        minLength={4}
        required
      />
      {state?.error ? (
        <p className="text-xs text-[var(--danger)] font-medium">
          {t.auth.setupError} ({state.error})
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {t.auth.createFirstAccount}
      </Button>
    </form>
  );
}
