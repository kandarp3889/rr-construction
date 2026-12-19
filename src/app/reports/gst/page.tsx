"use client";

import React, { useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { buildHsnSummary } from "@/lib/accounting";
import { downloadCsv, formatDate, formatINR, round2 } from "@/lib/format";

export default function GstReportPage() {
  const { db } = useStore();
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const inRange = (d: string) => {
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const sales = useMemo(
    () => db.vouchers.filter((v) => v.type === "SALES" && inRange(v.date)),
    [db.vouchers, fromDate, toDate]
  );

  const purchases = useMemo(
    () => db.vouchers.filter((v) => v.type === "PURCHASE" && inRange(v.date)),
    [db.vouchers, fromDate, toDate]
  );

  const sumTax = (list: typeof sales) => ({
    taxable: round2(list.reduce((s, v) => s + v.totalTaxable, 0)),
    cgst: round2(list.reduce((s, v) => s + v.totalCgst, 0)),
    sgst: round2(list.reduce((s, v) => s + v.totalSgst, 0)),
    igst: round2(list.reduce((s, v) => s + v.totalIgst, 0)),
    totalTax: round2(list.reduce((s, v) => s + v.totalCgst + v.totalSgst + v.totalIgst, 0)),
    grand: round2(list.reduce((s, v) => s + v.grandTotal, 0)),
  });

  const outSum = useMemo(() => sumTax(sales), [sales]);
  const inSum = useMemo(() => sumTax(purchases), [purchases]);
  const netPayable = round2(outSum.totalTax - inSum.totalTax);

  const hsnOutward = useMemo(() => buildHsnSummary(sales), [sales]);

  const exportGstr1 = () => {
    const rows = sales.map((v) => [
      v.number,
      v.date,
      v.partyName,
      v.partyGstin || "Unregistered",
      `${v.partyStateCode}-${v.partyState}`,
      v.totalTaxable.toFixed(2),
      v.totalCgst.toFixed(2),
      v.totalSgst.toFixed(2),
      v.totalIgst.toFixed(2),
      v.grandTotal.toFixed(2),
    ]);
    downloadCsv(
      "gstr1_outward_supplies.csv",
      ["Invoice #", "Date", "Customer", "GSTIN", "Place of Supply", "Taxable", "CGST", "SGST", "IGST", "Invoice Value"],
      rows
    );
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            GST Summary (GSTR-1 &amp; GSTR-3B)
          </h1>
          <p className="text-sm text-slate-500">
            Outward tax liability, eligible input tax credit (ITC), and HSN summary
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportGstr1}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export GSTR-1 CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
        </div>
      </div>

      {/* Date Filters */}
      <div className="no-print bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-300"
          />
        </div>
        {(fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setFromDate("");
              setToDate("");
            }}
            className="text-xs font-semibold text-blue-700 hover:underline py-2"
          >
            Clear dates
          </button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Output Tax (Sales / GSTR-1)</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {formatINR(outSum.totalTax)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            CGST {formatINR(outSum.cgst)} · SGST {formatINR(outSum.sgst)} · IGST {formatINR(outSum.igst)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Input Tax Credit (Purchases)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            {formatINR(inSum.totalTax)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            CGST {formatINR(inSum.cgst)} · SGST {formatINR(inSum.sgst)} · IGST {formatINR(inSum.igst)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            {netPayable >= 0 ? "Net GST Payable (Cash)" : "Excess ITC Carry Forward"}
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              netPayable >= 0 ? "text-rose-700" : "text-indigo-700"
            }`}
          >
            {formatINR(Math.abs(netPayable))}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Estimated GSTR-3B liability
          </p>
        </div>
      </div>

      {/* GSTR-3B Comparison Table */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">GSTR-3B Tax Computation</h2>
        </div>
        <div tabIndex={0} role="region" aria-label="GSTR-3B computation table" className="table-wrapper">
          <table className="data-table text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2.5 border-b border-slate-200">Nature of Supply</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">Taxable Value</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">CGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">SGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">IGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">Total Tax</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr>
                <td className="px-4 py-3 font-medium">Outward Supplies (Sales)</td>
                <td className="px-4 py-3 text-right">{formatINR(outSum.taxable)}</td>
                <td className="px-4 py-3 text-right">{formatINR(outSum.cgst)}</td>
                <td className="px-4 py-3 text-right">{formatINR(outSum.sgst)}</td>
                <td className="px-4 py-3 text-right">{formatINR(outSum.igst)}</td>
                <td className="px-4 py-3 text-right font-semibold">{formatINR(outSum.totalTax)}</td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-medium">Inward Supplies (Eligible ITC)</td>
                <td className="px-4 py-3 text-right">{formatINR(inSum.taxable)}</td>
                <td className="px-4 py-3 text-right">{formatINR(inSum.cgst)}</td>
                <td className="px-4 py-3 text-right">{formatINR(inSum.sgst)}</td>
                <td className="px-4 py-3 text-right">{formatINR(inSum.igst)}</td>
                <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                  {formatINR(inSum.totalTax)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="px-4 py-3">Net Difference (Output − ITC)</td>
                <td className="px-4 py-3 text-right">—</td>
                <td className="px-4 py-3 text-right">{formatINR(round2(outSum.cgst - inSum.cgst))}</td>
                <td className="px-4 py-3 text-right">{formatINR(round2(outSum.sgst - inSum.sgst))}</td>
                <td className="px-4 py-3 text-right">{formatINR(round2(outSum.igst - inSum.igst))}</td>
                <td className="px-4 py-3 text-right">{formatINR(netPayable)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Outward Invoices (GSTR-1 B2B / B2C) */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Outward Supplies Register (GSTR-1)
          </h2>
        </div>
        <div tabIndex={0} role="region" aria-label="GSTR-1 outward register" className="table-wrapper">
          <table className="data-table text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-2.5 border-b border-slate-200">Date</th>
                <th className="px-4 py-2.5 border-b border-slate-200">Invoice #</th>
                <th className="px-4 py-2.5 border-b border-slate-200">Buyer &amp; GSTIN</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">Taxable</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">CGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">SGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">IGST</th>
                <th className="px-4 py-2.5 border-b border-slate-200 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {sales.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No sales invoices in this period.
                  </td>
                </tr>
              ) : (
                sales.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(v.date)}</td>
                    <td className="px-4 py-2.5 font-mono text-xs whitespace-nowrap">{v.number}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-slate-900">{v.partyName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {v.partyGstin || "Unregistered"} · {v.partyState}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">{formatINR(v.totalTaxable)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(v.totalCgst)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(v.totalSgst)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(v.totalIgst)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatINR(v.grandTotal)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* HSN Summary */}
      {hsnOutward.length > 0 && (
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              HSN-wise Summary (Outward Supplies)
            </h2>
          </div>
          <div tabIndex={0} role="region" aria-label="HSN summary table" className="table-wrapper">
            <table className="data-table text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-2.5 border-b border-slate-200">HSN</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Qty</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">GST %</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Taxable</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">CGST</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">SGST</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">IGST</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Total Tax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {hsnOutward.map((r) => (
                  <tr key={`${r.hsn}_${r.unit}_${r.gstRate}`}>
                    <td className="px-4 py-2.5 font-mono text-xs">{r.hsn}</td>
                    <td className="px-4 py-2.5 text-right">{r.qty} {r.unit}</td>
                    <td className="px-4 py-2.5 text-right">{r.gstRate}%</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(r.taxableValue)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(r.cgst)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(r.sgst)}</td>
                    <td className="px-4 py-2.5 text-right">{formatINR(r.igst)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatINR(r.totalTax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
