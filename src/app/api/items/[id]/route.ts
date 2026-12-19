import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = await getDb();
  const res = await db.execute({
    sql: "SELECT COUNT(*) AS cnt FROM voucher_items WHERE item_id = ?",
    args: [id],
  });

  if (Number(res.rows[0]?.cnt ?? 0) > 0) {
    return NextResponse.json(
      { error: "Cannot delete this item because it is used in existing invoices." },
      { status: 409 }
    );
  }

  await db.execute({ sql: "DELETE FROM items WHERE id = ?", args: [id] });
  return NextResponse.json({ ok: true });
}
