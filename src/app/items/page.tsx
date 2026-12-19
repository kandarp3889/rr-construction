"use client";

import React, { useMemo, useState } from "react";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { getItemStock } from "@/lib/accounting";
import { formatINR } from "@/lib/format";
import type { Item } from "@/lib/types";
import { ModalDialog } from "@/components/ModalDialog";

const UNITS = ["NOS", "PCS", "BOX", "COIL", "KG", "MTR", "LTR", "SET"];
const GST_RATES = [0, 5, 12, 18, 28];

const EMPTY_FORM = {
  name: "",
  sku: "",
  hsn: "",
  unit: "NOS",
  gstRate: 18,
  saleRate: 0,
  purchaseRate: 0,
  openingStock: 0,
  lowStockAlert: 10,
};

export default function ItemsPage() {
  const { db, saveItem, deleteItem } = useStore();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const enriched = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.items
      .filter((it) =>
        q
          ? it.name.toLowerCase().includes(q) ||
            it.hsn.toLowerCase().includes(q) ||
            it.sku.toLowerCase().includes(q)
          : true
      )
      .map((item) => ({ item, stock: getItemStock(item, db.vouchers) }))
      .sort((a, b) => a.item.name.localeCompare(b.item.name));
  }, [db.items, db.vouchers, search]);

  const totalInventoryValue = useMemo(() => {
    return enriched.reduce(
      (sum, row) => sum + Math.max(0, row.stock) * row.item.purchaseRate,
      0
    );
  }, [enriched]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (it: Item) => {
    setEditingId(it.id);
    setForm({
      name: it.name,
      sku: it.sku,
      hsn: it.hsn,
      unit: it.unit,
      gstRate: it.gstRate,
      saleRate: it.saleRate,
      purchaseRate: it.purchaseRate,
      openingStock: it.openingStock,
      lowStockAlert: it.lowStockAlert,
    });
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    saveItem({
      id: editingId ?? undefined,
      ...form,
      name: form.name.trim(),
      hsn: form.hsn.trim(),
      sku: form.sku.trim().toUpperCase(),
      gstRate: Number(form.gstRate),
      saleRate: Math.max(0, Number(form.saleRate) || 0),
      purchaseRate: Math.max(0, Number(form.purchaseRate) || 0),
      openingStock: Number(form.openingStock) || 0,
      lowStockAlert: Math.max(0, Number(form.lowStockAlert) || 0),
    });
    setModalOpen(false);
  };

  const handleDelete = (it: Item) => {
    if (!window.confirm(`Delete "${it.name}"?`)) return;
    const res = deleteItem(it.id);
    if (!res.ok && res.error) {
      window.alert(res.error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Items &amp; Inventory
          </h1>
          <p className="text-sm text-slate-500">
            HSN-coded stock master · Est. stock value:{" "}
            <strong className="text-slate-800 tabular-nums">
              {formatINR(totalInventoryValue)}
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-blue-700 text-white hover:bg-blue-800 shadow-sm self-start"
        >
          <Plus className="w-4 h-4" /> Add Item
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item name, HSN, or SKU..."
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
          />
        </div>
        <div className="text-xs text-slate-500 shrink-0">
          {enriched.length} item{enriched.length === 1 ? "" : "s"}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div tabIndex={0} role="region" aria-label="Items inventory table" className="table-wrapper">
          <table className="data-table text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 border-b border-slate-200">Item Name</th>
                <th className="px-4 py-3 border-b border-slate-200">HSN</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">GST %</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Purchase Rate</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Sale Rate</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Live Stock</th>
                <th className="px-4 py-3 border-b border-slate-200 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enriched.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No matching items found.
                  </td>
                </tr>
              ) : (
                enriched.map(({ item, stock }) => {
                  const isLow = stock <= item.lowStockAlert;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{item.name}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {item.sku || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {item.hsn || "—"}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {item.gstRate}%
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                        {formatINR(item.purchaseRate)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900">
                        {formatINR(item.saleRate)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md text-xs font-semibold tabular-nums border ${
                            stock <= 0
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : isLow
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          {stock} {item.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            title="Edit item"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Delete item"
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

      {/* Add / Edit Item Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Item" : "Add New Inventory Item"}
        subtitle="Configure HSN code, GST slab, rates, and opening stock."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Item Name *
              </label>
              <input
                type="text"
                autoFocus
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., FR PVC Copper Cable 1.5 sqmm"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">SKU</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                placeholder="CBL-15-FR"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">HSN Code</label>
              <input
                type="text"
                value={form.hsn}
                onChange={(e) => setForm({ ...form, hsn: e.target.value })}
                placeholder="8544"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GST Rate (%)
              </label>
              <select
                value={form.gstRate}
                onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              >
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}% GST
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Purchase Rate (₹)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.purchaseRate}
                onChange={(e) =>
                  setForm({ ...form, purchaseRate: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sale Rate (₹)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.saleRate}
                onChange={(e) => setForm({ ...form, saleRate: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Opening Stock
              </label>
              <input
                type="number"
                step="0.01"
                value={form.openingStock}
                onChange={(e) =>
                  setForm({ ...form, openingStock: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low Stock Alert At
              </label>
              <input
                type="number"
                min={0}
                value={form.lowStockAlert}
                onChange={(e) =>
                  setForm({ ...form, lowStockAlert: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm tabular-nums rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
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
              {editingId ? "Save Changes" : "Create Item"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
