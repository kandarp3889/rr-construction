import type { Metadata } from "next";
import { Suspense } from "react";
import "./globals.css";
import { StoreProvider } from "@/lib/store";
import { AuthProvider } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "R R Construction — Accounting & GST Billing",
  description:
    "Accounting, inventory, ledger, and GST billing web app for R R Construction.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#f3f5f9] text-slate-900 font-sans">
        <AuthProvider>
          <StoreProvider>
            <Suspense fallback={<div className="min-h-screen bg-[#f3f5f9]" />}>
              <AppShell>{children}</AppShell>
            </Suspense>
          </StoreProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
