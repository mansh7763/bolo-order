import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hasSarvam, hasWispr } from "@/lib/stt";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  return NextResponse.json({
    distributor: db.distributor,
    shops: db.shops.map((s) => ({ id: s.id, name: s.name, owner_name: s.owner_name, language: s.language })),
    products: db.products,
    sarvam: hasSarvam(),
    wispr: hasWispr(),
  });
}
