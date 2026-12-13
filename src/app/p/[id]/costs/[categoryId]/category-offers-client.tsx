"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  Columns2,
  Plus,
  Star,
} from "lucide-react";
import { useState, useTransition } from "react";
import { createOfferAction, selectOfferAction } from "@/app/actions";
import { InfoPopover } from "@/components/info-popover";
import { OfferExportMenu } from "@/components/offer-export-menu";
import { Sheet } from "@/components/sheet";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import { isActiveOffer } from "@/domain/budget";
import { formatMoney } from "@/domain/money";
import type { OfferStatus } from "@/domain/types";
import { tr, type Dictionary, type Locale } from "@/i18n";

export interface OfferSummaryItem {
  id: string;
  vendorName: string;
  status: OfferStatus;
  isSelected: boolean;
  rating: number | null;
  capacity: number | null;
  /** Package total for venues (venue quote + externals), or offer total for non-venues. */
  totalCents: number;
  venueDirectCents?: number;
  externalTotalCents?: number;
  perGuestCents: number | null;
  headcount: number;
  overCapacity: boolean;
  itemCount: number;
  coveredCategoryNames?: string[];
  missingCategoryNames?: string[];
  venueScopeNames?: string[];
  exportTxt: string;
  exportTxtDetailed: string;
}

export interface VenueOption {
  id: string;
  vendorName: string;
}

export function NewOfferSheet({
  projectId,
  categoryId,
  isVenueCategory = false,
  venues = [],
  defaultVenueIds = [],
  buttonLabel,
  t,
}: {
  projectId: string;
  categoryId: string;
  isVenueCategory?: boolean;
  venues?: VenueOption[];
  defaultVenueIds?: string[];
  buttonLabel?: string;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) setSessionKey((k) => k + 1);
        setOpen(nextOpen);
      }}
      title={isVenueCategory ? t.costs.addLocation : t.costs.addOffer}
      trigger={
        <Button size="sm">
          <Plus className="h-4 w-4" />
          <span>{buttonLabel ?? (isVenueCategory ? t.costs.addLocation : t.costs.addOffer)}</span>
        </Button>
      }
    >
      <NewOfferFormBody
        key={sessionKey}
        projectId={projectId}
        categoryId={categoryId}
        isVenueCategory={isVenueCategory}
        venues={venues}
        defaultVenueIds={defaultVenueIds}
        t={t}
        onClose={() => setOpen(false)}
      />
    </Sheet>
  );
}

function NewOfferFormBody({
  projectId,
  categoryId,
  isVenueCategory,
  venues,
  defaultVenueIds,
  t,
  onClose,
}: {
  projectId: string;
  categoryId: string;
  isVenueCategory: boolean;
  venues: VenueOption[];
  defaultVenueIds: string[];
  t: Dictionary;
  onClose: () => void;
}) {
  const [more, setMore] = useState(false);
  const [scopeSpecific, setScopeSpecific] = useState(defaultVenueIds.length > 0);
  const [selectedVenues, setSelectedVenues] = useState<string[]>(defaultVenueIds);

  const toggleVenue = (vid: string, checked: boolean) => {
    setSelectedVenues((prev) =>
      checked ? [...prev, vid] : prev.filter((x) => x !== vid),
    );
  };

  return (
    <form
      action={createOfferAction.bind(null, projectId, categoryId)}
      className="space-y-4"
    >
      <input type="hidden" name="isSelectedExplicit" value="1" />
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

      {!isVenueCategory && venues.length > 0 ? (
        <div className="rounded-2xl glass-inset p-3.5 space-y-2.5">
          <p className="text-xs font-medium text-[var(--muted)]">
            {t.costs.venueScopeLabel}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setScopeSpecific(false);
                setSelectedVenues([]);
              }}
              className={`pressable px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                !scopeSpecific
                  ? "btn-primary-glass text-white"
                  : "btn-secondary-glass text-[var(--foreground)]"
              }`}
            >
              {t.costs.venueScopeAll}
            </button>
            <button
              type="button"
              onClick={() => {
                setScopeSpecific(true);
                if (selectedVenues.length === 0 && venues[0]) {
                  setSelectedVenues([venues[0].id]);
                }
              }}
              className={`pressable px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                scopeSpecific
                  ? "btn-primary-glass text-white"
                  : "btn-secondary-glass text-[var(--foreground)]"
              }`}
            >
              {t.costs.venueScopeSpecific}
            </button>
          </div>
          {scopeSpecific ? (
            <div className="animate-expand flex flex-wrap gap-2 pt-1">
              {venues.map((v) => (
                <label
                  key={v.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-solid)] border border-[var(--glass-border)] text-xs font-medium cursor-pointer"
                >
                  <input
                    type="checkbox"
                    name="venueOfferIds"
                    value={v.id}
                    checked={selectedVenues.includes(v.id)}
                    onChange={(e) => toggleVenue(v.id, e.target.checked)}
                  />
                  <Building2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span>{v.vendorName}</span>
                </label>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 rounded-2xl glass-inset px-3.5 py-2.5">
        <label className="flex items-center gap-2.5 text-sm cursor-pointer min-w-0">
          <input
            type="checkbox"
            name="isSelected"
            defaultChecked={scopeSpecific}
            key={scopeSpecific ? "scoped" : "general"}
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
        <Button type="button" variant="secondary" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button type="submit">{t.common.create}</Button>
      </div>
    </form>
  );
}

export function CategoryOffersClient({
  projectId,
  categoryId,
  isVenueCategory = false,
  venues = [],
  offers,
  hideCompareToolbar = false,
  locale,
  t,
}: {
  projectId: string;
  categoryId: string;
  isVenueCategory?: boolean;
  venues?: VenueOption[];
  offers: OfferSummaryItem[];
  hideCompareToolbar?: boolean;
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
      {!hideCompareToolbar && offers.length >= 2 ? (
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
                : isVenueCategory
                  ? t.costs.compareLocations
                  : t.costs.compareAll}
            </span>
          </Link>
        </div>
      ) : null}

      {offers.length === 0 ? (
        <Card className="p-8 sm:p-10 text-center space-y-3">
          <p className="text-sm text-[var(--muted)]">{t.costs.noOffersYet}</p>
          <div>
            <NewOfferSheet
              projectId={projectId}
              categoryId={categoryId}
              isVenueCategory={isVenueCategory}
              venues={venues}
              t={t}
            />
          </div>
        </Card>
      ) : (
        <div className="stagger-children grid gap-4 sm:grid-cols-2">
          {offers.map((o) => {
            const active = isActiveOffer(o);
            const isChecked = checked.includes(o.id);
            const hasExternal = (o.externalTotalCents ?? 0) > 0;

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
                        {!isVenueCategory && o.venueScopeNames ? (
                          o.venueScopeNames.length > 0 ? (
                            <Badge tone="warn">
                              {tr(t.costs.venueScopeBadge, {
                                venues: o.venueScopeNames.join(", "),
                              })}
                            </Badge>
                          ) : (
                            <Badge>{t.costs.venueScopeGeneralBadge}</Badge>
                          )
                        ) : null}
                        {o.rating ? (
                          <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--warn)]">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {o.rating}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {offers.length >= 2 && !hideCompareToolbar ? (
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

                  <div className="pt-1.5 space-y-1">
                    {isVenueCategory ? (
                      <p className="text-[11px] font-medium text-[var(--muted)]">
                        {t.costs.packageTotal}
                      </p>
                    ) : null}
                    <p className="text-[26px] leading-tight font-semibold tracking-[-0.024em] tabular">
                      {formatMoney(o.totalCents, locale)}
                    </p>
                    {hasExternal && o.venueDirectCents !== undefined ? (
                      <p className="text-xs text-[var(--muted)] tabular break-words">
                        {tr(t.costs.venueOfferPart, {
                          amount: formatMoney(o.venueDirectCents, locale),
                        })}{" "}
                        ·{" "}
                        <span className="text-[var(--accent)] font-medium">
                          {tr(t.costs.externalPart, {
                            amount: formatMoney(o.externalTotalCents ?? 0, locale),
                          })}
                        </span>
                      </p>
                    ) : null}
                    {o.perGuestCents !== null ? (
                      <p className="text-xs text-[var(--muted)] tabular">
                        {formatMoney(o.perGuestCents, locale)} ·{" "}
                        {tr(t.costs.perGuest, { count: o.headcount })}
                      </p>
                    ) : null}
                  </div>

                  {isVenueCategory &&
                  o.coveredCategoryNames &&
                  o.coveredCategoryNames.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      <span className="text-[11px] text-[var(--muted)] mr-0.5">
                        {t.costs.coveredServices}
                      </span>
                      {o.coveredCategoryNames.slice(0, 3).map((cn) => (
                        <Badge key={cn}>{cn}</Badge>
                      ))}
                      {o.coveredCategoryNames.length > 3 ? (
                        <Badge>+{o.coveredCategoryNames.length - 3}</Badge>
                      ) : null}
                    </div>
                  ) : null}

                  {isVenueCategory &&
                  o.missingCategoryNames &&
                  o.missingCategoryNames.length > 0 ? (
                    <p className="text-[11px] text-[var(--warn)] leading-relaxed break-words">
                      {tr(t.costs.missingVsOtherLocations, {
                        categories: o.missingCategoryNames.join(", "),
                      })}
                    </p>
                  ) : null}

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
                  <div className="inline-flex items-center gap-2">
                    <Link
                      href={`/p/${projectId}/offers/${o.id}`}
                      className="pressable group text-xs font-semibold text-[var(--accent)] inline-flex items-center gap-1 hover:underline"
                    >
                      <span>
                        {t.costs.itemsTitle} ({o.itemCount})
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                    <OfferExportMenu
                      projectId={projectId}
                      offerId={o.id}
                      exportTxt={o.exportTxt}
                      exportTxtDetailed={o.exportTxtDetailed}
                      compact
                      t={t}
                    />
                  </div>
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
