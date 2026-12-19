"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { buildHsnSummary } from "@/lib/accounting";
import { formatDate, formatINR, numberToIndianWords } from "@/lib/format";

export default function VoucherDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { db, deleteVoucher } = useStore();

  const voucher = db.vouchers.find((v) => v.id === params.id);
  const party = voucher ? db.parties.find((p) => p.id === voucher.partyId) : undefined;
  const contraAccount =
    voucher?.contraAccountId
      ? db.parties.find((p) => p.id === voucher.contraAccountId)
      : undefined;

  const hsnRows = useMemo(
    () => (voucher && voucher.items.length > 0 ? buildHsnSummary([voucher]) : []),
    [voucher]
  );

  if (!voucher) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Voucher not found</h1>
        <p className="text-sm text-slate-500 mt-1">
          It may have been deleted or the URL is invalid.
        </p>
        <Link
          href="/vouchers"
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-700 text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Vouchers
        </Link>
      </div>
    );
  }

  const isInvoice = voucher.type === "SALES" || voucher.type === "PURCHASE";
  const docTitle =
    voucher.type === "SALES"
      ? "TAX INVOICE"
      : voucher.type === "PURCHASE"
      ? "PURCHASE VOUCHER"
      : voucher.type === "RECEIPT"
      ? "RECEIPT VOUCHER"
      : "PAYMENT VOUCHER";

  const handleDelete = () => {
    if (!window.confirm(`Delete ${voucher.number}?`)) return;
    deleteVoucher(voucher.id);
    router.push("/vouchers");
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/vouchers"
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900 font-mono">
              {voucher.number}
            </h1>
            <p className="text-xs text-slate-500">
              {docTitle} · {formatDate(voucher.date)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <article className="print-surface bg-white max-w-[850px] mx-auto border border-slate-300 shadow-md p-6 sm:p-8 text-slate-900">
        {/* Document Header */}
        <div className="border border-slate-900">
          <div className="bg-slate-100 text-center py-1.5 border-b border-slate-900">
            <span className="text-xs font-bold tracking-[0.2em] uppercase">
              {docTitle}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 border-b border-slate-900">
            <div className="sm:col-span-7 p-4 border-b sm:border-b-0 sm:border-r border-slate-900">
              <h2 className="text-lg font-bold tracking-tight">{db.company.name}</h2>
              <p className="text-xs text-slate-600">{db.company.tagline}</p>
              <p className="text-xs mt-1.5">
                {db.company.address}, {db.company.city} - {db.company.pincode}
              </p>
              <p className="text-xs">
                State: {db.company.state} (Code: {db.company.stateCode})
              </p>
              <p className="text-xs font-mono mt-1">
                <strong>GSTIN:</strong> {db.company.gstin || "Unregistered"}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                {db.company.phone} · {db.company.email}
              </p>
            </div>

            <div className="sm:col-span-5 p-4 text-xs space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Voucher No:</span>
                <span className="font-mono font-bold">{voucher.number}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Date:</span>
                <span className="font-semibold">{formatDate(voucher.date)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Place of Supply:</span>
                <span className="font-semibold">
                  {voucher.partyState} ({voucher.partyStateCode})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Tax Type:</span>
                <span className="font-semibold">
                  {isInvoice
                    ? voucher.isInterState
                      ? "IGST (Inter-State)"
                      : "CGST + SGST"
                    : "Non-GST Voucher"}
                </span>
              </div>
              {voucher.paymentMode && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Mode:</span>
                  <span className="font-semibold">{voucher.paymentMode}</span>
                </div>
              )}
              {voucher.referenceNo && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-600">Ref / UTR:</span>
                  <span className="font-mono">{voucher.referenceNo}</span>
                </div>
              )}
            </div>
          </div>

          {/* Party Block */}
          <div className="p-4 border-b border-slate-900 text-xs">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
              {voucher.type === "SALES"
                ? "Billed To"
                : voucher.type === "PURCHASE"
                ? "Supplied By"
                : voucher.type === "RECEIPT"
                ? "Received With Thanks From"
                : "Paid To"}
            </div>
            <div className="text-sm font-bold mt-0.5">{voucher.partyName}</div>
            {party?.address && <div className="mt-0.5">{party.address}</div>}
            <div className="mt-0.5">
              State: {voucher.partyState} ({voucher.partyStateCode})
              {voucher.partyGstin && (
                <span className="ml-3 font-mono">
                  <strong>GSTIN:</strong> {voucher.partyGstin}
                </span>
              )}
            </div>
            {!isInvoice && contraAccount && (
              <div className="mt-2 pt-2 border-t border-slate-200">
                <strong>Account:</strong> {contraAccount.name}
              </div>
            )}
          </div>

          {/* Items Table (for Sales / Purchase) */}
          {isInvoice ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-900">
                      <th className="p-2 text-center border-r border-slate-900 w-8">#</th>
                      <th className="p-2 text-left border-r border-slate-900">Description of Goods</th>
                      <th className="p-2 text-center border-r border-slate-900">HSN</th>
                      <th className="p-2 text-right border-r border-slate-900">Qty</th>
                      <th className="p-2 text-right border-r border-slate-900">Rate</th>
                      <th className="p-2 text-right border-r border-slate-900">Disc %</th>
                      <th className="p-2 text-right border-r border-slate-900">Taxable</th>
                      <th className="p-2 text-right border-r border-slate-900">GST %</th>
                      <th className="p-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {voucher.items.map((line, idx) => (
                      <tr key={line.id} className="border-b border-slate-300">
                        <td className="p-2 text-center border-r border-slate-900">{idx + 1}</td>
                        <td className="p-2 font-medium border-r border-slate-900">{line.itemName}</td>
                        <td className="p-2 text-center font-mono border-r border-slate-900">{line.hsn}</td>
                        <td className="p-2 text-right tabular-nums border-r border-slate-900">
                          {line.qty} {line.unit}
                        </td>
                        <td className="p-2 text-right tabular-nums border-r border-slate-900">
                          {line.rate.toFixed(2)}
                        </td>
                        <td className="p-2 text-right tabular-nums border-r border-slate-900">
                          {line.discountPct > 0 ? `${line.discountPct}%` : "—"}
                        </td>
                        <td className="p-2 text-right tabular-nums border-r border-slate-900">
                          {line.taxableValue.toFixed(2)}
                        </td>
                        <td className="p-2 text-right tabular-nums border-r border-slate-900">
                          {line.gstRate}%
                        </td>
                        <td className="p-2 text-right font-semibold tabular-nums">
                          {line.lineTotal.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals & Tax Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-12 border-t border-slate-900 border-b text-xs">
                <div className="sm:col-span-7 p-4 border-b sm:border-b-0 sm:border-r border-slate-900">
                  <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">
                    Amount Chargeable (in words)
                  </div>
                  <div className="font-semibold mt-1">
                    {numberToIndianWords(voucher.grandTotal)}
                  </div>
                  {voucher.notes && (
                    <div className="mt-3 text-slate-600">
                      <strong>Notes:</strong> {voucher.notes}
                    </div>
                  )}
                </div>
                <div className="sm:col-span-5 p-4 space-y-1">
                  <div className="flex justify-between">
                    <span>Taxable Value</span>
                    <span className="tabular-nums font-medium">{formatINR(voucher.totalTaxable)}</span>
                  </div>
                  {voucher.isInterState ? (
                    <div className="flex justify-between">
                      <span>IGST</span>
                      <span className="tabular-nums">{formatINR(voucher.totalIgst)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span>CGST</span>
                        <span className="tabular-nums">{formatINR(voucher.totalCgst)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST</span>
                        <span className="tabular-nums">{formatINR(voucher.totalSgst)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Round Off</span>
                    <span className="tabular-nums">
                      {voucher.roundOff >= 0 ? "+" : ""}
                      {voucher.roundOff.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 mt-1 border-t border-slate-900 text-sm font-bold">
                    <span>Grand Total</span>
                    <span className="tabular-nums">{formatINR(voucher.grandTotal)}</span>
                  </div>
                </div>
              </div>

              {/* HSN Summary */}
              {hsnRows.length > 0 && (
                <div className="border-b border-slate-900 overflow-x-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-400">
                        <th className="p-1.5 text-left border-r border-slate-300">HSN/SAC</th>
                        <th className="p-1.5 text-right border-r border-slate-300">Taxable</th>
                        <th className="p-1.5 text-right border-r border-slate-300">Rate</th>
                        <th className="p-1.5 text-right border-r border-slate-300">CGST</th>
                        <th className="p-1.5 text-right border-r border-slate-300">SGST</th>
                        <th className="p-1.5 text-right border-r border-slate-300">IGST</th>
                        <th className="p-1.5 text-right">Total Tax</th>
                      </tr>
                    </thead>
                    <tbody>
                      {hsnRows.map((row) => (
                        <tr key={`${row.hsn}_${row.gstRate}`} className="border-b border-slate-200">
                          <td className="p-1.5 font-mono border-r border-slate-300">{row.hsn}</td>
                          <td className="p-1.5 text-right tabular-nums border-r border-slate-300">{row.taxableValue.toFixed(2)}</td>
                          <td className="p-1.5 text-right tabular-nums border-r border-slate-300">{row.gstRate}%</td>
                          <td className="p-1.5 text-right tabular-nums border-r border-slate-300">{row.cgst.toFixed(2)}</td>
                          <td className="p-1.5 text-right tabular-nums border-r border-slate-300">{row.sgst.toFixed(2)}</td>
                          <td className="p-1.5 text-right tabular-nums border-r border-slate-300">{row.igst.toFixed(2)}</td>
                          <td className="p-1.5 text-right font-semibold tabular-nums">{row.totalTax.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <div className="p-6 border-b border-slate-900 space-y-3 text-sm">
              <div className="flex items-baseline justify-between">
                <span className="text-slate-600">Amount</span>
                <span className="text-2xl font-bold tabular-nums">
                  {formatINR(voucher.grandTotal)}
                </span>
              </div>
              <div className="text-xs">
                <strong>In Words:</strong> {numberToIndianWords(voucher.grandTotal)}
              </div>
              {voucher.notes && (
                <div className="text-xs text-slate-600">
                  <strong>Narration:</strong> {voucher.notes}
                </div>
              )}
            </div>
          )}

          {/* Bank Details & Signatory */}
          <div className="grid grid-cols-1 sm:grid-cols-12 text-xs">
            <div className="sm:col-span-7 p-4 border-b sm:border-b-0 sm:border-r border-slate-900 space-y-1">
              {db.company.bankName && (
                <>
                  <div className="font-semibold uppercase text-[10px] tracking-wider text-slate-500">
                    Bank Details
                  </div>
                  <div>{db.company.bankName}</div>
                  <div className="font-mono">
                    A/c: {db.company.bankAccount} · IFSC: {db.company.bankIfsc}
                  </div>
                </>
              )}
              {db.company.terms && (
                <div className="pt-2 text-[11px] text-slate-600">
                  <strong>Terms:</strong> {db.company.terms}
                </div>
              )}
            </div>
            <div className="sm:col-span-5 p-4 flex flex-col justify-between min-h-[110px] text-right">
              <div className="font-semibold">For {db.company.name}</div>
              <div className="pt-8 border-t border-dashed border-slate-400 text-[11px] text-slate-600">
                Authorised Signatory
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
