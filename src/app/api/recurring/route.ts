import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, recurringBills, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getRecurringBillsForUser } from "@/lib/queries";
import { computeInitialNextDueDate } from "@/lib/recurring";

const createRecurringBillSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama tagihan wajib diisi")
    .max(120, "Nama tagihan terlalu panjang"),
  amount: z
    .number()
    .int("Nominal harus bilangan bulat")
    .positive("Nominal harus lebih dari 0"),
  walletId: z.string().min(1, "Dompet wajib dipilih"),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  frequency: z.enum(["monthly", "weekly", "yearly"], {
    message: "Frekuensi tagihan tidak valid",
  }),
  dueDay: z
    .number()
    .int("Tanggal jatuh tempo harus bilangan bulat")
    .min(1, "Tanggal jatuh tempo minimal 1")
    .max(31, "Tanggal jatuh tempo maksimal 31"),
  dueMonth: z
    .number()
    .int("Bulan jatuh tempo harus bilangan bulat")
    .min(1, "Bulan jatuh tempo minimal 1")
    .max(12, "Bulan jatuh tempo maksimal 12")
    .nullable()
    .optional(),
  note: z.string().max(500, "Catatan terlalu panjang").optional().default(""),
});

export async function GET() {
  await connection();
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan atau sudah berakhir" },
        { status: 401 }
      );
    }

    const summary = await getRecurringBillsForUser(user.id);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("GET /api/recurring error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar tagihan rutin" },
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
    const parsed = createRecurringBillSchema.safeParse(body);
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

    if (data.frequency === "weekly" && data.dueDay > 7) {
      return NextResponse.json(
        {
          error:
            "Hari jatuh tempo mingguan harus antara 1 (Senin) sampai 7 (Minggu)",
        },
        { status: 400 }
      );
    }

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

    const [category] = await db
      .select({
        id: categories.id,
        type: categories.type,
        isSystem: categories.isSystem,
      })
      .from(categories)
      .where(
        and(eq(categories.id, data.categoryId), eq(categories.userId, user.id))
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

    const normalizedDueMonth =
      data.frequency === "yearly" ? (data.dueMonth ?? 1) : null;

    const nextDueDate = computeInitialNextDueDate({
      frequency: data.frequency,
      dueDay: data.dueDay,
      dueMonth: normalizedDueMonth,
    });

    const now = Date.now();
    const newBill = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: data.name,
      amount: data.amount,
      walletId: data.walletId,
      categoryId: data.categoryId,
      frequency: data.frequency,
      dueDay: data.dueDay,
      dueMonth: normalizedDueMonth,
      nextDueDate,
      lastPaidDate: null,
      note: data.note,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(recurringBills).values(newBill);

    return NextResponse.json({ bill: newBill }, { status: 201 });
  } catch (error) {
    console.error("POST /api/recurring error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan tagihan rutin" },
      { status: 500 }
    );
  }
}
