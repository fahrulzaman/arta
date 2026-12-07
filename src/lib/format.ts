const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function formatRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);

  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
    return `${sign}Rp ${val} M`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
    return `${sign}Rp ${val} jt`;
  }
  if (abs >= 1_000) {
    const val = (abs / 1_000).toFixed(1).replace(/\.0$/, "").replace(".", ",");
    return `${sign}Rp ${val} rb`;
  }
  return formatRupiah(rounded);
}

export function formatDateID(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = MONTHS_ID[monthIdx];
  if (!monthName || Number.isNaN(day) || Number.isNaN(year)) return dateStr;
  return `${day} ${monthName} ${year}`;
}

export function formatShortDateID(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const monthName = MONTHS_SHORT_ID[monthIdx];
  if (!monthName || Number.isNaN(day)) return dateStr;
  return `${day} ${monthName}`;
}

export function formatMonthID(monthStr: string): string {
  const parts = monthStr.split("-");
  if (parts.length !== 2) return monthStr;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const monthName = MONTHS_ID[monthIdx];
  if (!monthName || Number.isNaN(year)) return monthStr;
  return `${monthName} ${year}`;
}

export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getCurrentMonthString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function shiftMonth(monthStr: string, delta: number): string {
  const parts = monthStr.split("-");
  if (parts.length !== 2) return monthStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  if (Number.isNaN(year) || Number.isNaN(month)) return monthStr;
  const date = new Date(year, month - 1 + delta, 1);
  const newYear = date.getFullYear();
  const newMonth = String(date.getMonth() + 1).padStart(2, "0");
  return `${newYear}-${newMonth}`;
}

const idrFormatter = new Intl.NumberFormat("id-ID");

export function formatThousandsInput(
  raw: string | number,
  options?: { allowNegative?: boolean }
): string {
  const str = String(raw);
  const allowNegative = Boolean(options?.allowNegative);
  const isNegative = allowNegative && str.trimStart().startsWith("-");
  const digits = str.replace(/\D/g, "");

  if (!digits) {
    return isNegative ? "-" : "";
  }

  const normalized = digits.replace(/^0+(?=\d)/, "");
  const formatted = idrFormatter.format(Number(normalized));
  return isNegative && normalized !== "0" ? `-${formatted}` : formatted;
}

export function parseRupiahInput(
  raw: string,
  options?: { allowNegative?: boolean }
): number {
  const allowNegative = Boolean(options?.allowNegative);
  const trimmed = raw.trim();
  const isNegative = allowNegative && trimmed.startsWith("-");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return Number.NaN;
  const value = Number(digits);
  return isNegative && value !== 0 ? -value : value;
}
