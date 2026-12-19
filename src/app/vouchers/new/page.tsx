"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Trash2, Save, CheckCircle2 } from "lucide-react";
import { useStore } from "@/lib/store";
import {
  computeLineItem,
  formatINR,
  nextVoucherNumber,
  numberToIndianWords,
  round2,
  todayISO,
  uid,
} from "@/lib/format";
import type { VoucherType } from "@/lib/types";

interface DraftLine {
  id: string;
  itemId: string;
  qty: number;
  rate: number;
  discountPct: number;
  gstRate: number;
}

function VoucherFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { db, saveVoucher } = useStore();

  const initialType = (searchParams.get("type")?.toUpperCase() || "SALES") as VoucherType;
  const validType: VoucherType = ["SALES", "PURCHASE", "RECEIPT", "PAYMENT"].includes(initialType)
    ? initialType
    : "SALES";

  const [type, setType] = useState<VoucherType>(validType);
  const [date, setDate] = useState<string>(todayISO());
  const [number, setNumber] = useState<string>("");
  const [partyId, setPartyId] = useState<string>("");
  const [contraAccountId, setContraAccountId] = useState<string>("");
  const [paymentMode, setPaymentMode] = useState<"CASH" | "BANK" | "UPI" | "CHEQUE">("UPI");
  const [referenceNo, setReferenceNo] = useState("");
  const [receiptAmount, setReceiptAmount] = useState<number>(0);
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<DraftLine[]>([
    { id: uid("ln"), itemId: "", qty: 1, rate: 0, discountPct: 0, gstRate: 18 },
  ]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setType(validType);
  }, [validType]);

  useEffect(() => {
    setNumber(nextVoucherNumber(type, db.company, db.vouchers));
  }, [type, db.company, db.vouchers]);

  const cashBankAccounts = useMemo(
    () => db.parties.filter((p) => p.type === "CASH" || p.type === "BANK"),
    [db.parties]
  );

  const selectableParties = useMemo(() => {
    if (type === "SALES") {
      return db.parties.filter((p) => p.type === "DEBTOR" || p.type === "CASH");
    }
    if (type === "PURCHASE") {
      return db.parties.filter((p) => p.type === "CREDITOR" || p.type === "CASH");
    }
    return db.parties.filter((p) => p.type === "DEBTOR" || p.type === "CREDITOR");
  }, [db.parties, type]);

  useEffect(() => {
    if (!contraAccountId && cashBankAccounts.length > 0) {
      const bank = cashBankAccounts.find((p) => p.type === "BANK");
      setContraAccountId(bank?.id ?? cashBankAccounts[0].id);
    }
  }, [contraAccountId, cashBankAccounts]);

  const selectedParty = db.parties.find((p) => p.id === partyId);
  const isInvoice = type === "SALES" || type === "PURCHASE";
  const isInterState = Boolean(
    isInvoice && selectedParty && selectedParty.stateCode !== db.company.stateCode
  );

  const computedLines = useMemo(() => {
    return lines
      .filter((l) => l.itemId)
      .map((l) => {
        const item = db.items.find((it) => it.id === l.itemId);
        return computeLineItem(
          {
            id: l.id,
            itemId: l.itemId,
            itemName: item?.name ?? "Item",
            hsn: item?.hsn ?? "",
            unit: item?.unit ?? "NOS",
            qty: Number(l.qty) || 0,
            rate: Number(l.rate) || 0,
            discountPct: Number(l.discountPct) || 0,
            gstRate: Number(l.gstRate) || 0,
          },
          isInterState
        );
      });
  }, [lines, db.items, isInterState]);

  const totals = useMemo(() => {
    if (!isInvoice) {
      const amt = round2(Math.max(0, Number(receiptAmount) || 0));
      return {
        totalTaxable: amt,
        totalCgst: 0,
        totalSgst: 0,
        totalIgst: 0,
        subtotal: amt,
        grandTotal: amt,
        roundOff: 0,
      };
    }
    const totalTaxable = round2(computedLines.reduce((s, l) => s + l.taxableValue, 0));
    const totalCgst = round2(computedLines.reduce((s, l) => s + l.cgst, 0));
    const totalSgst = round2(computedLines.reduce((s, l) => s + l.sgst, 0));
    const totalIgst = round2(computedLines.reduce((s, l) => s + l.igst, 0));
    const subtotal = round2(totalTaxable + totalCgst + totalSgst + totalIgst);
    const grandTotal = Math.round(subtotal);
    const roundOff = round2(grandTotal - subtotal);
    return { totalTaxable, totalCgst, totalSgst, totalIgst, subtotal, grandTotal, roundOff };
  }, [computedLines, isInvoice, receiptAmount]);

  const updateLine = (id: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const handleSelectItem = (lineId: string, itemId: string) => {
    const item = db.items.find((it) => it.id === itemId);
    if (!item) {
      updateLine(lineId, { itemId: "" });
      return;
    }
    updateLine(lineId, {
      itemId,
      rate: type === "PURCHASE" ? item.purchaseRate : item.saleRate,
      gstRate: item.gstRate,
    });
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: uid("ln"), itemId: "", qty: 1, rate: 0, discountPct: 0, gstRate: 18 },
    ]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length === 1 ? prev : prev.filter((l) => l.id !== id)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedParty) {
      setError("Please select a party / account.");
      return;
    }
    if (!number.trim()) {
      setError("Voucher number is required.");
      return;
    }

    if (isInvoice) {
      if (computedLines.length === 0) {
        setError("Please add at least one item to the invoice.");
        return;
      }
      if (totals.grandTotal <= 0) {
        setError("Invoice total must be greater than zero.");
        return;
      }
    } else {
      if (!contraAccountId) {
        setError("Please select a Cash/Bank account.");
        return;
      }
      if (totals.grandTotal <= 0) {
        setError("Amount must be greater than zero.");
        return;
      }
    }

    const saved = saveVoucher({
      number: number.trim(),
      type,
      date,
      partyId: selectedParty.id,
      partyName: selectedParty.name,
      partyGstin: selectedParty.gstin,
      partyState: selectedParty.state,
      partyStateCode: selectedParty.stateCode,
      contraAccountId: isInvoice ? undefined : contraAccountId,
      paymentMode: isInvoice ? undefined : paymentMode,
      referenceNo: isInvoice ? undefined : referenceNo.trim() || undefined,
      isInterState,
      items: isInvoice ? computedLines : [],
      subtotal: totals.subtotal,
      totalTaxable: totals.totalTaxable,
      totalCgst: totals.totalCgst,
      totalSgst: totals.totalSgst,
      totalIgst: totals.totalIgst,
      roundOff: totals.roundOff,
      grandTotal: totals.grandTotal,
      notes: notes.trim(),
    });

    router.push(`/vouchers/${saved.id}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/vouchers"
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            aria-label="Back to vouchers"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              New {type[0] + type.slice(1).toLowerCase()} Voucher
            </h1>
            <p className="text-xs text-slate-500">
              Auto-calculates {isInterState ? "IGST (Inter-state)" : "CGST + SGST (Intra-state)"} from place of supply
            </p>
          </div>
        </div>

        {/* Voucher Type Switcher */}
        <div className="flex flex-wrap gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
          {(["SALES", "PURCHASE", "RECEIPT", "PAYMENT"] as VoucherType[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setPartyId("");
                setError(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                type === t
                  ? "bg-blue-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t[0] + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Header Fields */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Voucher Number *
            </label>
            <input
              type="text"
              required
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono font-semibold rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
          </div>

          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {type === "SALES"
                ? "Customer / Party (Dr) *"
                : type === "PURCHASE"
                ? "Supplier / Party (Cr) *"
                : type === "RECEIPT"
                ? "Received From (Cr) *"
                : "Paid To (Dr) *"}
            </label>
            <select
              required
              value={partyId}
              onChange={(e) => setPartyId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            >
              <option value="">-- Select party --</option>
              {selectableParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.state}
                  {p.gstin ? ` · ${p.gstin}` : ""})
                </option>
              ))}
            </select>
            {selectedParty && isInvoice && (
              <div className="mt-1.5 flex items-center gap-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
                    isInterState
                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {isInterState
                    ? `Inter-State (${selectedParty.state}) → IGST`
                    : `Intra-State (${selectedParty.state}) → CGST + SGST`}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Invoice Line Items OR Receipt/Payment Fields */}
        {isInvoice ? (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Line Items
              </h2>
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </div>
            <div tabIndex={0} role="region" aria-label="Invoice line items" className="table-wrapper">
              <table className="w-full text-sm min-w-[780px]">
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                    <th className="px-3 py-2.5 w-[32%]">Item</th>
                    <th className="px-2 py-2.5 w-[10%] text-right">Qty</th>
                    <th className="px-2 py-2.5 w-[13%] text-right">Rate (₹)</th>
                    <th className="px-2 py-2.5 w-[9%] text-right">Disc %</th>
                    <th className="px-2 py-2.5 w-[9%] text-right">GST %</th>
                    <th className="px-3 py-2.5 w-[12%] text-right">Taxable</th>
                    <th className="px-3 py-2.5 w-[11%] text-right">Total</th>
                    <th className="px-2 py-2.5 w-[4%]"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line) => {
                    const item = db.items.find((it) => it.id === line.itemId);
                    const calc = line.itemId
                      ? computeLineItem(
                          {
                            id: line.id,
                            itemId: line.itemId,
                            itemName: item?.name ?? "",
                            hsn: item?.hsn ?? "",
                            unit: item?.unit ?? "NOS",
                            qty: Number(line.qty) || 0,
                            rate: Number(line.rate) || 0,
                            discountPct: Number(line.discountPct) || 0,
                            gstRate: Number(line.gstRate) || 0,
                          },
                          isInterState
                        )
                      : null;

                    return (
                      <tr key={line.id}>
                        <td className="px-3 py-2">
                          <select
                            value={line.itemId}
                            onChange={(e) => handleSelectItem(line.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          >
                            <option value="">Select item...</option>
                            {db.items.map((it) => (
                              <option key={it.id} value={it.id}>
                                {it.name} (HSN {it.hsn})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={line.qty}
                            onChange={(e) =>
                              updateLine(line.id, { qty: Number(e.target.value) })
                            }
                            className="w-full px-2 py-1.5 text-right text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={line.rate}
                            onChange={(e) =>
                              updateLine(line.id, { rate: Number(e.target.value) })
                            }
                            className="w-full px-2 py-1.5 text-right text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.1"
                            value={line.discountPct}
                            onChange={(e) =>
                              updateLine(line.id, { discountPct: Number(e.target.value) })
                            }
                            className="w-full px-2 py-1.5 text-right text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <select
                            value={line.gstRate}
                            onChange={(e) =>
                              updateLine(line.id, { gstRate: Number(e.target.value) })
                            }
                            className="w-full px-1.5 py-1.5 text-right text-sm tabular-nums rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                          >
                            {[0, 5, 12, 18, 28].map((r) => (
                              <option key={r} value={r}>
                                {r}%
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                          {calc ? formatINR(calc.taxableValue) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                          {calc ? formatINR(calc.lineTotal) : "—"}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeLine(line.id)}
                            disabled={lines.length === 1}
                            aria-label="Remove row"
                            className="p-1.5 rounded text-slate-400 hover:text-rose-600 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {type === "RECEIPT" ? "Deposit Into (Dr) *" : "Paid From (Cr) *"}
              </label>
              <select
                required
                value={contraAccountId}
                onChange={(e) => setContraAccountId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                {cashBankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Mode
              </label>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as "CASH" | "BANK" | "UPI" | "CHEQUE")
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                <option value="UPI">UPI</option>
                <option value="BANK">NEFT / RTGS / IMPS</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                UTR / Cheque / Ref #
              </label>
              <input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Optional reference"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                required
                value={receiptAmount || ""}
                onChange={(e) => setReceiptAmount(Number(e.target.value))}
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm font-semibold tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* Notes + Totals Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Narration / Transport / Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Dispatched via VRL Logistics, LR #..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
            />
            <p className="mt-3 text-xs text-slate-500">
              <strong className="text-slate-700">Amount in words:</strong>{" "}
              {numberToIndianWords(totals.grandTotal)}
            </p>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-2.5">
            {isInvoice && (
              <>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>Taxable Value</span>
                  <span className="tabular-nums font-medium">{formatINR(totals.totalTaxable)}</span>
                </div>
                {isInterState ? (
                  <div className="flex justify-between text-sm text-slate-600">
                    <span>IGST</span>
                    <span className="tabular-nums font-medium">{formatINR(totals.totalIgst)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-sm text-slate-600">
                      <span>CGST</span>
                      <span className="tabular-nums font-medium">{formatINR(totals.totalCgst)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-slate-600">
                      <span>SGST</span>
                      <span className="tabular-nums font-medium">{formatINR(totals.totalSgst)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Round Off</span>
                  <span className="tabular-nums">
                    {totals.roundOff >= 0 ? "+" : ""}
                    {totals.roundOff.toFixed(2)}
                  </span>
                </div>
                <hr className="border-slate-200" />
              </>
            )}

            <div className="flex justify-between items-baseline">
              <span className="text-base font-bold text-slate-900">Grand Total</span>
              <span className="text-2xl font-bold text-blue-700 tabular-nums">
                {formatINR(totals.grandTotal)}
              </span>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2">
              <Link
                href="/vouchers"
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </Link>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 shadow-sm"
              >
                <Save className="w-4 h-4" />
                Save &amp; Print
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function NewVoucherPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-sm text-slate-500">Loading voucher editor...</div>
      }
    >
      <VoucherFormInner />
    </Suspense>
  );
}
