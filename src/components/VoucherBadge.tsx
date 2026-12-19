import type { VoucherType } from "@/lib/types";

const STYLES: Record<VoucherType, { label: string; className: string }> = {
  SALES: {
    label: "Sales",
    className: "bg-blue-50 text-blue-700 border-blue-200",
  },
  PURCHASE: {
    label: "Purchase",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  RECEIPT: {
    label: "Receipt",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  PAYMENT: {
    label: "Payment",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export function VoucherBadge({ type }: { type: VoucherType }) {
  const s = STYLES[type];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${s.className}`}
    >
      {s.label}
    </span>
  );
}
