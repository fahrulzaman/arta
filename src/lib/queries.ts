import crypto from "node:crypto";
import { and, desc, eq, gte, lte, or, sql } from "drizzle-orm";
import { db, type Database } from "@/db";
import {
  budgets,
  categories,
  transactions,
  wallets,
  type TransactionType,
} from "@/db/schema";
import {
  SYSTEM_ADJUSTMENT_EXPENSE_NAME,
  SYSTEM_ADJUSTMENT_INCOME_NAME,
} from "@/db/seed-user";
import { getPreviousPeriodRange, resolveDateRange, type ResolveDateRangeInput } from "./date-range";
import { getCurrentMonthString, getTodayDateString } from "./format";
import type {
  BudgetStatusItem,
  CategoryBreakdownItem,
  DailyTrendPoint,
  DashboardSummary,
  MonthlyBudgetsResult,
  TransactionWithRelations,
  WalletWithBalance,
} from "./types";

export async function getWalletsWithBalances(
  userId: string,
  includeArchived = false,
  database: Database = db
): Promise<WalletWithBalance[]> {
  const walletRows = await database
    .select()
    .from(wallets)
    .where(
      includeArchived
        ? eq(wallets.userId, userId)
        : and(eq(wallets.userId, userId), eq(wallets.isArchived, false))
    );

  if (walletRows.length === 0) return [];

  const balanceRows = await database
    .select({
      walletId: wallets.id,
      netDelta: sql<number>`COALESCE(SUM(CASE
        WHEN ${transactions.type} = 'income' AND ${transactions.walletId} = ${wallets.id} THEN ${transactions.amount}
        WHEN ${transactions.type} = 'expense' AND ${transactions.walletId} = ${wallets.id} THEN -${transactions.amount}
        WHEN ${transactions.type} = 'transfer' AND ${transactions.walletId} = ${wallets.id} THEN -${transactions.amount}
        WHEN ${transactions.type} = 'transfer' AND ${transactions.toWalletId} = ${wallets.id} THEN ${transactions.amount}
        ELSE 0
      END), 0)`,
    })
    .from(wallets)
    .leftJoin(
      transactions,
      and(
        eq(transactions.userId, userId),
        or(
          eq(transactions.walletId, wallets.id),
          eq(transactions.toWalletId, wallets.id)
        )
      )
    )
    .where(eq(wallets.userId, userId))
    .groupBy(wallets.id);

  const deltaMap = new Map<string, number>();
  for (const row of balanceRows) {
    deltaMap.set(row.walletId, Number(row.netDelta) || 0);
  }

  return walletRows.map((w) => ({
    id: w.id,
    userId: w.userId,
    name: w.name,
    type: w.type,
    initialBalance: w.initialBalance,
    currentBalance: w.initialBalance + (deltaMap.get(w.id) ?? 0),
    icon: w.icon,
    color: w.color,
    isArchived: w.isArchived,
    createdAt: w.createdAt,
  }));
}

export async function getLastIncomeDate(
  userId: string,
  database: Database = db
): Promise<string | null> {
  const rows = await database
    .select({ date: transactions.date })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "income"),
        eq(transactions.isAdjustment, false)
      )
    )
    .orderBy(desc(transactions.date), desc(transactions.createdAt))
    .limit(1);

  return rows[0]?.date ?? null;
}

export interface TransactionFilters {
  from?: string;
  to?: string;
  type?: TransactionType;
  walletId?: string;
  categoryId?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export async function getTransactionsForUser(
  userId: string,
  filters: TransactionFilters = {},
  database: Database = db
): Promise<TransactionWithRelations[]> {
  const conditions = [eq(transactions.userId, userId)];

  if (filters.from) conditions.push(gte(transactions.date, filters.from));
  if (filters.to) conditions.push(lte(transactions.date, filters.to));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));
  if (filters.walletId) {
    const walletCond = or(
      eq(transactions.walletId, filters.walletId),
      eq(transactions.toWalletId, filters.walletId)
    );
    if (walletCond) conditions.push(walletCond);
  }
  if (filters.categoryId) {
    conditions.push(eq(transactions.categoryId, filters.categoryId));
  }

  const [txRows, userWallets, userCategories] = await Promise.all([
    database
      .select()
      .from(transactions)
      .where(and(...conditions))
      .orderBy(desc(transactions.date), desc(transactions.createdAt)),
    database.select().from(wallets).where(eq(wallets.userId, userId)),
    database.select().from(categories).where(eq(categories.userId, userId)),
  ]);

  const walletMap = new Map(userWallets.map((w) => [w.id, w]));
  const categoryMap = new Map(userCategories.map((c) => [c.id, c]));

  let result: TransactionWithRelations[] = txRows.map((tx) => {
    const w = walletMap.get(tx.walletId);
    const toW = tx.toWalletId ? walletMap.get(tx.toWalletId) : undefined;
    const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;

    return {
      id: tx.id,
      userId: tx.userId,
      type: tx.type,
      amount: tx.amount,
      walletId: tx.walletId,
      walletName: w?.name ?? "Dompet",
      walletColor: w?.color ?? "#64748b",
      walletIcon: w?.icon ?? "wallet",
      toWalletId: tx.toWalletId,
      toWalletName: toW?.name ?? null,
      toWalletColor: toW?.color ?? null,
      toWalletIcon: toW?.icon ?? null,
      categoryId: tx.categoryId,
      categoryName: cat?.name ?? null,
      categoryType: cat?.type ?? null,
      categoryColor: cat?.color ?? null,
      categoryIcon: cat?.icon ?? null,
      isSystemCategory: cat?.isSystem ?? false,
      note: tx.note,
      date: tx.date,
      isAdjustment: tx.isAdjustment,
      createdAt: tx.createdAt,
      updatedAt: tx.updatedAt,
    };
  });

  if (filters.search) {
    const q = filters.search.trim().toLowerCase();
    result = result.filter(
      (tx) =>
        tx.note.toLowerCase().includes(q) ||
        tx.walletName.toLowerCase().includes(q) ||
        (tx.categoryName?.toLowerCase().includes(q) ?? false)
    );
  }

  const offset = filters.offset ?? 0;
  const limit = filters.limit ?? result.length;
  return result.slice(offset, offset + limit);
}

export async function getMonthlyBudgets(
  userId: string,
  month: string = getCurrentMonthString(),
  database: Database = db
): Promise<MonthlyBudgetsResult> {
  const [budgetRows, userCategories, expenseRows] = await Promise.all([
    database
      .select()
      .from(budgets)
      .where(and(eq(budgets.userId, userId), eq(budgets.month, month))),
    database.select().from(categories).where(eq(categories.userId, userId)),
    database
      .select({
        categoryId: transactions.categoryId,
        total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          gte(transactions.date, `${month}-01`),
          lte(transactions.date, `${month}-31`)
        )
      )
      .groupBy(transactions.categoryId),
  ]);

  const categoryMap = new Map(userCategories.map((c) => [c.id, c]));
  const spentMap = new Map<string, number>();
  for (const row of expenseRows) {
    if (row.categoryId) {
      spentMap.set(row.categoryId, Number(row.total) || 0);
    }
  }

  const items: BudgetStatusItem[] = budgetRows.map((b) => {
    const cat = categoryMap.get(b.categoryId);
    const spentAmount = spentMap.get(b.categoryId) ?? 0;
    const remainingAmount = b.limitAmount - spentAmount;
    const percentage =
      b.limitAmount > 0 ? Math.round((spentAmount / b.limitAmount) * 100) : 0;

    return {
      id: b.id,
      categoryId: b.categoryId,
      categoryName: cat?.name ?? "Kategori",
      categoryColor: cat?.color ?? "#64748b",
      categoryIcon: cat?.icon ?? "tag",
      month: b.month,
      limitAmount: b.limitAmount,
      spentAmount,
      remainingAmount,
      percentage,
      isOverBudget: spentAmount > b.limitAmount,
      isNearLimit: percentage >= 80,
    };
  });

  items.sort((a, b) => b.percentage - a.percentage);

  const totalLimit = items.reduce((acc, item) => acc + item.limitAmount, 0);
  const totalSpent = items.reduce((acc, item) => acc + item.spentAmount, 0);

  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const currentMonth = getCurrentMonthString();
  let remainingDaysInMonth = 0;

  if (month === currentMonth) {
    const todayDay = new Date().getDate();
    remainingDaysInMonth = Math.max(1, daysInMonth - todayDay + 1);
  } else if (month > currentMonth) {
    remainingDaysInMonth = daysInMonth;
  }

  const remainingTotal = Math.max(0, totalLimit - totalSpent);
  const safeDailyBudget =
    remainingDaysInMonth > 0 ? Math.floor(remainingTotal / remainingDaysInMonth) : 0;

  return {
    month,
    items,
    totalLimit,
    totalSpent,
    remainingDaysInMonth,
    safeDailyBudget,
  };
}

export async function getDashboardSummary(
  userId: string,
  rangeParams: ResolveDateRangeInput = {},
  database: Database = db
): Promise<DashboardSummary> {
  const lastIncomeDate =
    rangeParams.lastIncomeDate !== undefined
      ? rangeParams.lastIncomeDate
      : await getLastIncomeDate(userId, database);

  const range = resolveDateRange({ ...rangeParams, lastIncomeDate });
  const prevRange = getPreviousPeriodRange(range);

  const [
    activeWallets,
    periodTransactions,
    prevExpenseRows,
    recentTransactions,
    monthlyBudgets,
  ] = await Promise.all([
    getWalletsWithBalances(userId, false, database),
    getTransactionsForUser(
      userId,
      { from: range.from, to: range.to },
      database
    ),
    database
      .select({
        total: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.type, "expense"),
          gte(transactions.date, prevRange.from),
          lte(transactions.date, prevRange.to)
        )
      ),
    getTransactionsForUser(userId, { limit: 6 }, database),
    getMonthlyBudgets(userId, range.to.slice(0, 7), database),
  ]);

  const totalBalance = activeWallets.reduce(
    (sum, w) => sum + w.currentBalance,
    0
  );

  let periodIncome = 0;
  let periodExpense = 0;
  let lupaDicatatTotal = 0;
  let lupaDicatatCount = 0;

  const categoryMap = new Map<string, CategoryBreakdownItem>();
  const dailyMap = new Map<string, DailyTrendPoint>();
  const expenses: TransactionWithRelations[] = [];

  for (const tx of periodTransactions) {
    if (tx.type === "income") {
      periodIncome += tx.amount;
      const point = dailyMap.get(tx.date) ?? {
        date: tx.date,
        income: 0,
        expense: 0,
      };
      point.income += tx.amount;
      dailyMap.set(tx.date, point);
    } else if (tx.type === "expense") {
      periodExpense += tx.amount;
      expenses.push(tx);

      if (tx.isAdjustment) {
        lupaDicatatTotal += tx.amount;
        lupaDicatatCount += 1;
      }

      const point = dailyMap.get(tx.date) ?? {
        date: tx.date,
        income: 0,
        expense: 0,
      };
      point.expense += tx.amount;
      dailyMap.set(tx.date, point);

      const catKey = tx.categoryId ?? "uncategorized";
      const existing = categoryMap.get(catKey) ?? {
        categoryId: tx.categoryId,
        categoryName: tx.categoryName ?? "Tanpa Kategori",
        categoryColor: tx.categoryColor ?? "#64748b",
        categoryIcon: tx.categoryIcon ?? "tag",
        isSystem: tx.isSystemCategory,
        total: 0,
        percentage: 0,
        count: 0,
      };
      existing.total += tx.amount;
      existing.count += 1;
      categoryMap.set(catKey, existing);
    }
  }

  const categoryBreakdown = Array.from(categoryMap.values())
    .map((item) => ({
      ...item,
      percentage:
        periodExpense > 0 ? Math.round((item.total / periodExpense) * 100) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const dailyTrend = Array.from(dailyMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const topExpenses = [...expenses]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const previousExpense = Number(prevExpenseRows[0]?.total ?? 0);
  const expenseChangePct =
    previousExpense > 0
      ? Math.round(((periodExpense - previousExpense) / previousExpense) * 100)
      : null;

  const criticalBudgets = monthlyBudgets.items.filter((b) => b.percentage >= 80);

  return {
    range,
    totalBalance,
    wallets: activeWallets,
    periodIncome,
    periodExpense,
    netCashflow: periodIncome - periodExpense,
    lupaDicatatTotal,
    lupaDicatatCount,
    previousExpense,
    expenseChangePct,
    categoryBreakdown,
    dailyTrend,
    topExpenses,
    criticalBudgets,
    recentTransactions,
    lastIncomeDate,
  };
}

export interface ReconcileWalletOptions {
  date?: string;
  note?: string;
}

export async function reconcileWalletBalance(
  userId: string,
  walletId: string,
  actualBalance: number,
  options: ReconcileWalletOptions = {},
  database: Database = db
) {
  const userWallets = await getWalletsWithBalances(userId, true, database);
  const target = userWallets.find((w) => w.id === walletId);
  if (!target) {
    throw new Error("Dompet tidak ditemukan.");
  }

  const diff = Math.round(actualBalance) - target.currentBalance;
  if (diff === 0) {
    return { adjusted: false as const, diff: 0, transaction: null };
  }

  const isShortage = diff < 0;
  const txType: TransactionType = isShortage ? "expense" : "income";
  const targetCategoryName = isShortage
    ? SYSTEM_ADJUSTMENT_EXPENSE_NAME
    : SYSTEM_ADJUSTMENT_INCOME_NAME;

  const catRows = await database
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.name, targetCategoryName)
      )
    )
    .limit(1);

  const now = Date.now();
  const txDate = options.date || getTodayDateString();
  const txNote =
    options.note ||
    (isShortage
      ? `Penyesuaian saldo ${target.name} (Lupa Dicatat)`
      : `Penyesuaian saldo ${target.name} (Lebih)`);

  const newTx = {
    id: crypto.randomUUID(),
    userId,
    type: txType,
    amount: Math.abs(diff),
    walletId,
    toWalletId: null,
    categoryId: catRows[0]?.id ?? null,
    note: txNote,
    date: txDate,
    isAdjustment: true,
    createdAt: now,
    updatedAt: now,
  };

  await database.insert(transactions).values(newTx);

  return {
    adjusted: true as const,
    diff,
    transaction: newTx,
  };
}
