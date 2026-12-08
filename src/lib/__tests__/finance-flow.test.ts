import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbForUrl, type Database } from "@/db";
import { budgets, categories, transactions, users, wallets } from "@/db/schema";
import { seedDefaultUserData } from "@/db/seed-user";
import { eq } from "drizzle-orm";
import {
  getDashboardSummary,
  getMonthlyBudgets,
  getTransactionsForUser,
  getWalletsWithBalances,
  reconcileWalletBalance,
} from "../queries";

let dbPath: string;
let db: Database;
let closeClient: () => void;

beforeAll(async () => {
  dbPath = path.join(
    os.tmpdir(),
    `arta-test-${crypto.randomUUID()}.db`
  );
  const instance = createDbForUrl(`file:${dbPath}`);
  db = instance.db;
  closeClient = () => instance.client.close();

  await instance.client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE wallets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      initial_balance INTEGER NOT NULL DEFAULT 0,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      wallet_id TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
      to_wallet_id TEXT REFERENCES wallets(id) ON DELETE RESTRICT,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      note TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      is_adjustment INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE budgets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      month TEXT NOT NULL,
      limit_amount INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE recurring_bills (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      wallet_id TEXT NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      frequency TEXT NOT NULL,
      due_day INTEGER NOT NULL,
      due_month INTEGER,
      next_due_date TEXT NOT NULL,
      last_paid_date TEXT,
      note TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
});

afterAll(() => {
  closeClient();
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
});

describe("finance-flow integration", () => {
  it("handles register, seed, transactions, wallet math, reconciliation, budgets, and 2-user isolation", async () => {
    const now = Date.now();
    const userA = "user-a";
    const userB = "user-b";

    await db.insert(users).values([
      {
        id: userA,
        name: "Budi",
        email: "budi@example.com",
        passwordHash: "hash-a",
        createdAt: now,
      },
      {
        id: userB,
        name: "Siti",
        email: "siti@example.com",
        passwordHash: "hash-b",
        createdAt: now,
      },
    ]);

    await seedDefaultUserData(db, userA);
    await seedDefaultUserData(db, userB);

    const walletsA = await db.select().from(wallets).where(eq(wallets.userId, userA));
    const catsA = await db.select().from(categories).where(eq(categories.userId, userA));

    const cashA = walletsA.find((w) => w.type === "cash")!;
    const bankA = walletsA.find((w) => w.type === "bank")!;
    const gajiCatA = catsA.find((c) => c.name === "Gaji")!;
    const makanCatA = catsA.find((c) => c.name === "Makan & Minum")!;

    // Income 5.000.000 to Bank
    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      userId: userA,
      type: "income",
      amount: 5_000_000,
      walletId: bankA.id,
      toWalletId: null,
      categoryId: gajiCatA.id,
      note: "Gaji bulanan",
      date: "2026-04-01",
      isAdjustment: false,
      createdAt: now + 1,
      updatedAt: now + 1,
    });

    // Transfer 1.000.000 from Bank to Cash
    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      userId: userA,
      type: "transfer",
      amount: 1_000_000,
      walletId: bankA.id,
      toWalletId: cashA.id,
      categoryId: null,
      note: "Tarik tunai",
      date: "2026-04-02",
      isAdjustment: false,
      createdAt: now + 2,
      updatedAt: now + 2,
    });

    // Expense 150.000 from Cash
    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      userId: userA,
      type: "expense",
      amount: 150_000,
      walletId: cashA.id,
      toWalletId: null,
      categoryId: makanCatA.id,
      note: "Makan siang",
      date: "2026-04-03",
      isAdjustment: false,
      createdAt: now + 3,
      updatedAt: now + 3,
    });

    let balancesA = await getWalletsWithBalances(userA, false, db);
    expect(balancesA.find((w) => w.id === bankA.id)?.currentBalance).toBe(4_000_000);
    expect(balancesA.find((w) => w.id === cashA.id)?.currentBalance).toBe(850_000);

    // Reconcile Cash shortage: actual 800.000 -> Lupa Dicatat 50.000
    const shortage = await reconcileWalletBalance(
      userA,
      cashA.id,
      800_000,
      { date: "2026-04-04" },
      db
    );
    expect(shortage.adjusted).toBe(true);
    expect(shortage.diff).toBe(-50_000);
    expect(shortage.transaction?.type).toBe("expense");
    expect(shortage.transaction?.isAdjustment).toBe(true);

    // Reconcile Bank surplus: actual 4.100.000 -> Surplus 100.000
    const surplus = await reconcileWalletBalance(
      userA,
      bankA.id,
      4_100_000,
      { date: "2026-04-04" },
      db
    );
    expect(surplus.adjusted).toBe(true);
    expect(surplus.diff).toBe(100_000);
    expect(surplus.transaction?.type).toBe("income");
    expect(surplus.transaction?.isAdjustment).toBe(true);

    balancesA = await getWalletsWithBalances(userA, false, db);
    expect(balancesA.find((w) => w.id === cashA.id)?.currentBalance).toBe(800_000);
    expect(balancesA.find((w) => w.id === bankA.id)?.currentBalance).toBe(4_100_000);

    // Monthly budget tracking
    await db.insert(budgets).values({
      id: crypto.randomUUID(),
      userId: userA,
      categoryId: makanCatA.id,
      month: "2026-04",
      limitAmount: 180_000,
      createdAt: now,
    });

    const budgetRes = await getMonthlyBudgets(userA, "2026-04", db);
    expect(budgetRes.items).toHaveLength(1);
    expect(budgetRes.items[0].spentAmount).toBe(150_000);
    expect(budgetRes.items[0].percentage).toBe(83);
    expect(budgetRes.items[0].isNearLimit).toBe(true);

    // Dashboard summary
    const summaryA = await getDashboardSummary(
      userA,
      { preset: "this_month", today: "2026-04-10" },
      db
    );
    expect(summaryA.totalBalance).toBe(4_900_000);
    expect(summaryA.lupaDicatatTotal).toBe(50_000);
    expect(summaryA.lupaDicatatCount).toBe(1);
    expect(summaryA.criticalBudgets).toHaveLength(1);
    expect(summaryA.elapsedDays).toBe(10);
    expect(summaryA.dailyBurnRate).toBe(Math.round(summaryA.periodExpense / 10));
    expect(summaryA.runwayDays).toBe(Math.floor(4_900_000 / summaryA.dailyBurnRate));
    expect(summaryA.dailyTrend).toHaveLength(10);
    expect(summaryA.dailyTrend[0].date).toBe("2026-04-01");
    expect(summaryA.dailyTrend[9].date).toBe("2026-04-10");
    expect(summaryA.budgetSummary.count).toBe(1);
    expect(summaryA.budgetSummary.totalLimit).toBe(180_000);
    expect(summaryA.budgetSummary.totalSpent).toBe(150_000);
    expect(summaryA.budgetSummary.percentage).toBe(83);
    expect(summaryA.recurringSummary.activeCount).toBe(0);
    expect(summaryA.recurringSummary.nextBill).toBeNull();

    // Strict 2-user isolation
    const txB = await getTransactionsForUser(userB, {}, db);
    expect(txB).toHaveLength(0);
    const balancesB = await getWalletsWithBalances(userB, false, db);
    expect(balancesB.every((w) => w.currentBalance === 0)).toBe(true);
    const budgetB = await getMonthlyBudgets(userB, "2026-04", db);
    expect(budgetB.items).toHaveLength(0);
  });
});
