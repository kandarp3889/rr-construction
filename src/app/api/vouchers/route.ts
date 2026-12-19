import { NextResponse } from "next/server";
import type { InStatement } from "@libsql/client";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";
import type { Voucher } from "@/lib/types";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const v = (await req.json()) as Voucher;
    if (!v.id || !v.number || !v.partyId) {
      return NextResponse.json({ error: "Missing required voucher fields." }, { status: 400 });
    }
    const db = await getDb();
    const stmts: InStatement[] = [
      {
        sql: `INSERT INTO vouchers (
          id, number, type, date, party_id, party_name, party_gstin,
          party_state, party_state_code, contra_account_id, payment_mode,
          reference_no, is_inter_state, subtotal, total_taxable, total_cgst,
          total_sgst, total_igst, round_off, grand_total, notes, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          number = excluded.number,
          type = excluded.type,
          date = excluded.date,
          party_id = excluded.party_id,
          party_name = excluded.party_name,
          party_gstin = excluded.party_gstin,
          party_state = excluded.party_state,
          party_state_code = excluded.party_state_code,
          contra_account_id = excluded.contra_account_id,
          payment_mode = excluded.payment_mode,
          reference_no = excluded.reference_no,
          is_inter_state = excluded.is_inter_state,
          subtotal = excluded.subtotal,
          total_taxable = excluded.total_taxable,
          total_cgst = excluded.total_cgst,
          total_sgst = excluded.total_sgst,
          total_igst = excluded.total_igst,
          round_off = excluded.round_off,
          grand_total = excluded.grand_total,
          notes = excluded.notes`,
        args: [
          v.id, v.number, v.type, v.date, v.partyId, v.partyName, v.partyGstin ?? "",
          v.partyState, v.partyStateCode, v.contraAccountId ?? null, v.paymentMode ?? null,
          v.referenceNo ?? null, v.isInterState ? 1 : 0, v.subtotal, v.totalTaxable,
          v.totalCgst, v.totalSgst, v.totalIgst, v.roundOff, v.grandTotal, v.notes ?? "",
          v.createdAt ?? new Date().toISOString(),
        ],
      },
      {
        sql: "DELETE FROM voucher_items WHERE voucher_id = ?",
        args: [v.id],
      },
    ];

    for (const ln of v.items ?? []) {
      stmts.push({
        sql: `INSERT INTO voucher_items (
          id, voucher_id, item_id, item_name, hsn, unit, qty, rate,
          discount_pct, gst_rate, taxable_value, cgst, sgst, igst, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          ln.id, v.id, ln.itemId, ln.itemName, ln.hsn ?? "", ln.unit,
          ln.qty, ln.rate, ln.discountPct, ln.gstRate,
          ln.taxableValue, ln.cgst, ln.sgst, ln.igst, ln.lineTotal,
        ],
      });
    }

    await db.batch(stmts, "write");
    return NextResponse.json({ voucher: v });
  } catch (err) {
    console.error("Save voucher error:", err);
    return NextResponse.json({ error: "Failed to save voucher." }, { status: 500 });
  }
}
