import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";
import type { CompanySettings } from "@/lib/types";

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const c = (await req.json()) as CompanySettings;
    const db = await getDb();
    await db.execute({
      sql: `UPDATE company SET
        name = ?, tagline = ?, address = ?, city = ?, state = ?, state_code = ?,
        pincode = ?, gstin = ?, phone = ?, email = ?, financial_year = ?,
        invoice_prefix = ?, purchase_prefix = ?, receipt_prefix = ?, payment_prefix = ?,
        bank_name = ?, bank_account = ?, bank_ifsc = ?, terms = ?
      WHERE id = 1`,
      args: [
        c.name, c.tagline, c.address, c.city, c.state, c.stateCode,
        c.pincode, c.gstin, c.phone, c.email, c.financialYear,
        c.invoicePrefix, c.purchasePrefix, c.receiptPrefix, c.paymentPrefix,
        c.bankName, c.bankAccount, c.bankIfsc, c.terms,
      ],
    });
    return NextResponse.json({ company: c });
  } catch (err) {
    console.error("Update company error:", err);
    return NextResponse.json({ error: "Failed to save company settings." }, { status: 500 });
  }
}
