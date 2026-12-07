import { connection, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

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
    return NextResponse.json({ user });
  } catch (error) {
    console.error("GET /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memuat profil" },
      { status: 500 }
    );
  }
}
