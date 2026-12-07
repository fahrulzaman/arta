import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { budgets, categories } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getTodayDateString } from "@/lib/format";
import { getMonthlyBudgets } from "@/lib/queries";

const upsertBudgetSchema = z.object({
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Format bulan harus YYYY-MM"),
  limitAmount: z
    .number()
    .int("Batas anggaran harus bilangan bulat")
    .positive("Batas anggaran harus lebih dari 0"),
});

export async function GET(request: Request) {
  await connection();
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah berakhir" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month") ?? getTodayDateString().slice(0, 7);

    if (!/^\d{4}-\d{2}$/.test(month)) {
      return NextResponse.json(
        { error: "Format bulan harus YYYY-MM" },
        { status: 400 }
      );
    }

    const result = await getMonthlyBudgets(user.id, month);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/budgets error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar anggaran" },
      { status: 500 }
    );
  }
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
    const parsed = upsertBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data anggaran tidak valid" },
        { status: 400 }
      );
    }

    const { categoryId, month, limitAmount } = parsed.data;

    const [cat] = await db
      .select({
        id: categories.id,
        type: categories.type,
        isSystem: categories.isSystem,
      })
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.userId, user.id)))
      .limit(1);

    if (!cat) {
      return NextResponse.json(
        { error: "Kategori tidak ditemukan" },
        { status: 404 }
      );
    }

    if (cat.type !== "expense" || cat.isSystem) {
      return NextResponse.json(
        { error: "Anggaran hanya dapat dibuat untuk kategori pengeluaran non-sistem" },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(budgets)
      .where(
        and(
          eq(budgets.userId, user.id),
          eq(budgets.categoryId, categoryId),
          eq(budgets.month, month)
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(budgets)
        .set({ limitAmount })
        .where(and(eq(budgets.id, existing.id), eq(budgets.userId, user.id)));

      return NextResponse.json(
        { budget: { ...existing, limitAmount } },
        { status: 201 }
      );
    }

    const budget = {
      id: crypto.randomUUID(),
      userId: user.id,
      categoryId,
      month,
      limitAmount,
      createdAt: Date.now(),
    };

    await db.insert(budgets).values(budget);

    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    console.error("POST /api/budgets error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan anggaran" },
      { status: 500 }
    );
  }
}
