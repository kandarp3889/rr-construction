"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { AppDatabase, CompanySettings, Item, Party, Voucher } from "./types";
import { createSeedData } from "./seed";
import { uid } from "./format";
import { useAuth } from "./auth";

interface StoreContextValue {
  db: AppDatabase;
  hydrated: boolean;
  updateCompany: (company: CompanySettings) => void;
  saveParty: (party: Omit<Party, "id" | "createdAt"> & { id?: string }) => Party;
  deleteParty: (id: string) => { ok: boolean; error?: string };
  saveItem: (item: Omit<Item, "id" | "createdAt"> & { id?: string }) => Item;
  deleteItem: (id: string) => { ok: boolean; error?: string };
  saveVoucher: (voucher: Omit<Voucher, "id" | "createdAt"> & { id?: string }) => Voucher;
  deleteVoucher: (id: string) => void;
  importDatabase: (data: AppDatabase) => { ok: boolean; error?: string };
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, hydrated: authHydrated } = useAuth();
  const [db, setDb] = useState<AppDatabase>(() => createSeedData());
  const [hydrated, setHydrated] = useState(false);

  const reloadFromServer = useCallback(async () => {
    try {
      const res = await fetch("/api/db", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as AppDatabase;
        setDb(data);
      }
    } catch {
      // Keep current state on transient error
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!authHydrated) return;
    if (!user) {
      setHydrated(true);
      return;
    }
    reloadFromServer();
  }, [authHydrated, user, reloadFromServer]);

  const updateCompany = useCallback((company: CompanySettings) => {
    setDb((prev) => ({ ...prev, company }));
    fetch("/api/company", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(company),
    }).catch(() => {});
  }, []);

  const saveParty = useCallback(
    (input: Omit<Party, "id" | "createdAt"> & { id?: string }): Party => {
      const now = new Date().toISOString();
      const existing = input.id ? db.parties.find((p) => p.id === input.id) : undefined;
      const saved: Party = {
        ...input,
        id: input.id ?? uid("p"),
        createdAt: existing?.createdAt ?? now,
      };
      setDb((prev) => {
        const idx = prev.parties.findIndex((p) => p.id === saved.id);
        if (idx >= 0) {
          const next = [...prev.parties];
          next[idx] = saved;
          return { ...prev, parties: next };
        }
        return { ...prev, parties: [...prev.parties, saved] };
      });
      fetch("/api/parties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved),
      }).catch(() => {});
      return saved;
    },
    [db.parties]
  );

  const deleteParty = useCallback(
    (id: string) => {
      const used = db.vouchers.some((v) => v.partyId === id || v.contraAccountId === id);
      if (used) {
        return {
          ok: false,
          error: "Cannot delete this party because it is referenced in existing vouchers.",
        };
      }
      setDb((prev) => ({
        ...prev,
        parties: prev.parties.filter((p) => p.id !== id),
      }));
      fetch(`/api/parties/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
      return { ok: true };
    },
    [db.vouchers]
  );

  const saveItem = useCallback(
    (input: Omit<Item, "id" | "createdAt"> & { id?: string }): Item => {
      const now = new Date().toISOString();
      const existing = input.id ? db.items.find((it) => it.id === input.id) : undefined;
      const saved: Item = {
        ...input,
        id: input.id ?? uid("i"),
        createdAt: existing?.createdAt ?? now,
      };
      setDb((prev) => {
        const idx = prev.items.findIndex((it) => it.id === saved.id);
        if (idx >= 0) {
          const next = [...prev.items];
          next[idx] = saved;
          return { ...prev, items: next };
        }
        return { ...prev, items: [...prev.items, saved] };
      });
      fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved),
      }).catch(() => {});
      return saved;
    },
    [db.items]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const used = db.vouchers.some((v) => v.items.some((line) => line.itemId === id));
      if (used) {
        return {
          ok: false,
          error: "Cannot delete this item because it is used in existing invoices.",
        };
      }
      setDb((prev) => ({
        ...prev,
        items: prev.items.filter((it) => it.id !== id),
      }));
      fetch(`/api/items/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
      return { ok: true };
    },
    [db.vouchers]
  );

  const saveVoucher = useCallback(
    (input: Omit<Voucher, "id" | "createdAt"> & { id?: string }): Voucher => {
      const voucher: Voucher = {
        ...input,
        id: input.id ?? uid("v"),
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => {
        const idx = prev.vouchers.findIndex((v) => v.id === voucher.id);
        if (idx >= 0) {
          const next = [...prev.vouchers];
          next[idx] = { ...prev.vouchers[idx], ...voucher };
          return { ...prev, vouchers: next };
        }
        return { ...prev, vouchers: [voucher, ...prev.vouchers] };
      });
      fetch("/api/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(voucher),
      }).catch(() => {});
      return voucher;
    },
    []
  );

  const deleteVoucher = useCallback((id: string) => {
    setDb((prev) => ({
      ...prev,
      vouchers: prev.vouchers.filter((v) => v.id !== id),
    }));
    fetch(`/api/vouchers/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
  }, []);

  const importDatabase = useCallback((data: AppDatabase) => {
    if (
      !data ||
      !data.company ||
      !Array.isArray(data.parties) ||
      !Array.isArray(data.items) ||
      !Array.isArray(data.vouchers)
    ) {
      return { ok: false, error: "Invalid backup JSON format." };
    }
    setDb(data);
    fetch("/api/db/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(async (res) => {
        if (res.ok) setDb(await res.json());
      })
      .catch(() => {});
    return { ok: true };
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setDb(fresh);
    fetch("/api/db/reset", { method: "POST" })
      .then(async (res) => {
        if (res.ok) setDb(await res.json());
      })
      .catch(() => {});
  }, []);

  return (
    <StoreContext.Provider
      value={{
        db,
        hydrated,
        updateCompany,
        saveParty,
        deleteParty,
        saveItem,
        deleteItem,
        saveVoucher,
        deleteVoucher,
        importDatabase,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
