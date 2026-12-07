import { formatMoney } from "./money";
import type { OfferTotals } from "./offer";
import type { AgeGroup, Cents, CostItem, Headcount, IsoDate, OfferStatus } from "./types";
import { buildXlsxWorkbook, type XlsxCell, type XlsxSheetSpec } from "./xlsx";

export interface ExportLinkedOffer {
  id: string;
  vendorName: string;
  categoryId: string;
  categoryName: string;
  status: OfferStatus;
  totalCents: Cents;
}

export interface ExportPaymentRow {
  label: string;
  amountCents: Cents;
  dueDate: IsoDate | null;
  paidAt: IsoDate | null;
}

export interface OfferExportInput {
  locale: "de" | "en";
  exportDate: IsoDate;
  projectName: string;
  coupleLabel: string;
  weddingDate: IsoDate | null;
  venueCity: string;
  vendorName: string;
  isVenueOffer: boolean;
  statusLabel: string;
  rating: number | null;
  capacity: number | null;
  headcountSourceLabel: string;
  ageGroups: readonly AgeGroup[];
  headcount: Headcount;
  categories: readonly { id: string; name: string }[];
  items: readonly CostItem[];
  totals: OfferTotals;
  /** Merged totals including linked external offers when exporting a Venue package. */
  packageTotals: OfferTotals;
  venueDirectCents: Cents;
  externalTotalCents: Cents;
  linkedExternalOffers: readonly ExportLinkedOffer[];
  payments: readonly ExportPaymentRow[];
  pros: readonly string[];
  cons: readonly string[];
  notes: string;
  /**
   * When false (the default), exports a pure financial cost breakdown and omits
   * non-cost metadata such as rating, offer status, capacity, pros/cons, and notes.
   */
  includeDetails?: boolean;
}

const LABELS = {
  de: {
    sheetName: "Kostenaufstellung",
    docTitleVenue: "KOSTENAUFSTELLUNG LOCATION",
    docTitleOffer: "KOSTENAUFSTELLUNG ANGEBOT",
    project: "Projekt",
    weddingDate: "Hochzeitsdatum",
    exportDate: "Stand",
    status: "Status",
    rating: "Bewertung",
    capacity: "Kapazität",
    guestBasisSection: "GÄSTEBASIS",
    guestMode: "Rechenbasis",
    totalGuests: "Gesamtgäste",
    directItemsSectionVenue: "1. POSITIONEN IM LOCATION-ANGEBOT",
    directItemsSectionOffer: "1. KOSTENPOSITIONEN",
    externalSection: "2. EXTERNE ZUSATZKOSTEN & ZUGEORDNETE ANGEBOTE",
    categorySection: "AUFSCHLÜSSELUNG NACH KOSTENART",
    paymentsSection: "ZAHLUNGSPLAN",
    notesSection: "NOTIZEN, VORTEILE & NACHTEILE",
    colItem: "Position",
    colCategory: "Kategorie",
    colType: "Berechnungsart",
    colDetails: "Berechnung / Details",
    colState: "Status",
    colAmount: "Betrag (€)",
    colShare: "Anteil",
    stateActive: "Aktiv",
    stateIncluded: "Inklusive (0 €)",
    stateOptionalOff: "Optional (aus)",
    stateExternal: "Extern",
    subtotalVenue: "Zwischensumme Location-Angebot",
    subtotalExternal: "Zwischensumme Externe Zusatzkosten",
    grandTotalVenue: "GESAMTPAKET LOCATION",
    grandTotalOffer: "GESAMTSUMME ANGEBOT",
    perGuest: "Preis pro Gast",
    personsUnit: "Pers.",
    paid: "Bezahlt",
    open: "Offen",
    due: "Fällig",
    pros: "Vorteile",
    cons: "Nachteile",
    notes: "Notizen",
    types: {
      flat: "Pauschal",
      per_person: "Pro Person",
      per_hour: "Pro Stunde",
      per_unit: "Pro Stück / Menge",
      percentage: "Aufschlag (%)",
      discount: "Rabatt / Abzug",
    },
  },
  en: {
    sheetName: "Cost Breakdown",
    docTitleVenue: "VENUE COST BREAKDOWN",
    docTitleOffer: "OFFER COST BREAKDOWN",
    project: "Project",
    weddingDate: "Wedding date",
    exportDate: "Exported",
    status: "Status",
    rating: "Rating",
    capacity: "Capacity",
    guestBasisSection: "GUEST BASIS",
    guestMode: "Pricing basis",
    totalGuests: "Total guests",
    directItemsSectionVenue: "1. VENUE QUOTE ITEMS",
    directItemsSectionOffer: "1. COST ITEMS",
    externalSection: "2. EXTERNAL ADD-ONS & ASSIGNED OFFERS",
    categorySection: "BREAKDOWN BY COST CATEGORY",
    paymentsSection: "PAYMENT SCHEDULE",
    notesSection: "NOTES, PROS & CONS",
    colItem: "Item",
    colCategory: "Category",
    colType: "Pricing type",
    colDetails: "Calculation / Details",
    colState: "Status",
    colAmount: "Amount (€)",
    colShare: "Share",
    stateActive: "Active",
    stateIncluded: "Included (€0)",
    stateOptionalOff: "Optional (off)",
    stateExternal: "External",
    subtotalVenue: "Subtotal Venue Quote",
    subtotalExternal: "Subtotal External Add-ons",
    grandTotalVenue: "TOTAL VENUE PACKAGE",
    grandTotalOffer: "OFFER TOTAL",
    perGuest: "Price per guest",
    personsUnit: "guests",
    paid: "Paid",
    open: "Open",
    due: "Due",
    pros: "Pros",
    cons: "Cons",
    notes: "Notes",
    types: {
      flat: "Flat fee",
      per_person: "Per person",
      per_hour: "Per hour",
      per_unit: "Per unit",
      percentage: "Surcharge (%)",
      discount: "Discount",
    },
  },
} as const;

/** Produces a filesystem-safe filename base (without extension). */
export function buildExportFilenameBase(vendorName: string, exportDate: string): string {
  const normalized = vendorName
    .trim()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae")
    .replace(/Ö/g, "Oe")
    .replace(/Ü/g, "Ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `Kostenaufstellung-${normalized || "Angebot"}-${exportDate}`;
}

function describeItemDetails(
  item: CostItem,
  ageGroups: readonly AgeGroup[],
  headcount: Headcount,
  locale: "de" | "en",
): string {
  const L = LABELS[locale];
  const totalGuests = Object.values(headcount).reduce((a, b) => a + b, 0);
  if (item.type !== "discount" && item.amountCents === 0 && item.percent === 0) {
    return L.stateIncluded;
  }
  switch (item.type) {
    case "flat":
      return L.types.flat;
    case "per_person": {
      if (item.groupPrices) {
        const paying = ageGroups.filter(
          (ag) => (item.groupPrices?.[ag.id] ?? item.amountCents) > 0,
        );
        const free = ageGroups.filter(
          (ag) => (item.groupPrices?.[ag.id] ?? item.amountCents) === 0,
        );
        const payingPart = paying
          .map(
            (ag) =>
              `${ag.name}: ${headcount[ag.id] ?? 0} × ${formatMoney(
                item.groupPrices?.[ag.id] ?? item.amountCents,
                locale,
              )}`,
          )
          .join(" · ");
        if (free.length > 0 && payingPart) {
          return `${payingPart} (${free.map((f) => f.name).join(", ")}: 0 €)`;
        }
        return payingPart || L.stateIncluded;
      }
      return `${totalGuests} ${L.personsUnit} × ${formatMoney(item.amountCents, locale)}`;
    }
    case "per_hour":
      return `${item.quantity} h × ${formatMoney(item.amountCents, locale)}/h`;
    case "per_unit":
      return `${item.quantity} × ${formatMoney(item.amountCents, locale)}`;
    case "percentage":
      return `+${item.percent}%`;
    case "discount":
      return item.percent > 0 ? `-${item.percent}%` : L.types.discount;
  }
}

function padLine(left: string, right: string, width = 72): string {
  const cleanLeft = left.replace(/\u00a0/g, " ");
  const cleanRight = right.replace(/\u00a0/g, " ");
  const gap = width - cleanLeft.length - cleanRight.length;
  if (gap >= 2) {
    return `${cleanLeft}${" ".repeat(gap)}${cleanRight}`;
  }
  return `${cleanLeft}\n${" ".repeat(Math.max(0, width - cleanRight.length))}${cleanRight}`;
}

/** Generates a clean, aligned plain-text (.txt) cost breakdown. */
export function exportOfferToTxt(input: OfferExportInput): string {
  const { locale } = input;
  const L = LABELS[locale];
  const catName = new Map(input.categories.map((c) => [c.id, c.name]));
  const resById = new Map(input.totals.items.map((r) => [r.itemId, r]));
  const totalGuests = input.packageTotals.headcount;

  const lines: string[] = [];
  const ruleEq = "=".repeat(72);
  const ruleDash = "-".repeat(72);

  const projectDisplay = input.coupleLabel
    ? `${input.coupleLabel} (${input.projectName})`
    : input.projectName;
  const dateCity = [input.weddingDate, input.venueCity].filter(Boolean).join(" · ");

  lines.push(ruleEq);
  lines.push(
    `${input.isVenueOffer ? L.docTitleVenue : L.docTitleOffer}: ${input.vendorName.toUpperCase()}`,
  );
  lines.push(`${L.project}: ${projectDisplay}`);
  if (dateCity) lines.push(`${L.weddingDate}: ${dateCity} | ${L.exportDate}: ${input.exportDate}`);
  else lines.push(`${L.exportDate}: ${input.exportDate}`);

  if (input.includeDetails) {
    const metaParts = [
      `${L.status}: ${input.statusLabel}`,
      input.rating ? `${L.rating}: ${input.rating}/5` : null,
      input.capacity ? `${L.capacity}: max. ${input.capacity}` : null,
    ].filter(Boolean);
    lines.push(metaParts.join(" · "));
  }

  const ageBreakdown = input.ageGroups
    .map((ag) => `${input.headcount[ag.id] ?? 0} ${ag.name}`)
    .join(" · ");
  lines.push(
    `${L.guestMode}: ${totalGuests} ${L.personsUnit} — ${input.headcountSourceLabel}`,
  );
  if (ageBreakdown) lines.push(`  (${ageBreakdown})`);
  lines.push(ruleEq);
  lines.push("");

  const directItems = input.isVenueOffer
    ? input.items.filter((i) => !i.isExternal)
    : [...input.items];
  const inlineExtItems = input.isVenueOffer
    ? input.items.filter((i) => Boolean(i.isExternal))
    : [];

  lines.push(input.isVenueOffer ? L.directItemsSectionVenue : L.directItemsSectionOffer);
  lines.push(ruleDash);

  for (const it of directItems) {
    const r = resById.get(it.id);
    const counted = r?.counted ?? true;
    const cents = counted ? (r?.amountCents ?? 0) : 0;
    const cat = catName.get(it.categoryId) ?? "";
    const tag = !counted ? ` [${L.stateOptionalOff}]` : cat ? ` [${cat}]` : "";
    const rightStr = !counted
      ? `(${formatMoney(r?.amountCents ?? 0, locale)})`
      : it.type !== "discount" && cents === 0
        ? L.stateIncluded
        : formatMoney(cents, locale);
    lines.push(padLine(`• ${it.label}${tag}`, rightStr));
    const detail = describeItemDetails(it, input.ageGroups, input.headcount, locale);
    if (detail && !(it.type !== "discount" && cents === 0 && counted)) {
      lines.push(`    ${detail.replace(/\u00a0/g, " ")}`);
    }
  }

  const hasExternals =
    input.isVenueOffer &&
    (inlineExtItems.length > 0 || input.linkedExternalOffers.length > 0);

  if (hasExternals) {
    lines.push(ruleDash);
    lines.push(padLine(L.subtotalVenue, formatMoney(input.venueDirectCents, locale)));
    lines.push("");
    lines.push(L.externalSection);
    lines.push(ruleDash);

    for (const it of inlineExtItems) {
      const r = resById.get(it.id);
      const counted = r?.counted ?? true;
      const cents = counted ? (r?.amountCents ?? 0) : 0;
      const cat = catName.get(it.categoryId) ?? "";
      const origin = it.vendorOrigin ? ` · ${it.vendorOrigin}` : "";
      const tag = !counted
        ? ` [${L.stateOptionalOff}]`
        : ` [${cat}${origin}]`;
      const rightStr = !counted
        ? `(${formatMoney(r?.amountCents ?? 0, locale)})`
        : formatMoney(cents, locale);
      lines.push(padLine(`• ${it.label}${tag}`, rightStr));
      const detail = describeItemDetails(it, input.ageGroups, input.headcount, locale);
      lines.push(`    ${detail.replace(/\u00a0/g, " ")}`);
    }

    for (const lo of input.linkedExternalOffers) {
      lines.push(
        padLine(
          `• ${lo.vendorName} [${lo.categoryName}]`,
          formatMoney(lo.totalCents, locale),
        ),
      );
    }

    lines.push(ruleDash);
    lines.push(padLine(L.subtotalExternal, formatMoney(input.externalTotalCents, locale)));
  }

  lines.push("");
  lines.push(ruleEq);
  lines.push(
    padLine(
      input.isVenueOffer ? L.grandTotalVenue : L.grandTotalOffer,
      formatMoney(input.packageTotals.totalCents, locale),
    ),
  );
  if (input.packageTotals.perGuestCents !== null) {
    lines.push(
      padLine(
        `${L.perGuest} (${totalGuests} ${L.personsUnit})`,
        formatMoney(input.packageTotals.perGuestCents, locale),
      ),
    );
  }
  lines.push(ruleEq);

  // Category breakdown
  const catEntries = Object.entries(input.packageTotals.byCategory)
    .filter(([, cents]) => cents !== 0)
    .sort((a, b) => b[1] - a[1]);

  if (catEntries.length > 0) {
    lines.push("");
    lines.push(L.categorySection);
    lines.push(ruleDash);
    const grand = input.packageTotals.totalCents;
    for (const [cid, cents] of catEntries) {
      const pct =
        grand > 0 ? ` (${((cents / grand) * 100).toFixed(1).replace(".", locale === "de" ? "," : ".")} %)` : "";
      lines.push(
        padLine(
          `• ${catName.get(cid) ?? cid}`,
          `${formatMoney(cents, locale)}${pct}`,
        ),
      );
    }
  }

  if (input.payments.length > 0) {
    lines.push("");
    lines.push(L.paymentsSection);
    lines.push(ruleDash);
    for (const p of input.payments) {
      const st = p.paidAt
        ? `${L.paid}: ${p.paidAt}`
        : p.dueDate
          ? `${L.open} (${L.due}: ${p.dueDate})`
          : L.open;
      lines.push(padLine(`• ${p.label} [${st}]`, formatMoney(p.amountCents, locale)));
    }
  }

  if (
    input.includeDetails &&
    (input.pros.length > 0 || input.cons.length > 0 || input.notes.trim())
  ) {
    lines.push("");
    lines.push(L.notesSection);
    lines.push(ruleDash);
    for (const pr of input.pros) lines.push(`+ ${pr}`);
    for (const cn of input.cons) lines.push(`- ${cn}`);
    if (input.notes.trim()) {
      if (input.pros.length > 0 || input.cons.length > 0) lines.push("");
      lines.push(input.notes.trim());
    }
  }

  return lines.join("\n") + "\n";
}

/** Generates a formatted, formula-enabled .xlsx workbook for a Location or Vendor Offer. */
export function exportOfferToXlsx(input: OfferExportInput): Uint8Array {
  const { locale } = input;
  const L = LABELS[locale];
  const catName = new Map(input.categories.map((c) => [c.id, c.name]));
  const resById = new Map(input.totals.items.map((r) => [r.itemId, r]));

  const rows: XlsxSheetSpec["rows"] = [];
  const pushRow = (cells: XlsxCell[], height?: number): number => {
    rows.push({ cells, height });
    return rows.length; // 1-based Excel row number
  };

  const s = (value: string, style: NonNullable<XlsxCell>["style"] = "text"): XlsxCell => ({
    kind: "string",
    value,
    style,
  });
  const n = (value: number, style: NonNullable<XlsxCell>["style"] = "euro"): XlsxCell => ({
    kind: "number",
    value,
    style,
  });
  const f = (
    formula: string,
    cachedValue: number,
    style: NonNullable<XlsxCell>["style"] = "subtotalEuro",
  ): XlsxCell => ({
    kind: "formula",
    formula,
    cachedValue,
    style,
  });

  // Title & Metadata Header
  pushRow(
    [
      s(
        `${input.isVenueOffer ? L.docTitleVenue : L.docTitleOffer} — ${input.vendorName}`,
        "title",
      ),
    ],
    24,
  );
  const projectDisplay = input.coupleLabel
    ? `${input.coupleLabel} (${input.projectName})`
    : input.projectName;
  pushRow([
    s(
      `${L.project}: ${projectDisplay}${
        input.weddingDate ? ` · ${L.weddingDate}: ${input.weddingDate}` : ""
      } · ${L.exportDate}: ${input.exportDate}`,
      "subtitle",
    ),
  ]);
  if (input.includeDetails) {
    pushRow([
      s(
        [
          `${L.status}: ${input.statusLabel}`,
          input.rating ? `${L.rating}: ${input.rating}/5` : null,
          input.capacity ? `${L.capacity}: max. ${input.capacity}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
        "subtitle",
      ),
    ]);
  }
  pushRow([]);

  // Guest Basis Table (with live SUM formula!)
  pushRow(
    [
      s(L.guestBasisSection, "sectionHeader"),
      s(input.headcountSourceLabel, "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
    ],
    20,
  );

  const firstAgeRow = rows.length + 1;
  for (const ag of input.ageGroups) {
    pushRow([s(ag.name, "text"), n(input.headcount[ag.id] ?? 0, "integer")]);
  }
  const lastAgeRow = rows.length;
  const totalGuestsEurosCount = input.packageTotals.headcount;
  const totalGuestsRow = pushRow([
    s(L.totalGuests, "subtotalLabel"),
    input.ageGroups.length > 0
      ? f(`SUM(B${firstAgeRow}:B${lastAgeRow})`, totalGuestsEurosCount, "integer")
      : n(totalGuestsEurosCount, "integer"),
  ]);

  pushRow([]);

  // 1. Direct Cost Items Table
  pushRow(
    [
      s(
        input.isVenueOffer ? L.directItemsSectionVenue : L.directItemsSectionOffer,
        "sectionHeader",
      ),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
      s("", "sectionHeader"),
    ],
    20,
  );
  pushRow(
    [
      s(L.colItem, "tableHeader"),
      s(L.colCategory, "tableHeader"),
      s(L.colType, "tableHeader"),
      s(L.colDetails, "tableHeader"),
      s(L.colState, "tableHeader"),
      s(L.colAmount, "tableHeaderRight"),
    ],
    22,
  );

  const directItems = input.isVenueOffer
    ? input.items.filter((i) => !i.isExternal)
    : [...input.items];
  const inlineExtItems = input.isVenueOffer
    ? input.items.filter((i) => Boolean(i.isExternal))
    : [];

  const directStartRow = rows.length + 1;
  for (const it of directItems) {
    const r = resById.get(it.id);
    const counted = r?.counted ?? true;
    const euros = counted ? (r?.amountCents ?? 0) / 100 : 0;
    const detail = describeItemDetails(
      it,
      input.ageGroups,
      input.headcount,
      locale,
    ).replace(/\u00a0/g, " ");
    const stateStr = !counted
      ? L.stateOptionalOff
      : it.type !== "discount" && euros === 0
        ? L.stateIncluded
        : L.stateActive;
    const textStyle = counted ? "text" : "muted";
    const moneyStyle = counted ? "euro" : "mutedEuro";

    pushRow([
      s(it.label, textStyle),
      s(catName.get(it.categoryId) ?? "", textStyle),
      s(L.types[it.type], textStyle),
      s(detail, textStyle),
      s(stateStr, textStyle),
      n(euros, moneyStyle),
    ]);
  }
  const directEndRow = rows.length;

  const directSubtotalEuros = input.venueDirectCents / 100;
  const directSubtotalRow = pushRow(
    [
      s(L.subtotalVenue, "subtotalLabel"),
      s("", "subtotalLabel"),
      s("", "subtotalLabel"),
      s("", "subtotalLabel"),
      s("", "subtotalLabel"),
      directEndRow >= directStartRow
        ? f(`SUM(F${directStartRow}:F${directEndRow})`, directSubtotalEuros, "subtotalEuro")
        : n(0, "subtotalEuro"),
    ],
    21,
  );

  // 2. External Add-ons & Linked Category Offers (when applicable)
  let extSubtotalRow: number | null = null;
  const hasExternals =
    input.isVenueOffer &&
    (inlineExtItems.length > 0 || input.linkedExternalOffers.length > 0);

  if (hasExternals) {
    pushRow([]);
    pushRow(
      [
        s(L.externalSection, "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
      ],
      20,
    );
    pushRow(
      [
        s(L.colItem, "tableHeader"),
        s(L.colCategory, "tableHeader"),
        s(L.colType, "tableHeader"),
        s(L.colDetails, "tableHeader"),
        s(L.colState, "tableHeader"),
        s(L.colAmount, "tableHeaderRight"),
      ],
      22,
    );

    const extStartRow = rows.length + 1;
    for (const it of inlineExtItems) {
      const r = resById.get(it.id);
      const counted = r?.counted ?? true;
      const euros = counted ? (r?.amountCents ?? 0) / 100 : 0;
      const detail = [
        it.vendorOrigin ? `${L.stateExternal}: ${it.vendorOrigin}` : null,
        describeItemDetails(it, input.ageGroups, input.headcount, locale).replace(
          /\u00a0/g,
          " ",
        ),
      ]
        .filter(Boolean)
        .join(" · ");
      const textStyle = counted ? "text" : "muted";
      const moneyStyle = counted ? "euro" : "mutedEuro";

      pushRow([
        s(it.label, textStyle),
        s(catName.get(it.categoryId) ?? "", textStyle),
        s(L.types[it.type], textStyle),
        s(detail, textStyle),
        s(counted ? L.stateExternal : L.stateOptionalOff, textStyle),
        n(euros, moneyStyle),
      ]);
    }

    for (const lo of input.linkedExternalOffers) {
      pushRow([
        s(lo.vendorName, "text"),
        s(lo.categoryName, "text"),
        s(L.stateExternal, "text"),
        s(lo.vendorName, "text"),
        s(L.stateExternal, "text"),
        n(lo.totalCents / 100, "euro"),
      ]);
    }
    const extEndRow = rows.length;
    const extSubtotalEuros = input.externalTotalCents / 100;

    extSubtotalRow = pushRow(
      [
        s(L.subtotalExternal, "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        f(`SUM(F${extStartRow}:F${extEndRow})`, extSubtotalEuros, "subtotalEuro"),
      ],
      21,
    );
  }

  pushRow([]);

  // Grand Total & Per-Guest Summary
  const grandEuros = input.packageTotals.totalCents / 100;
  const grandFormula = extSubtotalRow
    ? `F${directSubtotalRow}+F${extSubtotalRow}`
    : `F${directSubtotalRow}`;
  const grandTotalRow = pushRow(
    [
      s(input.isVenueOffer ? L.grandTotalVenue : L.grandTotalOffer, "grandTotalLabel"),
      s("", "grandTotalLabel"),
      s("", "grandTotalLabel"),
      s("", "grandTotalLabel"),
      s("", "grandTotalLabel"),
      f(grandFormula, grandEuros, "grandTotalEuro"),
    ],
    25,
  );

  if (input.packageTotals.perGuestCents !== null) {
    const perGuestEuros = input.packageTotals.perGuestCents / 100;
    pushRow(
      [
        s(L.perGuest, "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        s("", "subtotalLabel"),
        f(
          `IF(B${totalGuestsRow}>0,F${grandTotalRow}/B${totalGuestsRow},0)`,
          perGuestEuros,
          "subtotalEuro",
        ),
      ],
      20,
    );
  }

  // Category Breakdown Section
  const catEntries = Object.entries(input.packageTotals.byCategory)
    .filter(([, cents]) => cents !== 0)
    .sort((a, b) => b[1] - a[1]);

  if (catEntries.length > 0) {
    pushRow([]);
    pushRow(
      [
        s(L.categorySection, "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
      ],
      20,
    );
    pushRow(
      [
        s(L.colCategory, "tableHeader"),
        s(L.colAmount, "tableHeaderRight"),
        s(L.colShare, "tableHeaderRight"),
      ],
      21,
    );
    for (const [cid, cents] of catEntries) {
      const catEuros = cents / 100;
      const share = grandEuros > 0 ? catEuros / grandEuros : 0;
      const rNum = rows.length + 1;
      pushRow([
        s(catName.get(cid) ?? cid, "text"),
        n(catEuros, "euro"),
        f(`IF(F${grandTotalRow}>0,B${rNum}/F${grandTotalRow},0)`, share, "percent"),
      ]);
    }
  }

  // Payment Schedule Section
  if (input.payments.length > 0) {
    pushRow([]);
    pushRow(
      [
        s(L.paymentsSection, "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
        s("", "sectionHeader"),
      ],
      20,
    );
    pushRow(
      [
        s(L.colItem, "tableHeader"),
        s(L.due, "tableHeader"),
        s(L.colState, "tableHeader"),
        s(L.colAmount, "tableHeaderRight"),
      ],
      21,
    );
    for (const p of input.payments) {
      pushRow([
        s(p.label, "text"),
        s(p.dueDate ?? "—", "text"),
        s(p.paidAt ? `${L.paid} (${p.paidAt})` : L.open, "text"),
        n(p.amountCents / 100, "euro"),
      ]);
    }
  }

  // Pros / Cons / Notes Section (only when extra details are explicitly opted in)
  if (
    input.includeDetails &&
    (input.pros.length > 0 || input.cons.length > 0 || input.notes.trim())
  ) {
    pushRow([]);
    pushRow([s(L.notesSection, "sectionHeader"), s("", "sectionHeader")], 20);
    if (input.pros.length > 0) {
      pushRow([s(L.pros, "subtotalLabel"), s(input.pros.join(" · "), "text")]);
    }
    if (input.cons.length > 0) {
      pushRow([s(L.cons, "subtotalLabel"), s(input.cons.join(" · "), "text")]);
    }
    if (input.notes.trim()) {
      pushRow([s(L.notes, "subtotalLabel"), s(input.notes.trim(), "text")]);
    }
  }

  return buildXlsxWorkbook({
    name: L.sheetName,
    columnWidths: [38, 22, 18, 38, 16, 18],
    rows,
  });
}
