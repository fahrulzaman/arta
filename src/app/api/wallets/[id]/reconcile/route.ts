import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { reconcileWalletBalance } from "@/lib/queries";

const reconcileSchema = z.object({
  actualBalance: z.number().int("Saldo aktual harus bilangan bulat"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD").optional(),
  note: z.string().max(500, "Catatan terlalu panjang").optional(),
});

export async function POST(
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
    const body = await request.json().catch(() => null);
    const parsed = reconcileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data penyesuaian saldo tidak valid" },
        { status: 400 }
      );
    }

    const result = await reconcileWalletBalance(
      user.id,
      id,
      parsed.data.actualBalance,
      {
        date: parsed.data.date,
        note: parsed.data.note,
      }
    );

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Gagal menyesuaikan saldo dompet";
    const status = message.toLowerCase().includes("tidak ditemukan") ? 404 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
