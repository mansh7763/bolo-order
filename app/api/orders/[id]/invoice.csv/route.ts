import { getDb } from "@/lib/db";
import { invoiceCsv } from "@/lib/dialog";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return new Response("not found", { status: 404 });
  if (order.stage !== "approved") return new Response("Invoice is available after approval", { status: 409 });
  return new Response(invoiceCsv(db, order), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${order.voucher_no}.csv"` },
  });
}
