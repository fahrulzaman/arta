import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { skipRecurringBill } from "@/lib/queries";

export async function POST(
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
    const result = await skipRecurringBill(user.id, id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message.includes("tidak ditemukan")) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("POST /api/recurring/[id]/skip error:", error);
    return NextResponse.json(
      { error: "Gagal melewati tagihan rutin" },
      { status: 500 }
    );
  }
}
