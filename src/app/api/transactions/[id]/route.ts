import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, transactions, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const updateTransactionSchema = z.object({
  type: z.enum(["expense", "income", "transfer"]).optional(),
  amount: z.number().int("Nominal harus bilangan bulat").positive("Nominal harus lebih dari 0").optional(),
  walletId: z.string().min(1, "Dompet wajib dipilih").optional(),
  toWalletId: z.string().min(1).nullable().optional(),
  categoryId: z.string().min(1).nullable().optional(),
  note: z.string().max(500, "Catatan terlalu panjang").optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD").optional(),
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
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const nextType = data.type ?? existing.type;
    const nextWalletId = data.walletId ?? existing.walletId;
    const nextToWalletId =
      nextType === "transfer"
        ? data.toWalletId !== undefined
          ? data.toWalletId
          : existing.toWalletId
        : null;
    const nextCategoryId =
      nextType === "transfer"
        ? null
        : data.categoryId !== undefined
          ? data.categoryId
          : existing.categoryId;

    if (nextType === "transfer") {
      if (!nextToWalletId) {
        return NextResponse.json(
          { error: "Dompet tujuan wajib dipilih untuk transfer" },
          { status: 400 }
        );
      }
      if (nextToWalletId === nextWalletId) {
        return NextResponse.json(
          { error: "Dompet asal dan tujuan tidak boleh sama" },
          { status: 400 }
        );
      }
    } else if (!nextCategoryId) {
      return NextResponse.json(
        { error: "Kategori wajib dipilih untuk pengeluaran atau pemasukan" },
        { status: 400 }
      );
    }

    if (data.walletId) {
      const [w] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, data.walletId), eq(wallets.userId, user.id)))
        .limit(1);
      if (!w) {
        return NextResponse.json({ error: "Dompet tidak ditemukan" }, { status: 404 });
      }
    }

    if (nextType === "transfer" && nextToWalletId) {
      const [tw] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, nextToWalletId), eq(wallets.userId, user.id)))
        .limit(1);
      if (!tw) {
        return NextResponse.json({ error: "Dompet tujuan tidak ditemukan" }, { status: 404 });
      }
    }

    if (nextType !== "transfer" && nextCategoryId) {
      const [cat] = await db
        .select({ id: categories.id, type: categories.type })
        .from(categories)
        .where(and(eq(categories.id, nextCategoryId), eq(categories.userId, user.id)))
        .limit(1);
      if (!cat) {
        return NextResponse.json({ error: "Kategori tidak ditemukan" }, { status: 404 });
      }
      if (cat.type !== nextType) {
        return NextResponse.json(
          { error: "Tipe kategori tidak sesuai dengan tipe transaksi" },
          { status: 400 }
        );
      }
    }

    const updated = {
      type: nextType,
      amount: data.amount ?? existing.amount,
      walletId: nextWalletId,
      toWalletId: nextToWalletId,
      categoryId: nextCategoryId,
      note: data.note ?? existing.note,
      date: data.date ?? existing.date,
      updatedAt: Date.now(),
    };

    await db
      .update(transactions)
      .set(updated)
      .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));

    return NextResponse.json({
      transaction: { ...existing, ...updated },
    });
  } catch (error) {
    console.error("PATCH /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui transaksi" },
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
      .delete(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
      .returning({ id: transactions.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Transaksi tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/transactions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus transaksi" },
      { status: 500 }
    );
  }
}
