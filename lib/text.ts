// Text normalisation: transliteration of Devanagari/Tamil, phonetic keys, fuzzy compare.
import type { Lang, Unit } from "./types";

/* ---------------- transliteration ---------------- */

const DEV_CONS: Record<string, string> = {
  क: "k", ख: "kh", ग: "g", घ: "gh", ङ: "n", च: "ch", छ: "chh", ज: "j", झ: "jh", ञ: "n",
  ट: "t", ठ: "th", ड: "d", ढ: "dh", ण: "n", त: "t", थ: "th", द: "d", ध: "dh", न: "n",
  प: "p", फ: "f", ब: "b", भ: "bh", म: "m", य: "y", र: "r", ल: "l", व: "v", श: "sh",
  ष: "sh", स: "s", ह: "h", ळ: "l", "क़": "k", "ख़": "kh", "ग़": "g", "ज़": "j", "ड़": "d", "ढ़": "dh", "फ़": "f",
};
const DEV_VOWEL: Record<string, string> = {
  अ: "a", आ: "aa", इ: "i", ई: "ee", उ: "u", ऊ: "oo", ऋ: "ri", ए: "e", ऐ: "ai", ओ: "o", औ: "au", ऑ: "o",
};
const DEV_MATRA: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o",
};
const TAM_CONS: Record<string, string> = {
  க: "k", ங: "ng", ச: "s", ஜ: "j", ஞ: "nj", ட: "t", ண: "n", த: "t", ந: "n", ப: "p", ம: "m",
  ய: "y", ர: "r", ல: "l", வ: "v", ழ: "zh", ள: "l", ற: "r", ன: "n", ஷ: "sh", ஸ: "s", ஹ: "h",
};
const TAM_VOWEL: Record<string, string> = {
  அ: "a", ஆ: "aa", இ: "i", ஈ: "ee", உ: "u", ஊ: "oo", எ: "e", ஏ: "e", ஐ: "ai", ஒ: "o", ஓ: "o", ஔ: "au",
};
const TAM_MATRA: Record<string, string> = {
  "ா": "aa", "ி": "i", "ீ": "ee", "ு": "u", "ூ": "oo", "ெ": "e", "ே": "e", "ை": "ai", "ொ": "o", "ோ": "o", "ௌ": "au",
};

export function transliterate(input: string): string {
  const chars = Array.from(input.normalize("NFC"));
  let out = "";
  let inherent = false; // a consonant was emitted and may take an inherent 'a'
  const flush = () => {
    if (inherent) out += "a";
    inherent = false;
  };
  for (let i = 0; i < chars.length; i++) {
    let c = chars[i];
    // nukta composition (decomposed input)
    if (chars[i + 1] === "़" && DEV_CONS[c + "़"]) {
      c = c + "़";
      i++;
    }
    if (DEV_CONS[c] !== undefined || TAM_CONS[c] !== undefined) {
      flush();
      out += DEV_CONS[c] ?? TAM_CONS[c];
      inherent = true;
    } else if (DEV_MATRA[c] !== undefined || TAM_MATRA[c] !== undefined) {
      inherent = false;
      out += DEV_MATRA[c] ?? TAM_MATRA[c];
    } else if (c === "्" || c === "்") {
      inherent = false; // virama / pulli
    } else if (DEV_VOWEL[c] !== undefined || TAM_VOWEL[c] !== undefined) {
      flush();
      out += DEV_VOWEL[c] ?? TAM_VOWEL[c];
    } else if (c === "ं" || c === "ँ" || c === "ஂ") {
      // anusvara/chandrabindu: nasal after the vowel
      inherent = false;
      out += "n";
    } else if (c === "ः") {
      inherent = false;
      out += "h";
    } else if (c === "़") {
      // stray nukta
    } else {
      // non-Indic char: schwa deleted at word end
      if (/\s|[.,;!?।|]/.test(c)) inherent = false;
      else flush();
      out += c;
    }
  }
  return out; // trailing inherent 'a' deliberately dropped
}

/* ---------------- phonetic key + fuzzy ---------------- */

export function phoneticKey(token: string): string {
  let s = token.toLowerCase().replace(/[^a-z0-9.]/g, "");
  if (/^[0-9.]+$/.test(s)) return s;
  s = s
    .replace(/chh/g, "C")
    .replace(/ch/g, "C")
    .replace(/sh/g, "s")
    .replace(/ph/g, "f")
    .replace(/[kgtdbj]h/g, (m) => m[0])
    .replace(/w/g, "v")
    .replace(/z/g, "j")
    .replace(/q/g, "k")
    .replace(/c/g, "k")
    .replace(/h/g, "")
    .replace(/[aeiouy]+/g, "a")
    .replace(/(.)\1+/g, "$1");
  return s;
}

export function jaroWinkler(a: string, b: string): number {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  const range = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const am = new Array(a.length).fill(false);
  const bm = new Array(b.length).fill(false);
  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - range);
    const hi = Math.min(b.length - 1, i + range);
    for (let j = lo; j <= hi; j++) {
      if (!bm[j] && a[i] === b[j]) {
        am[i] = bm[j] = true;
        matches++;
        break;
      }
    }
  }
  if (!matches) return 0;
  let t = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (am[i]) {
      while (!bm[k]) k++;
      if (a[i] !== b[k]) t++;
      k++;
    }
  }
  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - t / 2) / m) / 3;
  let prefix = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return jaro + prefix * 0.1 * (1 - jaro);
}

/** Strict token similarity: short tokens must match exactly (after phonetic key). */
export function tokenSim(a: string, b: string): number {
  const ka = phoneticKey(a);
  const kb = phoneticKey(b);
  if (!ka || !kb) return 0;
  if (ka === kb) return 1;
  if (ka.length < 4 || kb.length < 4) return 0;
  const jw = jaroWinkler(ka, kb);
  return jw >= 0.9 ? jw : 0;
}

/* ---------------- vocabulary ---------------- */

export const NUMBER_WORDS: Record<string, number> = {
  ek: 1, aik: 1, one: 1, oru: 1, onnu: 1, ondu: 1,
  do: 2, don: 2, two: 2, rendu: 2, irandu: 2, randu: 2, renda: 2,
  teen: 3, tin: 3, three: 3, moonu: 3, munu: 3, moonru: 3,
  char: 4, chaar: 4, four: 4, naalu: 4, nalu: 4, naal: 4,
  paanch: 5, panch: 5, paach: 5, pach: 5, five: 5, anju: 5, aanju: 5,
  chhe: 6, chah: 6, che: 6, saha: 6, six: 6, aaru: 6,
  saat: 7, seven: 7, ezhu: 7,
  aath: 8, eight: 8, ettu: 8,
  nau: 9, nine: 9, onbadhu: 9, ombadhu: 9,
  das: 10, dus: 10, ten: 10, pathu: 10, padhu: 10,
  barah: 12, bees: 20, tees: 30, chalis: 40, pachas: 50,
  dedh: 1.5, dhai: 2.5, dhaai: 2.5, aadha: 0.5, adha: 0.5, aadhaa: 0.5, sava: 1.25, paune: 0.75,
};

export const UNIT_WORDS: Record<string, Unit> = {
  peti: "case", petti: "case", petis: "case", case: "case", cases: "case", carton: "case", cartons: "case",
  dabba: "box", dabbe: "box", dabbi: "box", dibba: "box", box: "box", boxes: "box",
  packet: "packet", packets: "packet", pkt: "packet", pack: "packet", paket: "packet",
  piece: "piece", pieces: "piece", pcs: "piece", pc: "piece", nag: "piece",
  kg: "kg", kilo: "kg", kilos: "kg", kilogram: "kg",
  litre: "litre", liter: "litre", litres: "litre", ltr: "litre",
};

/** Words that carry no product meaning. */
export const FILLER = new Set([
  "haan", "han", "ji", "bhaiya", "bhai", "bhaiyya", "anna", "saar", "sir", "bhi", "please", "plz",
  "ruko", "minute", "wait", "thoda", "dena", "de", "dijiye", "bhej", "bhejo", "chahiye", "chahie",
  "hai", "hain", "wala", "wali", "waala", "vala", "wale", "ka", "ki", "ke", "ko", "mujhe", "mere",
  "liye", "lao", "namaste", "namaskar", "vanakkam", "hello", "hi", "order", "kuch", "apna", "aap",
  "boliye", "bolo", "sanga", "sollunga", "aahe", "ahe", "aaha", "mala", "enakku", "venum", "pahije",
  "the", "a", "of", "and", "to", "i", "want", "need", "send", "give", "me",
]);

export const CONJ = new Set(["aur", "aani", "ani", "aanum", "mattrum", "matrum", "phir", "and", "tatha", "avr", "mattum", "aprom"]);

export const VERB_SET = new Set(["karo", "kara", "kar", "kijiye", "kardo", "kardijiye", "karun", "karna", "change", "set", "banao", "banado"]);
export const VERB_REMOVE = new Set(["hata", "hatao", "hatado", "hatana", "nikal", "nikalo", "remove", "delete", "kadhun", "kadha", "neekku", "cancel"]);
const VERB_PREV = new Set(["kar", "de", "hata", "bhej", "rakh", "nikal", "jod", "daal", "kardo"]);

export const CONFIRM_WORDS = new Set([
  "haan", "han", "yes", "yeah", "yep", "ok", "okay", "ho", "hoy", "barobar", "baroabar", "chalel", "chalega",
  "aamaa", "aama", "ama", "sari", "sariya", "theek", "thik", "sahi", "confirm", "bhejo", "bhej", "correct", "right", "done",
]);
export const REJECT_WORDS = new Set(["nahi", "nahin", "nai", "galat", "illai", "illa", "nako", "no", "nope", "wrong"]);

/** Native-script words that transliteration alone would not normalise reliably. */
const NATIVE: Record<string, string> = {
  // numbers
  एक: "ek", दो: "do", दोन: "don", तीन: "teen", चार: "char", पांच: "paanch", पाँच: "paanch", पाच: "paach",
  छह: "chhe", छः: "chhe", छे: "chhe", सहा: "saha", सात: "saat", आठ: "aath", नौ: "nau", दस: "das", डेढ़: "dedh", डेढ: "dedh",
  ढाई: "dhai", आधा: "aadha", सवा: "sava", पौन: "paune",
  ஒரு: "oru", இரண்டு: "rendu", ரெண்டு: "rendu", மூணு: "moonu", மூன்று: "moonu", நாலு: "naalu", நான்கு: "naalu",
  அஞ்சு: "anju", ஐந்து: "anju", ஆறு: "aaru",
  // units
  पेटी: "peti", डब्बा: "dabba", डिब्बा: "dabba", पैकेट: "packet", किलो: "kg", लीटर: "litre", पीस: "piece",
  கேஸ்: "case", பாக்ஸ்: "box", பாக்கெட்: "packet", கிலோ: "kg",
  // confirm / reject
  हाँ: "haan", हां: "haan", हाँजी: "haan", ठीक: "theek", सही: "sahi", हो: "ho", बरोबर: "barobar", चालेल: "chalel", ஆமா: "aamaa", ஆம்: "aamaa", சரி: "sari", ஓகே: "okay",
  नहीं: "nahi", नही: "nahi", गलत: "galat", नको: "nako", இல்ல: "illai", இல்லை: "illai",
  // conj
  और: "aur", आणि: "ani", மற்றும்: "mattrum", அப்புறம்: "aprom",
  // verbs
  करो: "karo", करा: "kara", कर: "kar", हटा: "hata", हटाओ: "hatao", चाहिए: "chahiye",
};

export type Tok =
  | { t: "num"; v: number; raw: string }
  | { t: "unit"; u: Unit; raw: string }
  | { t: "word"; w: string; raw: string }
  | { t: "verb_set"; raw: string }
  | { t: "verb_remove"; raw: string }
  | { t: "conj"; raw: string }
  | { t: "filler"; raw: string }
  | { t: "sep"; raw: string };

export function detectLang(raw: string, hint?: string): Lang | null {
  if (hint) {
    const h = hint.toLowerCase();
    if (h.startsWith("ta")) return "ta";
    if (h.startsWith("mr")) return "mr";
    if (h.startsWith("hi")) return "hi";
  }
  if (/[஀-௿]/.test(raw)) return "ta";
  const lat = transliterate(raw).toLowerCase();
  const words = lat.split(/[^a-z]+/);
  const tam = ["rendu", "oru", "uppu", "naalu", "anju", "moonu", "ennai", "sollunga", "venum", "aamaa", "sari"];
  const mar = ["don", "saha", "ani", "kara", "paach", "aahe", "sanga", "barobar", "chalel", "nako"];
  const hin = ["do", "paanch", "aur", "karo", "namak", "chahiye", "haan", "nahi", "teen", "bada", "chhota"];
  const score = (l: string[]) => words.filter((w) => l.includes(w)).length;
  const s = { ta: score(tam), mr: score(mar), hi: score(hin) };
  const best = (Object.keys(s) as Lang[]).sort((a, b) => s[b] - s[a])[0];
  if (s[best] === 0) return null; // unknown: never guess Hindi vs Marathi from script alone
  return best;
}

/**
 * Tokenise an utterance into typed tokens.
 * `packNumbers`: bare numbers like 250/750 that are pack sizes, not quantities.
 */
export function tokenize(raw: string, packNumbers: Set<number> = new Set()): Tok[] {
  const pieces = raw
    .replace(/([,;!?।|\n]|\.(?=\s|$))/g, " | ")
    .split(/\s+/)
    .filter(Boolean);
  const toks: Tok[] = [];
  for (const piece of pieces) {
    if (piece === "|") {
      toks.push({ t: "sep", raw: piece });
      continue;
    }
    // split hyphenated like Parle-G into separate words but keep digits+letters like 250ml apart
    const parts = piece.split(/[-_/]+/).filter(Boolean);
    for (const part of parts) {
      const cleaned = part.replace(/[^\p{L}\p{N}.ऀ-ॿ஀-௿]/gu, "");
      if (!cleaned) continue;
      const low = cleaned.toLowerCase();
      const lat = NATIVE[low] ?? NATIVE[cleaned] ?? transliterate(low);
      const word = lat.replace(/[^a-z0-9.]/g, "");
      if (!word) continue;
      // number glued to unit: 250ml, 5kg, 2peti
      const glued = word.match(/^(\d+(?:\.\d+)?)([a-z]+)$/);
      if (glued) {
        const [, n, rest] = glued;
        const val = parseFloat(n);
        if (UNIT_WORDS[rest]) {
          toks.push({ t: "num", v: val, raw: n });
          toks.push({ t: "unit", u: UNIT_WORDS[rest], raw: rest });
        } else if (rest === "ml" || rest === "g" || rest === "gm" || rest === "gram") {
          toks.push({ t: "word", w: n, raw: n });
        } else {
          toks.push({ t: "word", w: word, raw: cleaned });
        }
        continue;
      }
      if (/^\d+(\.\d+)?$/.test(word)) {
        const v = parseFloat(word);
        if (packNumbers.has(v) && v > 50) toks.push({ t: "word", w: word, raw: cleaned });
        else toks.push({ t: "num", v, raw: cleaned });
        continue;
      }
      toks.push({ t: "word", w: word, raw: cleaned });
    }
  }
  // classify words
  const out: Tok[] = [];
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.t !== "word") {
      out.push(tk);
      continue;
    }
    const w = tk.w;
    const prev = out[out.length - 1];
    const prevWord = prev && prev.t === "verb_set" ? "kar" : prev && prev.t === "word" ? prev.w : prev && "raw" in prev ? prev.raw.toLowerCase() : "";
    // "kar do", "hata do", "de do": 'do' is a verb here, not the number 2
    if (w === "do" && (VERB_PREV.has(prevWord) || (prev && (prev.t === "verb_remove" || prev.t === "verb_set")))) {
      out.push({ t: "filler", raw: tk.raw });
      continue;
    }
    // "nahi chahiye" => remove
    if ((w === "nahi" || w === "nahin") && toks[i + 1] && toks[i + 1].t === "word" && ["chahiye", "chahie"].includes((toks[i + 1] as { w: string }).w)) {
      out.push({ t: "verb_remove", raw: tk.raw });
      i++;
      continue;
    }
    // "ek minute" => filler
    if (w === "ek" && toks[i + 1] && toks[i + 1].t === "word" && (toks[i + 1] as { w: string }).w === "minute") {
      out.push({ t: "filler", raw: tk.raw });
      continue;
    }
    if (CONFIRM_WORDS.has(w) || REJECT_WORDS.has(w)) out.push({ t: "filler", raw: tk.raw });
    else if (NUMBER_WORDS[w] !== undefined) out.push({ t: "num", v: NUMBER_WORDS[w], raw: tk.raw });
    else if (UNIT_WORDS[w]) out.push({ t: "unit", u: UNIT_WORDS[w], raw: tk.raw });
    else if (VERB_REMOVE.has(w)) out.push({ t: "verb_remove", raw: tk.raw });
    else if (VERB_SET.has(w)) out.push({ t: "verb_set", raw: tk.raw });
    else if (CONJ.has(w)) out.push({ t: "conj", raw: tk.raw });
    else if (FILLER.has(w)) out.push({ t: "filler", raw: tk.raw });
    else out.push(tk);
  }
  return out;
}

/** lower-case Latin words of an utterance (native script transliterated), for keyword matching */
export function latinWords(raw: string): string[] {
  const out: string[] = [];
  for (const piece of raw.split(/[\s,;!?।|.\-_/]+/).filter(Boolean)) {
    const low = piece.toLowerCase().replace(/[^\p{L}\p{N}ऀ-ॿ஀-௿]/gu, "");
    if (!low) continue;
    const lat = (NATIVE[low] ?? transliterate(low)).replace(/[^a-z0-9]/g, "");
    if (lat) out.push(lat);
  }
  return out;
}
