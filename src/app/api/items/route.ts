import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";
import type { Item } from "@/lib/types";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const it = (await req.json()) as Item;
    if (!it.id || !it.name) {
      return NextResponse.json({ error: "Item id and name are required." }, { status: 400 });
    }
    const db = await getDb();
    await db.execute({
      sql: `INSERT INTO items (
        id, name, sku, hsn, unit, gst_rate, sale_rate, purchase_rate,
        opening_stock, low_stock_alert, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        sku = excluded.sku,
        hsn = excluded.hsn,
        unit = excluded.unit,
        gst_rate = excluded.gst_rate,
        sale_rate = excluded.sale_rate,
        purchase_rate = excluded.purchase_rate,
        opening_stock = excluded.opening_stock,
        low_stock_alert = excluded.low_stock_alert`,
      args: [
        it.id, it.name, it.sku ?? "", it.hsn ?? "", it.unit,
        Number(it.gstRate) || 0, Number(it.saleRate) || 0,
        Number(it.purchaseRate) || 0, Number(it.openingStock) || 0,
        Number(it.lowStockAlert) || 0, it.createdAt ?? new Date().toISOString(),
      ],
    });
    return NextResponse.json({ item: it });
  } catch (err) {
    console.error("Save item error:", err);
    return NextResponse.json({ error: "Failed to save item." }, { status: 500 });
  }
}
