import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { budgets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const updateBudgetSchema = z.object({
  limitAmount: z
    .number()
    .int("Batas anggaran harus bilangan bulat")
    .positive("Batas anggaran harus lebih dari 0"),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah berakhir" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const [existing] = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Anggaran tidak ditemukan" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data anggaran tidak valid" },
        { status: 400 }
      );
    }

    await db
      .update(budgets)
      .set({ limitAmount: parsed.data.limitAmount })
      .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));

    return NextResponse.json({
      budget: { ...existing, limitAmount: parsed.data.limitAmount },
    });
  } catch (error) {
    console.error("PATCH /api/budgets/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui anggaran" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah berakhir" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const deleted = await db
      .delete(budgets)
      .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)))
      .returning({ id: budgets.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Anggaran tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/budgets/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus anggaran" },
      { status: 500 }
    );
  }
}
