"use client";

import * as Popover from "@radix-ui/react-popover";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Check,
  Edit3,
  Globe,
  Mail,
  Phone,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import {
  createCostItemAction,
  createPaymentAction,
  deleteCostItemAction,
  deleteOfferAction,
  deletePaymentAction,
  reorderCostItemsAction,
  selectOfferAction,
  toggleCostItemEnabledAction,
  toggleCostItemPaidAction,
  togglePaymentPaidAction,
  updateCostItemAction,
  updateOfferAction,
  updatePaymentPayerAction,
} from "@/app/actions";
import { ComboSelect } from "@/components/combo-select";
import { InfoPopover } from "@/components/info-popover";
import { Sheet } from "@/components/sheet";
import { SortableList } from "@/components/sortable-list";
import { SwipeToDelete } from "@/components/swipe-to-delete";
import { Badge, Button, Card, Input, Select, Textarea } from "@/components/ui";
import {
  buildPresetGroupPrices,
  detectPerPersonPricingMode,
  type PerPersonPricingMode,
} from "@/domain/headcount";
import { formatMoney, parseMoney } from "@/domain/money";
import { computeOffer } from "@/domain/offer";
import type { AgeGroup, CostItem, CostItemType, Headcount, OfferStatus, Payer } from "@/domain/types";
import { tr, type Dictionary, type Locale } from "@/i18n";
import type { Contact } from "@/server/db/schema";

interface CategoryOption {
  id: string;
  name: string;
}

export interface LinkedExternalOfferView {
  id: string;
  vendorName: string;
  categoryName: string;
  status: OfferStatus;
  isSelected: boolean;
  totalCents: number;
}

export function OfferBudgetSelectControl({
  projectId,
  offerId,
  status,
  isSelected,
  t,
}: {
  projectId: string;
  offerId: string;
  status: OfferStatus;
  isSelected: boolean;
  t: Dictionary;
}) {
  const [pending, startTransition] = useTransition();
  const active = isSelected || status === "booked";
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "primary" : "secondary"}
      disabled={pending || status === "booked"}
      onClick={() =>
        startTransition(() => selectOfferAction(projectId, offerId, !isSelected))
      }
    >
      {active ? <Check className="h-3.5 w-3.5" /> : null}
      <span>{active ? t.costs.selectedForBudget : t.costs.selectForBudget}</span>
    </Button>
  );
}

function CostItemPaidPill({
  projectId,
  itemId,
  isPaid,
  paidBy,
  brideLabel,
  groomLabel,
  disabled,
  t,
}: {
  projectId: string;
  itemId: string;
  isPaid: boolean;
  paidBy: Payer;
  brideLabel: string;
  groomLabel: string;
  disabled: boolean;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const payerLabel = (p: Payer) =>
    p === "bride" ? brideLabel : p === "groom" ? groomLabel : t.costs.payers.shared;

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          data-testid={`item-paid-pill-${itemId}`}
          disabled={disabled || pending}
          className={`pressable inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer shrink-0 transition-colors ${
            isPaid
              ? "bg-[var(--ok)]/14 text-[var(--ok)] border-[var(--ok)]/25"
              : "bg-[var(--surface-subtle)] text-[var(--muted)] border-[var(--glass-border)] hover:text-[var(--foreground)]"
          }`}
        >
          {isPaid ? <Check className="h-3 w-3" /> : null}
          <span>{isPaid ? payerLabel(paidBy) : t.dashboard.open}</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="popover-content liquid-glass z-50 w-48 rounded-2xl p-1.5 shadow-xl text-xs focus:outline-none"
        >
          {(["bride", "groom", "shared"] as Payer[]).map((payer) => {
            const active = isPaid && paidBy === payer;
            return (
              <button
                key={payer}
                type="button"
                data-testid={`item-pay-${itemId}-${payer}`}
                onClick={() => {
                  setOpen(false);
                  startTransition(() =>
                    toggleCostItemPaidAction(projectId, itemId, true, payer),
                  );
                }}
                className={`pressable w-full px-3 py-2 rounded-xl font-medium flex items-center justify-between gap-2 cursor-pointer ${
                  active
                    ? "bg-[var(--ok)]/14 text-[var(--ok)]"
                    : "text-[var(--foreground)] hover:bg-[var(--surface-subtle)]"
                }`}
              >
                <span>{payerLabel(payer)}</span>
                {active ? <Check className="h-3.5 w-3.5" /> : null}
              </button>
            );
          })}
          {isPaid ? (
            <button
              type="button"
              data-testid={`item-pay-${itemId}-open`}
              onClick={() => {
                setOpen(false);
                startTransition(() =>
                  toggleCostItemPaidAction(projectId, itemId, false),
                );
              }}
              className="pressable w-full px-3 py-2 rounded-xl font-medium text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--foreground)] text-left cursor-pointer mt-0.5 border-t border-[var(--separator)]"
            >
              {t.costs.markOpen}
            </button>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function describeCostItemFormula(
  item: CostItem,
  ageGroups: readonly AgeGroup[],
  headcount: Headcount,
  locale: Locale,
  t: Dictionary,
): string {
  if (item.type !== "discount" && item.amountCents === 0 && item.percent === 0) {
    return t.costs.includedNoExtra;
  }
  const totalGuests = Object.values(headcount).reduce((a, b) => a + b, 0);
  switch (item.type) {
    case "flat":
      return t.costs.itemTypes.flat;
    case "per_person": {
      if (item.groupPrices) {
        const paying = ageGroups.filter(
          (ag) => (item.groupPrices?.[ag.id] ?? item.amountCents) > 0,
        );
        const free = ageGroups.filter(
          (ag) => (item.groupPrices?.[ag.id] ?? item.amountCents) === 0,
        );
        if (paying.length === 0) return t.costs.includedNoExtra;
        const payingStr = paying
          .map(
            (ag) =>
              `${ag.name}: ${headcount[ag.id] ?? 0} × ${formatMoney(
                item.groupPrices?.[ag.id] ?? item.amountCents,
                locale,
              )}`,
          )
          .join(" · ");
        if (free.length > 0) {
          const freeStr = tr(t.costs.freeGroupsSuffix, {
            groups: free.map((ag) => ag.name).join(", "),
          });
          return `${payingStr} · (${freeStr})`;
        }
        return payingStr;
      }
      return `${totalGuests} × ${formatMoney(item.amountCents, locale)}`;
    }
    case "per_hour":
      return `${item.quantity} h × ${formatMoney(item.amountCents, locale)}/h`;
    case "per_unit":
      return `${item.quantity} × ${formatMoney(item.amountCents, locale)}`;
    case "percentage":
      return `+${item.percent}%`;
    case "discount":
      return item.percent > 0 ? `−${item.percent}%` : t.costs.itemTypes.discount;
  }
}

export function CostItemFormSheet({
  projectId,
  offerId,
  defaultCategoryId,
  defaultExternal = false,
  defaultLabel = "",
  isVenueOffer = false,
  categories,
  ageGroups,
  headcount,
  allItems,
  locale,
  existing,
  t,
  trigger,
}: {
  projectId: string;
  offerId: string;
  defaultCategoryId: string;
  defaultExternal?: boolean;
  defaultLabel?: string;
  isVenueOffer?: boolean;
  categories: CategoryOption[];
  ageGroups: AgeGroup[];
  headcount: Headcount;
  allItems: CostItem[];
  locale: Locale;
  existing?: CostItem;
  t: Dictionary;
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setSessionKey((k) => k + 1);
    setOpen(nextOpen);
  };

  const sheetTitle = existing
    ? t.common.edit
    : defaultExternal
      ? t.costs.addExternalItem
      : t.costs.addItem;

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      title={sheetTitle}
      trigger={trigger}
    >
      <CostItemFormBody
        key={`${existing?.id ?? "new"}-${defaultExternal ? "ext" : "int"}-${defaultCategoryId}-${sessionKey}`}
        projectId={projectId}
        offerId={offerId}
        defaultCategoryId={defaultCategoryId}
        defaultExternal={defaultExternal}
        defaultLabel={defaultLabel}
        isVenueOffer={isVenueOffer}
        categories={categories}
        ageGroups={ageGroups}
        headcount={headcount}
        allItems={allItems}
        locale={locale}
        existing={existing}
        t={t}
        onClose={() => setOpen(false)}
      />
    </Sheet>
  );
}

function CostItemFormBody({
  projectId,
  offerId,
  defaultCategoryId,
  defaultExternal,
  defaultLabel,
  isVenueOffer,
  categories,
  ageGroups,
  headcount,
  allItems,
  locale,
  existing,
  t,
  onClose,
}: {
  projectId: string;
  offerId: string;
  defaultCategoryId: string;
  defaultExternal: boolean;
  defaultLabel: string;
  isVenueOffer: boolean;
  categories: CategoryOption[];
  ageGroups: AgeGroup[];
  headcount: Headcount;
  allItems: CostItem[];
  locale: Locale;
  existing?: CostItem;
  t: Dictionary;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(existing?.label ?? defaultLabel);
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    existing?.categoryId ?? defaultCategoryId,
  );
  const [isExternal, setIsExternal] = useState(
    existing ? Boolean(existing.isExternal) : defaultExternal,
  );
  const [vendorOrigin, setVendorOrigin] = useState(existing?.vendorOrigin ?? "");
  const [includedFree, setIncludedFree] = useState(
    Boolean(existing && existing.type === "flat" && existing.amountCents === 0),
  );
  const [type, setType] = useState<CostItemType>(existing?.type ?? "flat");
  const [unitPrice, setUnitPrice] = useState(
    existing ? String(existing.amountCents / 100) : "",
  );
  const [quantity, setQuantity] = useState(existing ? String(existing.quantity) : "1");
  const [percent, setPercent] = useState(
    existing
      ? String(existing.percent || (existing.type === "percentage" ? 10 : 5))
      : "10",
  );
  const [percentBaseIds, setPercentBaseIds] = useState<string[]>(
    existing?.percentBaseCategoryIds ?? [],
  );
  const [perPersonMode, setPerPersonMode] = useState<PerPersonPricingMode>(() =>
    existing?.type === "per_person"
      ? detectPerPersonPricingMode(existing.amountCents, existing.groupPrices, ageGroups)
      : "all",
  );
  const [groupPrices, setGroupPrices] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (existing?.groupPrices) {
      for (const [gid, cents] of Object.entries(existing.groupPrices)) {
        init[gid] = String(cents / 100);
      }
    }
    return init;
  });
  const [discountPercentMode, setDiscountPercentMode] = useState(
    Boolean(existing?.type === "discount" && existing.percent > 0),
  );
  const [isOptional, setIsOptional] = useState(existing?.isOptional ?? false);

  const presets: { label: string; match: RegExp }[] = [
    { label: t.costs.venuePresets.catering, match: /catering|essen|food/i },
    { label: t.costs.venuePresets.drinks, match: /getränk|drink|bar/i },
    { label: t.costs.venuePresets.sound, match: /musik|music|dj/i },
    { label: t.costs.venuePresets.photobooth, match: /foto|photo/i },
    { label: t.costs.venuePresets.decor, match: /floristik|flower|deko|decor/i },
    { label: t.costs.venuePresets.cleaning, match: /location|venue/i },
  ];

  const applyPreset = (preset: { label: string; match: RegExp }) => {
    setLabel(preset.label);
    const matched = categories.find((c) => preset.match.test(c.name));
    if (matched) setSelectedCategoryId(matched.id);
  };

  const selectPerPersonMode = (nextMode: PerPersonPricingMode) => {
    if (nextMode === "custom") {
      const baseCents = parseMoney(unitPrice) ?? 0;
      const seedMap =
        perPersonMode === "adults_only" || perPersonMode === "half_kids"
          ? buildPresetGroupPrices(perPersonMode, baseCents, ageGroups)
          : null;
      setGroupPrices((prev) => {
        const next: Record<string, string> = {};
        for (const ag of ageGroups) {
          if (prev[ag.id] !== undefined && prev[ag.id] !== "") {
            next[ag.id] = prev[ag.id];
          } else if (seedMap) {
            next[ag.id] = String(seedMap[ag.id] / 100);
          } else {
            next[ag.id] = unitPrice || "0";
          }
        }
        return next;
      });
    }
    setPerPersonMode(nextMode);
  };

  const togglePercentBase = (catId: string, checked: boolean) => {
    setPercentBaseIds((prev) =>
      checked ? [...prev, catId] : prev.filter((id) => id !== catId),
    );
  };

  // Build live draft CostItem to show exact real-time euro calculation before saving
  const parsedUnitCents = includedFree ? 0 : (parseMoney(unitPrice) ?? 0);
  const parsedQtyNum = Number(quantity.replace(",", "."));
  const effectiveQty =
    Number.isFinite(parsedQtyNum) && parsedQtyNum >= 0 ? parsedQtyNum : 1;
  const parsedPctNum = Number(percent.replace(",", "."));
  const effectivePct =
    Number.isFinite(parsedPctNum) && parsedPctNum >= 0 ? parsedPctNum : 0;

  let draftGroupPrices: Record<string, number> | null = null;
  let draftAmountCents = parsedUnitCents;
  if (!includedFree && type === "per_person") {
    if (perPersonMode === "adults_only" || perPersonMode === "half_kids") {
      draftGroupPrices = buildPresetGroupPrices(perPersonMode, parsedUnitCents, ageGroups);
    } else if (perPersonMode === "custom") {
      const map: Record<string, number> = {};
      for (const ag of ageGroups) {
        const raw = groupPrices[ag.id];
        map[ag.id] = raw !== undefined && raw !== "" ? (parseMoney(raw) ?? 0) : parsedUnitCents;
      }
      draftGroupPrices = map;
      if (draftAmountCents === 0) {
        draftAmountCents = Math.max(0, ...Object.values(map));
      }
    }
  }

  const draftId = existing?.id ?? "__draft__";
  const effectiveType: CostItemType = includedFree ? "flat" : type;
  const draftItem: CostItem = {
    id: draftId,
    categoryId: selectedCategoryId,
    label: label || t.costs.itemLabel,
    type: effectiveType,
    amountCents:
      effectiveType === "discount" && discountPercentMode ? 0 : draftAmountCents,
    quantity: effectiveQty,
    percent:
      effectiveType === "percentage" || (effectiveType === "discount" && discountPercentMode)
        ? effectivePct
        : 0,
    percentBaseCategoryIds: percentBaseIds,
    groupPrices: draftGroupPrices,
    isOptional: false,
    isEnabled: true,
    isExternal,
    vendorOrigin,
  };

  const previewOffer = computeOffer(
    [...allItems.filter((i) => i.id !== draftId), draftItem],
    headcount,
  );
  const draftAmountResult =
    previewOffer.items.find((r) => r.itemId === draftId)?.amountCents ?? 0;

  const categoryInfo = (
    <InfoPopover title={t.help.itemCategoryTitle} text={t.help.itemCategory} />
  );

  return (
    <form
      action={async (fd) => {
        if (existing) {
          await updateCostItemAction(projectId, existing.id, fd);
        } else {
          await createCostItemAction(projectId, offerId, fd);
        }
        onClose();
      }}
      className="space-y-4"
    >
      {!existing ? (
        <div className="flex flex-nowrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="pressable shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full btn-secondary-glass hover:border-[var(--accent)]/40 hover:text-[var(--accent)] text-xs font-medium cursor-pointer"
            >
              + {p.label}
            </button>
          ))}
        </div>
      ) : null}

      <Input
        name="label"
        label={t.costs.itemLabel}
        placeholder={t.costs.itemLabelPlaceholder}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        required
        autoFocus
      />

      {isVenueOffer ? (
        <div className="rounded-2xl glass-inset p-3.5 space-y-2.5">
          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer min-w-0">
            <input
              type="checkbox"
              name="isExternal"
              checked={isExternal}
              onChange={(e) => {
                setIsExternal(e.target.checked);
                if (e.target.checked && includedFree) {
                  setIncludedFree(false);
                  if (unitPrice === "0") setUnitPrice("");
                }
              }}
              className="shrink-0"
            />
            <span className="break-words">{t.costs.externalItemToggle}</span>
          </label>
          {isExternal ? (
            <div className="animate-expand pt-1">
              <Input
                name="vendorOrigin"
                label={t.costs.externalVendorLabel}
                placeholder={t.costs.externalVendorPlaceholder}
                value={vendorOrigin}
                onChange={(e) => setVendorOrigin(e.target.value)}
                className="bg-[var(--surface-solid)]"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {!isExternal ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl glass-inset px-3.5 py-2.5">
          <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer min-w-0">
            <input
              type="checkbox"
              checked={includedFree}
              onChange={(e) => {
                const checked = e.target.checked;
                setIncludedFree(checked);
                if (checked) {
                  setType("flat");
                  setUnitPrice("0");
                } else if (unitPrice === "0") {
                  setUnitPrice("");
                }
              }}
              className="check-ok shrink-0"
            />
            <span className="truncate">{t.costs.includedToggle}</span>
          </label>
          <InfoPopover title={t.help.includedToggleTitle} text={t.help.includedToggle} />
        </div>
      ) : null}

      {includedFree ? (
        <>
          <input type="hidden" name="type" value="flat" />
          <input type="hidden" name="amount" value="0" />
          <Select
            name="categoryId"
            label={t.costs.itemCategory}
            labelExtra={categoryInfo}
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          <Select
            name="type"
            label={t.costs.itemType}
            value={type}
            onChange={(e) => {
              const nextType = e.target.value as CostItemType;
              setType(nextType);
              if (nextType === "discount" && percent === "10" && !existing?.percent) {
                setPercent("5");
              }
            }}
          >
            {(Object.keys(t.costs.itemTypes) as CostItemType[]).map((tp) => (
              <option key={tp} value={tp}>
                {t.costs.itemTypes[tp]}
              </option>
            ))}
          </Select>

          <Select
            name="categoryId"
            label={t.costs.itemCategory}
            labelExtra={categoryInfo}
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      {!includedFree &&
        (type === "flat" ||
          type === "per_person" ||
          type === "per_hour" ||
          type === "per_unit") && (
          <div className="grid grid-cols-2 gap-3">
            <div className={type === "flat" || type === "per_person" ? "col-span-2" : ""}>
              <Input
                name="amount"
                inputMode="decimal"
                label={t.costs.unitPrice}
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                placeholder="85,00"
                required={!(type === "per_person" && perPersonMode === "custom")}
              />
            </div>
            {(type === "per_hour" || type === "per_unit") && (
              <Input
                name="quantity"
                inputMode="decimal"
                label={type === "per_hour" ? t.costs.quantityHours : t.costs.quantityUnits}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            )}
          </div>
        )}

      {!includedFree && type === "per_person" && (
        <div className="rounded-2xl glass-inset p-3.5 space-y-3">
          <input type="hidden" name="perPersonMode" value={perPersonMode} />
          <p className="text-xs font-medium text-[var(--muted)]">
            {t.costs.perPersonWhoPays}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "all", label: t.costs.perPersonModeAll },
                { key: "adults_only", label: t.costs.perPersonModeAdults },
                { key: "half_kids", label: t.costs.perPersonModeHalfKids },
                { key: "custom", label: t.costs.perPersonModeCustom },
              ] as const
            ).map((opt) => {
              const active = perPersonMode === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => selectPerPersonMode(opt.key)}
                  className={`pressable px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? "btn-primary-glass text-white"
                      : "btn-secondary-glass text-[var(--foreground)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {perPersonMode === "custom" && (
            <div className="animate-expand grid sm:grid-cols-2 gap-2.5 pt-1">
              {ageGroups.map((ag) => (
                <Input
                  key={ag.id}
                  name={`gp_${ag.id}`}
                  inputMode="decimal"
                  label={tr(t.costs.ageGroupEuroLabel, {
                    name: ag.name,
                    count: headcount[ag.id] ?? 0,
                  })}
                  placeholder="0,00"
                  value={groupPrices[ag.id] ?? ""}
                  onChange={(e) =>
                    setGroupPrices((prev) => ({ ...prev, [ag.id]: e.target.value }))
                  }
                  className="bg-[var(--surface-solid)]"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!includedFree && type === "percentage" && (
        <div className="space-y-3">
          <Input
            name="percent"
            inputMode="decimal"
            label={t.costs.percentValue}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            required
          />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5">
              <span>{t.costs.percentBase}</span>
              <InfoPopover title={t.help.percentBaseTitle} text={t.help.percentBase} />
            </div>
            <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
              {categories.map((c) => (
                <label
                  key={c.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-inset text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    name="percentBaseCategoryIds"
                    value={c.id}
                    checked={percentBaseIds.includes(c.id)}
                    onChange={(e) => togglePercentBase(c.id, e.target.checked)}
                  />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {!includedFree && type === "discount" && (
        <div className="space-y-3">
          <div className="inline-flex flex-wrap rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setDiscountPercentMode(false)}
              className={`pressable px-3.5 py-1.5 rounded-full cursor-pointer ${
                !discountPercentMode
                  ? "bg-[var(--surface-solid)] shadow-xs"
                  : "text-[var(--muted)]"
              }`}
            >
              {t.costs.discountModeFixed}
            </button>
            <button
              type="button"
              onClick={() => setDiscountPercentMode(true)}
              className={`pressable px-3.5 py-1.5 rounded-full cursor-pointer ${
                discountPercentMode
                  ? "bg-[var(--surface-solid)] shadow-xs"
                  : "text-[var(--muted)]"
              }`}
            >
              {t.costs.discountModePercent}
            </button>
          </div>
          {discountPercentMode ? (
            <div className="space-y-3">
              <Input
                name="percent"
                inputMode="decimal"
                label={t.costs.percentValue}
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
                required
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)] mb-1.5">
                  <span>{t.costs.percentBase}</span>
                  <InfoPopover title={t.help.percentBaseTitle} text={t.help.percentBase} />
                </div>
                <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto">
                  {categories.map((c) => (
                    <label
                      key={c.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-inset text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        name="percentBaseCategoryIds"
                        value={c.id}
                        checked={percentBaseIds.includes(c.id)}
                        onChange={(e) => togglePercentBase(c.id, e.target.checked)}
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <Input
              name="amount"
              inputMode="decimal"
              label={t.costs.discountModeFixed}
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center justify-between gap-2.5 text-sm cursor-pointer min-w-0 w-full">
          <span className="truncate">{t.costs.optionalItem}</span>
          <input
            type="checkbox"
            name="isOptional"
            checked={isOptional}
            onChange={(e) => setIsOptional(e.target.checked)}
            className="ios-switch shrink-0"
          />
        </label>
      </div>

      {/* Sticky live preview + Save footer so Save is always reachable on iPhone */}
      <div className="sticky bottom-0 -mx-5 sm:-mx-6 px-5 sm:px-6 pt-3 pb-1 bg-[var(--surface-solid)]/95 backdrop-blur-md border-t border-[var(--separator)] space-y-2.5">
        <div
          data-testid="live-item-preview"
          className="flex items-center justify-between gap-2"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium text-[var(--muted)]">
              {t.costs.liveCalculationPreview}
            </p>
            <p className="text-xs text-[var(--foreground)] tabular truncate">
              {describeCostItemFormula(draftItem, ageGroups, headcount, locale, t)}
            </p>
          </div>
          <span
            className={`text-base font-semibold tabular shrink-0 ${
              draftAmountResult < 0 ? "text-[var(--ok)]" : ""
            }`}
          >
            {draftItem.type !== "discount" && draftAmountResult === 0
              ? t.costs.includedNoExtra
              : formatMoney(draftAmountResult, locale)}
          </span>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.save}</Button>
        </div>
      </div>
    </form>
  );
}

export function EditOfferSheet({
  projectId,
  offer,
  isVenueOffer = false,
  venues = [],
  ageGroups,
  projectHeadcount,
  projectHeadcountTotal,
  t,
}: {
  projectId: string;
  offer: {
    id: string;
    categoryId: string;
    vendorName: string;
    status: OfferStatus;
    isSelected: boolean;
    rating: number | null;
    pros: string[];
    cons: string[];
    capacity: number | null;
    headcountOverride: Record<string, number> | null;
    venueOfferIds: string[];
    contact: Contact;
    notes: string;
  };
  isVenueOffer?: boolean;
  venues?: { id: string; vendorName: string }[];
  ageGroups: AgeGroup[];
  projectHeadcount: Headcount;
  projectHeadcountTotal: number;
  t: Dictionary;
}) {
  const [open, setOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) setSessionKey((k) => k + 1);
    setOpen(nextOpen);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={handleOpenChange}
      title={t.common.edit}
      trigger={
        <Button variant="secondary" size="sm">
          <Edit3 className="h-3.5 w-3.5" />
          <span>{t.common.edit}</span>
        </Button>
      }
    >
      <EditOfferFormBody
        key={`${offer.id}-${sessionKey}`}
        projectId={projectId}
        offer={offer}
        isVenueOffer={isVenueOffer}
        venues={venues}
        ageGroups={ageGroups}
        projectHeadcount={projectHeadcount}
        projectHeadcountTotal={projectHeadcountTotal}
        t={t}
        onClose={() => setOpen(false)}
      />
    </Sheet>
  );
}

function EditOfferFormBody({
  projectId,
  offer,
  isVenueOffer,
  venues,
  ageGroups,
  projectHeadcount,
  projectHeadcountTotal,
  t,
  onClose,
}: {
  projectId: string;
  offer: {
    id: string;
    categoryId: string;
    vendorName: string;
    status: OfferStatus;
    isSelected: boolean;
    rating: number | null;
    pros: string[];
    cons: string[];
    capacity: number | null;
    headcountOverride: Record<string, number> | null;
    venueOfferIds: string[];
    contact: Contact;
    notes: string;
  };
  isVenueOffer: boolean;
  venues: { id: string; vendorName: string }[];
  ageGroups: AgeGroup[];
  projectHeadcount: Headcount;
  projectHeadcountTotal: number;
  t: Dictionary;
  onClose: () => void;
}) {
  const [useOverride, setUseOverride] = useState(Boolean(offer.headcountOverride));
  const [scopeSpecific, setScopeSpecific] = useState(offer.venueOfferIds.length > 0);
  const [selectedVenues, setSelectedVenues] = useState<string[]>(offer.venueOfferIds);

  const toggleVenue = (vid: string, checked: boolean) => {
    setSelectedVenues((prev) =>
      checked ? [...prev, vid] : prev.filter((x) => x !== vid),
    );
  };

  return (
    <form
      action={async (fd) => {
        await updateOfferAction(projectId, offer.id, fd);
        onClose();
      }}
      className="space-y-4"
    >
      <Input
        name="vendorName"
        label={t.costs.vendorName}
        defaultValue={offer.vendorName}
        required
      />
      <div className="grid sm:grid-cols-3 gap-3">
        <Select name="status" label={t.costs.status} defaultValue={offer.status}>
          {(Object.keys(t.costs.statuses) as OfferStatus[]).map((st) => (
            <option key={st} value={st}>
              {t.costs.statuses[st]}
            </option>
          ))}
        </Select>
        <Select
          name="rating"
          label={t.costs.rating}
          defaultValue={String(offer.rating ?? 0)}
        >
          <option value="0">—</option>
          {[5, 4, 3, 2, 1].map((r) => (
            <option key={r} value={r}>
              {"★".repeat(r)}
            </option>
          ))}
        </Select>
        <Input
          name="capacity"
          type="number"
          min={0}
          label={t.costs.capacity}
          defaultValue={offer.capacity ?? ""}
        />
      </div>

      {!isVenueOffer && venues.length > 0 ? (
        <div className="rounded-2xl glass-inset p-3.5 space-y-2.5">
          <input type="hidden" name="venueScopePresent" value="1" />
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
            defaultChecked={offer.isSelected}
            className="shrink-0"
          />
          <span className="truncate">{t.costs.selectForBudget}</span>
        </label>
        <InfoPopover
          title={t.help.selectForBudgetTitle}
          text={t.help.selectForBudget}
        />
      </div>

      <div className="rounded-2xl glass-inset p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer min-w-0">
            <input
              type="checkbox"
              name="useHeadcountOverride"
              checked={useOverride}
              onChange={(e) => setUseOverride(e.target.checked)}
              className="shrink-0"
            />
            <span className="break-words">{t.costs.headcountOverride}</span>
          </label>
          <InfoPopover
            title={t.help.headcountOverrideTitle}
            text={t.help.headcountOverride}
          />
        </div>
        {!useOverride ? (
          <p className="text-[11px] text-[var(--muted)]">
            {tr(t.costs.useProjectHeadcount, { count: projectHeadcountTotal })}
          </p>
        ) : (
          <div className="animate-expand grid grid-cols-2 sm:grid-cols-3 gap-2">
            {ageGroups.map((ag) => (
              <Input
                key={ag.id}
                name={`hc_${ag.id}`}
                type="number"
                min={0}
                label={ag.name}
                defaultValue={
                  offer.headcountOverride?.[ag.id] ?? projectHeadcount[ag.id] ?? 0
                }
                className="bg-[var(--surface-solid)]"
              />
            ))}
          </div>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Textarea
          name="pros"
          rows={2}
          label={t.costs.pros}
          defaultValue={offer.pros.join("\n")}
        />
        <Textarea
          name="cons"
          rows={2}
          label={t.costs.cons}
          defaultValue={offer.cons.join("\n")}
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <Input
          name="contactName"
          label={t.costs.contactName}
          defaultValue={offer.contact.name}
        />
        <Input name="phone" label={t.costs.phone} defaultValue={offer.contact.phone} />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Input
          name="email"
          type="email"
          label={t.costs.email}
          defaultValue={offer.contact.email}
        />
        <Input
          name="website"
          label={t.costs.website}
          defaultValue={offer.contact.website}
        />
      </div>
      <Textarea name="notes" rows={2} label={t.common.notes} defaultValue={offer.notes} />

      <div className="flex items-center justify-between pt-2 hairline-t">
        <button
          type="button"
          onClick={async () => {
            if (confirm(t.common.confirmDelete)) {
              await deleteOfferAction(projectId, offer.categoryId, offer.id);
            }
          }}
          className="pressable text-xs font-medium text-[var(--danger)] inline-flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{t.common.delete}</span>
        </button>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button type="submit">{t.common.save}</Button>
        </div>
      </div>
    </form>
  );
}

export function OfferItemsAndPaymentsClient({
  projectId,
  offer,
  isVenueOffer = false,
  offerTotalCents,
  items,
  itemAmounts,
  linkedExternalOffers = [],
  missingComparisonCategories = [],
  payments,
  brideLabel = "Braut",
  groomLabel = "Bräutigam",
  categories,
  ageGroups,
  headcount,
  locale,
  t,
}: {
  projectId: string;
  offer: {
    id: string;
    categoryId: string;
    status: OfferStatus;
    isSelected: boolean;
    contact: Contact;
  };
  isVenueOffer?: boolean;
  offerTotalCents: number;
  items: CostItem[];
  itemAmounts: Record<string, { amountCents: number; counted: boolean }>;
  linkedExternalOffers?: LinkedExternalOfferView[];
  missingComparisonCategories?: CategoryOption[];
  payments: {
    id: string;
    label: string;
    amountCents: number;
    paidBy: Payer;
    dueDate: string | null;
    paidAt: string | null;
  }[];
  brideLabel?: string;
  groomLabel?: string;
  categories: CategoryOption[];
  ageGroups: AgeGroup[];
  headcount: Headcount;
  locale: Locale;
  t: Dictionary;
}) {
  const [orderedItems, setOptimisticItems] = useOptimistic(items);
  const [pending, startTransition] = useTransition();
  const [payOpen, setPayOpen] = useState(false);
  const [paySessionKey, setPaySessionKey] = useState(0);
  const payerName = (payer: Payer): string =>
    payer === "bride" ? brideLabel : payer === "groom" ? groomLabel : t.costs.payers.shared;

  const catName = new Map(categories.map((c) => [c.id, c.name]));

  const directItems = isVenueOffer
    ? orderedItems.filter((i) => !i.isExternal)
    : orderedItems;
  const inlineExternalItems = isVenueOffer
    ? orderedItems.filter((i) => Boolean(i.isExternal))
    : [];

  const handleReorderDirect = (nextDirect: CostItem[]) => {
    const combined = isVenueOffer ? [...nextDirect, ...inlineExternalItems] : nextDirect;
    startTransition(async () => {
      setOptimisticItems(combined);
      await reorderCostItemsAction(
        projectId,
        offer.id,
        combined.map((x) => x.id),
      );
    });
  };

  const handleReorderExternal = (nextExternal: CostItem[]) => {
    const combined = [...directItems, ...nextExternal];
    startTransition(async () => {
      setOptimisticItems(combined);
      await reorderCostItemsAction(
        projectId,
        offer.id,
        combined.map((x) => x.id),
      );
    });
  };

  const handleDeleteItem = (itemId: string) => {
    startTransition(async () => {
      setOptimisticItems(orderedItems.filter((i) => i.id !== itemId));
      await deleteCostItemAction(projectId, itemId);
    });
  };

  const normalizedWebsite =
    offer.contact.website && !/^https?:\/\//i.test(offer.contact.website)
      ? `https://${offer.contact.website}`
      : offer.contact.website;

  const scheduledSumCents = payments.reduce((acc, p) => acc + p.amountCents, 0);
  const paymentDiffCents = scheduledSumCents - offerTotalCents;

  const defaultExternalCategoryId =
    missingComparisonCategories[0]?.id ??
    categories.find((c) => c.id !== offer.categoryId)?.id ??
    offer.categoryId;

  const renderItemRow = (item: CostItem, handle: React.ReactNode) => {
    const res = itemAmounts[item.id] ?? { amountCents: 0, counted: true };
    return (
      <SwipeToDelete
        deleteLabel={t.common.delete}
        ariaLabel={`${t.common.delete} ${item.label}`}
        disabled={pending}
        onDelete={() => handleDeleteItem(item.id)}
      >
        <div
          className={`py-3.5 px-1 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 min-w-0 transition-opacity duration-200 ${
            !res.counted ? "opacity-45" : ""
          }`}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1 basis-52">
            {handle}
            <div className="min-w-0 space-y-1 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-medium break-words">{item.label}</span>
                {item.categoryId !== offer.categoryId ? (
                  <Badge>{catName.get(item.categoryId) ?? ""}</Badge>
                ) : null}
                {item.isExternal ? (
                  <Badge tone="warn">
                    {item.vendorOrigin
                      ? `${t.costs.externalBadge} · ${item.vendorOrigin}`
                      : t.costs.externalBadge}
                  </Badge>
                ) : null}
                {item.isOptional ? (
                  <Badge tone="accent">{t.common.optional}</Badge>
                ) : null}
              </div>
              <p className="text-xs text-[var(--muted)] tabular break-words">
                {describeCostItemFormula(item, ageGroups, headcount, locale, t)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {item.isOptional ? (
              <input
                type="checkbox"
                checked={item.isEnabled}
                aria-label={`Toggle ${item.label}`}
                disabled={pending}
                onChange={(e) =>
                  startTransition(() =>
                    toggleCostItemEnabledAction(projectId, item.id, e.target.checked),
                  )
                }
              />
            ) : null}

            {(item.type !== "discount" && res.amountCents > 0) ? (
              <CostItemPaidPill
                projectId={projectId}
                itemId={item.id}
                isPaid={Boolean(item.isPaid)}
                paidBy={item.paidBy ?? "shared"}
                brideLabel={brideLabel}
                groomLabel={groomLabel}
                disabled={pending}
                t={t}
              />
            ) : null}

            {item.type !== "discount" && res.amountCents === 0 ? (
              <span className="text-right">
                <Badge tone="ok">{t.costs.includedNoExtra}</Badge>
              </span>
            ) : (
              <span
                className={`text-sm font-semibold tabular text-right ${
                  res.amountCents < 0 ? "text-[var(--ok)]" : ""
                }`}
              >
                {formatMoney(res.amountCents, locale)}
              </span>
            )}

            <CostItemFormSheet
              projectId={projectId}
              offerId={offer.id}
              defaultCategoryId={offer.categoryId}
              isVenueOffer={isVenueOffer}
              categories={categories}
              ageGroups={ageGroups}
              headcount={headcount}
              allItems={orderedItems}
              locale={locale}
              existing={item}
              t={t}
              trigger={
                <button
                  type="button"
                  aria-label={t.common.edit}
                  className="pressable p-1.5 rounded-full text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              }
            />
          </div>
        </div>
      </SwipeToDelete>
    );
  };

  const hasExternalEntries =
    inlineExternalItems.length > 0 || linkedExternalOffers.length > 0;

  return (
    <div className="space-y-5 min-w-0">
      {/* 1. Direct Cost Items card with Drag & Drop + Swipe-to-Delete */}
      <Card className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight">{t.costs.itemsTitle}</h2>
          <CostItemFormSheet
            projectId={projectId}
            offerId={offer.id}
            defaultCategoryId={offer.categoryId}
            defaultExternal={false}
            isVenueOffer={isVenueOffer}
            categories={categories}
            ageGroups={ageGroups}
            headcount={headcount}
            allItems={orderedItems}
            locale={locale}
            t={t}
            trigger={
              <Button size="sm">
                <Plus className="h-4 w-4" />
                <span>{t.costs.addItem}</span>
              </Button>
            }
          />
        </div>

        {directItems.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-4 text-center">
            {t.costs.noItemsYet}
          </p>
        ) : (
          <SortableList
            items={directItems}
            onReorder={handleReorderDirect}
            handleLabel={t.help.dragReorderHint}
            renderItem={renderItemRow}
          />
        )}
      </Card>

      {/* 2. External Add-ons for Venue Offers — full card when populated, calm compact bar when empty */}
      {isVenueOffer ? (
        hasExternalEntries ? (
          <Card className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-2xl min-w-0">
                <h2 className="text-base font-semibold tracking-tight inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--accent)] shrink-0" />
                  <span>{t.costs.externalAddonsTitle}</span>
                </h2>
                <p className="text-xs text-[var(--muted)] leading-relaxed">
                  {t.costs.externalAddonsHint}
                </p>
              </div>
              <CostItemFormSheet
                projectId={projectId}
                offerId={offer.id}
                defaultCategoryId={defaultExternalCategoryId}
                defaultExternal
                isVenueOffer
                categories={categories}
                ageGroups={ageGroups}
                headcount={headcount}
                allItems={orderedItems}
                locale={locale}
                t={t}
                trigger={
                  <Button variant="secondary" size="sm">
                    <Plus className="h-4 w-4" />
                    <span>{t.costs.addExternalItem}</span>
                  </Button>
                }
              />
            </div>

            {missingComparisonCategories.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {missingComparisonCategories.map((mc) => (
                  <CostItemFormSheet
                    key={mc.id}
                    projectId={projectId}
                    offerId={offer.id}
                    defaultCategoryId={mc.id}
                    defaultExternal
                    defaultLabel={mc.name}
                    isVenueOffer
                    categories={categories}
                    ageGroups={ageGroups}
                    headcount={headcount}
                    allItems={orderedItems}
                    locale={locale}
                    t={t}
                    trigger={
                      <button
                        type="button"
                        className="pressable px-3 py-1.5 rounded-full bg-[var(--warn)]/12 border border-[var(--warn)]/30 text-[var(--foreground)] text-xs font-medium cursor-pointer hover:border-[var(--accent)]"
                      >
                        {tr(t.costs.quickAddMissingExternal, { category: mc.name })}
                      </button>
                    }
                  />
                ))}
              </div>
            ) : null}

            {inlineExternalItems.length > 0 ? (
              <SortableList
                items={inlineExternalItems}
                onReorder={handleReorderExternal}
                handleLabel={t.help.dragReorderHint}
                renderItem={renderItemRow}
              />
            ) : null}

            {linkedExternalOffers.length > 0 ? (
              <div className="space-y-2 pt-2 hairline-t">
                <p className="text-xs font-semibold text-[var(--muted)]">
                  {t.costs.linkedExternalOffersTitle}
                </p>
                <div className="divide-y divide-[var(--separator)]">
                  {linkedExternalOffers.map((eo) => (
                    <div
                      key={eo.id}
                      className="py-2.5 flex items-center justify-between gap-2 min-w-0"
                    >
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/p/${projectId}/offers/${eo.id}`}
                          className="text-sm font-medium hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1.5"
                        >
                          <span className="truncate">{eo.vendorName}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <Badge>{eo.categoryName}</Badge>
                          <Badge tone={eo.status === "booked" ? "ok" : "neutral"}>
                            {t.costs.statuses[eo.status]}
                          </Badge>
                        </div>
                      </div>
                      <span className="text-sm font-semibold tabular shrink-0">
                        {formatMoney(eo.totalCents, locale)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>
        ) : (
          <Card className="px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-[var(--muted)] inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span>{t.costs.externalAddonsTitle}</span>
              </span>
              {missingComparisonCategories.map((mc) => (
                <CostItemFormSheet
                  key={mc.id}
                  projectId={projectId}
                  offerId={offer.id}
                  defaultCategoryId={mc.id}
                  defaultExternal
                  defaultLabel={mc.name}
                  isVenueOffer
                  categories={categories}
                  ageGroups={ageGroups}
                  headcount={headcount}
                  allItems={orderedItems}
                  locale={locale}
                  t={t}
                  trigger={
                    <button
                      type="button"
                      className="pressable px-2.5 py-1 rounded-full bg-[var(--warn)]/12 border border-[var(--warn)]/30 text-[var(--foreground)] text-[11px] font-medium cursor-pointer hover:border-[var(--accent)]"
                    >
                      {tr(t.costs.quickAddMissingExternal, { category: mc.name })}
                    </button>
                  }
                />
              ))}
            </div>
            <CostItemFormSheet
              projectId={projectId}
              offerId={offer.id}
              defaultCategoryId={defaultExternalCategoryId}
              defaultExternal
              isVenueOffer
              categories={categories}
              ageGroups={ageGroups}
              headcount={headcount}
              allItems={orderedItems}
              locale={locale}
              t={t}
              trigger={
                <Button variant="secondary" size="sm">
                  <Plus className="h-4 w-4" />
                  <span>{t.costs.addExternalItem}</span>
                </Button>
              }
            />
          </Card>
        )
      ) : null}

      {/* Contact card if present */}
      {(offer.contact.name ||
        offer.contact.phone ||
        offer.contact.email ||
        offer.contact.website) && (
        <Card className="p-4 sm:p-6 space-y-3">
          <h2 className="text-base font-semibold tracking-tight">
            {t.costs.contactSection}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5 text-xs min-w-0">
            {offer.contact.name ? (
              <span className="px-3 py-1.5 rounded-full glass-inset font-medium text-[var(--foreground)] max-w-full truncate">
                {offer.contact.name}
              </span>
            ) : null}
            {offer.contact.phone ? (
              <a
                href={`tel:${offer.contact.phone}`}
                className="pressable px-3 py-1.5 rounded-full btn-secondary-glass inline-flex items-center gap-1.5 text-[var(--accent)] font-medium"
              >
                <Phone className="h-3.5 w-3.5 shrink-0" />
                <span>{offer.contact.phone}</span>
              </a>
            ) : null}
            {offer.contact.email ? (
              <a
                href={`mailto:${offer.contact.email}`}
                className="pressable px-3 py-1.5 rounded-full btn-secondary-glass inline-flex items-center gap-1.5 text-[var(--accent)] font-medium max-w-full break-all"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{offer.contact.email}</span>
              </a>
            ) : null}
            {normalizedWebsite ? (
              <a
                href={normalizedWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="pressable px-3 py-1.5 rounded-full btn-secondary-glass inline-flex items-center gap-1.5 text-[var(--accent)] font-medium max-w-full truncate"
              >
                <Globe className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {offer.contact.website.replace(/^https?:\/\/(www\.)?/i, "")}
                </span>
              </a>
            ) : null}
          </div>
        </Card>
      )}

      {/* Payments card — progressively disclosed only when offer is booked (or already has recorded payments) */}
      {offer.status === "booked" || payments.length > 0 ? (
        <Card className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight">
              {t.costs.paymentsTitle}
            </h2>
            {offer.status === "booked" ? (
              <Sheet
                open={payOpen}
                onOpenChange={(nextOpen) => {
                  if (nextOpen) setPaySessionKey((k) => k + 1);
                  setPayOpen(nextOpen);
                }}
                title={t.costs.addPayment}
                trigger={
                  <Button variant="secondary" size="sm">
                    <Plus className="h-4 w-4" />
                    <span>{t.costs.addPayment}</span>
                  </Button>
                }
              >
                <form
                  key={paySessionKey}
                  action={async (fd) => {
                    await createPaymentAction(projectId, offer.id, fd);
                    setPayOpen(false);
                  }}
                  className="space-y-4"
                >
                  <ComboSelect
                    name="label"
                    label={t.pickers.paymentTypeLabel}
                    required
                    options={Object.values(t.pickers.payments).map((l) => ({
                      value: l,
                      label: l,
                    }))}
                    newLabel={t.pickers.paymentCustom}
                    newPlaceholder={t.pickers.paymentCustomPlaceholder}
                  />
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Input
                      name="amount"
                      inputMode="decimal"
                      label={t.costs.paymentAmount}
                      required
                    />
                    <Input name="dueDate" type="date" label={t.costs.dueDate} />
                  </div>
                  <Select name="paidBy" label={t.costs.paidByLabel} defaultValue="shared">
                    <option value="shared">{t.costs.payers.shared}</option>
                    <option value="bride">{brideLabel}</option>
                    <option value="groom">{groomLabel}</option>
                  </Select>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input type="checkbox" name="paidNow" />
                    <span>{t.costs.markPaid}</span>
                  </label>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setPayOpen(false)}
                    >
                      {t.common.cancel}
                    </Button>
                    <Button type="submit">{t.common.save}</Button>
                  </div>
                </form>
              </Sheet>
            ) : null}
          </div>

          {offer.status === "booked" && payments.length > 0 && paymentDiffCents !== 0 ? (
            <div className="rounded-2xl bg-[var(--warn)]/10 border border-[var(--warn)]/30 p-3 flex items-start gap-2 text-xs text-[var(--foreground)]">
              <AlertTriangle className="h-4 w-4 text-[var(--warn)] shrink-0 mt-0.5" />
              <span className="leading-relaxed break-words">
                {tr(t.costs.paymentMismatchWarning, {
                  scheduled: formatMoney(scheduledSumCents, locale),
                  diff: formatMoney(Math.abs(paymentDiffCents), locale),
                  total: formatMoney(offerTotalCents, locale),
                })}
              </span>
            </div>
          ) : null}

          {payments.length === 0 ? (
            <p className="text-xs text-[var(--muted)]">—</p>
          ) : (
            <div className="divide-y divide-[var(--separator)]">
              {payments.map((p) => (
                <SwipeToDelete
                  key={p.id}
                  deleteLabel={t.common.delete}
                  ariaLabel={`${t.common.delete} ${p.label}`}
                  disabled={pending}
                  onDelete={() => startTransition(() => deletePaymentAction(projectId, p.id))}
                >
                  <div className="py-3 px-1 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1 basis-44">
                      <p className="text-sm font-medium break-words">{p.label}</p>
                      <p className="text-xs text-[var(--muted)]">
                        {p.paidAt
                          ? tr(t.costs.paidOn, { date: p.paidAt })
                          : p.dueDate ?? "—"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0 ml-auto">
                      {p.paidAt ? (
                        <div className="inline-flex rounded-full bg-[var(--glass-pill)] border border-[var(--glass-border)] p-0.5 text-[11px] font-medium">
                          {(["bride", "groom", "shared"] as Payer[]).map((payer) => {
                            const active = p.paidBy === payer;
                            return (
                              <button
                                key={payer}
                                type="button"
                                disabled={pending}
                                onClick={() => {
                                  if (!active) {
                                    startTransition(() =>
                                      updatePaymentPayerAction(projectId, p.id, payer),
                                    );
                                  }
                                }}
                                className={`pressable px-2 py-0.5 rounded-full cursor-pointer transition-all ${
                                  active
                                    ? "bg-[var(--surface-solid)] text-[var(--foreground)] shadow-xs font-semibold"
                                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                                }`}
                              >
                                {payerName(payer)}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                      <span className="text-sm font-semibold tabular">
                        {formatMoney(p.amountCents, locale)}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant={p.paidAt ? "secondary" : "primary"}
                        disabled={pending}
                        onClick={() =>
                          startTransition(() =>
                            togglePaymentPaidAction(projectId, p.id, !p.paidAt),
                          )
                        }
                      >
                        {p.paidAt ? t.costs.markOpen : t.costs.markPaid}
                      </Button>
                    </div>
                  </div>
                </SwipeToDelete>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
