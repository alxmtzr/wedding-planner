"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Columns2,
  Plus,
  Star,
} from "lucide-react";
import { useState, useTransition } from "react";
import { createOfferAction, selectOfferAction } from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { Sheet } from "@/components/sheet";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { formatMoney } from "@/domain/money";
import type { OfferStatus } from "@/domain/types";
import { tr, type Dictionary, type Locale } from "@/i18n";

interface OfferSummaryItem {
  id: string;
  vendorName: string;
  status: OfferStatus;
  isSelected: boolean;
  rating: number | null;
  capacity: number | null;
  totalCents: number;
  perGuestCents: number | null;
  headcount: number;
  overCapacity: boolean;
  itemCount: number;
}

export function NewOfferSheet({
  projectId,
  categoryId,
  t,
}: {
  projectId: string;
  categoryId: string;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      title={t.costs.addOffer}
      trigger={
        <Button size="sm">
          <Plus className="h-4 w-4" />
          <span>{t.costs.addOffer}</span>
        </Button>
      }
    >
      <form
        action={createOfferAction.bind(null, projectId, categoryId)}
        className="space-y-4"
      >
        <Input
          name="vendorName"
          label={t.costs.vendorName}
          placeholder={t.costs.vendorPlaceholder}
          required
          autoFocus
        />
        <div className="grid grid-cols-2 gap-3">
          <Select name="status" label={t.costs.status} defaultValue="quoted">
            {(Object.keys(t.costs.statuses) as OfferStatus[]).map((st) => (
              <option key={st} value={st}>
                {t.costs.statuses[st]}
              </option>
            ))}
          </Select>
          <Select name="rating" label={t.costs.rating} defaultValue="0">
            <option value="0">—</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {"★".repeat(r)}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-2xl glass-inset px-3.5 py-2.5">
          <label className="flex items-center gap-2.5 text-sm cursor-pointer min-w-0">
            <input
              type="checkbox"
              name="isSelected"
              className="shrink-0"
            />
            <span className="truncate">{t.costs.selectForBudget}</span>
          </label>
          <InfoPopover
            title={t.help.selectForBudgetTitle}
            text={t.help.selectForBudget}
          />
        </div>

        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          className="text-xs font-medium text-[var(--accent)] cursor-pointer hover:underline"
        >
          {more ? t.common.lessDetails : t.common.moreDetails}
        </button>

        {more ? (
          <div className="animate-expand space-y-3 pt-1">
            <Input
              name="capacity"
              type="number"
              min={0}
              label={t.costs.capacity}
              placeholder="120"
            />
            <div className="grid sm:grid-cols-2 gap-3">
              <Textarea name="pros" rows={2} label={t.costs.pros} />
              <Textarea name="cons" rows={2} label={t.costs.cons} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input name="contactName" label={t.costs.contactName} />
              <Input name="phone" label={t.costs.phone} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <Input name="email" type="email" label={t.costs.email} />
              <Input name="website" label={t.costs.website} />
            </div>
            <Textarea name="notes" rows={2} label={t.common.notes} />
          </div>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.create}</Button>
        </div>
      </form>
    </Sheet>
  );
}

export function CategoryOffersClient({
  projectId,
  categoryId,
  offers,
  locale,
  t,
}: {
  projectId: string;
  categoryId: string;
  offers: OfferSummaryItem[];
  locale: Locale;
  t: Dictionary;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  const toggleCompare = (id: string) => {
    setChecked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const compareIds = checked.length >= 2 ? checked : offers.map((o) => o.id);

  return (
    <div className="space-y-4 min-w-0">
      {offers.length >= 2 ? (
        <div className="flex items-center justify-end gap-1.5">
          <InfoPopover
            title={t.help.compareCheckboxTitle}
            text={t.help.compareCheckbox}
          />
          <Link
            href={`/p/${projectId}/costs/compare?categoryId=${categoryId}&ids=${compareIds.join(",")}`}
            className="pressable min-h-9 px-4 rounded-full bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--accent)]/16"
          >
            <Columns2 className="h-3.5 w-3.5 shrink-0" />
            <span>
              {checked.length >= 2
                ? tr(t.costs.compareSelected, { count: checked.length })
                : t.costs.compareAll}
            </span>
          </Link>
        </div>
      ) : null}

      {offers.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <p className="text-sm text-[var(--muted)]">{t.costs.noOffersYet}</p>
          <div>
            <NewOfferSheet projectId={projectId} categoryId={categoryId} t={t} />
          </div>
        </Card>
      ) : (
        <div className="stagger-children grid gap-4 sm:grid-cols-2">
          {offers.map((o) => {
            const active = isActiveOffer(o);
            const isChecked = checked.includes(o.id);
            return (
              <Card
                key={o.id}
                interactive
                className={`p-5 sm:p-6 flex flex-col justify-between gap-4 ${
                  active
                    ? "ring-2 ring-[var(--accent)] shadow-[0_12px_32px_-10px_var(--accent-ring)]"
                    : ""
                }`}
              >
                <div className="space-y-2.5 min-w-0">
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/p/${projectId}/offers/${o.id}`}
                        className="text-lg font-semibold tracking-tight hover:text-[var(--accent)] transition-colors block truncate"
                      >
                        {o.vendorName}
                      </Link>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <Badge
                          tone={
                            o.status === "booked"
                              ? "ok"
                              : o.status === "rejected"
                                ? "danger"
                                : "neutral"
                          }
                        >
                          {t.costs.statuses[o.status]}
                        </Badge>
                        {active ? <Badge tone="accent">{t.costs.selectedBadge}</Badge> : null}
                        {o.rating ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--warn)]">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {o.rating}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {offers.length >= 2 ? (
                      <label className="pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full glass-inset text-[11px] font-medium text-[var(--muted)] cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCompare(o.id)}
                          aria-label={`${t.help.compareCheckboxLabel} ${o.vendorName}`}
                          className="shrink-0"
                        />
                        <span>{t.help.compareCheckboxLabel}</span>
                      </label>
                    ) : null}
                  </div>

                  <div className="pt-2">
                    <p className="text-[26px] leading-tight font-semibold tracking-[-0.024em] tabular">
                      {formatMoney(o.totalCents, locale)}
                    </p>
                    {o.perGuestCents !== null ? (
                      <p className="text-xs text-[var(--muted)] tabular mt-0.5">
                        {formatMoney(o.perGuestCents, locale)} ·{" "}
                        {tr(t.costs.perGuest, { count: o.headcount })}
                      </p>
                    ) : null}
                  </div>

                  {o.overCapacity && o.capacity ? (
                    <p className="text-xs text-[var(--warn)] inline-flex items-center gap-1">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">
                        {tr(t.costs.overCapacityWarning, {
                          headcount: o.headcount,
                          capacity: o.capacity,
                        })}
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 hairline-t">
                  <Link
                    href={`/p/${projectId}/offers/${o.id}`}
                    className="pressable group text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                  >
                    <span>
                      {t.costs.itemsTitle} ({o.itemCount})
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                  {o.status !== "rejected" ? (
                    <div className="inline-flex items-center gap-1">
                      <InfoPopover
                        title={t.help.selectForBudgetTitle}
                        text={t.help.selectForBudget}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "primary" : "secondary"}
                        disabled={pending || o.status === "booked"}
                        onClick={() =>
                          startTransition(() =>
                            selectOfferAction(projectId, o.id, !o.isSelected),
                          )
                        }
                      >
                        {active ? <Check className="h-3.5 w-3.5" /> : null}
                        <span>
                          {active ? t.costs.selectedForBudget : t.costs.selectForBudget}
                        </span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
