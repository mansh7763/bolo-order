// Mention extraction + catalogue matching (deterministic stand-in for the LLM step in PRD §10).
import type { Nickname, Product, Unit } from "./types";
import { phoneticKey, tokenSim, tokenize, type Tok } from "./text";

export interface Mention {
  qty: number | null;
  unit: Unit | null;
  words: string[]; // product words (latin)
  unitWords: string[]; // raw unit words, may be part of a nickname ("laal packet")
  heard: string;
  verb: "set" | "remove" | null;
  leadingConj: boolean;
}

export const DESCRIPTORS = new Set([
  "chhota", "chota", "chhoti", "bada", "badi", "small", "big", "large", "family", "medium",
  "periya", "chinna", "motha", "lahan", "wala", "pack", "packet",
]);

export function packNumbersOf(products: Product[]): Set<number> {
  const s = new Set<number>();
  for (const p of products) {
    const m = p.pack.match(/\d+/);
    if (m) s.add(parseInt(m[0], 10));
  }
  return s;
}

/** Split an utterance into order mentions. */
export function extractMentions(raw: string, products: Product[]): Mention[] {
  const toks = tokenize(raw, packNumbersOf(products));
  const mentions: Mention[] = [];
  let cur: Mention | null = null;
  let leading = false;
  let sawAny = false;

  const fresh = (): Mention => ({ qty: null, unit: null, words: [], unitWords: [], heard: "", verb: null, leadingConj: leading });
  const flush = () => {
    if (cur && (cur.words.length > 0)) mentions.push(cur);
    cur = null;
  };
  const get = () => (cur ??= fresh());

  for (const tk of toks as Tok[]) {
    switch (tk.t) {
      case "sep":
        flush();
        break;
      case "conj":
        flush();
        if (!sawAny) leading = true;
        break;
      case "filler":
        // filler never starts or contributes to a mention, but is kept in heard text only if mention is open
        break;
      case "num": {
        const c = get();
        if (c.qty !== null && c.words.length > 0) {
          flush();
          const n = get();
          n.qty = tk.v;
          n.heard += tk.raw + " ";
        } else if (c.qty !== null) {
          // two numbers in a row without a product: keep the first
        } else {
          c.qty = tk.v;
          c.heard += tk.raw + " ";
        }
        break;
      }
      case "unit": {
        const c = get();
        if (c.unit === null) c.unit = tk.u;
        c.unitWords.push(tk.raw.toLowerCase());
        c.heard += tk.raw + " ";
        break;
      }
      case "verb_set":
        get().verb = "set";
        break;
      case "verb_remove":
        get().verb = "remove";
        break;
      case "word": {
        const c = get();
        c.words.push(tk.w);
        c.heard += tk.raw + " ";
        sawAny = true;
        break;
      }
    }
    if (tk.t === "num" || tk.t === "unit" || tk.t === "word") sawAny = true;
  }
  flush();
  for (const m of mentions) m.heard = m.heard.trim();
  return mentions;
}

/* ---------------- matching ---------------- */

export interface Candidate {
  product: Product;
  conf: number;
  exact: boolean;
}

function wordsOfPhrase(phrase: string): string[] {
  return phrase.split(/[\s\-_/]+/).filter(Boolean);
}

function setKey(words: string[]): string {
  return words.map(phoneticKey).filter(Boolean).sort().join(" ");
}

function productCore(p: Product): string[] {
  return wordsOfPhrase(p.family.toLowerCase().replace(/'/g, ""));
}

function productTokens(p: Product, nicknames: Nickname[]): string[] {
  const set = new Set<string>();
  for (const w of wordsOfPhrase(`${p.family} ${p.pack}`.toLowerCase().replace(/'/g, ""))) set.add(w);
  for (const n of nicknames) if (n.product_id === p.id) for (const w of wordsOfPhrase(n.phrase)) set.add(w);
  return [...set];
}

/**
 * Score every product against a phrase. `restrict` limits candidates (used for edits/answers).
 * Phonetic keys + strict per-token threshold keep "pepsi" from matching "parle".
 */
export function matchPhrase(
  words: string[],
  unitWords: string[],
  unit: Unit | null,
  products: Product[],
  nicknames: Nickname[],
  restrict?: Set<string>,
): Candidate[] {
  const variants: string[][] = [];
  const base = words.filter((w) => w !== "wala");
  if (base.length) variants.push(base);
  if (unitWords.length && base.length) variants.push([...base, ...unitWords]);
  if (!variants.length) return [];

  const out: Candidate[] = [];
  for (const p of products) {
    if (!p.active) continue;
    if (restrict && !restrict.has(p.id)) continue;
    const myNicks = nicknames.filter((n) => n.product_id === p.id);
    const ptoks = productTokens(p, nicknames);
    const coreKey = setKey(productCore(p));
    let best = 0;
    let bestExact = false;
    for (const v of variants) {
      const key = setKey(v);
      // exact whole-phrase equality with a nickname or the product's core name
      let exactW = 0;
      if (key === coreKey && coreKey) exactW = 0.95;
      for (const n of myNicks) {
        if (setKey(wordsOfPhrase(n.phrase).filter((w) => w !== "wala")) === key) exactW = Math.max(exactW, n.source === "clerk" ? 0.98 : n.weight);
      }
      if (exactW > 0) {
        if (exactW > best) {
          best = exactW;
          bestExact = true;
        }
        continue;
      }
      // token coverage across the union of product tokens
      let sum = 0;
      let nonDesc = 0;
      for (const w of v) {
        let s = 0;
        for (const pt of ptoks) s = Math.max(s, tokenSim(w, pt));
        sum += s;
        if (s > 0 && !DESCRIPTORS.has(w)) nonDesc++;
      }
      if (nonDesc === 0) continue;
      const cov = sum / v.length;
      let conf = 0.5 + 0.4 * cov;
      if (v.length === 1) {
        // a single loose word is never green, unless it names the only product of its family ("Lays", "Maggi")
        const unique = products.filter((x) => x.family === p.family && x.active).length === 1;
        const inFamily = productCore(p).some((fw) => tokenSim(v[0], fw) > 0);
        conf = unique && inFamily ? Math.max(conf, 0.9) : Math.min(conf, 0.78);
      }
      if (conf > best) {
        best = conf;
        bestExact = false;
      }
    }
    if (best > 0) out.push({ product: p, conf: best, exact: bestExact });
  }

  // unit filter: "box" only fits products that have a box size, etc.
  let list = out;
  const before = list.length;
  if (unit === "box") {
    const f = list.filter((c) => c.product.box_size);
    if (f.length) list = f;
  } else if (unit === "case") {
    const f = list.filter((c) => c.product.case_size);
    if (f.length) list = f;
  }
  // the pack unit picked the variant ("naalu box Parle" can only be the 100 g pack): good enough to be green
  if (list.length === 1 && before > 1 && list[0].conf >= 0.7) list[0].conf = Math.max(list[0].conf, 0.86);
  return list.sort((a, b) => b.conf - a.conf);
}

export type Resolution =
  | { kind: "not_found" }
  | { kind: "ok"; cand: Candidate }
  | { kind: "ambiguous"; options: Candidate[] }
  | { kind: "unsure"; options: Candidate[] };

export function resolve(cands: Candidate[]): Resolution {
  if (!cands.length || cands[0].conf < 0.4) return { kind: "not_found" };
  const [a, b] = cands;
  // E5: two products within 0.1 of each other => a two-option question, history does not break the tie
  if (b && a.conf - b.conf <= 0.1 && b.conf >= 0.6) return { kind: "ambiguous", options: [a, b] };
  if (a.conf >= 0.85) return { kind: "ok", cand: a };
  const options = [a];
  if (b && b.conf >= 0.6) options.push(b);
  return { kind: "unsure", options };
}

/* ---------------- unit maths ---------------- */

export function unitFactor(p: Product, unit: Unit): number {
  switch (unit) {
    case "case":
      return p.case_size ?? 1;
    case "box":
      return p.box_size ?? 1;
    case "kg":
      return p.pack_unit === "kg" && p.pack_qty ? 1 / p.pack_qty : 1;
    case "litre":
      return p.pack_unit === "litre" && p.pack_qty ? 1 / p.pack_qty : 1;
    default:
      return 1;
  }
}

export function piecesOf(p: Product, qty: number, unit: Unit): number {
  return qty * unitFactor(p, unit);
}

export function medianOf(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function productLabel(p: Product, products: Product[]): string {
  const siblings = products.filter((x) => x.family === p.family && x.active).length;
  return siblings > 1 ? p.name : p.family;
}
