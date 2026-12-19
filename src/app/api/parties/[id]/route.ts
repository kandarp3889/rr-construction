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
  const db = getDb();
  const used = db
    .prepare("SELECT COUNT(*) AS cnt FROM vouchers WHERE party_id = ? OR contra_account_id = ?")
    .get(id, id) as { cnt: number };

  if (used.cnt > 0) {
    return NextResponse.json(
      { error: "Cannot delete this party because it is referenced in existing vouchers." },
      { status: 409 }
    );
  }

  db.prepare("DELETE FROM parties WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
