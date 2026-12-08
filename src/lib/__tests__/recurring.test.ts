import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbForUrl, type Database } from "@/db";
import {
  categories,
  recurringBills,
  transactions,
  users,
  wallets,
} from "@/db/schema";
import { seedDefaultUserData } from "@/db/seed-user";
import { eq } from "drizzle-orm";
import {
  getDashboardSummary,
  getRecurringBillsForUser,
  getTransactionsForUser,
  getWalletsWithBalances,
  payRecurringBill,
  skipRecurringBill,
} from "../queries";
import {
  advanceNextDueDate,
  computeInitialNextDueDate,
  estimateMonthlyFixedTotal,
  formatFrequencyLabel,
  getDaysInMonth,
  getRecurringStatus,
} from "../recurring";

describe("recurring due-date and status helpers", () => {
  it("computes days in month including leap years", () => {
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(getDaysInMonth(2028, 2)).toBe(29);
    expect(getDaysInMonth(2026, 4)).toBe(30);
    expect(getDaysInMonth(2026, 1)).toBe(31);
  });

  it("computes initial nextDueDate for monthly, weekly, and yearly", () => {
    // Monthly: dueDay >= today stays in same month
    expect(
      computeInitialNextDueDate({
        frequency: "monthly",
        dueDay: 15,
        today: "2026-04-10",
      })
    ).toBe("2026-04-15");

    // Monthly: dueDay == today stays today
    expect(
      computeInitialNextDueDate({
        frequency: "monthly",
        dueDay: 10,
        today: "2026-04-10",
      })
    ).toBe("2026-04-10");

    // Monthly: dueDay < today moves to next month
    expect(
      computeInitialNextDueDate({
        frequency: "monthly",
        dueDay: 5,
        today: "2026-04-10",
      })
    ).toBe("2026-05-05");

    // Monthly: dueDay 31 clamped to Feb 28 / leap Feb 29
    expect(
      computeInitialNextDueDate({
        frequency: "monthly",
        dueDay: 31,
        today: "2026-02-01",
      })
    ).toBe("2026-02-28");
    expect(
      computeInitialNextDueDate({
        frequency: "monthly",
        dueDay: 31,
        today: "2028-02-01",
      })
    ).toBe("2028-02-29");

    // Weekly: 2026-04-10 is Friday (5)
    expect(
      computeInitialNextDueDate({
        frequency: "weekly",
        dueDay: 5, // Jumat
        today: "2026-04-10",
      })
    ).toBe("2026-04-10");
    expect(
      computeInitialNextDueDate({
        frequency: "weekly",
        dueDay: 1, // Senin
        today: "2026-04-10",
      })
    ).toBe("2026-04-13");
    expect(
      computeInitialNextDueDate({
        frequency: "weekly",
        dueDay: 7, // Minggu
        today: "2026-04-10",
      })
    ).toBe("2026-04-12");

    // Yearly: future in same year vs passed -> next year
    expect(
      computeInitialNextDueDate({
        frequency: "yearly",
        dueDay: 15,
        dueMonth: 8,
        today: "2026-04-10",
      })
    ).toBe("2026-08-15");
    expect(
      computeInitialNextDueDate({
        frequency: "yearly",
        dueDay: 15,
        dueMonth: 3,
        today: "2026-04-10",
      })
    ).toBe("2027-03-15");
  });

  it("advances nextDueDate cleanly including dueDay=31 across Jan->Feb->Mar and leap year 2028", () => {
    // Non-leap 2026: Jan 31 -> Feb 28 -> Mar 31
    const feb2026 = advanceNextDueDate("2026-01-31", "monthly", 31);
    expect(feb2026).toBe("2026-02-28");
    const mar2026 = advanceNextDueDate(feb2026, "monthly", 31);
    expect(mar2026).toBe("2026-03-31");

    // Leap 2028: Jan 31 -> Feb 29 -> Mar 31
    const feb2028 = advanceNextDueDate("2028-01-31", "monthly", 31);
    expect(feb2028).toBe("2028-02-29");
    const mar2028 = advanceNextDueDate(feb2028, "monthly", 31);
    expect(mar2028).toBe("2028-03-31");

    // Year rollover
    expect(advanceNextDueDate("2026-12-15", "monthly", 15)).toBe("2027-01-15");

    // Weekly: +7 days
    expect(advanceNextDueDate("2026-04-10", "weekly", 5)).toBe("2026-04-17");

    // Yearly: Feb 29 leap -> Feb 28 non-leap -> Feb 29 next leap
    expect(advanceNextDueDate("2028-02-29", "yearly", 29, 2)).toBe("2029-02-28");
    expect(advanceNextDueDate("2027-02-28", "yearly", 29, 2)).toBe("2028-02-29");
  });

  it("computes recurring due status buckets", () => {
    expect(getRecurringStatus("2026-04-08", "2026-04-10")).toEqual({
      status: "overdue",
      daysUntilDue: -2,
    });
    expect(getRecurringStatus("2026-04-10", "2026-04-10")).toEqual({
      status: "due_today",
      daysUntilDue: 0,
    });
    expect(getRecurringStatus("2026-04-15", "2026-04-10")).toEqual({
      status: "due_soon",
      daysUntilDue: 5,
    });
    expect(getRecurringStatus("2026-04-16", "2026-04-10")).toEqual({
      status: "upcoming",
      daysUntilDue: 6,
    });
  });

  it("estimates monthly fixed total for active bills only", () => {
    const total = estimateMonthlyFixedTotal([
      { amount: 500_000, frequency: "monthly", isActive: true },
      { amount: 120_000, frequency: "weekly", isActive: true }, // round(120000*52/12) = 520000
      { amount: 1_200_000, frequency: "yearly", isActive: true }, // 100000
      { amount: 999_000, frequency: "monthly", isActive: false }, // ignored
    ]);
    expect(total).toBe(1_120_000);
  });

  it("formats Indonesian frequency labels", () => {
    expect(formatFrequencyLabel("monthly", 1)).toBe("Bulanan · tgl 1");
    expect(formatFrequencyLabel("weekly", 1)).toBe("Mingguan · Senin");
    expect(formatFrequencyLabel("yearly", 15, 3)).toBe("Tahunan · 15 Mar");
  });
});

describe("recurring bills DB integration", () => {
  let dbPath: string;
  let db: Database;
  let closeClient: () => void;

  beforeAll(async () => {
    dbPath = path.join(
      os.tmpdir(),
      `arta-recurring-test-${crypto.randomUUID()}.db`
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

  it("pays with edited amount, skips without transaction, populates dashboard upcomingBills, and enforces 2-user isolation", async () => {
    const now = Date.now();
    const userA = "rec-user-a";
    const userB = "rec-user-b";

    await db.insert(users).values([
      {
        id: userA,
        name: "Andi",
        email: "andi@example.com",
        passwordHash: "hash-a",
        createdAt: now,
      },
      {
        id: userB,
        name: "Dewi",
        email: "dewi@example.com",
        passwordHash: "hash-b",
        createdAt: now,
      },
    ]);

    await seedDefaultUserData(db, userA);
    await seedDefaultUserData(db, userB);

    const walletsA = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userA));
    const catsA = await db
      .select()
      .from(categories)
      .where(eq(categories.userId, userA));

    const bankA = walletsA.find((w) => w.type === "bank")!;
    const tagihanCatA =
      catsA.find((c) => c.name === "Tagihan & Utilitas") ??
      catsA.find((c) => c.type === "expense")!;

    // Seed initial income so bankA has 2_000_000
    await db.insert(transactions).values({
      id: crypto.randomUUID(),
      userId: userA,
      type: "income",
      amount: 2_000_000,
      walletId: bankA.id,
      toWalletId: null,
      categoryId: null,
      note: "Saldo awal",
      date: "2026-04-01",
      isAdjustment: false,
      createdAt: now,
      updatedAt: now,
    });

    // Create variable electricity bill due 2026-04-12
    const billId = crypto.randomUUID();
    await db.insert(recurringBills).values({
      id: billId,
      userId: userA,
      name: "Listrik PLN",
      amount: 300_000,
      walletId: bankA.id,
      categoryId: tagihanCatA.id,
      frequency: "monthly",
      dueDay: 12,
      dueMonth: null,
      nextDueDate: "2026-04-12",
      lastPaidDate: null,
      note: "Token PLN rumah",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    // Verify dashboard upcomingBills includes this bill on 2026-04-10 (due_soon)
    const dashBefore = await getDashboardSummary(
      userA,
      { preset: "this_month", today: "2026-04-10" },
      db
    );
    expect(dashBefore.upcomingBills).toHaveLength(1);
    expect(dashBefore.upcomingBills[0].id).toBe(billId);
    expect(dashBefore.upcomingBills[0].status).toBe("due_soon");
    expect(dashBefore.recurringSummary.activeCount).toBeGreaterThanOrEqual(1);
    expect(dashBefore.recurringSummary.nextBill?.id).toBe(billId);

    // Pay recurring bill with edited amount (350_000 instead of 300_000)
    const payResult = await payRecurringBill(
      userA,
      billId,
      { amount: 350_000, date: "2026-04-11" },
      db
    );
    expect(payResult.transaction.amount).toBe(350_000);
    expect(payResult.transaction.type).toBe("expense");
    expect(payResult.transaction.isAdjustment).toBe(false);
    expect(payResult.bill.lastPaidDate).toBe("2026-04-11");
    expect(payResult.bill.nextDueDate).toBe("2026-05-12");

    // Verify wallet balance decremented by edited amount (2_000_000 - 350_000 = 1_650_000)
    const balancesAfterPay = await getWalletsWithBalances(userA, false, db);
    expect(
      balancesAfterPay.find((w) => w.id === bankA.id)?.currentBalance
    ).toBe(1_650_000);

    const txCountAfterPay = (await getTransactionsForUser(userA, {}, db))
      .length;
    expect(txCountAfterPay).toBe(2);

    // Skip next cycle: advances 2026-05-12 -> 2026-06-12 with zero new transaction
    const skipResult = await skipRecurringBill(userA, billId, db);
    expect(skipResult.bill.nextDueDate).toBe("2026-06-12");
    expect(skipResult.bill.lastPaidDate).toBe("2026-04-11");

    const txCountAfterSkip = (await getTransactionsForUser(userA, {}, db))
      .length;
    expect(txCountAfterSkip).toBe(2);

    // 2-user isolation: userB sees 0 bills and cannot pay or skip userA's bill
    const summaryB = await getRecurringBillsForUser(userB, db, "2026-04-10");
    expect(summaryB.bills).toHaveLength(0);
    expect(summaryB.activeCount).toBe(0);

    await expect(
      payRecurringBill(userB, billId, {}, db)
    ).rejects.toThrow("Tagihan rutin tidak ditemukan.");
    await expect(
      skipRecurringBill(userB, billId, db)
    ).rejects.toThrow("Tagihan rutin tidak ditemukan.");
  });
});
