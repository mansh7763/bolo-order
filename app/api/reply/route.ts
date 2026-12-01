import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { Input } from "@/lib/dialog";
import { runTurn } from "@/lib/turn";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    order_id: string;
    kind?: "voice" | "text" | "silence";
    text?: string;
    action?: Input["action"];
    value?: string;
    simulated?: boolean;
  };
  const db = getDb();
  if (!db.orders.some((o) => o.id === body.order_id)) return NextResponse.json({ error: "unknown order" }, { status: 404 });
  const input: Input = body.action
    ? { kind: "button", action: body.action, value: body.value }
    : body.kind === "silence"
      ? { kind: "silence" }
      : { kind: body.kind === "voice" ? "voice" : "text", transcript: body.text ?? "", simulated: body.simulated };
  return NextResponse.json(runTurn(db, body.order_id, input));
}
