"use client";

import { useActionState } from "react";
import { loginAction } from "@/app/actions";
import { Button, Input } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function LoginForm({ t }: { t: Dictionary }) {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <form action={action} className="space-y-4">
      <Input
        name="username"
        label={t.auth.username}
        autoCapitalize="none"
        autoCorrect="off"
        required
        autoFocus
      />
      <Input
        name="password"
        type="password"
        label={t.auth.password}
        required
      />
      {state?.error ? (
        <p className="text-xs text-[var(--danger)] font-medium">
          {t.auth.invalidCredentials}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {t.auth.signIn}
      </Button>
    </form>
  );
}
