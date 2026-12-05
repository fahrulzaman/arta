import crypto from "node:crypto";
import type { Database } from "./index";
import { categories, wallets, type WalletType } from "./schema";

export const SYSTEM_ADJUSTMENT_EXPENSE_NAME = "Penyesuaian / Lupa Dicatat";
export const SYSTEM_ADJUSTMENT_INCOME_NAME = "Penyesuaian Saldo (Lebih)";

export interface StarterWalletSeed {
  name: string;
  type: WalletType;
  icon: string;
  color: string;
}

export interface StarterCategorySeed {
  name: string;
  icon: string;
  color: string;
  isSystem?: boolean;
  sortOrder: number;
}

export const DEFAULT_WALLETS: StarterWalletSeed[] = [
  { name: "Tunai", type: "cash", icon: "banknote", color: "#10b981" },
  { name: "Rekening Bank", type: "bank", icon: "landmark", color: "#3b82f6" },
  { name: "E-Wallet", type: "ewallet", icon: "smartphone", color: "#8b5cf6" },
];

export const DEFAULT_EXPENSE_CATEGORIES: StarterCategorySeed[] = [
  { name: "Makan & Minum", icon: "utensils", color: "#f97316", sortOrder: 1 },
  { name: "Jajan & Kopi", icon: "coffee", color: "#ec4899", sortOrder: 2 },
  { name: "Transportasi", icon: "car", color: "#06b6d4", sortOrder: 3 },
  { name: "Belanja", icon: "shopping-bag", color: "#a855f7", sortOrder: 4 },
  { name: "Tagihan & Utilitas", icon: "receipt", color: "#eab308", sortOrder: 5 },
  { name: "Hiburan", icon: "gamepad-2", color: "#6366f1", sortOrder: 6 },
  { name: "Kesehatan", icon: "heart-pulse", color: "#ef4444", sortOrder: 7 },
  { name: "Lainnya", icon: "ellipsis", color: "#64748b", sortOrder: 8 },
  {
    name: SYSTEM_ADJUSTMENT_EXPENSE_NAME,
    icon: "scale",
    color: "#f43f5e",
    isSystem: true,
    sortOrder: 99,
  },
];

export const DEFAULT_INCOME_CATEGORIES: StarterCategorySeed[] = [
  { name: "Gaji", icon: "briefcase", color: "#10b981", sortOrder: 1 },
  { name: "Freelance & Bonus", icon: "sparkles", color: "#14b8a6", sortOrder: 2 },
  { name: "Lainnya", icon: "plus-circle", color: "#64748b", sortOrder: 3 },
  {
    name: SYSTEM_ADJUSTMENT_INCOME_NAME,
    icon: "scale",
    color: "#22c55e",
    isSystem: true,
    sortOrder: 99,
  },
];

type DbExecutor = Pick<Database, "insert">;

export async function seedDefaultUserData(
  executor: DbExecutor,
  userId: string
): Promise<void> {
  const now = Date.now();

  await executor.insert(wallets).values(
    DEFAULT_WALLETS.map((wallet) => ({
      id: crypto.randomUUID(),
      userId,
      name: wallet.name,
      type: wallet.type,
      initialBalance: 0,
      icon: wallet.icon,
      color: wallet.color,
      isArchived: false,
      createdAt: now,
    }))
  );

  await executor.insert(categories).values([
    ...DEFAULT_EXPENSE_CATEGORIES.map((category) => ({
      id: crypto.randomUUID(),
      userId,
      name: category.name,
      type: "expense" as const,
      icon: category.icon,
      color: category.color,
      isSystem: Boolean(category.isSystem),
      sortOrder: category.sortOrder,
      createdAt: now,
    })),
    ...DEFAULT_INCOME_CATEGORIES.map((category) => ({
      id: crypto.randomUUID(),
      userId,
      name: category.name,
      type: "income" as const,
      icon: category.icon,
      color: category.color,
      isSystem: Boolean(category.isSystem),
      sortOrder: category.sortOrder,
      createdAt: now,
    })),
  ]);
}
