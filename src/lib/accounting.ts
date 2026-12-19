import type { BalanceSide, Item, Party, Voucher } from "./types";
import { round2 } from "./format";

export interface LedgerEntry {
  id: string;
  date: string;
  voucherId: string;
  voucherNumber: string;
  voucherType: Voucher["type"];
  particulars: string;
  debit: number;
  credit: number;
  runningBalance: number;
  runningSide: BalanceSide;
}

/**
 * Signed balance convention: positive = DR, negative = CR.
 */
function signedOpening(party: Party): number {
  return party.openingSide === "DR" ? party.openingBalance : -party.openingBalance;
}

export function getPartyBalance(party: Party, vouchers: Voucher[]): {
  amount: number;
  side: BalanceSide;
  signed: number;
} {
  let signed = signedOpening(party);
  for (const v of vouchers) {
    if (v.partyId === party.id) {
      if (v.type === "SALES") signed += v.grandTotal; // Debtor Dr
      if (v.type === "PURCHASE") signed -= v.grandTotal; // Creditor Cr
      if (v.type === "RECEIPT") signed -= v.grandTotal; // Party Cr
      if (v.type === "PAYMENT") signed += v.grandTotal; // Party Dr
    }
    if (v.contraAccountId === party.id) {
      if (v.type === "RECEIPT") signed += v.grandTotal; // Cash/Bank Dr
      if (v.type === "PAYMENT") signed -= v.grandTotal; // Cash/Bank Cr
    }
  }
  signed = round2(signed);
  return {
    amount: Math.abs(signed),
    side: signed >= 0 ? "DR" : "CR",
    signed,
  };
}

export function getPartyLedger(
  party: Party,
  vouchers: Voucher[],
  parties: Party[],
  fromDate?: string,
  toDate?: string
): {
  openingAmount: number;
  openingSide: BalanceSide;
  entries: LedgerEntry[];
  totalDebit: number;
  totalCredit: number;
  closingAmount: number;
  closingSide: BalanceSide;
} {
  const sorted = [...vouchers].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.createdAt.localeCompare(b.createdAt);
  });

  const partyNameById = new Map(parties.map((p) => [p.id, p.name]));

  let openingSigned = signedOpening(party);
  const entries: LedgerEntry[] = [];
  let running = openingSigned;
  let totalDebit = 0;
  let totalCredit = 0;

  for (const v of sorted) {
    let debit = 0;
    let credit = 0;
    let particulars = "";

    if (v.partyId === party.id) {
      if (v.type === "SALES") {
        debit = v.grandTotal;
        particulars = `Sales Account (${v.items.length} item${v.items.length === 1 ? "" : "s"})`;
      } else if (v.type === "PURCHASE") {
        credit = v.grandTotal;
        particulars = `Purchase Account (${v.items.length} item${v.items.length === 1 ? "" : "s"})`;
      } else if (v.type === "RECEIPT") {
        credit = v.grandTotal;
        const contra = v.contraAccountId ? partyNameById.get(v.contraAccountId) : "Cash/Bank";
        particulars = `By ${contra ?? "Cash/Bank"}${v.referenceNo ? ` · Ref: ${v.referenceNo}` : ""}`;
      } else if (v.type === "PAYMENT") {
        debit = v.grandTotal;
        const contra = v.contraAccountId ? partyNameById.get(v.contraAccountId) : "Cash/Bank";
        particulars = `To ${contra ?? "Cash/Bank"}${v.referenceNo ? ` · Ref: ${v.referenceNo}` : ""}`;
      }
    } else if (v.contraAccountId === party.id) {
      if (v.type === "RECEIPT") {
        debit = v.grandTotal;
        particulars = `To ${v.partyName}${v.paymentMode ? ` (${v.paymentMode})` : ""}`;
      } else if (v.type === "PAYMENT") {
        credit = v.grandTotal;
        particulars = `By ${v.partyName}${v.paymentMode ? ` (${v.paymentMode})` : ""}`;
      }
    } else {
      continue;
    }

    if (fromDate && v.date < fromDate) {
      openingSigned = round2(openingSigned + debit - credit);
      running = openingSigned;
      continue;
    }

    if (toDate && v.date > toDate) {
      continue;
    }

    running = round2(running + debit - credit);
    totalDebit = round2(totalDebit + debit);
    totalCredit = round2(totalCredit + credit);

    entries.push({
      id: `${v.id}_${party.id}`,
      date: v.date,
      voucherId: v.id,
      voucherNumber: v.number,
      voucherType: v.type,
      particulars,
      debit,
      credit,
      runningBalance: Math.abs(running),
      runningSide: running >= 0 ? "DR" : "CR",
    });
  }

  return {
    openingAmount: Math.abs(openingSigned),
    openingSide: openingSigned >= 0 ? "DR" : "CR",
    entries,
    totalDebit,
    totalCredit,
    closingAmount: Math.abs(running),
    closingSide: running >= 0 ? "DR" : "CR",
  };
}

export function getItemStock(item: Item, vouchers: Voucher[]): number {
  let stock = item.openingStock;
  for (const v of vouchers) {
    if (v.type !== "SALES" && v.type !== "PURCHASE") continue;
    for (const line of v.items) {
      if (line.itemId !== item.id) continue;
      if (v.type === "PURCHASE") stock += line.qty;
      if (v.type === "SALES") stock -= line.qty;
    }
  }
  return round2(stock);
}

export function getDashboardStats(parties: Party[], items: Item[], vouchers: Voucher[]) {
  let totalSales = 0;
  let totalPurchases = 0;
  let totalReceipts = 0;
  let totalPayments = 0;
  let outputTax = 0;
  let inputTax = 0;

  for (const v of vouchers) {
    if (v.type === "SALES") {
      totalSales += v.grandTotal;
      outputTax += v.totalCgst + v.totalSgst + v.totalIgst;
    } else if (v.type === "PURCHASE") {
      totalPurchases += v.grandTotal;
      inputTax += v.totalCgst + v.totalSgst + v.totalIgst;
    } else if (v.type === "RECEIPT") {
      totalReceipts += v.grandTotal;
    } else if (v.type === "PAYMENT") {
      totalPayments += v.grandTotal;
    }
  }

  let totalReceivables = 0;
  let totalPayables = 0;
  let cashAndBank = 0;

  for (const p of parties) {
    const bal = getPartyBalance(p, vouchers);
    if (p.type === "DEBTOR" && bal.side === "DR") totalReceivables += bal.amount;
    if (p.type === "CREDITOR" && bal.side === "CR") totalPayables += bal.amount;
    if (p.type === "CASH" || p.type === "BANK") cashAndBank += bal.signed;
  }

  const lowStockItems = items
    .map((item) => ({ item, currentStock: getItemStock(item, vouchers) }))
    .filter((x) => x.currentStock <= x.item.lowStockAlert);

  return {
    totalSales: round2(totalSales),
    totalPurchases: round2(totalPurchases),
    totalReceipts: round2(totalReceipts),
    totalPayments: round2(totalPayments),
    totalReceivables: round2(totalReceivables),
    totalPayables: round2(totalPayables),
    cashAndBank: round2(cashAndBank),
    outputTax: round2(outputTax),
    inputTax: round2(inputTax),
    netGstPayable: round2(Math.max(0, outputTax - inputTax)),
    itcCarryForward: round2(Math.max(0, inputTax - outputTax)),
    lowStockItems,
  };
}

export interface HsnSummaryRow {
  hsn: string;
  unit: string;
  gstRate: number;
  qty: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

export function buildHsnSummary(vouchers: Voucher[]): HsnSummaryRow[] {
  const map = new Map<string, HsnSummaryRow>();
  for (const v of vouchers) {
    for (const line of v.items) {
      const key = `${line.hsn}_${line.unit}_${line.gstRate}`;
      const existing = map.get(key) ?? {
        hsn: line.hsn || "—",
        unit: line.unit,
        gstRate: line.gstRate,
        qty: 0,
        taxableValue: 0,
        cgst: 0,
        sgst: 0,
        igst: 0,
        totalTax: 0,
      };
      existing.qty = round2(existing.qty + line.qty);
      existing.taxableValue = round2(existing.taxableValue + line.taxableValue);
      existing.cgst = round2(existing.cgst + line.cgst);
      existing.sgst = round2(existing.sgst + line.sgst);
      existing.igst = round2(existing.igst + line.igst);
      existing.totalTax = round2(existing.cgst + existing.sgst + existing.igst);
      map.set(key, existing);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.hsn.localeCompare(b.hsn));
}
