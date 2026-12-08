import type { CategoryType, TransactionType, WalletType } from "@/db/schema";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

export type PeriodPreset =
  | "this_month"
  | "since_last_income"
  | "last_30_days"
  | "last_7_days"
  | "last_month"
  | "custom";

export interface ResolvedDateRange {
  preset: PeriodPreset;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
  label: string;
  fallbackReason?: string;
}

export interface WalletWithBalance {
  id: string;
  userId: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  currentBalance: number;
  icon: string;
  color: string;
  isArchived: boolean;
  createdAt: number;
}

export interface TransactionWithRelations {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  walletId: string;
  walletName: string;
  walletColor: string;
  walletIcon: string;
  toWalletId: string | null;
  toWalletName: string | null;
  toWalletColor: string | null;
  toWalletIcon: string | null;
  categoryId: string | null;
  categoryName: string | null;
  categoryType: CategoryType | null;
  categoryColor: string | null;
  categoryIcon: string | null;
  isSystemCategory: boolean;
  note: string;
  date: string; // YYYY-MM-DD
  isAdjustment: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CategoryBreakdownItem {
  categoryId: string | null;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  isSystem: boolean;
  total: number;
  percentage: number;
  count: number;
}

export interface DailyTrendPoint {
  date: string; // YYYY-MM-DD
  income: number;
  expense: number;
}

export interface BudgetStatusItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  month: string; // YYYY-MM
  limitAmount: number;
  spentAmount: number;
  remainingAmount: number;
  percentage: number;
  isOverBudget: boolean;
  isNearLimit: boolean; // >= 80%
}

export interface MonthlyBudgetsResult {
  month: string;
  items: BudgetStatusItem[];
  totalLimit: number;
  totalSpent: number;
  remainingDaysInMonth: number;
  safeDailyBudget: number;
}

export interface DashboardBudgetSummary {
  totalLimit: number;
  totalSpent: number;
  remainingAmount: number;
  percentage: number;
  remainingDaysInMonth: number;
  safeDailyBudget: number;
  count: number;
}

export interface DashboardRecurringSummary {
  monthlyFixedEstimate: number;
  activeCount: number;
  overdueCount: number;
  dueSoonCount: number;
  nextBill: RecurringBillWithRelations | null;
}

export interface DashboardSummary {
  range: ResolvedDateRange;
  totalBalance: number;
  wallets: WalletWithBalance[];
  periodIncome: number;
  periodExpense: number;
  netCashflow: number;
  dailyBurnRate: number;
  runwayDays: number | null;
  elapsedDays: number;
  lupaDicatatTotal: number;
  lupaDicatatCount: number;
  previousExpense: number;
  expenseChangePct: number | null;
  categoryBreakdown: CategoryBreakdownItem[];
  dailyTrend: DailyTrendPoint[];
  topExpenses: TransactionWithRelations[];
  budgetSummary: DashboardBudgetSummary;
  criticalBudgets: BudgetStatusItem[];
  recentTransactions: TransactionWithRelations[];
  lastIncomeDate: string | null;
  recurringSummary: DashboardRecurringSummary;
  upcomingBills: RecurringBillWithRelations[];
}

export type RecurringFrequency = "monthly" | "weekly" | "yearly";
export type RecurringDueStatus =
  | "overdue"
  | "due_today"
  | "due_soon"
  | "upcoming";

export interface RecurringBillWithRelations {
  id: string;
  userId: string;
  name: string;
  amount: number;
  walletId: string;
  walletName: string;
  walletColor: string;
  walletIcon: string;
  categoryId: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
  frequency: RecurringFrequency;
  dueDay: number;
  dueMonth: number | null;
  nextDueDate: string; // YYYY-MM-DD
  lastPaidDate: string | null;
  note: string;
  isActive: boolean;
  status: RecurringDueStatus;
  daysUntilDue: number;
  createdAt: number;
  updatedAt: number;
}

export interface RecurringSummary {
  bills: RecurringBillWithRelations[];
  monthlyFixedEstimate: number;
  overdueCount: number;
  dueSoonCount: number;
  activeCount: number;
}

export interface ParsedQuickInput {
  raw: string;
  type: TransactionType;
  amount: number | null;
  walletId: string | null;
  toWalletId: string | null;
  categoryId: string | null;
  note: string;
  date: string | null;
  isValid: boolean;
}
