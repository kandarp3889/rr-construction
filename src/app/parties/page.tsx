"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Pencil, Trash2, BookOpen } from "lucide-react";
import { useStore } from "@/lib/store";
import { getPartyBalance } from "@/lib/accounting";
import { formatINR } from "@/lib/format";
import { INDIAN_STATES, type BalanceSide, type Party, type PartyType } from "@/lib/types";
import { ModalDialog } from "@/components/ModalDialog";

const TYPE_LABELS: Record<PartyType, string> = {
  DEBTOR: "Sundry Debtor",
  CREDITOR: "Sundry Creditor",
  BANK: "Bank A/c",
  CASH: "Cash A/c",
};

const EMPTY_FORM = {
  name: "",
  type: "DEBTOR" as PartyType,
  gstin: "",
  phone: "",
  email: "",
  address: "",
  state: "Gujarat",
  stateCode: "24",
  openingBalance: 0,
  openingSide: "DR" as BalanceSide,
};

export default function PartiesPage() {
  const { db, saveParty, deleteParty } = useStore();
  const [filterType, setFilterType] = useState<"ALL" | PartyType>("ALL");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.parties
      .filter((p) => (filterType === "ALL" ? true : p.type === filterType))
      .filter((p) =>
        q
          ? p.name.toLowerCase().includes(q) ||
            p.gstin.toLowerCase().includes(q) ||
            p.state.toLowerCase().includes(q)
          : true
      )
      .map((party) => ({ party, balance: getPartyBalance(party, db.vouchers) }))
      .sort((a, b) => a.party.name.localeCompare(b.party.name));
  }, [db.parties, db.vouchers, filterType, search]);

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      state: db.company.state,
      stateCode: db.company.stateCode,
    });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (p: Party) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      type: p.type,
      gstin: p.gstin,
      phone: p.phone,
      email: p.email,
      address: p.address,
      state: p.state,
      stateCode: p.stateCode,
      openingBalance: p.openingBalance,
      openingSide: p.openingSide,
    });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg("Party name is required.");
      return;
    }
    saveParty({
      id: editingId ?? undefined,
      ...form,
      name: form.name.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      openingBalance: Math.max(0, Number(form.openingBalance) || 0),
    });
    setModalOpen(false);
  };

  const handleDelete = (p: Party) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    const res = deleteParty(p.id);
    if (!res.ok && res.error) {
      window.alert(res.error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Parties &amp; Ledgers
          </h1>
          <p className="text-sm text-slate-500">
            Manage customers, suppliers, cash, and bank accounts with live balances
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm self-start"
        >
          <Plus className="w-4 h-4" /> Add Party
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "DEBTOR", "CREDITOR", "BANK", "CASH"] as const).map((t) => (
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
              {t === "ALL" ? "All Ledgers" : TYPE_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, GSTIN, state..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Parties table" className="table-wrapper">
          <table className="data-table text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 border-b border-slate-200">Party Name</th>
                <th className="px-4 py-3 border-b border-slate-200">Group</th>
                <th className="px-4 py-3 border-b border-slate-200">GSTIN</th>
                <th className="px-4 py-3 border-b border-slate-200">State</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Closing Balance</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enriched.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No matching parties found.
                  </td>
                </tr>
              ) : (
                enriched.map(({ party, balance }) => (
                  <tr key={party.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{party.name}</div>
                      {party.phone && (
                        <div className="text-xs text-slate-500">{party.phone}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                        {TYPE_LABELS[party.type]}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {party.gstin || "—"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">
                      {party.state} ({party.stateCode})
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      <span
                        className={
                          balance.side === "DR" ? "text-emerald-700" : "text-rose-700"
                        }
                      >
                        {formatINR(balance.amount)}{" "}
                        <span className="text-[11px] font-bold">{balance.side}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/reports/ledger?partyId=${party.id}`}
                          title="View Ledger"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50"
                        >
                          <BookOpen className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(party)}
                          title="Edit party"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(party)}
                          title="Delete party"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Party / Ledger" : "Add New Party / Ledger"}
        subtitle="Enter GST and opening balance details for accurate ledger & tax calculation."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Party / Ledger Name *
              </label>
              <input
                type="text"
                autoFocus
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Shree Krishna Traders"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Account Group
              </label>
              <select
                value={form.type}
                onChange={(e) => {
                  const type = e.target.value as PartyType;
                  setForm({
                    ...form,
                    type,
                    openingSide: type === "CREDITOR" ? "CR" : "DR",
                  });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                <option value="DEBTOR">Sundry Debtor (Customer)</option>
                <option value="CREDITOR">Sundry Creditor (Supplier)</option>
                <option value="BANK">Bank Account</option>
                <option value="CASH">Cash Account</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GSTIN
              </label>
              <input
                type="text"
                maxLength={15}
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                placeholder="24AABCU9603R1ZM"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                State (Place of Supply)
              </label>
              <select
                value={form.stateCode}
                onChange={(e) => {
                  const st = INDIAN_STATES.find((s) => s.code === e.target.value);
                  if (st) setForm({ ...form, state: st.name, stateCode: st.code });
                }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.code} - {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98250 XXXXX"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street, Area, City"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Opening Balance (₹)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.openingBalance}
                onChange={(e) =>
                  setForm({ ...form, openingBalance: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Balance Side
              </label>
              <select
                value={form.openingSide}
                onChange={(e) =>
                  setForm({ ...form, openingSide: e.target.value as BalanceSide })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                <option value="DR">Dr (Receivable / Asset)</option>
                <option value="CR">Cr (Payable / Liability)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              {editingId ? "Save Changes" : "Create Party"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
