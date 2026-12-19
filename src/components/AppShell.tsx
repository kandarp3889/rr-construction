"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Package,
  FileText,
  BookOpen,
  FileSpreadsheet,
  Settings,
  Plus,
  Menu,
  X,
  Building2,
  Keyboard,
  LogOut,
  UserCircle2,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useAuth } from "@/lib/auth";

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard, key: "Alt+D" }],
  },
  {
    label: "Masters",
    items: [
      { href: "/parties", label: "Parties & Ledgers", icon: Users },
      { href: "/items", label: "Items & Stock", icon: Package },
    ],
  },
  {
    label: "Transactions",
    items: [
      { href: "/vouchers", label: "All Vouchers", icon: FileText },
      { href: "/vouchers/new?type=SALES", label: "New Sales Invoice", icon: Plus, key: "Alt+S" },
      { href: "/vouchers/new?type=PURCHASE", label: "New Purchase Bill", icon: Plus, key: "Alt+P" },
    ],
  },
  {
    label: "Reports",
    items: [
      { href: "/reports/ledger", label: "Account Ledger", icon: BookOpen, key: "Alt+L" },
      { href: "/reports/gst", label: "GST Summary", icon: FileSpreadsheet },
    ],
  },
  {
    label: "System",
    items: [{ href: "/settings", label: "Company Settings", icon: Settings }],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { db } = useStore();
  const { user, hydrated: authHydrated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAuthPage = pathname === "/login" || pathname === "/register";

  // Redirect unauthenticated users to /login
  useEffect(() => {
    if (authHydrated && !user && !isAuthPage) {
      router.replace("/login");
    }
  }, [authHydrated, user, isAuthPage, router]);

  // Miracle-style Alt keyboard shortcuts
  useEffect(() => {
    if (isAuthPage || !user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === "d") {
        e.preventDefault();
        router.push("/");
      } else if (key === "s") {
        e.preventDefault();
        router.push("/vouchers/new?type=SALES");
      } else if (key === "p") {
        e.preventDefault();
        router.push("/vouchers/new?type=PURCHASE");
      } else if (key === "r") {
        e.preventDefault();
        router.push("/vouchers/new?type=RECEIPT");
      } else if (key === "y") {
        e.preventDefault();
        router.push("/vouchers/new?type=PAYMENT");
      } else if (key === "l") {
        e.preventDefault();
        router.push("/reports/ledger");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, isAuthPage, user]);

  // Render full-screen login / register pages without dashboard chrome
  if (isAuthPage) {
    return <>{children}</>;
  }

  // Wait for auth hydration / redirect cleanly
  if (!authHydrated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f3f5f9] text-sm text-slate-500">
        Loading R R Construction...
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.includes("?")) return false;
    return pathname === href || pathname.startsWith(href + "/");
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0f1f3d] text-slate-200">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-white/10">
        <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center text-white font-bold text-sm shadow-sm shrink-0">
          RR
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-white text-sm tracking-tight leading-tight truncate">
            R R Construction
          </div>
          <div className="text-[11px] text-slate-400 leading-tight">
            Accounting &amp; GST
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="ml-auto lg:hidden p-1 rounded text-slate-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Active Company Chip */}
      <div className="mx-3 mt-3 px-3 py-2.5 rounded-lg bg-white/5 border border-white/10">
        <div className="flex items-center gap-2 text-xs font-medium text-white truncate">
          <Building2 className="w-3.5 h-3.5 text-blue-300 shrink-0" />
          <span className="truncate">{db.company.name}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
          <span>FY {db.company.financialYear}</span>
          <span className="font-mono text-[10px] text-blue-200">
            {db.company.stateCode}-{db.company.state.slice(0, 3).toUpperCase()}
          </span>
        </div>
      </div>

      {/* Nav Groups */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                        active
                          ? "bg-blue-600 text-white font-medium shadow-sm"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0 opacity-90" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {"key" in item && item.key && (
                        <kbd className="hidden xl:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/25 text-slate-300">
                          {item.key}
                        </kbd>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* User Profile & Logout */}
      <div className="px-3 py-3 border-t border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg bg-white/5">
          <div className="flex items-center gap-2 min-w-0">
            <UserCircle2 className="w-5 h-5 text-blue-300 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {user.name}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {user.role} · {user.email}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
        <div className="px-2 text-[11px] text-slate-400 flex items-center gap-2">
          <Keyboard className="w-3.5 h-3.5 shrink-0" />
          <span>Alt+S Sales · Alt+R Receipt</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f3f5f9]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {db.company.name}
              </div>
              <div className="hidden sm:block text-[11px] text-slate-500 font-mono truncate">
                GSTIN: {db.company.gstin || "Unregistered"} · FY {db.company.financialYear}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/vouchers/new?type=RECEIPT"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors"
            >
              + Receipt
            </Link>
            <Link
              href="/vouchers/new?type=SALES"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 shadow-sm transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              New Invoice
            </Link>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
