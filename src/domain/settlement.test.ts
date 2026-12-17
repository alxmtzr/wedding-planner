import { describe, expect, it } from "vitest";
import { computeSettlement } from "./settlement";

describe("computeSettlement", () => {
  it("reports balanced when no payments or only shared/equal payments exist", () => {
    expect(computeSettlement([])).toEqual({
      bridePaidCents: 0,
      groomPaidCents: 0,
      sharedPaidCents: 0,
      totalPaidCents: 0,
      debtor: null,
      creditor: null,
      settlementCents: 0,
    });

    expect(
      computeSettlement([
        { amountCents: 300_000, paidBy: "shared", paidAt: "2026-12-01" },
        { amountCents: 50_000, paidBy: "bride", paidAt: "2026-12-02" },
        { amountCents: 50_000, paidBy: "groom", paidAt: "2026-12-03" },
        { amountCents: 99_900, paidBy: "bride", paidAt: null },
      ]),
    ).toMatchObject({
      bridePaidCents: 50_000,
      groomPaidCents: 50_000,
      sharedPaidCents: 300_000,
      totalPaidCents: 400_000,
      debtor: null,
      creditor: null,
      settlementCents: 0,
    });
  });

  it("computes exact 50/50 transfer from debtor to creditor ignoring shared payments", () => {
    const res = computeSettlement([
      { amountCents: 100_000, paidBy: "bride", paidAt: "2026-12-01" },
      { amountCents: 40_000, paidBy: "groom", paidAt: "2026-12-02" },
      { amountCents: 300_000, paidBy: "shared", paidAt: "2026-12-03" },
    ]);
    expect(res).toEqual({
      bridePaidCents: 100_000,
      groomPaidCents: 40_000,
      sharedPaidCents: 300_000,
      totalPaidCents: 440_000,
      debtor: "groom",
      creditor: "bride",
      settlementCents: 30_000,
    });
  });

  it("detects when bride owes groom", () => {
    const res = computeSettlement([
      { amountCents: 20_000, paidBy: "bride", paidAt: "2026-12-01" },
      { amountCents: 80_000, paidBy: "groom", paidAt: "2026-12-02" },
    ]);
    expect(res.debtor).toBe("bride");
    expect(res.creditor).toBe("groom");
    expect(res.settlementCents).toBe(30_000);
  });
});
