// Dialogue manager: the conversation state machine from PRD §6, §7 and §9.
import type { Card, ChatButton, DB, HistoryLine, Lang, Message, Nickname, Order, OrderItem, Product, Shop, Unit } from "./types";
import { logEvent, nextId, saveDb } from "./db";
import {
  extractMentions,
  matchPhrase,
  medianOf,
  piecesOf,
  productLabel,
  resolve,
  unitFactor,
  type Mention,
} from "./match";
import { CONFIRM_WORDS, REJECT_WORDS, detectLang, latinWords, phoneticKey, tokenSim, tokenize } from "./text";
import { t, toSpeech, unitLabel } from "./replies";

export interface Input {
  kind: "voice" | "text" | "button" | "silence";
  transcript?: string;
  sttLang?: string;
  sttConf?: number;
  sttProvider?: string;
  sttMs?: number;
  durationSec?: number;
  audio_id?: string;
  simulated?: boolean;
  action?: "option" | "confirm" | "change" | "tap_item" | "call_me";
  value?: string;
}

const MAX_QUESTIONS = 3;
const MAX_ATTEMPTS = 2;
const RESUME_WINDOW_MS = 2 * 60 * 60 * 1000;
const OPEN_STAGES = ["collecting", "clarifying", "readback", "resume_prompt", "draft"];
const CLOSED_STAGES = ["confirmed", "approved", "rejected"];

const nowIso = () => new Date().toISOString();

/* ---------------- lookups ---------------- */

export const shopOf = (db: DB, order: Order): Shop => db.shops.find((s) => s.id === order.shop_id)!;
export const productOf = (db: DB, id: string | null): Product | null => (id ? db.products.find((p) => p.id === id) ?? null : null);
const nicknamesFor = (db: DB, shopId: string): Nickname[] => db.nicknames.filter((n) => n.shop_id === null || n.shop_id === shopId);

/** Last 5 orders: seeded history plus orders confirmed in this app. Newest first. */
export function shopHistory(db: DB, shopId: string): HistoryLine[][] {
  const shop = db.shops.find((s) => s.id === shopId)!;
  const live = db.orders
    .filter((o) => o.shop_id === shopId && (o.stage === "confirmed" || o.stage === "approved"))
    .sort((a, b) => (b.confirmed_at ?? "").localeCompare(a.confirmed_at ?? ""))
    .map((o) =>
      o.items
        .filter((i) => i.product_id && i.state === "ok")
        .map((i) => ({ product_id: i.product_id!, pieces: piecesOf(productOf(db, i.product_id)!, i.qty, i.unit) })),
    );
  return [...live, ...shop.seed_history].slice(0, 5);
}

/* ---------------- order bookkeeping ---------------- */

function colorOf(conf: number): Card["color"] {
  return conf >= 0.85 ? "green" : conf >= 0.6 ? "amber" : "red";
}

export function recalc(db: DB, order: Order): void {
  let total = 0;
  for (const it of order.items) {
    const p = productOf(db, it.product_id);
    if (p) {
      it.rate = round2(p.rate * unitFactor(p, it.unit));
      it.amount = round2(it.qty * it.rate);
    } else {
      it.rate = 0;
      it.amount = 0;
    }
    if (p && it.state === "ok") total += it.amount;
  }
  order.total_amount = round2(total);
}
const round2 = (n: number) => Math.round(n * 100) / 100;

export function statusOf(order: Order): Order["status"] {
  switch (order.stage) {
    case "collecting":
      return "listening";
    case "clarifying":
      return "needs_answer";
    case "readback":
      return "awaiting_confirmation";
    case "resume_prompt":
      return "draft";
    case "confirmed":
      return order.items.some((i) => i.state === "clerk_check") ? "clerk_to_check" : "confirmed";
    default:
      return order.stage;
  }
}

export function refresh(db: DB, order: Order): void {
  recalc(db, order);
  order.status = statusOf(order);
  order.updated_at = nowIso();
  saveDb();
}

function cardsOf(db: DB, order: Order): Card[] {
  return order.items.map((it) => {
    const p = productOf(db, it.product_id);
    return {
      item_id: it.id,
      name: p ? p.name : it.needs === "product" ? `${productOf(db, it.options[0])?.family ?? it.heard_text} (checking…)` : "Clerk to check",
      qty: it.qty,
      unit: it.unit,
      confidence: it.confidence,
      color: colorOf(it.confidence),
      state: it.state,
      heard_text: it.heard_text,
    };
  });
}

function push(db: DB, order: Order, m: Omit<Message, "id" | "created_at" | "lang"> & { lang?: Lang }): Message {
  const msg: Message = { id: nextId(db, "m"), created_at: nowIso(), lang: m.lang ?? order.language, ...m };
  order.messages.push(msg);
  return msg;
}

function say(db: DB, order: Order, key: string, vars: Record<string, string | number> = {}, extra: { buttons?: ChatButton[]; kind?: string } = {}): Message {
  const text = t(key, order.language, vars);
  return push(db, order, { direction: "out", type: "text", kind: extra.kind ?? key, text, speak: toSpeech(text), buttons: extra.buttons });
}

function sayRaw(db: DB, order: Order, kind: string, text: string, buttons?: ChatButton[]): Message {
  return push(db, order, { direction: "out", type: "text", kind, text, speak: toSpeech(text), buttons });
}

export function newOrder(db: DB, shopId: string): Order {
  const shop = db.shops.find((s) => s.id === shopId)!;
  const ts = nowIso();
  const o: Order = {
    id: nextId(db, "O"),
    shop_id: shopId,
    status: "listening",
    stage: "collecting",
    language: shop.language,
    items: [],
    messages: [],
    total_amount: 0,
    pending: null,
    counters: { noise: 0, questions: 0, silence: 0, langStreak: 0 },
    override_text: null,
    added_ids: null,
    delivery_slot: "kal subah",
    voucher_no: null,
    created_at: ts,
    updated_at: ts,
    first_in_at: null,
    confirmed_at: null,
    approved_at: null,
    approved_by: null,
    audio_hashes: [],
  };
  db.orders.push(o);
  return o;
}

/* ---------------- session start (FR-START) ---------------- */

export function startSession(db: DB, shopId: string): Order {
  const shop = db.shops.find((s) => s.id === shopId);
  if (!shop) throw new Error("unknown shop");
  const cutoff = Date.now() - RESUME_WINDOW_MS;
  const open = db.orders
    .filter((o) => o.shop_id === shopId && OPEN_STAGES.includes(o.stage) && Date.parse(o.updated_at) >= cutoff)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  logEvent(db, open?.id ?? null, "session_started", { shop_id: shopId });
  if (open) {
    if (open.items.length > 0) {
      if (open.stage !== "resume_prompt") {
        open.stage = "resume_prompt";
        open.counters.silence = 0;
        say(db, open, "resume", { n: open.items.length }, { kind: "resume" });
      }
    } else if (open.messages.length === 0) {
      say(db, open, "greet", { name: shop.owner_name.split(" ")[0] }, { kind: "greet" });
    }
    refresh(db, open);
    return open;
  }
  const o = newOrder(db, shopId);
  say(db, o, "greet", { name: shop.owner_name.split(" ")[0] }, { kind: "greet" });
  refresh(db, o);
  return o;
}

/* ---------------- fmt helpers ---------------- */

function fmtQty(n: number): string {
  return Number.isInteger(n) ? String(n) : String(round2(n));
}

function itemText(db: DB, it: OrderItem): string {
  const p = productOf(db, it.product_id);
  const u = unitLabel(it.unit);
  const name = p ? productLabel(p, db.products) : it.heard_text;
  return `${fmtQty(it.qty)}${u ? " " + u : ""} ${name}`;
}

const fmtMoney = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

/* ---------------- adding items ---------------- */

function mentionPhrase(m: Mention): string {
  return m.words.filter((w) => w !== "wala").join(" ");
}

function addMention(db: DB, order: Order, m: Mention, sink: { notFound: string[]; added: string[] }): void {
  const cands = matchPhrase(m.words, m.unitWords, m.unit, db.products, nicknamesFor(db, order.shop_id));
  let res = resolve(cands);
  const unit: Unit = m.unit ?? "piece";
  const qty = m.qty ?? 1;
  // a box that the matched product does not come in can't be trusted
  if (res.kind === "ok" && unit === "box" && !res.cand.product.box_size) res = { kind: "unsure", options: [res.cand] };
  const base: OrderItem = {
    id: nextId(db, "I"),
    product_id: null,
    qty,
    unit,
    rate: 0,
    amount: 0,
    confidence: 0.2,
    heard_text: m.heard || m.words.join(" "),
    phrase: mentionPhrase(m),
    state: "ok",
    edited_by_clerk: false,
    needs: null,
    options: [],
    candidates: cands.slice(0, 3).map((c) => c.product.id),
    qty_checked: false,
    alt_qty: null,
  };
  if (res.kind === "not_found") {
    base.state = "clerk_check";
    order.items.push(base);
    sink.notFound.push(m.heard || m.words.join(" "));
    return;
  }
  if (res.kind === "ok") {
    const dupe = order.items.find((i) => i.product_id === res.cand.product.id && i.unit === unit && i.state === "ok");
    if (dupe) {
      dupe.qty = round2(dupe.qty + qty);
      dupe.qty_checked = false;
      sink.added.push(dupe.id);
      return;
    }
    base.product_id = res.cand.product.id;
    base.confidence = res.cand.conf;
  } else {
    base.needs = "product";
    base.options = res.options.map((c) => c.product.id);
    base.confidence = res.kind === "ambiguous" ? Math.min(res.options[0].conf, 0.65) : res.options[0].conf;
  }
  order.items.push(base);
  sink.added.push(base.id);
}

/* ---------------- dialogue core ---------------- */

function qtyPlausibility(db: DB, order: Order, it: OrderItem): { bad: boolean; alt: number | null } {
  const p = productOf(db, it.product_id)!;
  const pieces = piecesOf(p, it.qty, it.unit);
  const hist = shopHistory(db, order.shop_id)
    .flat()
    .filter((l) => l.product_id === p.id)
    .map((l) => l.pieces);
  const med = medianOf(hist);
  const cases = pieces / (p.case_size ?? 1);
  let bad = !!p.case_size && cases > 50;
  if (med && pieces > 5 * med) bad = true;
  if (!bad) return { bad: false, alt: null };
  let alt: number | null = null;
  if (it.qty >= 10 && it.qty % 10 === 0 && it.qty / 10 < 10) alt = it.qty / 10; // dus vs do, tees vs teen
  else if (med) {
    const a = Math.round(med / unitFactor(p, it.unit));
    if (a >= 1 && a !== it.qty) alt = a;
  }
  return { bad: true, alt };
}

function optionLabel(db: DB, p: Product, other: Product | null): string {
  if (other && other.family === p.family) return p.pack || p.name;
  return p.name;
}

function questionFor(db: DB, order: Order, it: OrderItem): { text: string; buttons: ChatButton[] } {
  if (it.needs === "product") {
    const ps = it.options.map((id) => productOf(db, id)!).filter(Boolean);
    if (ps.length >= 2) {
      const same = ps[0].family === ps[1].family;
      const l1 = optionLabel(db, ps[0], ps[1]);
      const l2 = optionLabel(db, ps[1], ps[0]);
      return {
        text: t("clarify_two", order.language, { product: same ? ps[0].family : "", opt1: l1, opt2: l2 }).trim(),
        buttons: [
          { label: l1, action: "option", value: "0" },
          { label: l2, action: "option", value: "1" },
        ],
      };
    }
    return {
      text: t("clarify_one", order.language, { product: ps[0].name }),
      buttons: [
        { label: "Haan", action: "option", value: "0" },
        { label: "Nahi", action: "option", value: "no" },
      ],
    };
  }
  const p = productOf(db, it.product_id)!;
  const u = unitLabel(it.unit) || "piece";
  if (it.alt_qty !== null) {
    return {
      text: t("qty_check", order.language, { product: productLabel(p, db.products), qty: fmtQty(it.qty), alt: fmtQty(it.alt_qty), unit: u }),
      buttons: [
        { label: `${fmtQty(it.qty)} ${u}`, action: "option", value: "0" },
        { label: `${fmtQty(it.alt_qty)} ${u}`, action: "option", value: "1" },
      ],
    };
  }
  return {
    text: t("qty_check_one", order.language, { product: productLabel(p, db.products), qty: fmtQty(it.qty), unit: u }),
    buttons: [
      { label: "Haan", action: "option", value: "0" },
      { label: "Nahi", action: "option", value: "no" },
    ],
  };
}

function ask(db: DB, order: Order, it: OrderItem): void {
  order.counters.questions++;
  order.pending = { kind: it.needs!, item_id: it.id, options: it.options, attempts: 0 };
  order.stage = "clarifying";
  const q = questionFor(db, order, it);
  sayRaw(db, order, "clarify", q.text, q.buttons);
  logEvent(db, order.id, "clarification_asked", { kind: it.needs, n: order.counters.questions });
}

/** Decide the next thing to say: a question, the read-back, or "aur kuch?". */
function advance(db: DB, order: Order): void {
  for (let guard = 0; guard < 50; guard++) {
    for (const it of order.items) {
      if (it.product_id && !it.needs && !it.qty_checked && it.state === "ok") {
        const q = qtyPlausibility(db, order, it);
        it.qty_checked = true;
        if (q.bad) {
          it.needs = "qty";
          it.alt_qty = q.alt;
          it.options = q.alt !== null ? [fmtQty(it.qty), fmtQty(q.alt)] : [fmtQty(it.qty)];
        }
      }
    }
    const it = order.items.find((i) => i.needs);
    if (!it) break;
    if (order.counters.questions >= MAX_QUESTIONS) {
      // FR-CLR-4: out of questions, the clerk takes over
      it.state = "clerk_check";
      if (it.needs === "product") it.confidence = Math.min(it.confidence, 0.5);
      it.needs = null;
      continue;
    }
    ask(db, order, it);
    return;
  }
  order.pending = null;
  readback(db, order);
}

function readback(db: DB, order: Order): void {
  recalc(db, order);
  const ok = order.items.filter((i) => i.product_id && i.state === "ok");
  const clerk = order.items.filter((i) => i.state === "clerk_check").length;
  order.stage = ok.length || clerk ? "readback" : "collecting";
  if (!ok.length) {
    order.stage = "collecting";
    order.override_text = null;
    order.added_ids = null;
    say(db, order, "more");
    return;
  }
  const buttons: ChatButton[] = [
    { label: "Haan, sahi hai", action: "confirm", value: "yes" },
    { label: "Badalna hai", action: "change", value: "no" },
  ];
  let text: string;
  if (order.override_text) {
    text = order.override_text;
  } else if (order.added_ids) {
    const added = order.items.filter((i) => order.added_ids!.includes(i.id) && i.product_id && i.state === "ok");
    text = added.length ? t("edit_add", order.language, { items: added.map((i) => itemText(db, i)).join(", ") }) : "";
  } else {
    text = "";
  }
  order.override_text = null;
  order.added_ids = null;
  if (!text) {
    // FR-RB-3: read the first 8, then summarise
    const lines = ok.map((i) => itemText(db, i));
    const sum = fmtMoney(order.total_amount);
    text =
      lines.length > 8
        ? t("readback_more", order.language, { items: lines.slice(0, 8).join(", "), n: lines.length - 8, sum })
        : t("readback", order.language, { items: lines.join(", "), sum });
    if (clerk) text += " " + t("clerk_note", order.language, { n: clerk });
  }
  sayRaw(db, order, "readback", text, buttons);
  logEvent(db, order.id, "readback_sent", { items: ok.length, total: order.total_amount });
}

function doConfirm(db: DB, order: Order): void {
  order.stage = "confirmed";
  order.pending = null;
  order.confirmed_at = nowIso();
  say(db, order, "received");
  const secs = order.first_in_at ? Math.round((Date.now() - Date.parse(order.first_in_at)) / 1000) : null;
  logEvent(db, order.id, "order_confirmed", { seconds_from_first_message: secs, items: order.items.length });
}

/* ---------------- parsing answers ---------------- */

const FIRST = new Set(["pehla", "pehle", "pahila", "pahile", "pehli", "first", "1st", "mudhal", "modhal", "pahilaa"]);
const SECOND = new Set(["doosra", "dusra", "dusre", "doosre", "doosri", "dusri", "second", "2nd", "dusara", "rendavadhu", "irandavadhu"]);
const STOP_ANS = new Set(["wala", "wali", "ji", "bhaiya", "haan", "han"]);

// FR-RB-6: only an utterance made entirely of confirmation words confirms ("kaise ho", "ho gaya" do not).
const CONFIRM_FILL = new Set(["hai", "ji", "jee", "do", "haa", "bilkul", "please", "it", "is", "that", "s"]);
function isConfirm(words: string[]): boolean {
  return words.length > 0 && words.every((w) => CONFIRM_WORDS.has(w) || CONFIRM_FILL.has(w)) && words.some((w) => CONFIRM_WORDS.has(w));
}
function isReject(words: string[]): boolean {
  return words.some((w) => REJECT_WORDS.has(w));
}

function answerProduct(db: DB, raw: string, optionIds: string[]): number | "no" | null {
  const words = latinWords(raw);
  if (words.some((w) => FIRST.has(w))) return 0;
  if (words.some((w) => SECOND.has(w)) && optionIds.length > 1) return 1;
  const ps = optionIds.map((id) => productOf(db, id)!);
  if (isReject(words)) return "no";
  if (ps.length === 1 && isConfirm(words)) return 0;
  const ans = words.filter((w) => !STOP_ANS.has(w) && !CONFIRM_WORDS.has(w));
  const toks = ps.map((p) => {
    const s = new Set<string>();
    for (const w of `${p.family} ${p.pack}`.toLowerCase().replace(/'/g, "").split(/[\s\-_/]+/)) s.add(w);
    for (const n of db.nicknames.filter((n) => n.product_id === p.id)) for (const w of n.phrase.split(/\s+/)) s.add(w);
    s.delete("wala");
    return s;
  });
  const scores = ps.map((_, i) => {
    const others = new Set<string>();
    toks.forEach((s, j) => j !== i && s.forEach((w) => others.add(w)));
    const exclusive = [...toks[i]].filter((w) => !others.has(w) && !phoneticKeyIn(others, w));
    let score = 0;
    for (const a of ans) if (exclusive.some((e) => a === e || tokenSim(a, e) > 0)) score++;
    return score;
  });
  const max = Math.max(...scores);
  if (max > 0 && scores.filter((s) => s === max).length === 1) return scores.indexOf(max);
  if (ps.length === 1 && ans.some((a) => toks[0].has(a) || [...toks[0]].some((e) => tokenSim(a, e) > 0))) return 0;
  return null;
}
const phoneticKeyIn = (set: Set<string>, w: string) => [...set].some((o) => phoneticKey(o) === phoneticKey(w));

function answerQty(raw: string, options: string[]): number | "no" | null {
  const words = latinWords(raw);
  if (words.some((w) => FIRST.has(w))) return 0;
  if (words.some((w) => SECOND.has(w)) && options.length > 1) return 1;
  const nums = tokenize(raw).filter((x) => x.t === "num") as { t: "num"; v: number }[];
  for (const n of nums) {
    const idx = options.findIndex((o) => parseFloat(o) === n.v);
    if (idx >= 0) return idx;
  }
  if (isReject(words)) return "no";
  if (options.length === 1 && isConfirm(words)) return 0;
  return null;
}

function handleAnswer(db: DB, order: Order, input: Input): void {
  const pend = order.pending!;
  const it = order.items.find((i) => i.id === pend.item_id);
  if (!it) {
    order.pending = null;
    advance(db, order);
    return;
  }
  let idx: number | "no" | null;
  if (input.kind === "button" && input.action === "option") {
    idx = input.value === "no" ? "no" : parseInt(input.value ?? "", 10);
    if (idx !== "no" && Number.isNaN(idx)) idx = null;
  } else {
    const raw = input.transcript ?? "";
    idx = pend.kind === "product" ? answerProduct(db, raw, pend.options) : answerQty(raw, pend.options);
  }

  if (typeof idx === "number" && idx >= 0 && idx < pend.options.length) {
    if (pend.kind === "product") {
      it.product_id = pend.options[idx];
      it.confidence = 0.9;
      it.state = "ok";
    } else {
      it.qty = parseFloat(pend.options[idx]);
      it.qty_checked = true;
    }
    it.needs = null;
    it.options = [];
    order.pending = null;
    logEvent(db, order.id, "clarification_answered", { attempts: pend.attempts + 1 });
    advance(db, order);
    return;
  }
  if (idx === "no") {
    // the shopkeeper rejected the suggestion: leave it for the clerk, never guess
    it.state = "clerk_check";
    if (pend.kind === "product") it.product_id = null;
    it.needs = null;
    order.pending = null;
    advance(db, order);
    return;
  }
  pend.attempts++;
  if (pend.attempts >= MAX_ATTEMPTS) {
    // FR-CLR-3: two failures => "Clerk to check", move on
    it.state = "clerk_check";
    if (pend.kind === "product") it.product_id = null;
    it.needs = null;
    order.pending = null;
    advance(db, order);
    return;
  }
  say(db, order, "not_clear");
  const q = questionFor(db, order, it);
  sayRaw(db, order, "clarify", q.text, q.buttons);
}

/* ---------------- edits ---------------- */

function applyEdit(db: DB, order: Order, m: Mention): string {
  const restrict = new Set(order.items.filter((i) => i.product_id).map((i) => i.product_id!));
  const cands = matchPhrase(m.words, m.unitWords, m.unit, db.products, nicknamesFor(db, order.shop_id), restrict);
  if (!cands.length || cands[0].conf < 0.4) return t("not_in_order", order.language, { heard: m.heard || m.words.join(" ") });
  const item = order.items.find((i) => i.product_id === cands[0].product.id)!;
  const p = cands[0].product;
  const label = productLabel(p, db.products);
  if (m.verb === "remove") {
    order.items = order.items.filter((i) => i !== item);
    return t("edit_remove", order.language, { product: label });
  }
  if (m.qty === null) return t("not_clear", order.language);
  item.qty = m.qty;
  if (m.unit) item.unit = m.unit;
  item.qty_checked = false;
  item.confidence = Math.max(item.confidence, 0.9);
  logEvent(db, order.id, "order_edited_by_voice", { product: p.id, qty: m.qty });
  const u = unitLabel(item.unit);
  return t("edit_qty", order.language, { product: label, qty: `${fmtQty(item.qty)}${u ? " " + u : ""}` });
}

/** Handle an utterance that contains product mentions (new order, more items, or voice edits). */
function applyMentions(db: DB, order: Order, mentions: Mention[]): void {
  const edits = order.items.length ? mentions.filter((m) => m.verb) : [];
  const adds = mentions.filter((m) => !edits.includes(m));
  const editTexts: string[] = [];
  for (const m of edits) editTexts.push(applyEdit(db, order, m));

  const sink = { notFound: [] as string[], added: [] as string[] };
  for (const m of adds) addMention(db, order, m, sink);

  recalc(db, order);
  if (adds.length) {
    push(db, order, { direction: "out", type: "cards", kind: "cards", text: "", cards: cardsOf(db, order) });
    logEvent(db, order.id, "items_extracted", {
      green: order.items.filter((i) => colorOf(i.confidence) === "green").length,
      amber: order.items.filter((i) => colorOf(i.confidence) === "amber").length,
      red: order.items.filter((i) => colorOf(i.confidence) === "red").length,
    });
  }
  for (const heard of sink.notFound) say(db, order, "not_found", { heard });

  // voice edits: read back only the change (FR-EDIT-4)
  if (editTexts.length) order.override_text = editTexts.join(" ");
  // "aur do Lays": read back only what was added
  const leading = adds.length > 0 && adds.every((m) => m.leadingConj) && order.stage === "readback";
  order.added_ids = leading ? sink.added : null;
  advance(db, order);
}

/* ---------------- noise / tap fallback (E1) ---------------- */

export function topItems(db: DB, shopId: string): Product[] {
  const counts = new Map<string, number>();
  for (const o of shopHistory(db, shopId)) for (const l of o) counts.set(l.product_id, (counts.get(l.product_id) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => productOf(db, id)!)
    .filter(Boolean);
}

function notClear(db: DB, order: Order): void {
  order.counters.noise++;
  if (order.counters.noise >= 2) {
    const buttons: ChatButton[] = topItems(db, order.shop_id).map((p) => ({
      label: productLabel(p, db.products),
      action: "tap_item",
      value: p.id,
    }));
    buttons.push({ label: "Call me back", action: "call_me", value: "call" });
    say(db, order, "tap_items", {}, { buttons, kind: "tap" });
  } else {
    say(db, order, "not_clear");
  }
  logEvent(db, order.id, "error", { type: "not_clear", n: order.counters.noise });
}

function tapItem(db: DB, order: Order, productId: string): void {
  const p = productOf(db, productId);
  if (!p) return;
  const hist = shopHistory(db, order.shop_id).flat().filter((l) => l.product_id === p.id).map((l) => l.pieces);
  const med = medianOf(hist) ?? 1;
  let qty = med;
  let unit: Unit = "piece";
  if (p.case_size && med >= p.case_size && med % p.case_size === 0) {
    qty = med / p.case_size;
    unit = "case";
  }
  order.items.push({
    id: nextId(db, "I"), product_id: p.id, qty, unit, rate: 0, amount: 0, confidence: 0.9,
    heard_text: "(tapped)", phrase: "", state: "ok", edited_by_clerk: false, needs: null, options: [], candidates: [], qty_checked: true, alt_qty: null,
  });
  recalc(db, order);
  say(db, order, "added_tap", { items: itemText(db, order.items[order.items.length - 1]) });
  advance(db, order);
}

/* ---------------- language switching (§7.3) ---------------- */

function trackLanguage(order: Order, raw: string, hint?: string): void {
  const l = detectLang(raw, hint);
  if (!l || l === order.language) {
    order.counters.langStreak = 0;
    return;
  }
  order.counters.langStreak++;
  if (order.counters.langStreak >= 2) {
    order.language = l;
    order.counters.langStreak = 0;
  }
}

/* ---------------- main entry ---------------- */

const REPEATABLE = ["clarify", "readback", "resume", "not_clear", "tap"];

export function handleInput(db: DB, orderId: string, input: Input): { order: Order; added: Message[] } {
  let order = db.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("unknown order");
  // a closed order means the shopkeeper is starting a new one
  if (CLOSED_STAGES.includes(order.stage) && input.kind !== "silence") {
    order = newOrder(db, order.shop_id);
  }
  const mark = order.messages.length;
  const o = order;
  const raw = (input.transcript ?? "").trim();

  if (input.kind === "silence") {
    if (o.stage === "clarifying" || o.stage === "readback") {
      o.counters.silence++;
      if (o.counters.silence === 1) {
        const last = [...o.messages].reverse().find((m) => m.direction === "out" && m.kind && REPEATABLE.includes(m.kind));
        if (last) push(db, o, { direction: "out", type: "text", kind: last.kind, text: last.text, speak: last.speak, buttons: last.buttons });
      } else {
        o.stage = "draft";
        o.counters.silence = 0;
        say(db, o, "draft_saved");
      }
    }
    refresh(db, o);
    return { order: o, added: o.messages.slice(mark) };
  }

  o.counters.silence = 0;
  if (!o.first_in_at) o.first_in_at = nowIso();

  // log the incoming message
  const unclearAudio =
    input.kind === "voice" && (!raw || (input.sttConf !== undefined && input.sttConf < 0.4) || (input.durationSec !== undefined && input.durationSec < 1));
  if (input.kind === "button") {
    const label = input.action === "tap_item" ? productOf(db, input.value ?? "")?.name ?? "" : input.action === "option" ? "" : input.action === "confirm" ? "Haan, sahi hai" : input.action === "change" ? "Badalna hai" : "Call me back";
    const lastQ = [...o.messages].reverse().find((m) => m.buttons?.length);
    const btn = lastQ?.buttons?.find((b) => b.action === input.action && b.value === input.value);
    push(db, o, { direction: "in", type: "button", text: btn?.label || label || "(tap)" });
  } else {
    push(db, o, {
      direction: "in",
      type: input.kind === "voice" ? "voice" : "text",
      text: raw || "(awaaz saaf nahi)",
      audio_id: input.audio_id,
      simulated: input.simulated,
      stt_language: input.sttLang,
      stt_confidence: input.sttConf,
      stt_provider: input.sttProvider,
      stt_ms: input.sttMs,
    });
    if (input.kind === "voice") logEvent(db, o.id, "voice_received", { duration: input.durationSec ?? null, language: input.sttLang ?? null });
  }

  if (unclearAudio || (input.kind !== "button" && !raw)) {
    notClear(db, o);
    refresh(db, o);
    return { order: o, added: o.messages.slice(mark) };
  }

  if (input.kind !== "button") trackLanguage(o, raw, input.sttLang);

  // buttons
  if (input.kind === "button") {
    switch (input.action) {
      case "option":
        if (o.stage === "clarifying" && o.pending) handleAnswer(db, o, input);
        break;
      case "confirm":
        if (o.stage === "readback") doConfirm(db, o);
        break;
      case "change":
        if (o.stage === "readback") say(db, o, "ask_change");
        break;
      case "tap_item":
        o.counters.noise = 0;
        tapItem(db, o, input.value ?? "");
        break;
      case "call_me":
        o.stage = "draft";
        o.alert = "Shopkeeper asked for a call back";
        say(db, o, "callback");
        break;
    }
    refresh(db, o);
    return { order: o, added: o.messages.slice(mark) };
  }

  const words = latinWords(raw);
  const nicks = nicknamesFor(db, o.shop_id);
  // FR-UND-6: speech with no quantity, unit, edit verb or catalogue match is not an order line
  const mentions = extractMentions(raw, db.products).filter(
    (m) => m.qty !== null || m.unit !== null || m.verb !== null || (matchPhrase(m.words, m.unitWords, m.unit, db.products, nicks)[0]?.conf ?? 0) >= 0.4,
  );

  // E8: a saved draft resumes exactly where it stopped, on the next message
  const restoreStage = (): Order["stage"] => (o.pending ? "clarifying" : o.items.some((i) => i.product_id && i.state === "ok") ? "readback" : "collecting");
  if (o.stage === "draft") o.stage = restoreStage();

  switch (o.stage) {
    case "resume_prompt": {
      if (words.some((w) => ["naya", "naye", "new", "navin", "navi", "pudhu", "puthu", "fresh"].includes(w))) {
        o.stage = "draft";
        refresh(db, o);
        const fresh = newOrder(db, o.shop_id);
        fresh.first_in_at = nowIso();
        say(db, fresh, "greet", { name: shopOf(db, fresh).owner_name.split(" ")[0] }, { kind: "greet" });
        refresh(db, fresh);
        return { order: fresh, added: fresh.messages };
      }
      o.stage = restoreStage();
      if (o.stage === "collecting" || (mentions.length && o.stage !== "clarifying")) {
        if (mentions.length) applyMentions(db, o, mentions);
        else say(db, o, "more");
      } else {
        // pick up exactly where the draft stopped; re-asking must not use up the question budget
        if (o.pending) o.counters.questions = Math.max(0, o.counters.questions - 1);
        advance(db, o);
      }
      break;
    }
    case "clarifying": {
      if (o.pending) handleAnswer(db, o, input);
      else advance(db, o);
      break;
    }
    case "readback": {
      if (mentions.length) {
        o.counters.noise = 0;
        applyMentions(db, o, mentions);
      } else if (isReject(words)) {
        say(db, o, "ask_change");
      } else if (isConfirm(words)) {
        doConfirm(db, o);
      } else {
        notClear(db, o);
      }
      break;
    }
    default: {
      // collecting or draft: take the order
      if (o.stage === "draft") o.stage = "collecting";
      if (mentions.length) {
        o.counters.noise = 0;
        applyMentions(db, o, mentions);
      } else notClear(db, o);
    }
  }
  refresh(db, o);
  return { order: o, added: o.messages.slice(mark) };
}

/* ---------------- clerk actions (Order Desk) ---------------- */

export function learnNickname(db: DB, order: Order, item: OrderItem, productId: string, by: string): void {
  const phrase = item.phrase.trim();
  if (!phrase) return;
  const existing = db.nicknames.find((n) => n.shop_id === order.shop_id && n.phrase === phrase && n.source === "clerk");
  if (existing) {
    existing.product_id = productId;
    return;
  }
  db.nicknames.push({
    id: nextId(db, "N"), shop_id: order.shop_id, product_id: productId, phrase, source: "clerk", weight: 1, created_by: by, created_at: nowIso(),
  });
}

export function clerkPatchItem(
  db: DB,
  order: Order,
  itemId: string,
  patch: { product_id?: string; qty?: number; unit?: Unit; state?: OrderItem["state"] },
): OrderItem {
  const it = order.items.find((i) => i.id === itemId);
  if (!it) throw new Error("unknown item");
  if (patch.product_id && patch.product_id !== it.product_id) {
    logEvent(db, order.id, "clerk_item_changed", { from: it.product_id, to: patch.product_id, heard: it.heard_text });
    learnNickname(db, order, it, patch.product_id, "clerk"); // FR-DESK-5
    it.product_id = patch.product_id;
    it.confidence = 1;
    it.needs = null;
    it.edited_by_clerk = true;
    if (it.state === "clerk_check") it.state = "ok";
  }
  if (patch.qty !== undefined && patch.qty > 0) {
    it.qty = patch.qty;
    it.edited_by_clerk = true;
  }
  if (patch.unit) {
    it.unit = patch.unit;
    it.edited_by_clerk = true;
  }
  if (patch.state) {
    it.state = patch.state;
    it.edited_by_clerk = true;
  }
  refresh(db, order);
  return it;
}

export function approveOrder(db: DB, order: Order, by = "Pooja"): void {
  if (order.stage !== "confirmed") throw new Error("Order is not confirmed yet");
  if (order.items.some((i) => i.state === "clerk_check")) throw new Error("Resolve or remove the lines marked Clerk to check first");
  order.stage = "approved";
  order.approved_at = nowIso();
  order.approved_by = by;
  order.voucher_no = `BO-${String(++db.seq.voucher).padStart(4, "0")}`;
  recalc(db, order);
  const oos = order.items.filter((i) => i.state === "out_of_stock");
  for (const i of oos) {
    const p = productOf(db, i.product_id);
    if (p) say(db, order, "out_of_stock", { product: productLabel(p, db.products) });
  }
  say(db, order, "approved", { slot: order.delivery_slot });
  logEvent(db, order.id, "order_approved", { clerk_edits: order.items.filter((i) => i.edited_by_clerk).length });
  refresh(db, order);
}

export function rejectOrder(db: DB, order: Order): void {
  order.stage = "rejected";
  say(db, order, "rejected");
  refresh(db, order);
}

export function invoiceCsv(db: DB, order: Order): string {
  const shop = shopOf(db, order);
  const d = new Date(order.approved_at ?? order.created_at);
  const date = `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
  const q = (s: string | number) => {
    const v = String(s);
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const rows = ["voucher_date,party_name,item_name,quantity,unit,rate,amount,voucher_no"];
  for (const i of order.items) {
    const p = productOf(db, i.product_id);
    if (!p || i.state !== "ok") continue;
    const unit = i.unit === "case" ? "Case" : i.unit === "box" ? "Box" : i.unit === "kg" ? "Kg" : i.unit === "litre" ? "Litre" : "Pcs";
    rows.push([date, shop.tally_party_name, p.name, i.qty, unit, i.rate, i.amount, order.voucher_no ?? ""].map(q).join(","));
  }
  return rows.join("\r\n") + "\r\n";
}
