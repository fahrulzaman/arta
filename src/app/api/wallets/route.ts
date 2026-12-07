import crypto from "node:crypto";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { wallets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { getWalletsWithBalances } from "@/lib/queries";

const createWalletSchema = z.object({
  name: z.string().trim().min(1, "Nama dompet wajib diisi").max(60, "Nama dompet terlalu panjang"),
  type: z.enum(["cash", "bank", "ewallet", "other"], {
    message: "Tipe dompet tidak valid",
  }),
  initialBalance: z.number().int("Saldo awal harus bilangan bulat").default(0),
  icon: z.string().trim().min(1).max(30).default("wallet"),
  color: z.string().trim().min(1).max(30).default("#10b981"),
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
    const includeArchivedParam = searchParams.get("includeArchived");
    const includeArchived =
      includeArchivedParam === "1" || includeArchivedParam === "true";

    const list = await getWalletsWithBalances(user.id, includeArchived);
    const totalBalance = list
      .filter((w) => !w.isArchived)
      .reduce((sum, w) => sum + w.currentBalance, 0);

    return NextResponse.json({ wallets: list, totalBalance });
  } catch (error) {
    console.error("GET /api/wallets error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar dompet" },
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
    const parsed = createWalletSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data dompet tidak valid" },
        { status: 400 }
      );
    }

    const wallet = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: parsed.data.name,
      type: parsed.data.type,
      initialBalance: parsed.data.initialBalance,
      icon: parsed.data.icon,
      color: parsed.data.color,
      isArchived: false,
      createdAt: Date.now(),
    };

    await db.insert(wallets).values(wallet);

    return NextResponse.json(
      { wallet: { ...wallet, currentBalance: wallet.initialBalance } },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/wallets error:", error);
    return NextResponse.json(
      { error: "Gagal membuat dompet" },
      { status: 500 }
    );
  }
}
