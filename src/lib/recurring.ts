import { getTodayDateString } from "./format";
import type { RecurringDueStatus, RecurringFrequency } from "./types";

const MS_PER_DAY = 86_400_000;

const WEEKDAY_NAMES: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

const SHORT_MONTH_NAMES: Record<number, string> = {
  1: "Jan",
  2: "Feb",
  3: "Mar",
  4: "Apr",
  5: "Mei",
  6: "Jun",
  7: "Jul",
  8: "Agu",
  9: "Sep",
  10: "Okt",
  11: "Nov",
  12: "Des",
};

function parseDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const [year, month, day] = dateStr.split("-").map(Number);
  return { year, month, day };
}

function formatDateParts(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateParts(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate()
  );
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface ComputeInitialNextDueDateInput {
  frequency: RecurringFrequency;
  dueDay: number;
  dueMonth?: number | null;
  today?: string;
}

export function computeInitialNextDueDate({
  frequency,
  dueDay,
  dueMonth,
  today = getTodayDateString(),
}: ComputeInitialNextDueDateInput): string {
  const { year, month, day } = parseDateParts(today);

  if (frequency === "monthly") {
    const clampedThisMonth = clamp(dueDay, 1, getDaysInMonth(year, month));
    const candidate = formatDateParts(year, month, clampedThisMonth);
    if (candidate >= today) {
      return candidate;
    }
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const clampedNextMonth = clamp(
      dueDay,
      1,
      getDaysInMonth(nextYear, nextMonth)
    );
    return formatDateParts(nextYear, nextMonth, clampedNextMonth);
  }

  if (frequency === "weekly") {
    const targetIsoDay = clamp(dueDay, 1, 7);
    const jsDay = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const todayIsoDay = jsDay === 0 ? 7 : jsDay;
    const delta = (targetIsoDay - todayIsoDay + 7) % 7;
    return addDays(today, delta);
  }

  // yearly
  const targetMonth = clamp(dueMonth ?? 1, 1, 12);
  const clampedThisYear = clamp(dueDay, 1, getDaysInMonth(year, targetMonth));
  const candidate = formatDateParts(year, targetMonth, clampedThisYear);
  if (candidate >= today) {
    return candidate;
  }
  const nextYear = year + 1;
  const clampedNextYear = clamp(
    dueDay,
    1,
    getDaysInMonth(nextYear, targetMonth)
  );
  return formatDateParts(nextYear, targetMonth, clampedNextYear);
}

export function advanceNextDueDate(
  currentDueDate: string,
  frequency: RecurringFrequency,
  dueDay: number,
  dueMonth?: number | null
): string {
  const { year, month } = parseDateParts(currentDueDate);

  if (frequency === "monthly") {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    const clampedDay = clamp(dueDay, 1, getDaysInMonth(nextYear, nextMonth));
    return formatDateParts(nextYear, nextMonth, clampedDay);
  }

  if (frequency === "weekly") {
    return addDays(currentDueDate, 7);
  }

  // yearly
  const targetMonth = clamp(dueMonth ?? month, 1, 12);
  const nextYear = year + 1;
  const clampedDay = clamp(dueDay, 1, getDaysInMonth(nextYear, targetMonth));
  return formatDateParts(nextYear, targetMonth, clampedDay);
}

export function getRecurringStatus(
  nextDueDate: string,
  today: string = getTodayDateString()
): { status: RecurringDueStatus; daysUntilDue: number } {
  const due = parseDateParts(nextDueDate);
  const now = parseDateParts(today);
  const dueMs = Date.UTC(due.year, due.month - 1, due.day);
  const nowMs = Date.UTC(now.year, now.month - 1, now.day);
  const daysUntilDue = Math.round((dueMs - nowMs) / MS_PER_DAY);

  if (daysUntilDue < 0) {
    return { status: "overdue", daysUntilDue };
  }
  if (daysUntilDue === 0) {
    return { status: "due_today", daysUntilDue };
  }
  if (daysUntilDue <= 5) {
    return { status: "due_soon", daysUntilDue };
  }
  return { status: "upcoming", daysUntilDue };
}

export function estimateMonthlyFixedTotal(
  bills: Array<{
    amount: number;
    frequency: RecurringFrequency;
    isActive: boolean;
  }>
): number {
  let total = 0;
  for (const bill of bills) {
    if (!bill.isActive) continue;
    if (bill.frequency === "monthly") {
      total += bill.amount;
    } else if (bill.frequency === "weekly") {
      total += Math.round((bill.amount * 52) / 12);
    } else {
      total += Math.round(bill.amount / 12);
    }
  }
  return total;
}

export function formatFrequencyLabel(
  frequency: RecurringFrequency,
  dueDay: number,
  dueMonth?: number | null
): string {
  if (frequency === "monthly") {
    return `Bulanan · tgl ${dueDay}`;
  }
  if (frequency === "weekly") {
    return `Mingguan · ${WEEKDAY_NAMES[dueDay] ?? "Senin"}`;
  }
  const monthLabel = SHORT_MONTH_NAMES[dueMonth ?? 1] ?? "Jan";
  return `Tahunan · ${dueDay} ${monthLabel}`;
}
