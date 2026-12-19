import type { AppDatabase } from "./types";

export function createSeedData(): AppDatabase {
  return {
    company: {
      name: "R R Construction",
      tagline: "",
      address: "",
      city: "",
      state: "Gujarat",
      stateCode: "24",
      pincode: "",
      gstin: "",
      phone: "",
      email: "",
      financialYear: "2026-27",
      invoicePrefix: "INV-2627-",
      purchasePrefix: "PUR-2627-",
      receiptPrefix: "RCP-2627-",
      paymentPrefix: "PAY-2627-",
      bankName: "",
      bankAccount: "",
      bankIfsc: "",
      terms: "",
    },
    parties: [],
    items: [],
    vouchers: [],
  };
}
