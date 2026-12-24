"use client";

import { Check, Gift, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import {
  createContributionAction,
  deleteContributionAction,
  toggleContributionReceivedAction,
  updateContributionAction,
} from "@/app/actions";
import { MotionCollapse } from "@/components/motion-primitives";
import { Sheet } from "@/components/sheet";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { Badge, Button, Card, Input, Textarea } from "@/components/ui";
import { formatMoney, parseMoney } from "@/domain/money";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface ContributionView {
  id: string;
  label: string;
  kind: "flat" | "per_guest";
  amountCents: number;
  adultsOnly: boolean;
  resolvedTotalCents: number;
  guestCount: number | null;
  receivedAt: string | null;
  notes: string;
}

function ContributionFormSheet({
  projectId,
  adultCount,
  totalGuestCount,
  locale,
  existing,
  t,
  trigger,
}: {
  projectId: string;
  adultCount: number;
  totalGuestCount: number;
  locale: Locale;
  existing?: ContributionView;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [kind, setKind] = useState<"flat" | "per_guest">(existing?.kind ?? "flat");
  const [label, setLabel] = useState(existing?.label ?? "");
  const [amountInput, setAmountInput] = useState(
    existing ? String(existing.amountCents / 100) : "",
  );
  const [adultsOnly, setAdultsOnly] = useState(existing ? existing.adultsOnly : true);
  const [showNotes, setShowNotes] = useState(Boolean(existing?.notes));
  const [deleting, startDelete] = useTransition();

  const presets = Object.values(t.costs.contributionPresets);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setSessionKey((k) => k + 1);
      setKind(existing?.kind ?? "flat");
      setLabel(existing?.label ?? "");
      setAmountInput(existing ? String(existing.amountCents / 100) : "");
      setAdultsOnly(existing ? existing.adultsOnly : true);
      setShowNotes(Boolean(existing?.notes));
    }
    setOpen(nextOpen);
  };

  const parsedUnitCents = Math.max(0, parseMoney(amountInput) ?? 0);
  const activeCount = adultsOnly ? adultCount : totalGuestCount;
  const previewTotalCents =
    kind === "per_guest" ? parsedUnitCents * activeCount : parsedUnitCents;

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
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
        <input type="hidden" name="kind" value={kind} />

        {/* Calculation mode: Flat vs Per Guest (Live) */}
        <div className="inline-flex flex-wrap rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-xs font-medium">
          <button
            type="button"
            data-testid="contrib-kind-flat"
            onClick={() => setKind("flat")}
            className={`pressable px-3.5 py-1.5 rounded-full cursor-pointer transition-all duration-200 ${
              kind === "flat"
                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
                : "text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.costs.contributionKindFlat}
          </button>
          <button
            type="button"
            data-testid="contrib-kind-per-guest"
            onClick={() => setKind("per_guest")}
            className={`pressable px-3.5 py-1.5 rounded-full cursor-pointer transition-all duration-200 ${
              kind === "per_guest"
                ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
                : "text-[var(--muted)] hover:text-[var(--foreground)]"
            }`}
          >
            {t.costs.contributionKindPerGuest}
          </button>
        </div>

        {!existing ? (
          <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setKind("flat");
                  setLabel(preset);
                }}
                className="pressable shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full btn-secondary-glass hover:border-[var(--accent)]/40 hover:text-[var(--accent)] text-xs font-medium cursor-pointer"
              >
                + {preset}
              </button>
            ))}
            <button
              type="button"
              data-testid="preset-per-guest-gift"
              onClick={() => {
                setKind("per_guest");
                setAdultsOnly(true);
                setLabel(t.costs.contributionPerGuestPreset);
                if (!amountInput) setAmountInput("50");
              }}
              className="pressable shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full bg-[var(--ok)]/10 border border-[var(--ok)]/25 text-[var(--ok)] hover:bg-[var(--ok)]/16 text-xs font-medium cursor-pointer"
            >
              + {t.costs.contributionPerGuestPreset}
            </button>
          </div>
        ) : null}

        <Input
          name="label"
          label={t.costs.contributionLabel}
          placeholder={t.costs.contributionPlaceholder}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
        />

        <Input
          name="amount"
          inputMode="decimal"
          label={
            kind === "per_guest"
              ? t.costs.contributionPerGuestAmount
              : t.costs.contributionAmount
          }
          placeholder={kind === "per_guest" ? "50" : "2000"}
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          required
        />

        {kind === "per_guest" ? (
          <div className="rounded-2xl glass-inset p-3.5 space-y-2.5">
            <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer min-w-0">
              <input
                type="checkbox"
                name="adultsOnly"
                checked={adultsOnly}
                onChange={(e) => setAdultsOnly(e.target.checked)}
                className="shrink-0"
              />
              <span className="break-words">
                {adultsOnly
                  ? tr(t.costs.contributionAdultsOnly, { count: adultCount })
                  : tr(t.costs.contributionAllGuests, { count: totalGuestCount })}
              </span>
            </label>
            <div
              data-testid="contrib-live-preview"
              className="flex items-center justify-between gap-2 pt-2 hairline-t text-xs"
            >
              <span className="text-[var(--muted)] tabular">
                {tr(t.costs.contributionPerGuestFormula, {
                  count: activeCount,
                  who: adultsOnly
                    ? t.costs.contributionAdultsWord
                    : t.costs.contributionGuestsWord,
                  unit: formatMoney(parsedUnitCents, locale),
                })}
              </span>
              <span className="text-sm font-semibold tabular text-[var(--ok)]">
                −{formatMoney(previewTotalCents, locale)}
              </span>
            </div>
          </div>
        ) : null}

        <label className="flex items-center gap-2.5 text-sm cursor-pointer rounded-2xl glass-inset px-3.5 py-2.5">
          <input
            type="checkbox"
            name="receivedNow"
            defaultChecked={Boolean(existing?.receivedAt)}
            className="check-ok shrink-0"
          />
          <span>{t.costs.contributionReceived}</span>
        </label>

        {!showNotes ? (
          <button
            type="button"
            onClick={() => setShowNotes(true)}
            className="text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
          >
            + {t.common.notes}
          </button>
        ) : null}
        <MotionCollapse open={showNotes} keepMounted>
          <Textarea
            name="notes"
            rows={2}
            label={t.common.notes}
            defaultValue={existing?.notes ?? ""}
          />
        </MotionCollapse>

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
          <Button type="submit">{t.common.save}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function ContributionsClient({
  projectId,
  contributions,
  adultCount,
  totalGuestCount,
  totalCents,
  receivedCents,
  locale,
  t,
}: {
  projectId: string;
  contributions: ContributionView[];
  adultCount: number;
  totalGuestCount: number;
  totalCents: number;
  receivedCents: number;
  locale: Locale;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <section className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className="text-base font-semibold tracking-tight inline-flex items-center gap-2">
          <Gift className="h-4 w-4 text-[var(--ok)] shrink-0" />
          <span>{t.costs.contributionsTab}</span>
        </h2>

        <ContributionFormSheet
          projectId={projectId}
          adultCount={adultCount}
          totalGuestCount={totalGuestCount}
          locale={locale}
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
              adultCount={adultCount}
              totalGuestCount={totalGuestCount}
              locale={locale}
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
            const formulaText =
              item.kind === "per_guest" && item.guestCount !== null
                ? tr(t.costs.contributionPerGuestFormula, {
                    count: item.guestCount,
                    who: item.adultsOnly
                      ? t.costs.contributionAdultsWord
                      : t.costs.contributionGuestsWord,
                    unit: formatMoney(item.amountCents, locale),
                  })
                : null;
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
                    adultCount={adultCount}
                    totalGuestCount={totalGuestCount}
                    locale={locale}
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
                        {formulaText ? (
                          <p className="text-xs text-[var(--muted)] tabular break-words mt-0.5">
                            {formulaText}
                          </p>
                        ) : null}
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
                      −{formatMoney(item.resolvedTotalCents, locale)}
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
