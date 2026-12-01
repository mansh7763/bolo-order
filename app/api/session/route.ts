import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { startSession } from "@/lib/dialog";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { shop_id } = (await req.json()) as { shop_id: string };
  const db = getDb();
  if (!db.shops.some((s) => s.id === shop_id)) return NextResponse.json({ error: "unknown shop" }, { status: 404 });
  return NextResponse.json({ order: startSession(db, shop_id) });
}
