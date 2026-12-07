import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, recurringBills, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { computeInitialNextDueDate } from "@/lib/recurring";

const updateRecurringBillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama tagihan wajib diisi")
    .max(120, "Nama tagihan terlalu panjang")
    .optional(),
  amount: z
    .number()
    .int("Nominal harus bilangan bulat")
    .positive("Nominal harus lebih dari 0")
    .optional(),
  walletId: z.string().min(1, "Dompet wajib dipilih").optional(),
  categoryId: z.string().min(1, "Kategori wajib dipilih").optional(),
  frequency: z
    .enum(["monthly", "weekly", "yearly"], {
      message: "Frekuensi tagihan tidak valid",
    })
    .optional(),
  dueDay: z
    .number()
    .int("Tanggal jatuh tempo harus bilangan bulat")
    .min(1, "Tanggal jatuh tempo minimal 1")
    .max(31, "Tanggal jatuh tempo maksimal 31")
    .optional(),
  dueMonth: z
    .number()
    .int("Bulan jatuh tempo harus bilangan bulat")
    .min(1, "Bulan jatuh tempo minimal 1")
    .max(12, "Bulan jatuh tempo maksimal 12")
    .nullable()
    .optional(),
  nextDueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
  note: z.string().max(500, "Catatan terlalu panjang").optional(),
  isActive: z.boolean().optional(),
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
      .from(recurringBills)
      .where(
        and(eq(recurringBills.id, id), eq(recurringBills.userId, user.id))
      )
      .limit(1);

    if (!existing) {
      return NextResponse.json(
        { error: "Tagihan rutin tidak ditemukan" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateRecurringBillSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data tagihan rutin tidak valid",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.walletId !== undefined) {
      const [wallet] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, data.walletId), eq(wallets.userId, user.id)))
        .limit(1);

      if (!wallet) {
        return NextResponse.json(
          { error: "Dompet tidak ditemukan" },
          { status: 404 }
        );
      }
    }

    if (data.categoryId !== undefined) {
      const [category] = await db
        .select({
          id: categories.id,
          type: categories.type,
          isSystem: categories.isSystem,
        })
        .from(categories)
        .where(
          and(
            eq(categories.id, data.categoryId),
            eq(categories.userId, user.id)
          )
        )
        .limit(1);

      if (!category) {
        return NextResponse.json(
          { error: "Kategori tidak ditemukan" },
          { status: 404 }
        );
      }

      if (category.type !== "expense" || category.isSystem) {
        return NextResponse.json(
          {
            error:
              "Tagihan rutin hanya dapat menggunakan kategori pengeluaran non-sistem",
          },
          { status: 400 }
        );
      }
    }

    const nextFrequency = data.frequency ?? existing.frequency;
    const nextDueDay = data.dueDay ?? existing.dueDay;
    const nextDueMonth =
      nextFrequency === "yearly"
        ? data.dueMonth !== undefined
          ? (data.dueMonth ?? 1)
          : (existing.dueMonth ?? 1)
        : null;

    if (nextFrequency === "weekly" && nextDueDay > 7) {
      return NextResponse.json(
        {
          error:
            "Hari jatuh tempo mingguan harus antara 1 (Senin) sampai 7 (Minggu)",
        },
        { status: 400 }
      );
    }

    const scheduleChanged =
      data.frequency !== undefined ||
      data.dueDay !== undefined ||
      data.dueMonth !== undefined;

    const nextDueDate =
      data.nextDueDate !== undefined
        ? data.nextDueDate
        : scheduleChanged
          ? computeInitialNextDueDate({
              frequency: nextFrequency,
              dueDay: nextDueDay,
              dueMonth: nextDueMonth,
            })
          : existing.nextDueDate;

    const updated = {
      name: data.name ?? existing.name,
      amount: data.amount ?? existing.amount,
      walletId: data.walletId ?? existing.walletId,
      categoryId: data.categoryId ?? existing.categoryId,
      frequency: nextFrequency,
      dueDay: nextDueDay,
      dueMonth: nextDueMonth,
      nextDueDate,
      note: data.note ?? existing.note,
      isActive: data.isActive ?? existing.isActive,
      updatedAt: Date.now(),
    };

    await db
      .update(recurringBills)
      .set(updated)
      .where(
        and(eq(recurringBills.id, id), eq(recurringBills.userId, user.id))
      );

    return NextResponse.json({
      bill: { ...existing, ...updated },
    });
  } catch (error) {
    console.error("PATCH /api/recurring/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui tagihan rutin" },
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
      .delete(recurringBills)
      .where(
        and(eq(recurringBills.id, id), eq(recurringBills.userId, user.id))
      )
      .returning({ id: recurringBills.id });

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Tagihan rutin tidak ditemukan" },
        { status: 404 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/recurring/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus tagihan rutin" },
      { status: 500 }
    );
  }
}
