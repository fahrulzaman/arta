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
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  if (items.length === 0 || totalExpense <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="relative flex h-40 w-40 items-center justify-center rounded-full border-[16px] border-surface-muted">
          <span className="text-xs text-muted">Belum ada data</span>
        </div>
        <p className="mt-3 text-sm text-muted">
          Belum ada pengeluaran pada periode ini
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
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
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
                stroke={item.color || "#0f766e"}
                strokeWidth={isActive ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className={`cursor-pointer transition-opacity duration-150 ${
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
          <span className="text-xs text-muted">
            {activeItem ? activeItem.categoryName : "Total keluar"}
          </span>
          <span className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground">
            {activeItem ? formatIDR(activeItem.total) : formatIDR(totalExpense)}
          </span>
          {activeItem ? (
            <span className="mt-0.5 font-mono text-xs tabular-nums text-muted">
              {activeItem.percentage.toFixed(1).replace(".", ",")}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid w-full grid-cols-1 gap-1 sm:max-w-[260px]">
        {items.slice(0, 6).map((item) => {
          const isActive = activeId === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onMouseEnter={() => setHoveredId(item.categoryId)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onSelectCategory?.(item.categoryId)}
              className={`flex h-9 cursor-pointer items-center justify-between rounded-lg px-2 text-left text-sm transition-colors ${
                isActive
                  ? "bg-surface-muted text-foreground"
                  : "hover:bg-surface-muted/60"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color || "#0f766e" }}
                />
                <span className="truncate text-foreground">
                  {item.categoryName}
                </span>
              </span>
              <span className="ml-2 shrink-0 font-mono text-xs tabular-nums text-muted">
                {formatIDR(item.total)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
