import { roundCents } from "./money";
import type { Cents, IsoDate, Payer } from "./types";

export interface SettlementPayment {
  amountCents: Cents;
  paidBy: Payer;
  paidAt: IsoDate | null;
}

export interface SettlementSummary {
  bridePaidCents: Cents;
  groomPaidCents: Cents;
  sharedPaidCents: Cents;
  totalPaidCents: Cents;
  /** Who owes whom to reach a 50/50 split of solo-paid expenses (`null` when balanced). */
  debtor: "bride" | "groom" | null;
  creditor: "bride" | "groom" | null;
  /** Positive cent amount the debtor owes the creditor (0 when balanced). */
  settlementCents: Cents;
}

/**
 * Computes how much each partner paid and who owes whom how much to balance
 * solo-paid wedding costs 50/50. Payments marked `shared` are already split.
 */
export function computeSettlement(
  payments: readonly SettlementPayment[],
): SettlementSummary {
  let bridePaidCents = 0;
  let groomPaidCents = 0;
  let sharedPaidCents = 0;

  for (const p of payments) {
    if (!p.paidAt || p.amountCents <= 0) continue;
    if (p.paidBy === "bride") {
      bridePaidCents += p.amountCents;
    } else if (p.paidBy === "groom") {
      groomPaidCents += p.amountCents;
    } else {
      sharedPaidCents += p.amountCents;
    }
  }

  const totalPaidCents = bridePaidCents + groomPaidCents + sharedPaidCents;
  const diff = bridePaidCents - groomPaidCents;
  const settlementCents = roundCents(Math.abs(diff) / 2);

  if (settlementCents === 0) {
    return {
      bridePaidCents,
      groomPaidCents,
      sharedPaidCents,
      totalPaidCents,
      debtor: null,
      creditor: null,
      settlementCents: 0,
    };
  }

  return {
    bridePaidCents,
    groomPaidCents,
    sharedPaidCents,
    totalPaidCents,
    debtor: diff > 0 ? "groom" : "bride",
    creditor: diff > 0 ? "bride" : "groom",
    settlementCents,
  };
}
