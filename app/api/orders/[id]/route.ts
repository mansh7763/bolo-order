import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  const shop = db.shops.find((s) => s.id === order.shop_id)!;
  return NextResponse.json({ order, shop: { id: shop.id, name: shop.name, owner_name: shop.owner_name } });
}
