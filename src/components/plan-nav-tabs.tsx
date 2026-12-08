"use client";

import Link from "next/link";
import { CalendarClock, PieChart } from "lucide-react";

interface PlanNavTabsProps {
  active: "budgets" | "recurring";
}

const TABS = [
  {
    key: "budgets" as const,
    href: "/budgets",
    label: "Budget",
    icon: PieChart,
  },
  {
    key: "recurring" as const,
    href: "/recurring",
    label: "Tagihan rutin",
    icon: CalendarClock,
  },
];

export function PlanNavTabs({ active }: PlanNavTabsProps) {
  return (
    <nav
      aria-label="Navigasi perencanaan"
      className="flex flex-wrap items-center gap-2 md:hidden"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.key;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors ${
              isActive
                ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                : "border border-border bg-surface text-foreground-secondary hover:border-primary/50 hover:bg-primary-bg"
            }`}
          >
            <Icon className="h-4 w-4 shrink-0 stroke-[1.5]" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
