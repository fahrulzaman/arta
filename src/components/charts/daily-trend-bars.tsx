"use client";

import { useState } from "react";

export interface DailyTrendPoint {
  date: string;
  expense: number;
  income?: number;
}

interface DailyTrendBarsProps {
  points: DailyTrendPoint[];
}

const idrFormatter = new Intl.NumberFormat("id-ID");

function formatIDR(amount: number): string {
  return `Rp ${idrFormatter.format(Math.round(amount))}`;
}

function formatShortAxisDate(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function DailyTrendBars({ points }: DailyTrendBarsProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl bg-surface-muted/40 text-sm text-muted">
        Belum ada data tren harian pada periode ini.
      </div>
    );
  }

  const maxExpense = Math.max(...points.map((p) => p.expense), 1);
  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;

  const svgWidth = 560;
  const svgHeight = 160;
  const padTop = 14;
  const padBottom = 24;
  const chartHeight = svgHeight - padTop - padBottom;
  const slotWidth = svgWidth / points.length;
  const barWidth = Math.max(Math.min(slotWidth * 0.62, 22), 4);

  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div className="space-y-2">
      <div className="flex min-h-[24px] items-center justify-between text-xs">
        {activePoint ? (
          <div className="flex items-center gap-2 rounded-lg bg-surface-muted px-2.5 py-1 text-foreground">
            <span className="font-medium text-muted">
              {formatShortAxisDate(activePoint.date)}
            </span>
            <span className="font-semibold tabular-nums">
              {formatIDR(activePoint.expense)}
            </span>
          </div>
        ) : (
          <span className="text-muted">
            Sentuh atau arahkan kursor ke batang untuk detail
          </span>
        )}
        <span className="tabular-nums text-muted">
          Maks: {formatIDR(maxExpense)}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-44 w-full select-none"
          role="img"
          aria-label="Grafik batang pengeluaran harian"
        >
          <line
            x1={0}
            y1={padTop + chartHeight}
            x2={svgWidth}
            y2={padTop + chartHeight}
            className="stroke-border"
            strokeWidth={1}
          />
          {points.map((point, idx) => {
            const ratio = point.expense / maxExpense;
            const barHeight = point.expense > 0 ? Math.max(ratio * chartHeight, 4) : 2;
            const x = idx * slotWidth + (slotWidth - barWidth) / 2;
            const y = padTop + chartHeight - barHeight;
            const isActive = activeIndex === idx;

            return (
              <g
                key={point.date}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() =>
                  setActiveIndex((prev) => (prev === idx ? null : idx))
                }
              >
                <rect
                  x={idx * slotWidth}
                  y={0}
                  width={slotWidth}
                  height={svgHeight - padBottom}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={Math.min(barWidth / 2, 4)}
                  className={
                    point.expense === 0
                      ? "fill-surface-muted"
                      : isActive
                        ? "fill-emerald-400 dark:fill-emerald-400"
                        : "fill-emerald-500/85 dark:fill-emerald-500/80"
                  }
                />
                {idx % labelStep === 0 || idx === points.length - 1 ? (
                  <text
                    x={idx * slotWidth + slotWidth / 2}
                    y={svgHeight - 6}
                    textAnchor="middle"
                    className="fill-muted text-[10px]"
                  >
                    {formatShortAxisDate(point.date)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
