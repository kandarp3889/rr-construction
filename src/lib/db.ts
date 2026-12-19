import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { AppDatabase, CompanySettings, Item, Party, Voucher, VoucherLineItem } from "./types";
import { createSeedData } from "./seed";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "rr-construction.db");

declare global {
  var __rrConstructionDb: DatabaseSync | undefined;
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

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'Accountant',
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS company (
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
    );

    CREATE TABLE IF NOT EXISTS parties (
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
    );

    CREATE TABLE IF NOT EXISTS items (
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
    );

    CREATE TABLE IF NOT EXISTS vouchers (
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
    );

    CREATE TABLE IF NOT EXISTS voucher_items (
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
    );
  `);
}

function seedAccountingData(db: DatabaseSync, data: AppDatabase) {
  const insertCompany = db.prepare(`
    INSERT OR REPLACE INTO company (
      id, name, tagline, address, city, state, state_code, pincode, gstin,
      phone, email, financial_year, invoice_prefix, purchase_prefix,
      receipt_prefix, payment_prefix, bank_name, bank_account, bank_ifsc, terms
    ) VALUES (
      1, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?
    )
  `);

  const c = data.company;
  insertCompany.run(
    c.name, c.tagline, c.address, c.city, c.state, c.stateCode, c.pincode, c.gstin,
    c.phone, c.email, c.financialYear, c.invoicePrefix, c.purchasePrefix,
    c.receiptPrefix, c.paymentPrefix, c.bankName, c.bankAccount, c.bankIfsc, c.terms
  );

  const insertParty = db.prepare(`
    INSERT INTO parties (
      id, name, type, gstin, phone, email, address, state, state_code,
      opening_balance, opening_side, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of data.parties) {
    insertParty.run(
      p.id, p.name, p.type, p.gstin, p.phone, p.email, p.address,
      p.state, p.stateCode, p.openingBalance, p.openingSide, p.createdAt
    );
  }

  const insertItem = db.prepare(`
    INSERT INTO items (
      id, name, sku, hsn, unit, gst_rate, sale_rate, purchase_rate,
      opening_stock, low_stock_alert, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const it of data.items) {
    insertItem.run(
      it.id, it.name, it.sku, it.hsn, it.unit, it.gstRate,
      it.saleRate, it.purchaseRate, it.openingStock, it.lowStockAlert, it.createdAt
    );
  }

  const insertVoucher = db.prepare(`
    INSERT INTO vouchers (
      id, number, type, date, party_id, party_name, party_gstin,
      party_state, party_state_code, contra_account_id, payment_mode,
      reference_no, is_inter_state, subtotal, total_taxable, total_cgst,
      total_sgst, total_igst, round_off, grand_total, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertLine = db.prepare(`
    INSERT INTO voucher_items (
      id, voucher_id, item_id, item_name, hsn, unit, qty, rate,
      discount_pct, gst_rate, taxable_value, cgst, sgst, igst, line_total
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const v of data.vouchers) {
    insertVoucher.run(
      v.id, v.number, v.type, v.date, v.partyId, v.partyName, v.partyGstin,
      v.partyState, v.partyStateCode, v.contraAccountId ?? null, v.paymentMode ?? null,
      v.referenceNo ?? null, v.isInterState ? 1 : 0, v.subtotal, v.totalTaxable,
      v.totalCgst, v.totalSgst, v.totalIgst, v.roundOff, v.grandTotal, v.notes, v.createdAt
    );
    for (const ln of v.items) {
      insertLine.run(
        ln.id, v.id, ln.itemId, ln.itemName, ln.hsn, ln.unit, ln.qty, ln.rate,
        ln.discountPct, ln.gstRate, ln.taxableValue, ln.cgst, ln.sgst, ln.igst, ln.lineTotal
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__rrConstructionDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);

    const companyCount = db.prepare("SELECT COUNT(*) AS cnt FROM company").get() as { cnt: number };
    if (companyCount.cnt === 0) {
      db.exec("BEGIN");
      try {
        seedAccountingData(db, createSeedData());
        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    }

    globalThis.__rrConstructionDb = db;
  }
  return globalThis.__rrConstructionDb;
}

export function readFullDatabase(db: DatabaseSync): AppDatabase {
  const cRow = db.prepare("SELECT * FROM company WHERE id = 1").get() as Record<string, string>;
  const company: CompanySettings = {
    name: cRow.name,
    tagline: cRow.tagline,
    address: cRow.address,
    city: cRow.city,
    state: cRow.state,
    stateCode: cRow.state_code,
    pincode: cRow.pincode,
    gstin: cRow.gstin,
    phone: cRow.phone,
    email: cRow.email,
    financialYear: cRow.financial_year,
    invoicePrefix: cRow.invoice_prefix,
    purchasePrefix: cRow.purchase_prefix,
    receiptPrefix: cRow.receipt_prefix,
    paymentPrefix: cRow.payment_prefix,
    bankName: cRow.bank_name,
    bankAccount: cRow.bank_account,
    bankIfsc: cRow.bank_ifsc,
    terms: cRow.terms,
  };

  const pRows = db.prepare("SELECT * FROM parties ORDER BY name ASC").all() as Record<string, unknown>[];
  const parties: Party[] = pRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    type: r.type as Party["type"],
    gstin: String(r.gstin),
    phone: String(r.phone),
    email: String(r.email),
    address: String(r.address),
    state: String(r.state),
    stateCode: String(r.state_code),
    openingBalance: Number(r.opening_balance),
    openingSide: r.opening_side as Party["openingSide"],
    createdAt: String(r.created_at),
  }));

  const iRows = db.prepare("SELECT * FROM items ORDER BY name ASC").all() as Record<string, unknown>[];
  const items: Item[] = iRows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    sku: String(r.sku),
    hsn: String(r.hsn),
    unit: String(r.unit),
    gstRate: Number(r.gst_rate),
    saleRate: Number(r.sale_rate),
    purchaseRate: Number(r.purchase_rate),
    openingStock: Number(r.opening_stock),
    lowStockAlert: Number(r.low_stock_alert),
    createdAt: String(r.created_at),
  }));

  const lRows = db.prepare("SELECT * FROM voucher_items").all() as Record<string, unknown>[];
  const linesByVoucher = new Map<string, VoucherLineItem[]>();
  for (const r of lRows) {
    const vid = String(r.voucher_id);
    const list = linesByVoucher.get(vid) ?? [];
    list.push({
      id: String(r.id),
      itemId: String(r.item_id),
      itemName: String(r.item_name),
      hsn: String(r.hsn),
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

  const vRows = db
    .prepare("SELECT * FROM vouchers ORDER BY date DESC, created_at DESC")
    .all() as Record<string, unknown>[];
  const vouchers: Voucher[] = vRows.map((r) => {
    const id = String(r.id);
    return {
      id,
      number: String(r.number),
      type: r.type as Voucher["type"],
      date: String(r.date),
      partyId: String(r.party_id),
      partyName: String(r.party_name),
      partyGstin: String(r.party_gstin),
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
      notes: String(r.notes),
      createdAt: String(r.created_at),
    };
  });

  return { company, parties, items, vouchers };
}

export function replaceAccountingData(db: DatabaseSync, data: AppDatabase) {
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM voucher_items; DELETE FROM vouchers; DELETE FROM items; DELETE FROM parties;");
    seedAccountingData(db, data);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
