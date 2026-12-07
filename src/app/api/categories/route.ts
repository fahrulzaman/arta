import crypto from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

const createCategorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(60, "Nama kategori terlalu panjang"),
  type: z.enum(["expense", "income"], {
    message: "Tipe kategori tidak valid",
  }),
  icon: z.string().trim().min(1).max(30).default("tag"),
  color: z.string().trim().min(1).max(30).default("#64748b"),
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
    const type = searchParams.get("type");

    const conditions = [eq(categories.userId, user.id)];
    if (type === "expense" || type === "income") {
      conditions.push(eq(categories.type, type));
    }

    const list = await db
      .select()
      .from(categories)
      .where(and(...conditions))
      .orderBy(asc(categories.sortOrder), asc(categories.name));

    return NextResponse.json({ categories: list });
  } catch (error) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar kategori" },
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
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid" },
        { status: 400 }
      );
    }

    const category = {
      id: crypto.randomUUID(),
      userId: user.id,
      name: parsed.data.name,
      type: parsed.data.type,
      icon: parsed.data.icon,
      color: parsed.data.color,
      isSystem: false,
      sortOrder: 100,
      createdAt: Date.now(),
    };

    await db.insert(categories).values(category);

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    console.error("POST /api/categories error:", error);
    return NextResponse.json(
      { error: "Gagal membuat kategori" },
      { status: 500 }
    );
  }
}
