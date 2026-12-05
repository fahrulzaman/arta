import { and, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { transactions, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const updateWalletSchema = z.object({
  name: z.string().trim().min(1, "Nama dompet wajib diisi").max(60, "Nama dompet terlalu panjang").optional(),
  type: z.enum(["cash", "bank", "ewallet", "other"], {
    message: "Tipe dompet tidak valid",
  }).optional(),
  initialBalance: z.number().int("Saldo awal harus bilangan bulat").optional(),
  icon: z.string().trim().min(1).max(30).optional(),
  color: z.string().trim().min(1).max(30).optional(),
  isArchived: z.boolean().optional(),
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
      .from(wallets)
      .where(and(eq(wallets.id, id), eq(wallets.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateWalletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data dompet tidak valid" },
        { status: 400 }
      );
    }

    const updates = {
      name: parsed.data.name ?? existing.name,
      type: parsed.data.type ?? existing.type,
      initialBalance: parsed.data.initialBalance ?? existing.initialBalance,
      icon: parsed.data.icon ?? existing.icon,
      color: parsed.data.color ?? existing.color,
      isArchived: parsed.data.isArchived ?? existing.isArchived,
    };

    await db
      .update(wallets)
      .set(updates)
      .where(and(eq(wallets.id, id), eq(wallets.userId, user.id)));

    return NextResponse.json({ wallet: { ...existing, ...updates } });
  } catch (error) {
    console.error("PATCH /api/wallets/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui dompet" },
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
    const [existing] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, id), eq(wallets.userId, user.id)))
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan" },
        { status: 404 }
      );
    }

    const referencedTx = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, user.id),
          or(eq(transactions.walletId, id), eq(transactions.toWalletId, id))
        )
      )
      .limit(1);

    if (referencedTx.length > 0) {
      return NextResponse.json(
        { error: "Dompet tidak dapat dihapus karena masih memiliki transaksi. Arsipkan dompet sebagai gantinya." },
        { status: 409 }
      );
    }

    await db
      .delete(wallets)
      .where(and(eq(wallets.id, id), eq(wallets.userId, user.id)));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/wallets/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus dompet" },
      { status: 500 }
    );
  }
}
