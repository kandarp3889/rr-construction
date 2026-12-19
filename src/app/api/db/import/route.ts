import { NextResponse } from "next/server";
import { getDb, readFullDatabase, replaceAccountingData } from "@/lib/db";
import { getSessionUser } from "@/lib/server-auth";
import type { AppDatabase } from "@/lib/types";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json()) as AppDatabase;
    if (
      !body ||
      !body.company ||
      !Array.isArray(body.parties) ||
      !Array.isArray(body.items) ||
      !Array.isArray(body.vouchers)
    ) {
      return NextResponse.json({ error: "Invalid backup JSON format." }, { status: 400 });
    }
    const db = await getDb();
    await replaceAccountingData(db, body);
    return NextResponse.json(await readFullDatabase(db));
  } catch (err) {
    console.error("Import error:", err);
    return NextResponse.json({ error: "Failed to import backup." }, { status: 500 });
  }
}
