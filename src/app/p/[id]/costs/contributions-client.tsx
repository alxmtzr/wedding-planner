"use client";

import { Check, Gift, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import {
  createContributionAction,
  deleteContributionAction,
  toggleContributionReceivedAction,
  updateContributionAction,
} from "@/app/actions";
import { Sheet } from "@/components/sheet";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui";
import { formatMoney } from "@/domain/money";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface ContributionView {
  id: string;
  label: string;
  amountCents: number;
  receivedAt: string | null;
  notes: string;
}

function ContributionFormSheet({
  projectId,
  existing,
  t,
  trigger,
}: {
  projectId: string;
  existing?: ContributionView;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [label, setLabel] = useState(existing?.label ?? "");
  const [deleting, startDelete] = useTransition();

  const presets = Object.values(t.costs.contributionPresets);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          setSessionKey((k) => k + 1);
          setLabel(existing?.label ?? "");
        }
        setOpen(nextOpen);
      }}
      title={existing ? t.costs.editContribution : t.costs.addContribution}
      trigger={trigger}
    >
      <form
        key={`${existing?.id ?? "new"}-${sessionKey}`}
        action={async (fd) => {
          if (existing) {
            await updateContributionAction(projectId, existing.id, fd);
          } else {
            await createContributionAction(projectId, fd);
          }
          setOpen(false);
        }}
        className="space-y-4"
      >
        {!existing ? (
          <div className="flex flex-wrap gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLabel(preset)}
                className="pressable px-3 py-1 rounded-full btn-secondary-glass hover:border-[var(--accent)]/40 hover:text-[var(--accent)] text-xs font-medium cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
        ) : null}

        <Input
          name="label"
          label={t.costs.contributionLabel}
          placeholder={t.costs.contributionPlaceholder}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
          autoFocus
        />

        <Input
          name="amount"
          inputMode="decimal"
          label={t.costs.contributionAmount}
          placeholder="2000"
          defaultValue={existing ? String(existing.amountCents / 100) : ""}
          required
        />

        <label className="flex items-center gap-2.5 text-sm cursor-pointer rounded-2xl glass-inset px-3.5 py-2.5">
          <input
            type="checkbox"
            name="receivedNow"
            defaultChecked={Boolean(existing?.receivedAt)}
            className="check-ok shrink-0"
          />
          <span>{t.costs.contributionReceived}</span>
        </label>

        <Textarea
          name="notes"
          rows={2}
          label={t.common.notes}
          defaultValue={existing?.notes ?? ""}
        />

        <div
          className={`flex items-center pt-2 ${
            existing ? "justify-between hairline-t" : "justify-end"
          }`}
        >
          {existing ? (
            <button
              type="button"
              disabled={deleting}
              onClick={() => {
                if (confirm(t.common.confirmDelete)) {
                  startDelete(async () => {
                    await deleteContributionAction(projectId, existing.id);
                    setOpen(false);
                  });
                }
              }}
              className="pressable text-xs font-medium text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.common.delete}</span>
            </button>
          ) : null}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}

export function ContributionsClient({
  projectId,
  contributions,
  totalCents,
  receivedCents,
  locale,
  t,
}: {
  projectId: string;
  contributions: ContributionView[];
  totalCents: number;
  receivedCents: number;
  locale: Locale;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <section className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight inline-flex items-center gap-2">
            <Gift className="h-4 w-4 text-[var(--ok)] shrink-0" />
            <span>{t.costs.contributionsTab}</span>
          </h2>
          <p className="text-xs text-[var(--muted)] mt-0.5 leading-relaxed">
            {t.costs.contributionsSubtitle}
          </p>
        </div>

        <ContributionFormSheet
          projectId={projectId}
          t={t}
          trigger={
            <Button size="sm" data-testid="add-contribution-btn">
              <Plus className="h-4 w-4" />
              <span>{t.costs.addContribution}</span>
            </Button>
          }
        />
      </div>

      {contributions.length > 0 ? (
        <Card className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--muted)]">
            {t.costs.contributionsTotal}
          </span>
          <div className="flex flex-wrap items-center gap-2.5 tabular">
            <span className="text-xs text-[var(--muted)]">
              {tr(t.costs.contributionsReceivedSum, {
                amount: formatMoney(receivedCents, locale, false),
              })}
            </span>
            <span className="text-base font-semibold text-[var(--ok)]">
              −{formatMoney(totalCents, locale, false)}
            </span>
          </div>
        </Card>
      ) : null}

      {contributions.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center space-y-3">
          <p className="text-sm text-[var(--muted)] max-w-md mx-auto leading-relaxed">
            {t.costs.noContributionsYet}
          </p>
          <div>
            <ContributionFormSheet
              projectId={projectId}
              t={t}
              trigger={
                <Button variant="secondary" size="sm">
                  <Plus className="h-4 w-4" />
                  <span>{t.costs.addContribution}</span>
                </Button>
              }
            />
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden divide-y divide-[var(--separator)]">
          {contributions.map((item) => {
            const received = Boolean(item.receivedAt);
            return (
              <SwipeToDelete
                key={item.id}
                deleteLabel={t.common.delete}
                ariaLabel={`${t.common.delete} ${item.label}`}
                disabled={pending}
                onDelete={() =>
                  startTransition(() => deleteContributionAction(projectId, item.id))
                }
              >
                <div className="p-3.5 sm:p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 min-w-0 hover:bg-[var(--surface-subtle)]/45 transition-colors">
                  <ContributionFormSheet
                    projectId={projectId}
                    existing={item}
                    t={t}
                    trigger={
                      <button
                        type="button"
                        className="text-left min-w-0 flex-1 basis-48 cursor-pointer group"
                      >
                        <p className="text-sm font-medium break-words group-hover:text-[var(--accent)] transition-colors">
                          {item.label}
                        </p>
                        {item.notes ? (
                          <p className="text-xs text-[var(--muted)] break-words mt-0.5">
                            {item.notes}
                          </p>
                        ) : null}
                      </button>
                    }
                  />

                  <div className="flex items-center gap-2.5 shrink-0 ml-auto">
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        startTransition(() =>
                          toggleContributionReceivedAction(projectId, item.id, !received),
                        )
                      }
                      className="cursor-pointer"
                    >
                      <Badge tone={received ? "ok" : "neutral"}>
                        {received ? <Check className="h-3 w-3" /> : null}
                        {received
                          ? t.costs.contributionReceived
                          : t.costs.contributionExpected}
                      </Badge>
                    </button>

                    <span className="text-sm font-semibold tabular text-[var(--ok)]">
                      −{formatMoney(item.amountCents, locale)}
                    </span>
                  </div>
                </div>
              </SwipeToDelete>
            );
          })}
        </Card>
      )}
    </section>
  );
}
