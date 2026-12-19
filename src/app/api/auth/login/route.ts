import { NextResponse } from "next/server";
import { getDb, verifyPasswordScrypt } from "@/lib/db";
import { createSession, SESSION_COOKIE } from "@/lib/server-auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both email and password." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const found = await db.execute({
      sql: "SELECT * FROM users WHERE lower(email) = ?",
      args: [email],
    });
    const row = found.rows[0];

    if (
      !row ||
      !verifyPasswordScrypt(password, String(row.salt), String(row.password_hash))
    ) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const { token, expiresAt } = await createSession(String(row.id));
    const res = NextResponse.json({
      user: {
        id: String(row.id),
        name: String(row.name),
        email: String(row.email),
        phone: String(row.phone ?? ""),
        role: String(row.role),
        createdAt: String(row.created_at),
      },
    });
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https://");
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      expires: expiresAt,
    });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    const msg = err instanceof Error ? err.message : "Login failed.";
    const safeMessage =
      msg.includes("TURSO_") ||
      msg.includes("Database not configured") ||
      msg.includes("UNAUTHORIZED") ||
      msg.includes("SQLITE") ||
      msg.includes("URL_") ||
      msg.includes("HTTP")
        ? msg
        : "Login failed. Please check database configuration.";
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
