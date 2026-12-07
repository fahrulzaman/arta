"use client";

import type { InputHTMLAttributes } from "react";
import { formatThousandsInput } from "@/lib/format";

interface RupiahInputProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "onChange" | "size"
  > {
  value: string;
  onValueChange: (formatted: string) => void;
  allowNegative?: boolean;
  size?: "md" | "lg";
}

export function RupiahInput({
  value,
  onValueChange,
  allowNegative = false,
  size = "md",
  className = "",
  ...rest
}: RupiahInputProps) {
  const isLg = size === "lg";

  return (
    <div className="relative">
      <span
        className={`pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono font-semibold text-muted ${
          isLg ? "text-base" : "text-sm"
        }`}
      >
        Rp
      </span>
      <input
        {...rest}
        type="text"
        inputMode={allowNegative ? "text" : "numeric"}
        value={value}
        onChange={(e) =>
          onValueChange(formatThousandsInput(e.target.value, { allowNegative }))
        }
        className={`flip-input w-full font-mono tabular-nums ${
          isLg
            ? "py-3 pr-4 pl-11 text-2xl font-bold"
            : "h-11 pr-4 pl-10 text-sm font-semibold"
        } ${className}`}
      />
    </div>
  );
}
