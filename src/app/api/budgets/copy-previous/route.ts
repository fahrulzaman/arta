import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { budgets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const copyPreviousSchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Format bulan harus YYYY-MM"),
});

function getPreviousMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah berakhir" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = copyPreviousSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Format bulan tidak valid" },
        { status: 400 }
      );
    }

    const targetMonth = parsed.data.month;
    const prevMonth = getPreviousMonth(targetMonth);

    const prevBudgets = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.userId, user.id), eq(budgets.month, prevMonth)));

    if (prevBudgets.length === 0) {
      return NextResponse.json({ copiedCount: 0 });
    }

    const existingTarget = await db
      .select({ categoryId: budgets.categoryId })
      .from(budgets)
      .where(and(eq(budgets.userId, user.id), eq(budgets.month, targetMonth)));

    const existingCatIds = new Set(existingTarget.map((b) => b.categoryId));
    const toInsert = prevBudgets.filter((b) => !existingCatIds.has(b.categoryId));

    if (toInsert.length > 0) {
      const now = Date.now();
      await db.insert(budgets).values(
        toInsert.map((b) => ({
          id: crypto.randomUUID(),
          userId: user.id,
          categoryId: b.categoryId,
          month: targetMonth,
          limitAmount: b.limitAmount,
          createdAt: now,
        }))
      );
    }

    return NextResponse.json({ copiedCount: toInsert.length });
  } catch (error) {
    console.error("POST /api/budgets/copy-previous error:", error);
    return NextResponse.json(
      { error: "Gagal menyalin anggaran bulan sebelumnya" },
      { status: 500 }
    );
  }
}
