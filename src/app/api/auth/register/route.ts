import { NextResponse } from "next/server";
import { getDb, hashPasswordScrypt } from "@/lib/db";
import { createSession, SESSION_COOKIE } from "@/lib/server-auth";
import { uid } from "@/lib/format";

const ALLOWED_ROLES = new Set(["Admin", "Accountant", "Site Manager", "Viewer"]);

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const roleRaw = String(body.role ?? "Accountant");
    const role = ALLOWED_ROLES.has(roleRaw) ? roleRaw : "Accountant";
    const password = String(body.password ?? "");

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const exists = await db.execute({
      sql: "SELECT id FROM users WHERE lower(email) = ?",
      args: [email],
    });
    if (exists.rows.length > 0) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const id = uid("u");
    const createdAt = new Date().toISOString();
    const { salt, hash } = hashPasswordScrypt(password);

    await db.execute({
      sql: `INSERT INTO users (id, name, email, phone, role, salt, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, name, email, phone, role, salt, hash, createdAt],
    });

    const { token, expiresAt } = await createSession(id);
    const res = NextResponse.json({
      user: { id, name, email, phone, role, createdAt },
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
    console.error("Register error:", err);
    const msg = err instanceof Error ? err.message : "Registration failed.";
    const safeMessage =
      msg.includes("TURSO_") ||
      msg.includes("Database not configured") ||
      msg.includes("UNAUTHORIZED") ||
      msg.includes("SQLITE") ||
      msg.includes("URL_") ||
      msg.includes("HTTP")
        ? msg
        : "Registration failed. Please check database configuration.";
    return NextResponse.json({ error: safeMessage }, { status: 500 });
  }
}
