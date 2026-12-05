import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbForUrl } from "@/db";
import { categories, users, wallets } from "@/db/schema";
import {
  seedDefaultUserData,
  SYSTEM_ADJUSTMENT_EXPENSE_NAME,
  SYSTEM_ADJUSTMENT_INCOME_NAME,
} from "@/db/seed-user";

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "arta-setup-test-"));
const dbPath = path.join(tmpDir, "test.db");
const { client, db } = createDbForUrl(`file:${dbPath}`);

beforeAll(async () => {
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE users (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE wallets (
      id TEXT PRIMARY KEY NOT NULL,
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
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
  `);
});

afterAll(() => {
  client.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe("Database setup & user seed", () => {
  it("seeds starter wallets and categories for a new user", async () => {
    const userId = "user-test-1";
    await db.insert(users).values({
      id: userId,
      name: "Budi",
      email: "budi@example.com",
      passwordHash: "hash",
      createdAt: Date.now(),
    });

    await seedDefaultUserData(db, userId);

    const userWallets = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId));
    expect(userWallets).toHaveLength(3);
    expect(userWallets.every((w) => w.initialBalance === 0)).toBe(true);

    const userCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.userId, userId));
    const expenseCategories = userCategories.filter(
      (c) => c.type === "expense"
    );
    const incomeCategories = userCategories.filter((c) => c.type === "income");

    expect(expenseCategories).toHaveLength(9);
    expect(
      expenseCategories.find((c) => c.isSystem)?.name
    ).toBe(SYSTEM_ADJUSTMENT_EXPENSE_NAME);

    expect(incomeCategories).toHaveLength(4);
    expect(
      incomeCategories.find((c) => c.isSystem)?.name
    ).toBe(SYSTEM_ADJUSTMENT_INCOME_NAME);
  });
});
