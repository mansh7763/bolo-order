import type { DB, Order } from "./types";
import { handleInput, refresh, type Input } from "./dialog";
import { logEvent, nextId } from "./db";
import { t } from "./replies";

/** Run one turn; on failure retry once, then fall back to E12 (apologise, alert the Order Desk). */
export function runTurn(db: DB, orderId: string, input: Input): { order: Order; added: Order["messages"] } {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return handleInput(db, orderId, input);
    } catch (e) {
      console.error("turn failed", e);
    }
  }
  const order = db.orders.find((o) => o.id === orderId)!;
  const text = t("failure", order.language);
  const msg = {
    id: nextId(db, "m"),
    direction: "out" as const,
    type: "text" as const,
    kind: "failure",
    text,
    speak: text,
    lang: order.language,
    created_at: new Date().toISOString(),
  };
  order.messages.push(msg);
  order.alert = "Automatic processing failed - play the raw audio and enter this order manually";
  logEvent(db, order.id, "error", { type: "pipeline_failure" });
  refresh(db, order);
  return { order, added: [msg] };
}
