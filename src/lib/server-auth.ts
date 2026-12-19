import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const SESSION_COOKIE = "rr_session";
const SESSION_TTL_DAYS = 7;

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "Admin" | "Accountant" | "Site Manager" | "Viewer";
  createdAt: string;
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.execute({
    sql: "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    args: [token, userId, now.toISOString(), expiresAt.toISOString()],
  });
  return { token, expiresAt };
}

export async function deleteSession(token: string | undefined) {
  if (!token) return;
  const db = await getDb();
  await db.execute({
    sql: "DELETE FROM sessions WHERE token = ?",
    args: [token],
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.phone, u.role, u.created_at, s.expires_at
          FROM sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.token = ?`,
    args: [token],
  });

  const row = res.rows[0];
  if (!row) return null;

  if (new Date(String(row.expires_at)).getTime() < Date.now()) {
    await db.execute({ sql: "DELETE FROM sessions WHERE token = ?", args: [token] });
    return null;
  }

  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    phone: String(row.phone ?? ""),
    role: String(row.role) as SessionUser["role"],
    createdAt: String(row.created_at),
  };
}
