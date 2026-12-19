"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Printer, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { formatDate, formatINR } from "@/lib/format";
import type { VoucherType } from "@/lib/types";
import { VoucherBadge } from "@/components/VoucherBadge";

export default function VouchersPage() {
  const { db, deleteVoucher } = useStore();
  const [filterType, setFilterType] = useState<"ALL" | VoucherType>("ALL");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.vouchers]
      .filter((v) => (filterType === "ALL" ? true : v.type === filterType))
      .filter((v) =>
        q
          ? v.number.toLowerCase().includes(q) ||
            v.partyName.toLowerCase().includes(q) ||
            v.notes.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [db.vouchers, filterType, search]);

  const totalAmount = useMemo(
    () => filtered.reduce((s, v) => s + v.grandTotal, 0),
    [filtered]
  );

  const handleDelete = (id: string, number: string) => {
    if (!window.confirm(`Delete voucher ${number}? This will update party ledger and stock.`)) {
      return;
    }
    deleteVoucher(id);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Vouchers Register
          </h1>
          <p className="text-sm text-slate-500">
            {filtered.length} voucher{filtered.length === 1 ? "" : "s"} · Total{" "}
            <strong className="text-slate-800 tabular-nums">
              {formatINR(totalAmount)}
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/vouchers/new?type=SALES"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> Sales
          </Link>
          <Link
            href="/vouchers/new?type=PURCHASE"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" /> Purchase
          </Link>
          <Link
            href="/vouchers/new?type=RECEIPT"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
          >
            + Receipt
          </Link>
          <Link
            href="/vouchers/new?type=PAYMENT"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100"
          >
            + Payment
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "SALES", "PURCHASE", "RECEIPT", "PAYMENT"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                filterType === t
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t === "ALL" ? "All" : t[0] + t.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search voucher #, party, notes..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Vouchers register table" className="table-wrapper">
          <table className="data-table text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 border-b border-slate-200">Date</th>
                <th className="px-4 py-3 border-b border-slate-200">Voucher #</th>
                <th className="px-4 py-3 border-b border-slate-200">Type</th>
                <th className="px-4 py-3 border-b border-slate-200">Party</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Taxable</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">GST</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Grand Total</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    No vouchers match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const tax = v.totalCgst + v.totalSgst + v.totalIgst;
                  return (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {formatDate(v.date)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-700 whitespace-nowrap">
                        <Link href={`/vouchers/${v.id}`} className="hover:underline">
                          {v.number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <VoucherBadge type={v.type} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{v.partyName}</div>
                        {v.isInterState && (v.type === "SALES" || v.type === "PURCHASE") && (
                          <div className="text-[11px] text-indigo-600 font-medium">
                            Inter-state (IGST)
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                        {v.type === "SALES" || v.type === "PURCHASE"
                          ? formatINR(v.totalTaxable)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                        {tax > 0 ? formatINR(tax) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap text-slate-900">
                        {formatINR(v.grandTotal)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/vouchers/${v.id}`}
                            title="View & Print"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50"
                          >
                            <Printer className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(v.id, v.number)}
                            title="Delete voucher"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
