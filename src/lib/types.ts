export type PartyType = "DEBTOR" | "CREDITOR" | "BANK" | "CASH";

export type BalanceSide = "DR" | "CR";

export type VoucherType = "SALES" | "PURCHASE" | "RECEIPT" | "PAYMENT";

export interface CompanySettings {
  name: string;
  tagline: string;
  address: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  gstin: string;
  phone: string;
  email: string;
  financialYear: string;
  invoicePrefix: string;
  purchasePrefix: string;
  receiptPrefix: string;
  paymentPrefix: string;
  bankName: string;
  bankAccount: string;
  bankIfsc: string;
  terms: string;
}

export interface Party {
  id: string;
  name: string;
  type: PartyType;
  gstin: string;
  phone: string;
  email: string;
  address: string;
  state: string;
  stateCode: string;
  openingBalance: number;
  openingSide: BalanceSide;
  createdAt: string;
}

export interface Item {
  id: string;
  name: string;
  sku: string;
  hsn: string;
  unit: string;
  gstRate: number;
  saleRate: number;
  purchaseRate: number;
  openingStock: number;
  lowStockAlert: number;
  createdAt: string;
}

export interface VoucherLineItem {
  id: string;
  itemId: string;
  itemName: string;
  hsn: string;
  unit: string;
  qty: number;
  rate: number;
  discountPct: number;
  gstRate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  lineTotal: number;
}

export interface Voucher {
  id: string;
  number: string;
  type: VoucherType;
  date: string; // YYYY-MM-DD
  partyId: string;
  partyName: string;
  partyGstin: string;
  partyState: string;
  partyStateCode: string;
  /** Used by RECEIPT and PAYMENT vouchers to indicate Cash/Bank ledger */
  contraAccountId?: string;
  paymentMode?: "CASH" | "BANK" | "UPI" | "CHEQUE";
  referenceNo?: string;
  isInterState: boolean;
  items: VoucherLineItem[];
  subtotal: number;
  totalTaxable: number;
  totalCgst: number;
  totalSgst: number;
  totalIgst: number;
  roundOff: number;
  grandTotal: number;
  notes: string;
  createdAt: string;
}

export interface AppDatabase {
  company: CompanySettings;
  parties: Party[];
  items: Item[];
  vouchers: Voucher[];
}

export const INDIAN_STATES: { name: string; code: string }[] = [
  { name: "Andhra Pradesh", code: "37" },
  { name: "Assam", code: "18" },
  { name: "Bihar", code: "10" },
  { name: "Chhattisgarh", code: "22" },
  { name: "Delhi", code: "07" },
  { name: "Goa", code: "30" },
  { name: "Gujarat", code: "24" },
  { name: "Haryana", code: "06" },
  { name: "Himachal Pradesh", code: "02" },
  { name: "Jammu & Kashmir", code: "01" },
  { name: "Jharkhand", code: "20" },
  { name: "Karnataka", code: "29" },
  { name: "Kerala", code: "32" },
  { name: "Madhya Pradesh", code: "23" },
  { name: "Maharashtra", code: "27" },
  { name: "Odisha", code: "21" },
  { name: "Punjab", code: "03" },
  { name: "Rajasthan", code: "08" },
  { name: "Tamil Nadu", code: "33" },
  { name: "Telangana", code: "36" },
  { name: "Uttar Pradesh", code: "09" },
  { name: "Uttarakhand", code: "05" },
  { name: "West Bengal", code: "19" },
];
