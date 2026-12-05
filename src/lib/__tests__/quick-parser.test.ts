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
  });
});
