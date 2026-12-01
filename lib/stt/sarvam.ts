// Optional Sarvam speech services. Without SARVAM_API_KEY the browser's own speech APIs are used.
export const hasSarvam = () => !!process.env.SARVAM_API_KEY;

export async function sarvamStt(audio: Blob | Buffer, filename: string, lang?: string): Promise<{ transcript: string; language?: string } | null> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return null;
  const form = new FormData();
  form.append("file", audio instanceof Blob ? audio : new Blob([new Uint8Array(audio)], { type: "audio/wav" }), filename);
  form.append("model", process.env.SARVAM_STT_MODEL || "saarika:v2.5");
  form.append("language_code", ({ hi: "hi-IN", mr: "mr-IN", ta: "ta-IN" } as Record<string, string>)[lang ?? ""] ?? "unknown");
  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST",
    headers: { "api-subscription-key": key },
    body: form,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Sarvam STT ${res.status}`);
  const j = (await res.json()) as { transcript?: string; language_code?: string };
  return { transcript: j.transcript ?? "", language: j.language_code };
}

export async function sarvamTts(text: string, lang: string): Promise<string | null> {
  const key = process.env.SARVAM_API_KEY;
  if (!key) return null;
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      target_language_code: lang,
      speaker: process.env.SARVAM_TTS_SPEAKER || "anushka",
      model: process.env.SARVAM_TTS_MODEL || "bulbul:v2",
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Sarvam TTS ${res.status}`);
  const j = (await res.json()) as { audios?: string[] };
  return j.audios?.[0] ?? null; // base64 wav
}
