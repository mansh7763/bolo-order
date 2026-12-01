import fs from "node:fs";
import path from "node:path";
import type { DB } from "./types";
import { makeSeedDb } from "./seed";

// Vercel functions have a read-only filesystem except /tmp (ephemeral, per instance).
const DATA_DIR = process.env.BOLO_DATA_DIR || (process.env.VERCEL ? "/tmp/bolo-data" : path.join(process.cwd(), "data"));
const DB_FILE = path.join(DATA_DIR, "db.json");
export const AUDIO_DIR = path.join(DATA_DIR, "audio");

const g = globalThis as unknown as { __boloDb?: DB };

export function getDb(): DB {
  if (g.__boloDb) return g.__boloDb;
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  try {
    g.__boloDb = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as DB;
  } catch {
    g.__boloDb = makeSeedDb();
    saveDb();
  }
  return g.__boloDb!;
}

export function saveDb(): void {
  if (!g.__boloDb) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(g.__boloDb));
  } catch (e) {
    console.error("saveDb failed", e);
  }
}

export function resetDb(): DB {
  g.__boloDb = makeSeedDb();
  saveDb();
  return g.__boloDb;
}

export function nextId(db: DB, prefix: string): string {
  return `${prefix}${(db.seq.id++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export function logEvent(db: DB, order_id: string | null, type: string, payload: Record<string, unknown> = {}): void {
  const ev = { id: nextId(db, "ev"), order_id, type, payload, created_at: new Date().toISOString() };
  db.events.push(ev);
  if (db.events.length > 2000) db.events.splice(0, 500);
  // R0 analytics = console log (PRD §5)
  console.log("[event]", JSON.stringify({ type, order_id, ...payload }));
}
