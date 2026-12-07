"use client";

import { useState } from "react";

export interface CategoryDonutItem {
  categoryId: string;
  categoryName: string;
  color: string;
  total: number;
  percentage: number;
}

interface CategoryDonutProps {
  items: CategoryDonutItem[];
  totalExpense: number;
  selectedCategoryId?: string | null;
  onSelectCategory?: (categoryId: string) => void;
}

const idrFormatter = new Intl.NumberFormat("id-ID");

function formatIDR(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = `Rp ${idrFormatter.format(abs)}`;
  return amount < 0 ? `-${formatted}` : formatted;
}

function formatCompactIDR(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `Rp ${(abs / 1_000_000_000).toFixed(1).replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(abs / 1_000_000).toFixed(1).replace(".", ",")} jt`;
  }
  if (abs >= 1_000) {
    return `Rp ${Math.round(abs / 1_000)} rb`;
  }
  return `Rp ${idrFormatter.format(Math.round(abs))}`;
}

export function CategoryDonut({
  items,
  totalExpense,
  selectedCategoryId,
  onSelectCategory,
}: CategoryDonutProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeId = hoveredId ?? selectedCategoryId ?? null;
  const activeItem = items.find((item) => item.categoryId === activeId) ?? null;

  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  if (items.length === 0 || totalExpense <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-[18px] border-surface-muted">
          <span className="text-xs font-medium text-muted">Belum ada data</span>
        </div>
        <p className="mt-3 text-sm text-muted">
          Belum ada pengeluaran pada periode ini.
        </p>
      </div>
    );
  }

  const segments = items.reduce<
    Array<{
      item: CategoryDonutItem;
      dashLength: number;
      dashOffset: number;
    }>
  >((acc, item) => {
    const fraction = item.total / totalExpense;
    const dashLength = Math.max(fraction * circumference, 2);
    const prevOffset =
      acc.length > 0
        ? -acc[acc.length - 1].dashOffset +
          (acc[acc.length - 1].item.total / totalExpense) * circumference
        : 0;
    acc.push({
      item,
      dashLength,
      dashOffset: -prevOffset,
    });
    return acc;
  }, []);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex shrink-0 items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 overflow-visible"
          role="img"
          aria-label="Grafik donat pengeluaran per kategori"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            className="stroke-surface-muted"
            strokeWidth={strokeWidth}
          />
          {segments.map(({ item, dashLength, dashOffset }) => {
            const isActive = activeId === item.categoryId;
            const isDimmed = activeId !== null && !isActive;

            return (
              <circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color || "#10b981"}
                strokeWidth={isActive ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className={`cursor-pointer transition-all duration-200 ${
                  isDimmed ? "opacity-35" : "opacity-100"
                }`}
                onMouseEnter={() => setHoveredId(item.categoryId)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectCategory?.(item.categoryId)}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {activeItem ? activeItem.categoryName : "Total Keluar"}
          </span>
          <span className="mt-0.5 text-base font-bold tracking-tight text-foreground">
            {activeItem
              ? formatCompactIDR(activeItem.total)
              : formatCompactIDR(totalExpense)}
          </span>
          {activeItem ? (
            <span className="mt-0.5 text-xs font-medium text-muted">
              {activeItem.percentage.toFixed(1).replace(".", ",")}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid w-full grid-cols-1 gap-2 sm:max-w-[260px]">
        {items.slice(0, 6).map((item) => {
          const isActive = activeId === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onMouseEnter={() => setHoveredId(item.categoryId)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onSelectCategory?.(item.categoryId)}
              className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors ${
                isActive
                  ? "bg-surface-muted ring-1 ring-border"
                  : "hover:bg-surface-muted/60"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color || "#10b981" }}
                />
                <span className="truncate font-medium text-foreground">
                  {item.categoryName}
                </span>
              </span>
              <span className="ml-3 shrink-0 tabular-nums text-xs font-semibold text-muted">
                {formatIDR(item.total)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
