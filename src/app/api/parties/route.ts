import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";
import type { Party } from "@/lib/types";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const p = (await req.json()) as Party;
    if (!p.id || !p.name) {
      return NextResponse.json({ error: "Party id and name are required." }, { status: 400 });
    }
    const db = await getDb();
    await db.execute({
      sql: `INSERT INTO parties (
        id, name, type, gstin, phone, email, address, state, state_code,
        opening_balance, opening_side, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        type = excluded.type,
        gstin = excluded.gstin,
        phone = excluded.phone,
        email = excluded.email,
        address = excluded.address,
        state = excluded.state,
        state_code = excluded.state_code,
        opening_balance = excluded.opening_balance,
        opening_side = excluded.opening_side`,
      args: [
        p.id, p.name, p.type, p.gstin ?? "", p.phone ?? "", p.email ?? "",
        p.address ?? "", p.state, p.stateCode,
        Number(p.openingBalance) || 0, p.openingSide, p.createdAt ?? new Date().toISOString(),
      ],
    });
    return NextResponse.json({ party: p });
  } catch (err) {
    console.error("Save party error:", err);
    return NextResponse.json({ error: "Failed to save party." }, { status: 500 });
  }
}
