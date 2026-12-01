import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { clerkPatchItem } from "@/lib/dialog";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { id, itemId } = await params;
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    clerkPatchItem(db, order, itemId, await req.json());
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
  return NextResponse.json({ order });
}
