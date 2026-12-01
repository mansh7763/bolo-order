import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const db = getDb();
  const rows = db.orders
    .filter((o) => !status || o.status === status)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((o) => ({
      id: o.id,
      created_at: o.created_at,
      shop_id: o.shop_id,
      shop_name: db.shops.find((s) => s.id === o.shop_id)?.name ?? o.shop_id,
      language: o.language,
      items: o.items.length,
      total_amount: o.total_amount,
      status: o.status,
      alert: o.alert ?? null,
      updated_at: o.updated_at,
    }));
  return NextResponse.json({ orders: rows });
}
