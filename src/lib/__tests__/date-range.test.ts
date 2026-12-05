import { describe, expect, it } from "vitest";
import { getPreviousPeriodRange, resolveDateRange } from "../date-range";

describe("date-range utilities", () => {
  const today = "2026-04-15";

  it("resolves this_month", () => {
    const res = resolveDateRange({ preset: "this_month", today });
    expect(res.from).toBe("2026-04-01");
    expect(res.to).toBe("2026-04-15");
    expect(res.preset).toBe("this_month");
  });

  it("resolves since_last_income when lastIncomeDate exists", () => {
    const res = resolveDateRange({
      preset: "since_last_income",
      lastIncomeDate: "2026-03-25",
      today,
    });
    expect(res.preset).toBe("since_last_income");
    expect(res.from).toBe("2026-03-25");
    expect(res.to).toBe("2026-04-15");
    expect(res.fallbackReason).toBeUndefined();
  });

  it("falls back to this_month when lastIncomeDate is null", () => {
    const res = resolveDateRange({
      preset: "since_last_income",
      lastIncomeDate: null,
      today,
    });
    expect(res.preset).toBe("this_month");
    expect(res.from).toBe("2026-04-01");
    expect(res.to).toBe("2026-04-15");
    expect(res.fallbackReason).toBeTruthy();
  });

  it("resolves last_7_days, last_30_days, last_month, and custom", () => {
    expect(resolveDateRange({ preset: "last_7_days", today })).toMatchObject({
      from: "2026-04-09",
      to: "2026-04-15",
    });
    expect(resolveDateRange({ preset: "last_30_days", today })).toMatchObject({
      from: "2026-03-17",
      to: "2026-04-15",
    });
    expect(resolveDateRange({ preset: "last_month", today })).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
    });
    expect(
      resolveDateRange({
        preset: "custom",
        from: "2026-02-10",
        to: "2026-02-01",
        today,
      })
    ).toMatchObject({
      from: "2026-02-01",
      to: "2026-02-10",
    });
  });

  it("computes previous period range with matching day count", () => {
    const range = resolveDateRange({ preset: "last_7_days", today });
    const prev = getPreviousPeriodRange(range);
    expect(prev).toEqual({ from: "2026-04-02", to: "2026-04-08" });
  });
});
