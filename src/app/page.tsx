"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingCart,
  ArrowDownLeft,
  ArrowUpRight,
  Landmark,
  ReceiptIndianRupee,
  AlertTriangle,
  Plus,
  BookOpen,
  FileSpreadsheet,
  ArrowRight,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { getDashboardStats } from "@/lib/accounting";
import { formatDate, formatINR } from "@/lib/format";
import { VoucherBadge } from "@/components/VoucherBadge";

export default function DashboardPage() {
  const { db } = useStore();

  const stats = useMemo(
    () => getDashboardStats(db.parties, db.items, db.vouchers),
    [db.parties, db.items, db.vouchers]
  );

  const recentVouchers = useMemo(() => {
    return [...db.vouchers]
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      })
      .slice(0, 8);
  }, [db.vouchers]);

  const kpis = [
    {
      label: "Total Sales",
      value: formatINR(stats.totalSales),
      sub: `${db.vouchers.filter((v) => v.type === "SALES").length} invoices`,
      icon: TrendingUp,
      accent: "text-blue-700 bg-blue-50 border-blue-100",
    },
    {
      label: "Total Purchases",
      value: formatINR(stats.totalPurchases),
      sub: `${db.vouchers.filter((v) => v.type === "PURCHASE").length} bills`,
      icon: ShoppingCart,
      accent: "text-amber-700 bg-amber-50 border-amber-100",
    },
    {
      label: "Sundry Receivables (Dr)",
      value: formatINR(stats.totalReceivables),
      sub: "To collect from debtors",
      icon: ArrowDownLeft,
      accent: "text-emerald-700 bg-emerald-50 border-emerald-100",
    },
    {
      label: "Sundry Payables (Cr)",
      value: formatINR(stats.totalPayables),
      sub: "Due to creditors",
      icon: ArrowUpRight,
      accent: "text-rose-700 bg-rose-50 border-rose-100",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome / Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Financial snapshot for {db.company.name} (FY {db.company.financialYear})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/vouchers/new?type=SALES"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" /> Sales (Alt+S)
          </Link>
          <Link
            href="/vouchers/new?type=PURCHASE"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-800 border border-slate-300 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" /> Purchase (Alt+P)
          </Link>
          <Link
            href="/vouchers/new?type=RECEIPT"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
          >
            Receipt (Alt+R)
          </Link>
          <Link
            href="/vouchers/new?type=PAYMENT"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100"
          >
            Payment (Alt+Y)
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">{k.label}</p>
                <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums tracking-tight truncate">
                  {k.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
              </div>
              <div className={`p-2.5 rounded-lg border shrink-0 ${k.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Strip: Cash/Bank + GST Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">
                Cash &amp; Bank Balance
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(stats.cashAndBank)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Receipts {formatINR(stats.totalReceipts)} · Payments {formatINR(stats.totalPayments)}
              </p>
            </div>
          </div>
          <Link
            href="/reports/ledger"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" /> Ledger
          </Link>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {stats.netGstPayable > 0 ? "Net GST Payable (Est.)" : "ITC Carry Forward (Est.)"}
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {formatINR(stats.netGstPayable > 0 ? stats.netGstPayable : stats.itcCarryForward)}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                Output {formatINR(stats.outputTax)} · Input {formatINR(stats.inputTax)}
              </p>
            </div>
          </div>
          <Link
            href="/reports/gst"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> GSTR
          </Link>
        </div>
      </div>

      {/* Main Grid: Recent Vouchers + Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Vouchers
              </h2>
              <p className="text-xs text-slate-500">
                Latest invoices, purchases, receipts, and payments
              </p>
            </div>
            <Link
              href="/vouchers"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Recent vouchers"
            className="table-wrapper"
          >
            <table className="data-table text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <th className="px-4 py-2.5 border-b border-slate-200">Date</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Voucher #</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Type</th>
                  <th className="px-4 py-2.5 border-b border-slate-200">Party</th>
                  <th className="px-4 py-2.5 border-b border-slate-200 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentVouchers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      No vouchers yet. Create your first sales invoice!
                    </td>
                  </tr>
                ) : (
                  recentVouchers.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {formatDate(v.date)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs font-medium text-blue-700 whitespace-nowrap">
                        <Link href={`/vouchers/${v.id}`} className="hover:underline">
                          {v.number}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <VoucherBadge type={v.type} />
                      </td>
                      <td className="px-4 py-2.5 text-slate-900 font-medium">
                        {v.partyName}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                        {formatINR(v.grandTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Low Stock Alert Card */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Low Stock Alerts
              </h2>
            </div>
            <Link
              href="/items"
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Inventory
            </Link>
          </div>
          <div className="p-4 flex-1">
            {stats.lowStockItems.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center py-8 text-center">
                <p className="text-sm font-medium text-emerald-700">
                  All items well stocked
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  No inventory item is below its alert threshold.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {stats.lowStockItems.map(({ item, currentStock }) => (
                  <li
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500 font-mono">
                        HSN {item.hsn} · Alert ≤ {item.lowStockAlert} {item.unit}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums shrink-0 ${
                        currentStock <= 0
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {currentStock} {item.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
