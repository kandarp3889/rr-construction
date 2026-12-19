"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Download, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { getPartyLedger } from "@/lib/accounting";
import { downloadCsv, formatDate, formatINR } from "@/lib/format";
import { VoucherBadge } from "@/components/VoucherBadge";

function LedgerReportInner() {
  const searchParams = useSearchParams();
  const { db } = useStore();

  const initialPartyId = searchParams.get("partyId") || db.parties[2]?.id || db.parties[0]?.id || "";
  const [partyId, setPartyId] = useState(initialPartyId);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const party = db.parties.find((p) => p.id === partyId) ?? db.parties[0];

  const ledger = useMemo(() => {
    if (!party) return null;
    return getPartyLedger(party, db.vouchers, db.parties, fromDate || undefined, toDate || undefined);
  }, [party, db.vouchers, db.parties, fromDate, toDate]);

  const handleExport = () => {
    if (!party || !ledger) return;
    const rows: (string | number)[][] = [
      ["", "Opening Balance", "", "", "", "", `${ledger.openingAmount.toFixed(2)} ${ledger.openingSide}`],
      ...ledger.entries.map((e) => [
        e.date,
        e.particulars,
        e.voucherType,
        e.voucherNumber,
        e.debit ? e.debit.toFixed(2) : "",
        e.credit ? e.credit.toFixed(2) : "",
        `${e.runningBalance.toFixed(2)} ${e.runningSide}`,
      ]),
      [
        "",
        "Closing Balance",
        "",
        "",
        ledger.totalDebit.toFixed(2),
        ledger.totalCredit.toFixed(2),
        `${ledger.closingAmount.toFixed(2)} ${ledger.closingSide}`,
      ],
    ];
    downloadCsv(
      `ledger_${party.name.replace(/\s+/g, "_").toLowerCase()}.csv`,
      ["Date", "Particulars", "Type", "Voucher #", "Debit", "Credit", "Balance"],
      rows
    );
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Account Ledger
          </h1>
          <p className="text-sm text-slate-500">
            Running Debit/Credit statement with opening and closing balance
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" /> Print Ledger
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Select Ledger / Party
          </label>
          <select
            value={party?.id ?? ""}
            onChange={(e) => setPartyId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          >
            {db.parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.type})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            To Date
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>
      </div>

      {/* Printable Ledger Card */}
      {party && ledger && (
        <div className="print-surface bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-slate-50/60">
            <div>
              <h2 className="text-base font-bold text-slate-900">{party.name}</h2>
              <p className="text-xs text-slate-500">
                {party.state} {party.gstin ? `· GSTIN: ${party.gstin}` : ""}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                Closing Balance
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  ledger.closingSide === "DR" ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {formatINR(ledger.closingAmount)} {ledger.closingSide}
              </div>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label="Account ledger entries" className="table-wrapper">
            <table className="data-table text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2.5 border-b border-slate-200">Date</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Particulars</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Type</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Voucher #</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Debit (₹)</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Credit (₹)</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-blue-50/40 font-medium">
                  <td className="px-4 py-2.5 text-slate-500">{fromDate ? formatDate(fromDate) : "Opening"}</td>
                  <td className="px-4 py-2.5 text-slate-800" colSpan={3}>
                    Opening Balance b/f
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                    {ledger.openingSide === "DR" && ledger.openingAmount > 0
                      ? formatINR(ledger.openingAmount)
                      : ""}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-700">
                    {ledger.openingSide === "CR" && ledger.openingAmount > 0
                      ? formatINR(ledger.openingAmount)
                      : ""}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                    {formatINR(ledger.openingAmount)} {ledger.openingSide}
                  </td>
                </tr>

                {ledger.entries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No transactions in this period.
                    </td>
                  </tr>
                ) : (
                  ledger.entries.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {formatDate(entry.date)}
                      </td>
                      <td className="px-4 py-2.5 text-slate-900">{entry.particulars}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <VoucherBadge type={entry.voucherType} />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-blue-700 whitespace-nowrap">
                        <Link href={`/vouchers/${entry.voucherId}`} className="hover:underline">
                          {entry.voucherNumber}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                        {entry.debit > 0 ? formatINR(entry.debit) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                        {entry.credit > 0 ? formatINR(entry.credit) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold whitespace-nowrap">
                        <span
                          className={
                            entry.runningSide === "DR" ? "text-emerald-700" : "text-rose-700"
                          }
                        >
                          {formatINR(entry.runningBalance)} {entry.runningSide}
                        </span>
                      </td>
                    </tr>
                  ))
                )}

                <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                  <td className="px-4 py-3" colSpan={4}>
                    Period Totals &amp; Closing Balance
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatINR(ledger.totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatINR(ledger.totalCredit)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                    {formatINR(ledger.closingAmount)} {ledger.closingSide}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LedgerReportPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading ledger...</div>}>
      <LedgerReportInner />
    </Suspense>
  );
}
