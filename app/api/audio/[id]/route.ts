import fs from "node:fs";
import path from "node:path";
import { AUDIO_DIR } from "@/lib/db";

export const dynamic = "force-dynamic";
const MIME: Record<string, string> = { webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/mp4", wav: "audio/wav", mp3: "audio/mpeg" };

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[\w-]+\.\w+$/.test(id)) return new Response("bad id", { status: 400 });
  const file = path.join(AUDIO_DIR, id);
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  return new Response(fs.readFileSync(file), { headers: { "Content-Type": MIME[id.split(".")[1]] ?? "application/octet-stream" } });
}
