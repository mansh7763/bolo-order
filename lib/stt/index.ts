// Speech-to-text router: Wispr Flow and Sarvam, with fallback between them.
import type { Lang } from "../types";
import { hasWispr, wisprStt } from "./wispr";
import { hasSarvam, sarvamStt, sarvamTts } from "./sarvam";

export { hasWispr, hasSarvam, sarvamTts };
export type SttProvider = "wispr" | "sarvam";
export interface SttResult {
  transcript: string;
  language?: string;
  provider: SttProvider;
  ms: number;
}

// Hindi/Hinglish: Wispr first. Marathi/Tamil: Wispr documents no Indic support, so Sarvam first.
// Override with STT_ORDER_HI / STT_ORDER_MR / STT_ORDER_TA, e.g. "sarvam,wispr".
function order(lang: Lang): SttProvider[] {
  const env = process.env[`STT_ORDER_${lang.toUpperCase()}`];
  if (env) return env.split(",").map((s) => s.trim()) as SttProvider[];
  return lang === "hi" ? ["wispr", "sarvam"] : ["sarvam", "wispr"];
}

const looksIndic = (s: string, lang: Lang) => (lang === "ta" ? /[\u0B80-\u0BFF]/.test(s) || /[a-z]/i.test(s) : true);

/** Try providers in order; the first non-empty transcript wins. Returns null if none is configured or all fail. */
export async function transcribe(wav: Buffer, lang: Lang, vocabulary: string[]): Promise<SttResult | null> {
  for (const p of order(lang)) {
    if (p === "wispr" && !hasWispr()) continue;
    if (p === "sarvam" && !hasSarvam()) continue;
    const t0 = Date.now();
    try {
      const r = p === "wispr" ? await wisprStt(wav, lang, vocabulary) : await sarvamStt(wav, "voice.wav", lang);
      const ms = Date.now() - t0;
      console.log(`[stt] ${p} ${lang} ${ms}ms: ${JSON.stringify(r?.transcript)}`);
      if (r && r.transcript.trim() && looksIndic(r.transcript, lang)) return { transcript: r.transcript, language: r.language, provider: p, ms };
    } catch (e) {
      console.error(`[stt] ${p} failed after ${Date.now() - t0}ms:`, (e as Error).message);
    }
  }
  return null;
}
