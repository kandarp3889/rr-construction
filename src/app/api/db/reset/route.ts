import { NextResponse } from "next/server";
import { getDb, readFullDatabase, replaceAccountingData } from "@/lib/db";
import { createSeedData } from "@/lib/seed";
import { getSessionUser } from "@/lib/server-auth";

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  await replaceAccountingData(db, createSeedData());
  return NextResponse.json(await readFullDatabase(db));
}
