import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { payRecurringBill } from "@/lib/queries";

const payRecurringBillSchema = z.object({
  amount: z
    .number()
    .int("Nominal harus bilangan bulat")
    .positive("Nominal harus lebih dari 0")
    .optional(),
  walletId: z.string().min(1, "Dompet tidak valid").optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD")
    .optional(),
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
    const body = await request.json().catch(() => ({}));
    const parsed = payRecurringBillSchema.safeParse(body ?? {});
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Data pembayaran tidak valid",
        },
        { status: 400 }
      );
    }

    const result = await payRecurringBill(user.id, id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes("tidak ditemukan")) {
        return NextResponse.json({ error: error.message }, { status: 404 });
      }
      if (error.message.includes("Nominal")) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }
    console.error("POST /api/recurring/[id]/pay error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat pembayaran tagihan rutin" },
      { status: 500 }
    );
  }
}
