import { formatDateID, getTodayDateString } from "./format";
import type { PeriodPreset, ResolvedDateRange } from "./types";

function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

function startOfMonth(dateStr: string): string {
  const [y, m] = dateStr.split("-");
  return `${y}-${m}-01`;
}

export interface ResolveDateRangeInput {
  preset?: PeriodPreset | string | null;
  from?: string | null;
  to?: string | null;
  lastIncomeDate?: string | null;
  today?: string;
}

export function resolveDateRange(input: ResolveDateRangeInput = {}): ResolvedDateRange {
  const today = input.today || getTodayDateString();
  const preset = (input.preset || "this_month") as PeriodPreset;

  switch (preset) {
    case "since_last_income": {
      if (input.lastIncomeDate) {
        const from = input.lastIncomeDate <= today ? input.lastIncomeDate : today;
        return {
          preset: "since_last_income",
          from,
          to: today,
          label: `Sejak gajian (${formatDateID(from)})`,
        };
      }
      return {
        preset: "this_month",
        from: startOfMonth(today),
        to: today,
        label: "Bulan Ini",
        fallbackReason: "Belum ada pemasukan tercatat, menampilkan bulan ini.",
      };
    }

    case "last_30_days": {
      return {
        preset: "last_30_days",
        from: addDays(today, -29),
        to: today,
        label: "30 Hari Terakhir",
      };
    }

    case "last_7_days": {
      return {
        preset: "last_7_days",
        from: addDays(today, -6),
        to: today,
        label: "7 Hari Terakhir",
      };
    }

    case "last_month": {
      const d = parseLocalDate(today);
      const firstOfThisMonth = new Date(d.getFullYear(), d.getMonth(), 1);
      const lastOfPrevMonth = new Date(firstOfThisMonth.getTime() - 86400000);
      const firstOfPrevMonth = new Date(
        lastOfPrevMonth.getFullYear(),
        lastOfPrevMonth.getMonth(),
        1
      );
      return {
        preset: "last_month",
        from: toDateStr(firstOfPrevMonth),
        to: toDateStr(lastOfPrevMonth),
        label: "Bulan Lalu",
      };
    }

    case "custom": {
      if (input.from && input.to) {
        const from = input.from <= input.to ? input.from : input.to;
        const to = input.from <= input.to ? input.to : input.from;
        return {
          preset: "custom",
          from,
          to,
          label: `${formatDateID(from)} - ${formatDateID(to)}`,
        };
      }
      return {
        preset: "this_month",
        from: startOfMonth(today),
        to: today,
        label: "Bulan Ini",
      };
    }

    case "this_month":
    default: {
      return {
        preset: "this_month",
        from: startOfMonth(today),
        to: today,
        label: "Bulan Ini",
      };
    }
  }
}

export function getPreviousPeriodRange(range: ResolvedDateRange): {
  from: string;
  to: string;
} {
  const fromDate = parseLocalDate(range.from);
  const toDate = parseLocalDate(range.to);
  const diffDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000) + 1;
  const prevTo = addDays(range.from, -1);
  const prevFrom = addDays(prevTo, -(diffDays - 1));
  return { from: prevFrom, to: prevTo };
}
