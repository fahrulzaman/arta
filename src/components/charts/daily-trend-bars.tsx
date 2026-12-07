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

function formatAxisCompact(amount: number): string {
  if (amount <= 0) return "0";
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(".", ",")}jt`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}rb`;
  }
  return String(Math.round(amount));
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
      <div className="flex h-64 items-center justify-center rounded-xl border-2 border-dashed border-border bg-cream text-sm text-muted">
        Belum ada pengeluaran pada periode ini
      </div>
    );
  }

  const maxExpense = Math.max(...points.map((p) => p.expense), 0);
  const scaleMax = maxExpense > 0 ? maxExpense : 1;
  const peakIndex =
    maxExpense > 0
      ? points.findIndex((p) => p.expense === maxExpense)
      : -1;
  const activePoint =
    activeIndex !== null && points[activeIndex] ? points[activeIndex] : null;

  const svgWidth = 640;
  const svgHeight = 236;
  const padTop = 16;
  const padRight = 52;
  const padBottom = 28;
  const chartWidth = svgWidth - padRight;
  const chartHeight = svgHeight - padTop - padBottom;
  const slotWidth = chartWidth / points.length;
  const barWidth = Math.max(Math.min(slotWidth * 0.58, 22), 4);
  const labelStep = Math.max(1, Math.ceil(points.length / 7));

  const gridLines = [
    { y: padTop, label: formatAxisCompact(maxExpense) },
    { y: padTop + chartHeight / 2, label: formatAxisCompact(maxExpense / 2) },
    { y: padTop + chartHeight, label: "0" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 text-xs">
        {activePoint ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-cream px-3 py-1 font-mono tabular-nums">
            <span className="text-muted">
              {formatShortAxisDate(activePoint.date)}
            </span>
            <span className="font-semibold text-foreground">
              {formatIDR(activePoint.expense)}
            </span>
          </div>
        ) : (
          <span className="text-muted">
            Arahkan kursor atau sentuh batang untuk detail harian
          </span>
        )}
        <span className="rounded-full border border-border bg-cream px-3 py-1 font-mono tabular-nums text-foreground-secondary">
          Puncak {formatIDR(maxExpense)}
        </span>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-64 w-full select-none"
          role="img"
          aria-label="Grafik batang pengeluaran harian"
        >
          {gridLines.map((line, i) => (
            <g key={line.y}>
              <line
                x1={0}
                y1={line.y}
                x2={chartWidth}
                y2={line.y}
                className="stroke-border"
                strokeWidth={1.5}
                strokeDasharray={i < 2 ? "4 4" : undefined}
              />
              <text
                x={svgWidth - 2}
                y={line.y + 4}
                textAnchor="end"
                className="fill-muted font-mono text-[11px]"
              >
                {line.label}
              </text>
            </g>
          ))}

          {points.map((point, idx) => {
            const ratio = point.expense / scaleMax;
            const barHeight =
              point.expense > 0 ? Math.max(ratio * chartHeight, 6) : 3;
            const x = idx * slotWidth + (slotWidth - barWidth) / 2;
            const y = padTop + chartHeight - barHeight;
            const isActive = activeIndex === idx;
            const isPeak = idx === peakIndex;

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
                  y={padTop}
                  width={slotWidth}
                  height={chartHeight}
                  fill="transparent"
                />
                <rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barHeight}
                  rx={6}
                  className={`transition-[fill,opacity] duration-150 ${
                    point.expense === 0
                      ? "fill-surface-muted"
                      : isActive
                        ? "fill-coral"
                        : isPeak
                          ? "fill-gold-dark dark:fill-gold"
                          : "fill-primary/75 hover:fill-primary"
                  }`}
                />
                {idx % labelStep === 0 || idx === points.length - 1 ? (
                  <text
                    x={idx * slotWidth + slotWidth / 2}
                    y={svgHeight - 6}
                    textAnchor="middle"
                    className="fill-muted font-mono text-[11px]"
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
