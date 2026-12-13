import { describe, expect, it } from "vitest";
import { budgetState, computeBudget, isActiveOffer, type BudgetOffer } from "./budget";

function offer(partial: Partial<BudgetOffer> & Pick<BudgetOffer, "id">): BudgetOffer {
  return { categoryId: "location", status: "quoted", isSelected: false, byCategory: {}, ...partial };
}

describe("budgetState", () => {
  it("classifies against the budget", () => {
    expect(budgetState(100, null)).toBe("none");
    expect(budgetState(100, 0)).toBe("none");
    expect(budgetState(899, 1000)).toBe("ok");
    expect(budgetState(900, 1000)).toBe("warning");
    expect(budgetState(1000, 1000)).toBe("warning");
    expect(budgetState(1001, 1000)).toBe("over");
  });
});

describe("isActiveOffer", () => {
  it("treats selected or booked offers as active, never rejected ones", () => {
    expect(isActiveOffer({ status: "quoted", isSelected: true })).toBe(true);
    expect(isActiveOffer({ status: "booked", isSelected: false })).toBe(true);
    expect(isActiveOffer({ status: "quoted", isSelected: false })).toBe(false);
    expect(isActiveOffer({ status: "rejected", isSelected: true })).toBe(false);
  });
});

describe("computeBudget", () => {
  const categories = [
    { id: "location", budgetCents: 500000 },
    { id: "catering", budgetCents: 800000 },
    { id: "music", budgetCents: null },
  ];

  it("aggregates planned, booked, paid and open amounts by item category", () => {
    const offers = [
      offer({ id: "castle", status: "booked", byCategory: { location: 300000, catering: 750000 } }),
      offer({ id: "farm", byCategory: { location: 450000 } }),
      offer({ id: "dj", categoryId: "music", isSelected: true, byCategory: { music: 120000 } }),
    ];
    const payments = [
      { offerId: "castle", amountCents: 100000, paidAt: "2026-01-01" },
      { offerId: "castle", amountCents: 950000, paidAt: null },
      { offerId: "missing", amountCents: 5, paidAt: "2026-01-01" },
    ];
    const s = computeBudget(2000000, categories, offers, payments);
    expect(s.plannedCents).toBe(1170000);
    expect(s.bookedCents).toBe(1050000);
    expect(s.paidCents).toBe(100000);
    expect(s.openCents).toBe(950000);
    expect(s.remainingCents).toBe(830000);
    expect(s.state).toBe("ok");
    expect(s.categories).toEqual([
      { categoryId: "location", plannedCents: 300000, bookedCents: 300000, paidCents: 100000, budgetCents: 500000, state: "ok" },
      { categoryId: "catering", plannedCents: 750000, bookedCents: 750000, paidCents: 0, budgetCents: 800000, state: "warning" },
      { categoryId: "music", plannedCents: 120000, bookedCents: 0, paidCents: 0, budgetCents: null, state: "none" },
    ]);
    expect(s.overlaps).toEqual([]);
  });

  it("reports overlaps when a category is covered by several active offers, ignoring 0 € perks", () => {
    const offers = [
      offer({ id: "castle", isSelected: true, byCategory: { location: 1, catering: 2, music: 0 } }),
      offer({ id: "chef", categoryId: "catering", isSelected: true, byCategory: { catering: 3 } }),
      offer({ id: "dj", categoryId: "music", isSelected: true, byCategory: { music: 120000 } }),
    ];
    const s = computeBudget(null, categories, offers, []);
    expect(s.overlaps).toEqual([{ categoryId: "catering", offerIds: ["castle", "chef"] }]);
    expect(s.remainingCents).toBeNull();
    expect(s.state).toBe("none");
  });

  it("adds rows for item categories without a budget entry", () => {
    const offers = [offer({ id: "x", isSelected: true, byCategory: { unknown: 10 } })];
    const s = computeBudget(5, categories, offers, []);
    expect(s.categories.at(-1)).toMatchObject({ categoryId: "unknown", plannedCents: 10, budgetCents: null });
    expect(s.state).toBe("over");
  });

  it("never reports negative open amounts", () => {
    const offers = [offer({ id: "a", status: "booked", byCategory: { location: 100 } })];
    const s = computeBudget(null, categories, offers, [{ offerId: "a", amountCents: 500, paidAt: "2026-01-01" }]);
    expect(s.openCents).toBe(0);
  });

  it("subtracts flat financial contributions (gifts & support) from gross planned costs without altering gross budget limit", () => {
    const offers = [
      offer({ id: "castle", status: "booked", byCategory: { location: 1_200_000 } }),
    ];
    const contributions = [
      { amountCents: 300_000, receivedAt: "2026-12-01" },
      { amountCents: 150_000, receivedAt: null },
    ];
    const s = computeBudget(1_300_000, categories, offers, [], contributions);
    expect(s.plannedCents).toBe(1_200_000);
    expect(s.contributionsCents).toBe(450_000);
    expect(s.contributionsReceivedCents).toBe(300_000);
    expect(s.netPlannedCents).toBe(750_000);
    // Wedding budget limit (13.000 €) still compares against gross wedding costs (12.000 €)
    expect(s.remainingCents).toBe(100_000);
    expect(s.state).toBe("warning");
  });
});
