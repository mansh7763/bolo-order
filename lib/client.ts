"use client";
// Browser helpers: API calls, text-to-speech queue and the demo scripts.
import type { Lang, Order } from "./types";

export const LANG_BCP47: Record<Lang, string> = { hi: "hi-IN", mr: "mr-IN", ta: "ta-IN" };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((j as { error?: string }).error || `Request failed (${res.status})`);
  return j as T;
}

export const postJson = <T,>(url: string, body: unknown) =>
  api<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export type OrderResp = { order: Order };

/* ---------------- speech output ---------------- */

let epoch = 0;
let queue: Promise<void> = Promise.resolve();
let useSarvam = false;
let currentAudio: HTMLAudioElement | null = null;

export function configureSpeech(sarvam: boolean) {
  useSarvam = sarvam;
  if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices(); // prime the voice list (Chrome loads it lazily)
}

function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  if (typeof speechSynthesis === "undefined") return null;
  const voices = speechSynthesis.getVoices();
  const want = LANG_BCP47[lang].toLowerCase();
  return (
    voices.find((v) => v.lang.toLowerCase() === want) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(want.slice(0, 2))) ||
    voices.find((v) => v.lang.toLowerCase() === "hi-in") ||
    voices.find((v) => v.lang.toLowerCase() === "en-in") ||
    null
  );
}

async function speakNow(text: string, lang: Lang, myEpoch: number): Promise<void> {
  if (myEpoch !== epoch) return;
  if (useSarvam) {
    try {
      const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, lang: LANG_BCP47[lang] }) });
      if (res.ok) {
        const url = URL.createObjectURL(await res.blob());
        await new Promise<void>((resolve) => {
          if (myEpoch !== epoch) return resolve();
          const a = new Audio(url);
          currentAudio = a;
          a.onended = () => resolve();
          a.onerror = () => resolve();
          a.play().catch(() => resolve());
        });
        return;
      }
    } catch {
      /* fall through to browser voice */
    }
  }
  if (typeof speechSynthesis === "undefined" || speechSynthesis.getVoices().length === 0) return; // no voices: text only
  await new Promise<void>((resolve) => {
    if (myEpoch !== epoch) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(lang);
    // no Marathi/Tamil voice installed: fall back to a Hindi voice and never block the flow
    u.lang = v?.lang ?? LANG_BCP47[lang];
    if (v) u.voice = v;
    u.rate = 0.95;
    const timer = setTimeout(resolve, 2000 + text.length * 90);
    u.onend = u.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
    speechSynthesis.speak(u);
  });
}

/** Queue a spoken reply. Resolves when it has been spoken (or skipped). */
export function speak(text: string, lang: Lang): Promise<void> {
  const my = epoch;
  queue = queue.then(() => speakNow(text, lang, my)).catch(() => undefined);
  return queue;
}

export function speechIdle(): Promise<void> {
  return queue;
}

export function cancelSpeech() {
  epoch++;
  queue = Promise.resolve();
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

/* ---------------- demo scripts (simulated clips, PRD §18) ---------------- */

export interface DemoScript {
  id: string;
  label: string;
  shop_id: string;
  lang: Lang;
  steps: { say: string; note: string }[];
}

export const DEMO_SCRIPTS: DemoScript[] = [
  {
    id: "hindi",
    label: "Hindi · Sharma Kirana",
    shop_id: "SHARMA",
    lang: "hi",
    steps: [
      { say: "Do peti chhota Thums Up, paanch bada Parle aur ek namak. Haan aur ek laal packet bhi.", note: "order" },
      { say: "Parle teen karo", note: "voice edit" },
      { say: "haan", note: "confirm" },
    ],
  },
  {
    id: "marathi",
    label: "Marathi · Patil General",
    shop_id: "PATIL",
    lang: "mr",
    steps: [
      { say: "Don atta, saha Fortune tel, ani don dabba Maggi.", note: "order" },
      { say: "tel char kara", note: "voice edit" },
      { say: "barobar", note: "confirm" },
    ],
  },
  {
    id: "tamil",
    label: "Tamil · Murugan Stores",
    shop_id: "MURUGAN",
    lang: "ta",
    steps: [
      { say: "Rendu case Thums Up, naalu box Parle-G, rendu uppu.", note: "order (no size: expect one question)" },
      { say: "chhota wala", note: "answer" },
      { say: "aamaa", note: "confirm" },
    ],
  },
];

export interface TestClip {
  id: string;
  label: string;
  shop_id: string;
  say: string; // "" = noise-only clip
}

export const TEST_CLIPS: TestClip[] = [
  { id: "noise", label: "Noise only", shop_id: "SHARMA", say: "" },
  { id: "ambig", label: "Thums Up, no size", shop_id: "SHARMA", say: "do peti Thums Up" },
  { id: "qty", label: "20 peti Thums Up", shop_id: "SHARMA", say: "20 peti chhota Thums Up" },
  { id: "pepsi", label: "Unknown: Pepsi", shop_id: "SHARMA", say: "ek pepsi" },
  { id: "laal", label: "laal wala (learning)", shop_id: "SHARMA", say: "ek laal wala" },
];
