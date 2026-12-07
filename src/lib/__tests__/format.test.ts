import { describe, expect, it } from "vitest";
import {
  formatCompactRupiah,
  formatDateID,
  formatMonthID,
  formatRupiah,
  formatShortDateID,
  formatThousandsInput,
  getCurrentMonthString,
  getTodayDateString,
  parseRupiahInput,
  shiftMonth,
} from "../format";

describe("format utilities", () => {
  it("formats Rupiah amounts properly", () => {
    expect(formatRupiah(25000)).toBe("Rp 25.000");
    expect(formatRupiah(-75000)).toBe("-Rp 75.000");
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(1500000)).toBe("Rp 1.500.000");
  });

  it("formats compact Rupiah amounts properly", () => {
    expect(formatCompactRupiah(1500000)).toBe("Rp 1,5 jt");
    expect(formatCompactRupiah(250000)).toBe("Rp 250 rb");
    expect(formatCompactRupiah(-500000)).toBe("-Rp 500 rb");
    expect(formatCompactRupiah(500)).toBe("Rp 500");
  });

  it("formats Indonesian dates and months", () => {
    expect(formatDateID("2026-04-05")).toBe("5 April 2026");
    expect(formatShortDateID("2026-08-17")).toBe("17 Agu");
    expect(formatMonthID("2026-12")).toBe("Desember 2026");
  });

  it("computes local date strings and shifts months", () => {
    const sample = new Date(2026, 3, 9); // 9 April 2026
    expect(getTodayDateString(sample)).toBe("2026-04-09");
    expect(getCurrentMonthString(sample)).toBe("2026-04");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });

  it("formats and parses Rupiah input strings with thousands separators", () => {
    expect(formatThousandsInput("25000")).toBe("25.000");
    expect(formatThousandsInput("1500000")).toBe("1.500.000");
    expect(formatThousandsInput("0")).toBe("0");
    expect(formatThousandsInput("")).toBe("");
    expect(formatThousandsInput("-50000", { allowNegative: true })).toBe(
      "-50.000"
    );
    expect(formatThousandsInput("-50000")).toBe("50.000");

    expect(parseRupiahInput("250.000")).toBe(250000);
    expect(parseRupiahInput("0")).toBe(0);
    expect(parseRupiahInput("-50.000", { allowNegative: true })).toBe(-50000);
    expect(Number.isNaN(parseRupiahInput(""))).toBe(true);
    expect(Number.isNaN(parseRupiahInput("-", { allowNegative: true }))).toBe(
      true
    );
  });
});
