import { connection, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/queries";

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
    const preset = searchParams.get("preset") ?? undefined;
    const from = searchParams.get("from") ?? undefined;
    const to = searchParams.get("to") ?? undefined;

    const summary = await getDashboardSummary(user.id, { preset, from, to });
    return NextResponse.json(summary);
  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan dasbor" },
      { status: 500 }
    );
  }
}
