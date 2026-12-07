import { eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { db } from "@/db";
import { budgets, categories, recurringBills, wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { resolveDateRange } from "@/lib/date-range";
import { getLastIncomeDate, getTransactionsForUser } from "@/lib/queries";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatTransactionTypeID(type: string): string {
  switch (type) {
    case "expense":
      return "Pengeluaran";
    case "income":
      return "Pemasukan";
    case "transfer":
      return "Transfer";
    default:
      return type;
  }
}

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
    const format = searchParams.get("format") === "json" ? "json" : "csv";
    const q = searchParams.get("q") || undefined;
    const preset = searchParams.get("preset") || undefined;
    const fromParam = searchParams.get("from") || undefined;
    const toParam = searchParams.get("to") || undefined;
    const type = (searchParams.get("type") || undefined) as
      | "expense"
      | "income"
      | "transfer"
      | undefined;
    const walletId = searchParams.get("walletId") || undefined;
    const categoryId = searchParams.get("categoryId") || undefined;

    let from = fromParam;
    let to = toParam;

    if (preset || (fromParam && toParam)) {
      const lastIncomeDate =
        preset === "since_last_income" ? await getLastIncomeDate(user.id) : null;
      const range = resolveDateRange({
        preset: preset ?? (fromParam && toParam ? "custom" : "this_month"),
        from: fromParam,
        to: toParam,
        lastIncomeDate,
      });
      from = range.from;
      to = range.to;
    }

    const txList = await getTransactionsForUser(user.id, {
      search: q,
      from,
      to,
      type,
      walletId,
      categoryId,
      limit: 10000,
    });

    if (format === "json") {
      const [userWallets, userCategories, userBudgets, userRecurringBills] =
        await Promise.all([
          db.select().from(wallets).where(eq(wallets.userId, user.id)),
          db.select().from(categories).where(eq(categories.userId, user.id)),
          db.select().from(budgets).where(eq(budgets.userId, user.id)),
          db
            .select()
            .from(recurringBills)
            .where(eq(recurringBills.userId, user.id)),
        ]);

      const payload = {
        exportedAt: new Date().toISOString(),
        user: { id: user.id, name: user.name, email: user.email },
        wallets: userWallets,
        categories: userCategories,
        transactions: txList,
        budgets: userBudgets,
        recurringBills: userRecurringBills,
      };

      return new NextResponse(JSON.stringify(payload, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="arta-backup.json"',
        },
      });
    }

    const header = [
      "Tanggal",
      "Tipe",
      "Nominal",
      "Kategori",
      "Dompet",
      "Dompet Tujuan",
      "Penyesuaian",
      "Catatan",
    ].join(",");

    const rows = txList.map((tx) =>
      [
        escapeCsvCell(tx.date),
        escapeCsvCell(formatTransactionTypeID(tx.type)),
        escapeCsvCell(tx.amount),
        escapeCsvCell(tx.categoryName ?? ""),
        escapeCsvCell(tx.walletName),
        escapeCsvCell(tx.toWalletName ?? ""),
        escapeCsvCell(tx.isAdjustment ? "Ya" : "Tidak"),
        escapeCsvCell(tx.note),
      ].join(",")
    );

    const csvContent = "\uFEFF" + [header, ...rows].join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="arta-transaksi.csv"',
      },
    });
  } catch (error) {
    console.error("GET /api/export error:", error);
    return NextResponse.json(
      { error: "Gagal mengekspor data" },
      { status: 500 }
    );
  }
}
