import { NextResponse } from "next/server";
import { hasSarvam, sarvamTts } from "@/lib/stt";

export const dynamic = "force-dynamic";

/** Optional Sarvam Bulbul voice. Returns 501 when no key is set so the browser voice is used instead. */
export async function POST(req: Request) {
  if (!hasSarvam()) return NextResponse.json({ error: "no tts key" }, { status: 501 });
  const { text, lang } = (await req.json()) as { text: string; lang: string };
  try {
    const b64 = await sarvamTts(text.slice(0, 500), lang);
    if (!b64) return NextResponse.json({ error: "empty" }, { status: 502 });
    return new Response(Buffer.from(b64, "base64"), { headers: { "Content-Type": "audio/wav" } });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
