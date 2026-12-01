import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { approveOrder } from "@/lib/dialog";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    approveOrder(db, order);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  return NextResponse.json({ order });
}
