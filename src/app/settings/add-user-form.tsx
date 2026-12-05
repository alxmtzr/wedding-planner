"use client";

import { useActionState } from "react";
import { createAccountAction } from "@/app/actions";
import { Button, Input, Select } from "@/components/ui";
import type { Dictionary } from "@/i18n";

export function AddUserForm({ t }: { t: Dictionary }) {
  const [state, action, pending] = useActionState(createAccountAction, null);

  return (
    <form action={action} className="space-y-3 pt-3 hairline-t">
      <h3 className="text-sm font-semibold">{t.settings.addUserTitle}</h3>
      <div className="grid sm:grid-cols-2 gap-3">
        <Input
          name="displayName"
          label={t.auth.displayName}
          placeholder="Robin"
          required
        />
        <Input
          name="username"
          label={t.auth.username}
          placeholder="robin"
          autoCapitalize="none"
          required
        />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Input
          name="password"
          type="password"
          label={t.auth.password}
          minLength={4}
          required
        />
        <Select name="locale" label={t.common.language} defaultValue="de">
          <option value="de">{t.common.german}</option>
          <option value="en">{t.common.english}</option>
        </Select>
      </div>
      {state?.error ? (
        <p className="text-xs text-[var(--danger)]">{state.error}</p>
      ) : null}
      <Button type="submit" size="sm" disabled={pending}>
        {t.common.create}
      </Button>
    </form>
  );
}
