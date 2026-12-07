import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories, transactions, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { resolveDateRange } from "@/lib/date-range";
import { getLastIncomeDate, getTransactionsForUser } from "@/lib/queries";

const createTransactionSchema = z.object({
  type: z.enum(["expense", "income", "transfer"], {
    message: "Tipe transaksi tidak valid",
  }),
  amount: z.number().int("Nominal harus bilangan bulat").positive("Nominal harus lebih dari 0"),
  walletId: z.string().min(1, "Dompet wajib dipilih"),
  toWalletId: z.string().min(1).nullable().optional(),
  categoryId: z.string().min(1).nullable().optional(),
  note: z.string().max(500, "Catatan terlalu panjang").optional().default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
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
    const q = searchParams.get("q") ?? undefined;
    const type = searchParams.get("type") as "expense" | "income" | "transfer" | null;
    const walletId = searchParams.get("walletId") ?? undefined;
    const categoryId = searchParams.get("categoryId") ?? undefined;
    const preset = searchParams.get("preset") ?? undefined;
    const fromParam = searchParams.get("from") ?? undefined;
    const toParam = searchParams.get("to") ?? undefined;
    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(Number(limitParam) || 50, 1), 500) : undefined;

    let range = null;
    let from = fromParam;
    let to = toParam;

    if (preset || (fromParam && toParam)) {
      const lastIncomeDate =
        preset === "since_last_income" ? await getLastIncomeDate(user.id) : null;
      range = resolveDateRange({
        preset: preset ?? (fromParam && toParam ? "custom" : "this_month"),
        from: fromParam,
        to: toParam,
        lastIncomeDate,
      });
      from = range.from;
      to = range.to;
    }

    const list = await getTransactionsForUser(user.id, {
      search: q,
      type: type ?? undefined,
      walletId,
      categoryId,
      from,
      to,
      limit,
    });

    return NextResponse.json({ transactions: list, range });
  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar transaksi" },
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
    const parsed = createTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.type === "transfer") {
      if (!data.toWalletId) {
        return NextResponse.json(
          { error: "Dompet tujuan wajib dipilih untuk transfer" },
          { status: 400 }
        );
      }
      if (data.toWalletId === data.walletId) {
        return NextResponse.json(
          { error: "Dompet asal dan tujuan tidak boleh sama" },
          { status: 400 }
        );
      }
    } else if (!data.categoryId) {
      return NextResponse.json(
        { error: "Kategori wajib dipilih untuk pengeluaran atau pemasukan" },
        { status: 400 }
      );
    }

    const [sourceWallet] = await db
      .select({ id: wallets.id })
      .from(wallets)
      .where(and(eq(wallets.id, data.walletId), eq(wallets.userId, user.id)))
      .limit(1);

    if (!sourceWallet) {
      return NextResponse.json(
        { error: "Dompet tidak ditemukan" },
        { status: 404 }
      );
    }

    if (data.type === "transfer" && data.toWalletId) {
      const [destWallet] = await db
        .select({ id: wallets.id })
        .from(wallets)
        .where(and(eq(wallets.id, data.toWalletId), eq(wallets.userId, user.id)))
        .limit(1);

      if (!destWallet) {
        return NextResponse.json(
          { error: "Dompet tujuan tidak ditemukan" },
          { status: 404 }
        );
      }
    }

    if (data.type !== "transfer" && data.categoryId) {
      const [cat] = await db
        .select({ id: categories.id, type: categories.type })
        .from(categories)
        .where(and(eq(categories.id, data.categoryId), eq(categories.userId, user.id)))
        .limit(1);

      if (!cat) {
        return NextResponse.json(
          { error: "Kategori tidak ditemukan" },
          { status: 404 }
        );
      }

      if (cat.type !== data.type) {
        return NextResponse.json(
          { error: "Tipe kategori tidak sesuai dengan tipe transaksi" },
          { status: 400 }
        );
      }
    }

    const now = Date.now();
    const id = crypto.randomUUID();
    const newTx = {
      id,
      userId: user.id,
      type: data.type,
      amount: data.amount,
      walletId: data.walletId,
      toWalletId: data.type === "transfer" ? (data.toWalletId ?? null) : null,
      categoryId: data.type === "transfer" ? null : (data.categoryId ?? null),
      note: data.note,
      date: data.date,
      isAdjustment: false,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(transactions).values(newTx);

    return NextResponse.json({ transaction: newTx }, { status: 201 });
  } catch (error) {
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi" },
      { status: 500 }
    );
  }
}
