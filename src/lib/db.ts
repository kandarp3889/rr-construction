import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, type Client, type InStatement } from "@libsql/client/web";
import type { AppDatabase, CompanySettings, Item, Party, Voucher, VoucherLineItem } from "./types";
import { createSeedData } from "./seed";

declare global {
  var __rrLibsqlClient: Client | undefined;
  var __rrLibsqlInitPromise: Promise<void> | undefined;
}

export function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, actualSalt, 64).toString("hex");
  return { salt: actualSalt, hash };
}

export function verifyPasswordScrypt(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function getClient(): Client {
  if (!globalThis.__rrLibsqlClient) {
    const remoteUrl = process.env.TURSO_DATABASE_URL?.trim();
    if (remoteUrl) {
      globalThis.__rrLibsqlClient = createClient({
        url: remoteUrl,
        authToken: process.env.TURSO_AUTH_TOKEN?.trim(),
      });
    } else if (process.env.VERCEL) {
      throw new Error(
        "Database not configured: add TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables and redeploy."
      );
    } else {
      const dataDir = path.join(process.cwd(), "data");
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      // Dynamically load local file client only outside serverless deployments
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createClient: createLocalClient } = require("@libsql/client") as {
        createClient: typeof createClient;
      };
      globalThis.__rrLibsqlClient = createLocalClient({
        url: `file:${path.join(dataDir, "rr-construction.db")}`,
      });
    }
  }
  return globalThis.__rrLibsqlClient;
}

const SCHEMA_STATEMENTS: InStatement[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'Accountant',
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS company (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    name TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL,
    state_code TEXT NOT NULL,
    pincode TEXT NOT NULL DEFAULT '',
    gstin TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    financial_year TEXT NOT NULL,
    invoice_prefix TEXT NOT NULL,
    purchase_prefix TEXT NOT NULL,
    receipt_prefix TEXT NOT NULL,
    payment_prefix TEXT NOT NULL,
    bank_name TEXT NOT NULL DEFAULT '',
    bank_account TEXT NOT NULL DEFAULT '',
    bank_ifsc TEXT NOT NULL DEFAULT '',
    terms TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS parties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    gstin TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL,
    state_code TEXT NOT NULL,
    opening_balance REAL NOT NULL DEFAULT 0,
    opening_side TEXT NOT NULL DEFAULT 'DR',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sku TEXT NOT NULL DEFAULT '',
    hsn TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL,
    gst_rate REAL NOT NULL DEFAULT 18,
    sale_rate REAL NOT NULL DEFAULT 0,
    purchase_rate REAL NOT NULL DEFAULT 0,
    opening_stock REAL NOT NULL DEFAULT 0,
    low_stock_alert REAL NOT NULL DEFAULT 10,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS vouchers (
    id TEXT PRIMARY KEY,
    number TEXT NOT NULL,
    type TEXT NOT NULL,
    date TEXT NOT NULL,
    party_id TEXT NOT NULL,
    party_name TEXT NOT NULL,
    party_gstin TEXT NOT NULL DEFAULT '',
    party_state TEXT NOT NULL,
    party_state_code TEXT NOT NULL,
    contra_account_id TEXT,
    payment_mode TEXT,
    reference_no TEXT,
    is_inter_state INTEGER NOT NULL DEFAULT 0,
    subtotal REAL NOT NULL DEFAULT 0,
    total_taxable REAL NOT NULL DEFAULT 0,
    total_cgst REAL NOT NULL DEFAULT 0,
    total_sgst REAL NOT NULL DEFAULT 0,
    total_igst REAL NOT NULL DEFAULT 0,
    round_off REAL NOT NULL DEFAULT 0,
    grand_total REAL NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS voucher_items (
    id TEXT PRIMARY KEY,
    voucher_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    hsn TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL,
    qty REAL NOT NULL,
    rate REAL NOT NULL,
    discount_pct REAL NOT NULL DEFAULT 0,
    gst_rate REAL NOT NULL DEFAULT 0,
    taxable_value REAL NOT NULL DEFAULT 0,
    cgst REAL NOT NULL DEFAULT 0,
    sgst REAL NOT NULL DEFAULT 0,
    igst REAL NOT NULL DEFAULT 0,
    line_total REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (voucher_id) REFERENCES vouchers(id) ON DELETE CASCADE
  )`,
];

function buildSeedStatements(data: AppDatabase): InStatement[] {
  const c = data.company;
  const stmts: InStatement[] = [
    {
      sql: `INSERT OR REPLACE INTO company (
        id, name, tagline, address, city, state, state_code, pincode, gstin,
        phone, email, financial_year, invoice_prefix, purchase_prefix,
        receipt_prefix, payment_prefix, bank_name, bank_account, bank_ifsc, terms
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        c.name, c.tagline, c.address, c.city, c.state, c.stateCode, c.pincode, c.gstin,
        c.phone, c.email, c.financialYear, c.invoicePrefix, c.purchasePrefix,
        c.receiptPrefix, c.paymentPrefix, c.bankName, c.bankAccount, c.bankIfsc, c.terms,
      ],
    },
  ];

  for (const p of data.parties) {
    stmts.push({
      sql: `INSERT INTO parties (
        id, name, type, gstin, phone, email, address, state, state_code,
        opening_balance, opening_side, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        p.id, p.name, p.type, p.gstin ?? "", p.phone ?? "", p.email ?? "",
        p.address ?? "", p.state, p.stateCode, Number(p.openingBalance) || 0,
        p.openingSide, p.createdAt,
      ],
    });
  }

  for (const it of data.items) {
    stmts.push({
      sql: `INSERT INTO items (
        id, name, sku, hsn, unit, gst_rate, sale_rate, purchase_rate,
        opening_stock, low_stock_alert, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        it.id, it.name, it.sku ?? "", it.hsn ?? "", it.unit,
        Number(it.gstRate) || 0, Number(it.saleRate) || 0, Number(it.purchaseRate) || 0,
        Number(it.openingStock) || 0, Number(it.lowStockAlert) || 0, it.createdAt,
      ],
    });
  }

  for (const v of data.vouchers) {
    stmts.push({
      sql: `INSERT INTO vouchers (
        id, number, type, date, party_id, party_name, party_gstin,
        party_state, party_state_code, contra_account_id, payment_mode,
        reference_no, is_inter_state, subtotal, total_taxable, total_cgst,
        total_sgst, total_igst, round_off, grand_total, notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        v.id, v.number, v.type, v.date, v.partyId, v.partyName, v.partyGstin ?? "",
        v.partyState, v.partyStateCode, v.contraAccountId ?? null, v.paymentMode ?? null,
        v.referenceNo ?? null, v.isInterState ? 1 : 0, v.subtotal, v.totalTaxable,
        v.totalCgst, v.totalSgst, v.totalIgst, v.roundOff, v.grandTotal, v.notes ?? "",
        v.createdAt,
      ],
    });
    for (const ln of v.items ?? []) {
      stmts.push({
        sql: `INSERT INTO voucher_items (
          id, voucher_id, item_id, item_name, hsn, unit, qty, rate,
          discount_pct, gst_rate, taxable_value, cgst, sgst, igst, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          ln.id, v.id, ln.itemId, ln.itemName, ln.hsn ?? "", ln.unit,
          ln.qty, ln.rate, ln.discountPct, ln.gstRate,
          ln.taxableValue, ln.cgst, ln.sgst, ln.igst, ln.lineTotal,
        ],
      });
    }
  }

  return stmts;
}

async function initDb(client: Client) {
  await client.batch(SCHEMA_STATEMENTS, "write");
  const companyRes = await client.execute("SELECT COUNT(*) AS cnt FROM company");
  const count = Number(companyRes.rows[0]?.cnt ?? 0);
  if (count === 0) {
    await client.batch(buildSeedStatements(createSeedData()), "write");
  }
}

export async function getDb(): Promise<Client> {
  const client = getClient();
  if (!globalThis.__rrLibsqlInitPromise) {
    globalThis.__rrLibsqlInitPromise = initDb(client).catch((err) => {
      globalThis.__rrLibsqlInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__rrLibsqlInitPromise;
  return client;
}

export async function readFullDatabase(db: Client): Promise<AppDatabase> {
  const [cRes, pRes, iRes, lRes, vRes] = await Promise.all([
    db.execute("SELECT * FROM company WHERE id = 1"),
    db.execute("SELECT * FROM parties ORDER BY name ASC"),
    db.execute("SELECT * FROM items ORDER BY name ASC"),
    db.execute("SELECT * FROM voucher_items"),
    db.execute("SELECT * FROM vouchers ORDER BY date DESC, created_at DESC"),
  ]);

  const cRow = cRes.rows[0] as Record<string, unknown>;
  const company: CompanySettings = {
    name: String(cRow.name),
    tagline: String(cRow.tagline ?? ""),
    address: String(cRow.address ?? ""),
    city: String(cRow.city ?? ""),
    state: String(cRow.state),
    stateCode: String(cRow.state_code),
    pincode: String(cRow.pincode ?? ""),
    gstin: String(cRow.gstin ?? ""),
    phone: String(cRow.phone ?? ""),
    email: String(cRow.email ?? ""),
    financialYear: String(cRow.financial_year),
    invoicePrefix: String(cRow.invoice_prefix),
    purchasePrefix: String(cRow.purchase_prefix),
    receiptPrefix: String(cRow.receipt_prefix),
    paymentPrefix: String(cRow.payment_prefix),
    bankName: String(cRow.bank_name ?? ""),
    bankAccount: String(cRow.bank_account ?? ""),
    bankIfsc: String(cRow.bank_ifsc ?? ""),
    terms: String(cRow.terms ?? ""),
  };

  const parties: Party[] = pRes.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: String(r.type) as Party["type"],
    gstin: String(r.gstin ?? ""),
    phone: String(r.phone ?? ""),
    email: String(r.email ?? ""),
    address: String(r.address ?? ""),
    state: String(r.state),
    stateCode: String(r.state_code),
    openingBalance: Number(r.opening_balance),
    openingSide: String(r.opening_side) as Party["openingSide"],
    createdAt: String(r.created_at),
  }));

  const items: Item[] = iRes.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    sku: String(r.sku ?? ""),
    hsn: String(r.hsn ?? ""),
    unit: String(r.unit),
    gstRate: Number(r.gst_rate),
    saleRate: Number(r.sale_rate),
    purchaseRate: Number(r.purchase_rate),
    openingStock: Number(r.opening_stock),
    lowStockAlert: Number(r.low_stock_alert),
    createdAt: String(r.created_at),
  }));

  const linesByVoucher = new Map<string, VoucherLineItem[]>();
  for (const r of lRes.rows) {
    const vid = String(r.voucher_id);
    const list = linesByVoucher.get(vid) ?? [];
    list.push({
      id: String(r.id),
      itemId: String(r.item_id),
      itemName: String(r.item_name),
      hsn: String(r.hsn ?? ""),
      unit: String(r.unit),
      qty: Number(r.qty),
      rate: Number(r.rate),
      discountPct: Number(r.discount_pct),
      gstRate: Number(r.gst_rate),
      taxableValue: Number(r.taxable_value),
      cgst: Number(r.cgst),
      sgst: Number(r.sgst),
      igst: Number(r.igst),
      lineTotal: Number(r.line_total),
    });
    linesByVoucher.set(vid, list);
  }

  const vouchers: Voucher[] = vRes.rows.map((r) => {
    const id = String(r.id);
    return {
      id,
      number: String(r.number),
      type: String(r.type) as Voucher["type"],
      date: String(r.date),
      partyId: String(r.party_id),
      partyName: String(r.party_name),
      partyGstin: String(r.party_gstin ?? ""),
      partyState: String(r.party_state),
      partyStateCode: String(r.party_state_code),
      contraAccountId: r.contra_account_id ? String(r.contra_account_id) : undefined,
      paymentMode: r.payment_mode ? (String(r.payment_mode) as Voucher["paymentMode"]) : undefined,
      referenceNo: r.reference_no ? String(r.reference_no) : undefined,
      isInterState: Number(r.is_inter_state) === 1,
      items: linesByVoucher.get(id) ?? [],
      subtotal: Number(r.subtotal),
      totalTaxable: Number(r.total_taxable),
      totalCgst: Number(r.total_cgst),
      totalSgst: Number(r.total_sgst),
      totalIgst: Number(r.total_igst),
      roundOff: Number(r.round_off),
      grandTotal: Number(r.grand_total),
      notes: String(r.notes ?? ""),
      createdAt: String(r.created_at),
    };
  });

  return { company, parties, items, vouchers };
}

export async function replaceAccountingData(db: Client, data: AppDatabase) {
  await db.batch(
    [
      "DELETE FROM voucher_items",
      "DELETE FROM vouchers",
      "DELETE FROM items",
      "DELETE FROM parties",
      ...buildSeedStatements(data),
    ],
    "write"
  );
}
