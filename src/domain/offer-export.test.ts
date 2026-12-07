import { describe, expect, it } from "vitest";
import { computeOffer } from "./offer";
import {
  buildExportFilenameBase,
  exportOfferToTxt,
  exportOfferToXlsx,
  type OfferExportInput,
} from "./offer-export";
import type { AgeGroup, CostItem } from "./types";
import { buildVenuePackage } from "./venue-package";
import { colLetters } from "./xlsx";

describe("Location & Offer cost breakdown exporter (.xlsx and .txt)", () => {
  const ageGroups: AgeGroup[] = [
    { id: "baby", name: "Baby", sortOrder: 0, plannedCount: 0 },
    { id: "child", name: "Kind", sortOrder: 1, plannedCount: 0 },
    { id: "adult", name: "Erwachsener", sortOrder: 2, plannedCount: 0 },
  ];
  const headcount = { baby: 2, child: 20, adult: 97 };
  const categories = [
    { id: "loc", name: "Location" },
    { id: "food", name: "Catering & Essen" },
    { id: "drinks", name: "Getränke" },
    { id: "decor", name: "Floristik & Deko" },
  ];

  const items: CostItem[] = [
    {
      id: "rent",
      categoryId: "loc",
      label: "Grundmiete",
      type: "flat",
      amountCents: 95_000,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: null,
      isOptional: false,
      isEnabled: true,
    },
    {
      id: "clean",
      categoryId: "loc",
      label: "Endreinigung",
      type: "flat",
      amountCents: 0,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: null,
      isOptional: false,
      isEnabled: true,
    },
    {
      id: "buffet",
      categoryId: "food",
      label: "Buffet-Pauschale",
      type: "per_person",
      amountCents: 5_500,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: { baby: 0, child: 1_950, adult: 5_500 },
      isOptional: false,
      isEnabled: true,
    },
    {
      id: "sekt",
      categoryId: "drinks",
      label: "Sektempfang",
      type: "per_person",
      amountCents: 850,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: { baby: 0, child: 0, adult: 850 },
      isOptional: false,
      isEnabled: true,
    },
    {
      id: "opt-off",
      categoryId: "loc",
      label: "Feuerwerk",
      type: "flat",
      amountCents: 60_000,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: null,
      isOptional: true,
      isEnabled: false,
    },
    {
      id: "ext-decor",
      categoryId: "decor",
      label: "Deko & Traubogen extern",
      type: "flat",
      amountCents: 85_000,
      quantity: 1,
      percent: 0,
      percentBaseCategoryIds: [],
      groupPrices: null,
      isOptional: false,
      isEnabled: true,
      isExternal: true,
      vendorOrigin: "Deko-Verleih",
    },
  ];

  const totals = computeOffer(items, headcount, 130);
  const pkg = buildVenuePackage("v1", items, totals, [
    {
      id: "ext-offer-1",
      categoryId: "drinks",
      vendorName: "Mobile Cocktailbar",
      status: "quoted",
      isSelected: true,
      totals: computeOffer(
        [
          {
            id: "cocktails",
            categoryId: "drinks",
            label: "100 Cocktails",
            type: "flat",
            amountCents: 75_000,
            quantity: 1,
            percent: 0,
            percentBaseCategoryIds: [],
            groupPrices: null,
            isOptional: false,
            isEnabled: true,
          },
        ],
        headcount,
      ),
    },
  ]);

  const sampleInput: OfferExportInput = {
    locale: "de",
    exportDate: "2026-12-06",
    projectName: "Unsere Hochzeit 2027",
    coupleLabel: "Sam & Robin",
    weddingDate: "2027-07-17",
    venueCity: "Bodensee",
    vendorName: "Schloss Müller & Söhne",
    isVenueOffer: true,
    statusLabel: "Besichtigt",
    rating: 5,
    capacity: 130,
    headcountSourceLabel: "Gästeliste (Zugesagt + Offen)",
    ageGroups,
    headcount,
    categories,
    items,
    totals,
    packageTotals: pkg.mergedTotals,
    venueDirectCents: pkg.venueDirectCents,
    externalTotalCents: pkg.externalTotalCents,
    linkedExternalOffers: [
      {
        id: "ext-offer-1",
        vendorName: "Mobile Cocktailbar",
        categoryId: "drinks",
        categoryName: "Getränke",
        status: "quoted",
        totalCents: 75_000,
      },
    ],
    payments: [
      { label: "Anzahlung", amountCents: 200_000, dueDate: "2027-02-01", paidAt: "2027-01-20" },
      { label: "Restzahlung", amountCents: 709_950, dueDate: "2027-07-01", paidAt: null },
    ],
    pros: ["Seeblick", "Große Terrasse"],
    cons: ["Sperrstunde 03:00 Uhr"],
    notes: "Freie Trauung auf der Wiese möglich.",
  };

  it("converts Excel column indices and German filenames cleanly", () => {
    expect(colLetters(0)).toBe("A");
    expect(colLetters(5)).toBe("F");
    expect(colLetters(25)).toBe("Z");
    expect(colLetters(26)).toBe("AA");

    expect(buildExportFilenameBase("Schloss Müller & Söhne!", "2026-12-06")).toBe(
      "Kostenaufstellung-Schloss-Mueller-Soehne-2026-12-06",
    );
  });

  it("excludes non-cost metadata (rating, status, pros/cons, notes) by default and includes them only when opted in", () => {
    const txtClean = exportOfferToTxt(sampleInput);
    expect(txtClean).toContain("KOSTENAUFSTELLUNG LOCATION: SCHLOSS MÜLLER & SÖHNE");
    expect(txtClean).toContain("119 Pers. — Gästeliste (Zugesagt + Offen)");
    expect(txtClean).toContain("Buffet-Pauschale [Catering & Essen]");
    expect(txtClean).toContain("5.725,00 €");
    expect(txtClean).toContain("Sektempfang [Getränke]");
    expect(txtClean).toContain("824,50 €");
    expect(txtClean).toContain("Feuerwerk [Optional (aus)]");
    expect(txtClean).toContain("Zwischensumme Location-Angebot");
    expect(txtClean).toContain("7.499,50 €");
    expect(txtClean).toContain("2. EXTERNE ZUSATZKOSTEN & ZUGEORDNETE ANGEBOTE");
    expect(txtClean).toContain("Deko & Traubogen extern [Floristik & Deko · Deko-Verleih]");
    expect(txtClean).toContain("Mobile Cocktailbar [Getränke]");
    expect(txtClean).toContain("Zwischensumme Externe Zusatzkosten");
    expect(txtClean).toContain("1.600,00 €");
    expect(txtClean).toContain("GESAMTPAKET LOCATION");
    expect(txtClean).toContain("9.099,50 €");
    expect(txtClean).toContain("AUFSCHLÜSSELUNG NACH KOSTENART");
    expect(txtClean).toContain("ZAHLUNGSPLAN");

    // Non-cost details MUST be excluded by default!
    expect(txtClean).not.toContain("Bewertung");
    expect(txtClean).not.toContain("5/5");
    expect(txtClean).not.toContain("Besichtigt");
    expect(txtClean).not.toContain("Seeblick");
    expect(txtClean).not.toContain("Sperrstunde");
    expect(txtClean).not.toContain("Freie Trauung");

    // When includeDetails: true is opted in, pros/cons, rating, status, and notes are included
    const txtDetailed = exportOfferToTxt({ ...sampleInput, includeDetails: true });
    expect(txtDetailed).toContain("Status: Besichtigt · Bewertung: 5/5 · Kapazität: max. 130");
    expect(txtDetailed).toContain("+ Seeblick");
    expect(txtDetailed).toContain("- Sperrstunde 03:00 Uhr");
    expect(txtDetailed).toContain("Freie Trauung auf der Wiese möglich.");

    const txtEn = exportOfferToTxt({ ...sampleInput, locale: "en" });
    expect(txtEn).toContain("VENUE COST BREAKDOWN: SCHLOSS MÜLLER & SÖHNE");
    expect(txtEn).toContain("TOTAL VENUE PACKAGE");
    expect(txtEn).not.toContain("Rating");
  });

  it("builds a valid OpenXML .xlsx archive with clean default vs optional details and dynamic formula row refs", () => {
    const xlsxClean = exportOfferToXlsx(sampleInput);
    // Standard PKZIP magic header ("PK\x03\x04")
    expect(xlsxClean[0]).toBe(0x50);
    expect(xlsxClean[1]).toBe(0x4b);
    expect(xlsxClean[2]).toBe(0x03);
    expect(xlsxClean[3]).toBe(0x04);

    // End of Central Directory record at tail ("PK\x05\x06")
    const eocdOffset = xlsxClean.length - 22;
    expect(xlsxClean[eocdOffset]).toBe(0x50);
    expect(xlsxClean[eocdOffset + 1]).toBe(0x4b);
    expect(xlsxClean[eocdOffset + 2]).toBe(0x05);
    expect(xlsxClean[eocdOffset + 3]).toBe(0x06);

    const decodedClean = new TextDecoder().decode(xlsxClean);
    expect(decodedClean).toContain("[Content_Types].xml");
    expect(decodedClean).toContain("xl/workbook.xml");
    expect(decodedClean).toContain("xl/styles.xml");
    expect(decodedClean).toContain("xl/worksheets/sheet1.xml");
    expect(decodedClean).toContain("Schloss Müller &amp; Söhne");
    expect(decodedClean).toContain("<f>SUM(B5:B7)</f><v>119</v>");
    expect(decodedClean).toContain("<v>5725</v>");
    expect(decodedClean).toContain("<v>9099.5</v>");
    expect(decodedClean).not.toContain("Bewertung");
    expect(decodedClean).not.toContain("Seeblick");

    const decodedDetailed = new TextDecoder().decode(
      exportOfferToXlsx({ ...sampleInput, includeDetails: true }),
    );
    expect(decodedDetailed).toContain("<f>SUM(B6:B8)</f><v>119</v>");
    expect(decodedDetailed).toContain("Bewertung: 5/5");
    expect(decodedDetailed).toContain("Seeblick");
  });
});
