import { describe, expect, it } from "vitest";
import type { Category, Wallet } from "@/db/schema";
import { parseQuickInput } from "../quick-parser";

const mockWallets: Wallet[] = [
  {
    id: "w-cash",
    userId: "u1",
    name: "Tunai",
    type: "cash",
    initialBalance: 0,
    icon: "banknote",
    color: "#10b981",
    isArchived: false,
    createdAt: 1,
  },
  {
    id: "w-bank",
    userId: "u1",
    name: "Rekening Bank",
    type: "bank",
    initialBalance: 0,
    icon: "landmark",
    color: "#3b82f6",
    isArchived: false,
    createdAt: 1,
  },
  {
    id: "w-ewallet",
    userId: "u1",
    name: "E-Wallet",
    type: "ewallet",
    initialBalance: 0,
    icon: "smartphone",
    color: "#8b5cf6",
    isArchived: false,
    createdAt: 1,
  },
];

const mockCategories: Category[] = [
  {
    id: "c-makan",
    userId: "u1",
    name: "Makan & Minum",
    type: "expense",
    icon: "utensils",
    color: "#f97316",
    isSystem: false,
    sortOrder: 1,
    createdAt: 1,
  },
  {
    id: "c-kopi",
    userId: "u1",
    name: "Jajan & Kopi",
    type: "expense",
    icon: "coffee",
    color: "#ec4899",
    isSystem: false,
    sortOrder: 2,
    createdAt: 1,
  },
  {
    id: "c-gaji",
    userId: "u1",
    name: "Gaji",
    type: "income",
    icon: "briefcase",
    color: "#10b981",
    isSystem: false,
    sortOrder: 1,
    createdAt: 1,
  },
];

describe("parseQuickInput", () => {
  it("parses expense with Indonesian amount and wallet/category aliases", () => {
    const parsed = parseQuickInput("kopi 25rb gopay", mockWallets, mockCategories);
    expect(parsed.isValid).toBe(true);
    expect(parsed.type).toBe("expense");
    expect(parsed.amount).toBe(25000);
    expect(parsed.walletId).toBe("w-ewallet");
    expect(parsed.categoryId).toBe("c-kopi");
  });

  it("parses income with + prefix or income keyword", () => {
    const parsed = parseQuickInput("+5.5jt gaji bca", mockWallets, mockCategories);
    expect(parsed.isValid).toBe(true);
    expect(parsed.type).toBe("income");
    expect(parsed.amount).toBe(5500000);
    expect(parsed.walletId).toBe("w-bank");
    expect(parsed.categoryId).toBe("c-gaji");
  });

  it("parses transfer between wallets", () => {
    const parsed = parseQuickInput(
      "tf 500k bca ke gopay",
      mockWallets,
      mockCategories
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.type).toBe("transfer");
    expect(parsed.amount).toBe(500000);
    expect(parsed.walletId).toBe("w-bank");
    expect(parsed.toWalletId).toBe("w-ewallet");
    expect(parsed.categoryId).toBeNull();
  });

  it("marks invalid when amount is missing", () => {
    const parsed = parseQuickInput("makan siang", mockWallets, mockCategories);
    expect(parsed.isValid).toBe(false);
    expect(parsed.amount).toBeNull();
    expect(parsed.date).toBeNull();
  });

  it("parses 'kemarin kopi 25rb gopay' and strips date token from note", () => {
    const parsed = parseQuickInput(
      "kemarin kopi 25rb gopay",
      mockWallets,
      mockCategories,
      "2026-02-15"
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.date).toBe("2026-02-14");
    expect(parsed.amount).toBe(25000);
    expect(parsed.walletId).toBe("w-ewallet");
    expect(parsed.categoryId).toBe("c-kopi");
    expect(parsed.note.toLowerCase()).not.toContain("kemarin");
  });

  it("parses 'kmrn makan 30k tunai' and strips date token from note", () => {
    const parsed = parseQuickInput(
      "kmrn makan 30k tunai",
      mockWallets,
      mockCategories,
      "2026-02-15"
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.date).toBe("2026-02-14");
    expect(parsed.amount).toBe(30000);
    expect(parsed.walletId).toBe("w-cash");
    expect(parsed.categoryId).toBe("c-makan");
    expect(parsed.note.toLowerCase()).not.toContain("kmrn");
  });

  it("parses '2 hari lalu bensin 50rb cash' and strips date token from note", () => {
    const parsed = parseQuickInput(
      "2 hari lalu bensin 50rb cash",
      mockWallets,
      mockCategories,
      "2026-02-15"
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.date).toBe("2026-02-13");
    expect(parsed.amount).toBe(50000);
    expect(parsed.walletId).toBe("w-cash");
    expect(parsed.note.toLowerCase()).not.toContain("hari lalu");
  });

  it("parses 'tgl 5 kos 1.5jt bank' and strips 'tgl 5' from note", () => {
    const parsed = parseQuickInput(
      "tgl 5 kos 1.5jt bank",
      mockWallets,
      mockCategories,
      "2026-02-15"
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.date).toBe("2026-02-05");
    expect(parsed.amount).toBe(1500000);
    expect(parsed.walletId).toBe("w-bank");
    expect(parsed.note.toLowerCase()).not.toContain("tgl 5");
  });

  it("clamps 'tgl 31 jajan 20rb' in February to 2026-02-28", () => {
    const parsed = parseQuickInput(
      "tgl 31 jajan 20rb",
      mockWallets,
      mockCategories,
      "2026-02-15"
    );
    expect(parsed.isValid).toBe(true);
    expect(parsed.date).toBe("2026-02-28");
    expect(parsed.amount).toBe(20000);
    expect(parsed.note.toLowerCase()).not.toContain("tgl 31");
  });
});
