import { NextResponse } from "next/server";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUDIO_DIR, getDb, nextId, saveDb } from "@/lib/db";
import { startSession } from "@/lib/dialog";
import { runTurn } from "@/lib/turn";
import { transcribe } from "@/lib/stt";
import { t } from "@/lib/replies";

export const dynamic = "force-dynamic";

const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/wav": "wav", "audio/mpeg": "mp3" };

export async function POST(req: Request) {
  const form = await req.formData();
  const shop_id = String(form.get("shop_id") ?? "");
  let order_id = String(form.get("order_id") ?? "");
  const db = getDb();
  if (!db.shops.some((s) => s.id === shop_id)) return NextResponse.json({ error: "unknown shop" }, { status: 404 });
  if (!order_id || !db.orders.some((o) => o.id === order_id)) order_id = startSession(db, shop_id).id;

  let transcript = String(form.get("transcript") ?? "");
  let sttLang = String(form.get("stt_lang") ?? "") || undefined;
  let sttConf: number | undefined = form.get("stt_conf") ? Number(form.get("stt_conf")) : undefined;
  const duration = form.get("duration") ? Number(form.get("duration")) : undefined;
  const simulated = form.get("simulated") === "1";
  const file = form.get("audio");
  let audio_id: string | undefined;
  let sttProvider: string | undefined;
  let sttMs: number | undefined;

  if (file instanceof Blob && file.size > 0) {
    const buf = Buffer.from(await file.arrayBuffer());
    // E13: the same audio within 10 minutes is a duplicate
    const hash = crypto.createHash("sha1").update(buf).digest("hex");
    const order = db.orders.find((o) => o.id === order_id)!;
    const dupe = db.orders
      .filter((o) => o.shop_id === shop_id)
      .some((o) => o.audio_hashes.some((h) => h.hash === hash && Date.now() - h.at < 10 * 60 * 1000));
    if (dupe) {
      const text = t("duplicate", order.language);
      order.messages.push({
        id: nextId(db, "m"),
        direction: "out",
        type: "text",
        kind: "duplicate",
        text,
        speak: text,
        lang: order.language,
        created_at: new Date().toISOString(),
      });
      saveDb();
      return NextResponse.json({ order, added: order.messages.slice(-1) });
    }
    order.audio_hashes.push({ hash, at: Date.now() });
    const ext = EXT[(file.type || "").split(";")[0]] ?? "webm";
    audio_id = `${nextId(db, "a")}.${ext}`;
    fs.mkdirSync(AUDIO_DIR, { recursive: true });
    fs.writeFileSync(path.join(AUDIO_DIR, audio_id), buf);
    // Real STT needs 16 kHz WAV (the browser converts before upload). Keep the browser transcript as the last fallback.
    if (ext === "wav") {
      const vocab = [...new Set(db.products.flatMap((p) => [p.family, p.name, ...p.nicknames]))];
      const r = await transcribe(buf, order.language, vocab);
      if (r) {
        transcript = r.transcript;
        sttLang = r.language ?? sttLang;
        sttProvider = r.provider;
        sttMs = r.ms;
        sttConf = undefined; // browser confidence no longer applies
      } else if (!transcript) {
        order.alert = "Speech-to-text failed - play the raw audio and enter this order manually";
      }
    }
  }
  return NextResponse.json(runTurn(db, order_id, { kind: "voice", transcript, sttLang, sttConf, sttProvider, sttMs, durationSec: duration, audio_id, simulated }));
}
