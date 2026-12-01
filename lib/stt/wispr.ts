// Wispr Flow REST transcription. Needs WISPR_API_KEY and 16 kHz mono WAV audio (max 25 MB / 6 min).
export const hasWispr = () => !!process.env.WISPR_API_KEY;

const URL = process.env.WISPR_API_URL || "https://platform-api.wisprflow.ai/api/v1/dash/api";

export async function wisprStt(wav: Buffer, lang: string, vocabulary: string[]): Promise<{ transcript: string; language?: string }> {
  const key = process.env.WISPR_API_KEY;
  if (!key) throw new Error("no WISPR_API_KEY");
  const res = await fetch(URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      audio: wav.toString("base64"),
      language: [lang],
      context: { app: { name: "Bolo Order", type: "other" }, dictionary_context: vocabulary.slice(0, 200) },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Wispr ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const j = (await res.json()) as { text?: string; detected_language?: string };
  return { transcript: j.text ?? "", language: j.detected_language };
}
