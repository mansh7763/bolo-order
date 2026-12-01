// Runs the PRD §15.3 transcript-level acceptance checks directly against the dialogue engine.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.BOLO_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "bolo-"));
import { resetDb } from "../lib/db";
import { approveOrder, clerkPatchItem, handleInput, invoiceCsv, startSession } from "../lib/dialog";
import type { DB, Order } from "../lib/types";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, info = "") => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : "  -> " + info}`);
};
const out = (o: Order, from = 0) =>
  o.messages
    .slice(from)
    .filter((m) => m.direction === "out" && m.type === "text")
    .map((m) => m.text);
const say = (db: DB, o: Order, text: string) => {
  const n = o.messages.length;
  const r = handleInput(db, o.id, { kind: "voice", transcript: text, simulated: true });
  return { o: r.order, said: out(r.order, n) };
};
const lastOut = (o: Order) => o.messages.filter((m) => m.direction === "out" && m.type === "text").slice(-1)[0];
const green = (o: Order) => o.items.filter((i) => i.confidence >= 0.85).length;
const sig = (o: Order) => JSON.stringify(o.items.map((i) => i.product_id));

// 1. greetings
let db = resetDb();
for (const [id, lang, expect] of [
  ["SHARMA", "hi", "Namaste Ramesh ji"],
  ["PATIL", "mr", "Namaskar Sunil"],
  ["MURUGAN", "ta", "Vanakkam Lakshmi"],
] as const) {
  const o = startSession(db, id);
  check(`greet ${id}`, o.messages[0].text.startsWith(expect) && o.language === lang && !!o.messages[0].speak, o.messages[0]?.text);
}

// 2. Hindi demo clip
db = resetDb();
let o = startSession(db, "SHARMA");
let r = say(db, o, "Do peti chhota Thums Up, paanch bada Parle aur ek namak. Haan aur ek laal packet bhi.");
o = r.o;
check("hindi clip -> TU250, PARLE800, SALT1, REDLABEL250", sig(o) === JSON.stringify(["TU250", "PARLE800", "SALT1", "REDLABEL250"]), sig(o));
check("hindi clip >=2 green", green(o) >= 2, String(green(o)));
console.log("   ", r.said.join(" | "));
check("readback total correct (960+450+28+130=1568)", /Total ₹1,568\./.test(lastOut(o).text) && o.stage === "readback", lastOut(o).text);

// 3. voice edit
r = say(db, o, "Parle teen karo");
o = r.o;
check(
  "'Parle teen karo' sets qty 3 and reads back only the change",
  o.items.find((i) => i.product_id === "PARLE800")!.qty === 3 && /^Parle-G 800 g ab 3\. Sahi hai\?$/.test(lastOut(o).text),
  lastOut(o).text,
);

// 4. confirm only with haan
check("nothing confirmed before haan", o.stage === "readback" && !o.confirmed_at);
r = say(db, o, "ek minute ruko");
o = r.o;
check("filler does not confirm", o.stage === "readback", o.stage);
r = say(db, o, "haan");
o = r.o;
check("'haan' confirms", o.stage === "confirmed" && o.status === "confirmed" && /Order mil gaya/.test(lastOut(o).text), o.status);

// 5. ambiguous Thums Up (Sharma)
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "do peti Thums Up");
o = r.o;
check("ambiguous -> exactly one two-option question", o.counters.questions === 1 && /Thums Up 250 ml ya 750 ml\?/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "chhota wala");
o = r.o;
check("'chhota wala' resolves to TU250 then readback", o.items[0].product_id === "TU250" && o.stage === "readback", `${o.items[0].product_id} ${o.stage}`);
check("only one question asked", o.counters.questions === 1);

// 6. Tamil history trap
db = resetDb();
o = startSession(db, "MURUGAN");
r = say(db, o, "Rendu case Thums Up, naalu box Parle-G, rendu uppu.");
o = r.o;
check(
  "Tamil: exactly one question for 'Thums Up' (history must not decide)",
  o.counters.questions === 1 && o.stage === "clarifying" && /Thums Up 250 ml-aa 750 ml-aa\?/.test(lastOut(o).text),
  lastOut(o).text,
);
check("Tamil: 'naalu box Parle-G' -> PARLE100 only", o.items[1].product_id === "PARLE100" && !o.items[1].needs, JSON.stringify(o.items[1]));
check("Tamil: uppu -> SALT1", o.items[2].product_id === "SALT1");
r = say(db, o, "chhota wala");
o = r.o;
check("Tamil answer resolves, readback in Tamil", o.items[0].product_id === "TU250" && /^Ungal order:/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "aamaa");
o = r.o;
check("Tamil 'aamaa' confirms", o.stage === "confirmed" && /Order kidaichadhu/.test(lastOut(o).text), o.stage);

// 7. Marathi clip + edit
db = resetDb();
o = startSession(db, "PATIL");
r = say(db, o, "Don atta, saha Fortune tel, ani don dabba Maggi.");
o = r.o;
const marathi = JSON.stringify(o.items.map((i) => [i.product_id, i.qty, i.unit]));
check("Marathi clip items", marathi === JSON.stringify([["ATTA5", 2, "piece"], ["OIL1", 6, "piece"], ["MAGGI70", 2, "box"]]), marathi);
check("Marathi readback", /^Tumcha order:/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "tel char kara");
o = r.o;
check("Marathi edit 'tel char kara' -> 4, change-only", o.items[1].qty === 4 && /ata 4/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "barobar");
o = r.o;
check("Marathi 'barobar' confirms", o.stage === "confirmed");

// 8. noise
db = resetDb();
o = startSession(db, "SHARMA");
o = handleInput(db, o.id, { kind: "voice", transcript: "", simulated: true }).order;
check("noise -> not_clear", lastOut(o).kind === "not_clear", lastOut(o).text);
o = handleInput(db, o.id, { kind: "voice", transcript: "", simulated: true }).order;
check("second failure -> tap buttons (3 items + call me back)", lastOut(o).kind === "tap" && lastOut(o).buttons!.length === 4, JSON.stringify(lastOut(o).buttons?.map((b) => b.label)));
o = handleInput(db, o.id, { kind: "button", action: "tap_item", value: "SALT1" }).order;
check("tap item adds it and reads back", o.items.length === 1 && o.stage === "readback", o.stage);

// 9. qty_check
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "20 peti Thums Up");
o = r.o;
r = say(db, o, "chhota");
o = r.o;
check("'20 peti Thums Up' triggers qty_check", /20 peti\? Ya 2 peti\?/.test(lastOut(o).text) && o.pending?.kind === "qty", lastOut(o).text);
r = say(db, o, "do");
o = r.o;
check("qty_check answered 'do' -> 2 peti, readback", o.items[0].qty === 2 && o.stage === "readback" && o.counters.questions === 2, `${o.items[0].qty} ${o.stage}`);

// 10. unknown item
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "ek pepsi");
o = r.o;
check("'Pepsi' -> not_found + Clerk to check", r.said.some((s) => /Yeh item nahi mila/.test(s)) && o.items[0].state === "clerk_check" && !o.items[0].product_id, JSON.stringify(r.said));

// 11. clerk flow + learning + csv
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "ek laal wala, do peti chhota thums up");
o = r.o;
console.log("   laal wala ->", o.items[0].product_id, o.items[0].confidence, o.items[0].needs, "|", lastOut(o).text);
if (o.stage === "clarifying") {
  r = say(db, o, "nahi");
  o = r.o;
}
const lw = o.items.find((i) => i.heard_text.includes("laal"))!;
check("before learning 'laal wala' is not green", lw.confidence < 0.85 || lw.state === "clerk_check", `${lw.confidence} ${lw.state}`);
r = say(db, o, "haan");
o = r.o;
check("order confirmed -> clerk to check", o.status === "clerk_to_check", o.status + " " + o.stage);
let approveErr = "";
try {
  approveOrder(db, o);
} catch (e) {
  approveErr = (e as Error).message;
}
check("cannot approve with unresolved Clerk-to-check line", !!approveErr);
clerkPatchItem(db, o, lw.id, { product_id: "REDLABEL250" });
check("nickname saved (shop, source=clerk)", db.nicknames.some((x) => x.shop_id === "SHARMA" && x.source === "clerk" && x.product_id === "REDLABEL250"));
check("status back to confirmed", o.status === "confirmed", o.status);
approveOrder(db, o);
check("approve sends approval message", /Order approve ho gaya, kal subah delivery\./.test(lastOut(o).text) && o.status === "approved", lastOut(o).text);
const csv = invoiceCsv(db, o).trim().split("\r\n");
console.log(csv.join("\n"));
const sum = csv.slice(1).reduce((a, l) => a + parseFloat(l.split(",").slice(-2)[0]), 0);
check("CSV header exact + totals match", csv[0] === "voucher_date,party_name,item_name,quantity,unit,rate,amount,voucher_no" && sum === o.total_amount, `${sum} vs ${o.total_amount}`);
o = startSession(db, "SHARMA");
r = say(db, o, "ek laal wala");
o = r.o;
check("after learning, 'laal wala' from Sharma matches green", o.items[0].product_id === "REDLABEL250" && o.items[0].confidence >= 0.85, `${o.items[0].product_id} ${o.items[0].confidence}`);
const o2 = startSession(db, "PATIL");
r = say(db, o2, "ek laal wala");
check("learning is per shop (Patil still not green)", r.o.items[0].confidence < 0.85, String(r.o.items[0].confidence));

// 12. misc
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "do peti chhota thums up");
o = r.o;
r = say(db, o, "namak hata do");
o = r.o;
check("remove of an item not in the order is handled", /order mein nahi/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "aur do Lays");
o = r.o;
check("'aur do Lays' adds and reads back only the addition", /jod diya/.test(lastOut(o).text), lastOut(o).text);
r = say(db, o, "Thums Up 5 peti kar do");
o = r.o;
check("'Thums Up 5 peti kar do' -> TU250 5 case", o.items[0].qty === 5 && o.items[0].unit === "case", JSON.stringify(o.items[0]));
r = say(db, o, "nahi");
o = r.o;
check("'nahi' -> Kya badalna hai?", lastOut(o).text === "Kya badalna hai?", lastOut(o).text);
o = handleInput(db, o.id, { kind: "silence" }).order;
o = handleInput(db, o.id, { kind: "silence" }).order;
check("silence x2 -> draft", o.stage === "draft", o.stage);
o = startSession(db, "SHARMA");
check("resume prompt for open draft", /Pichhla order adhoora hai: \d items/.test(lastOut(o).text), lastOut(o).text);

// native script
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "दो पेटी छोटा थम्स अप, पांच बड़ा पारले और एक नमक");
o = r.o;
check("Devanagari input maps to catalogue", sig(o) === JSON.stringify(["TU250", "PARLE800", "SALT1"]), JSON.stringify(o.items.map((i) => [i.product_id, i.confidence, i.heard_text])));
db = resetDb();
o = startSession(db, "MURUGAN");
r = say(db, o, "ரெண்டு கேஸ் தம்ஸ் அப் நாலு பாக்ஸ் பார்லே ஜி ரெண்டு உப்பு");
o = r.o;
check(
  "Tamil-script input maps to catalogue",
  o.items[1]?.product_id === "PARLE100" && o.items[2]?.product_id === "SALT1" && o.counters.questions === 1,
  JSON.stringify(o.items.map((i) => [i.product_id, i.needs, i.heard_text])),
);


// 13. edge cases found in review
db = resetDb();
o = startSession(db, "SHARMA");
r = say(db, o, "ek pepsi, ek namak");
o = r.o;
r = say(db, o, "haan");
o = r.o;
check("Pepsi + namak confirmed -> clerk to check", o.status === "clerk_to_check", o.status);
const pepsi = o.items.find((i) => !i.product_id)!;
clerkPatchItem(db, o, pepsi.id, { state: "out_of_stock" }); // Desk "Remove line"
approveOrder(db, o);
check("clerk can remove an unknown line and then approve", o.status === "approved" && invoiceCsv(db, o).trim().split("\r\n").length === 2, o.status);

for (const [phrase, shouldConfirm] of [
  ["bhej do", true],
  ["theek hai", true],
  ["haan ji", true],
  ["kya ho raha hai", false],
  ["aap kaise ho", false],
  ["ho gaya", false],
] as const) {
  db = resetDb();
  o = startSession(db, "SHARMA");
  o = say(db, o, "ek namak").o;
  const before = o.items.length;
  o = say(db, o, phrase).o;
  check(`'${phrase}' ${shouldConfirm ? "confirms" : "does not confirm"}`, (o.stage === "confirmed") === shouldConfirm, o.stage);
  if (!shouldConfirm) check(`'${phrase}' adds no order line`, o.items.length === before, JSON.stringify(o.items.map((i) => i.heard_text)));
}
db = resetDb();
o = startSession(db, "MURUGAN");
o = say(db, o, "Rendu case Thums Up, rendu uppu").o;
o = handleInput(db, o.id, { kind: "silence" }).order;
o = handleInput(db, o.id, { kind: "silence" }).order;
check("2 silences during a question -> draft", o.stage === "draft", o.stage);
const qBefore = o.counters.questions;
o = say(db, o, "chhota wala").o;
check("next message after draft answers the pending question", o.items[0].product_id === "TU250" && o.stage === "readback" && o.counters.questions === qBefore, `${o.items[0].product_id} ${o.stage} ${o.counters.questions}`);
o = handleInput(db, o.id, { kind: "silence" }).order;
o = handleInput(db, o.id, { kind: "silence" }).order;
o = say(db, o, "aamaa").o;
check("draft from read-back resumes and 'aamaa' confirms", o.stage === "confirmed", o.stage);
db = resetDb();
o = startSession(db, "SHARMA");
o = say(db, o, "do peti Thums Up").o;
o = handleInput(db, o.id, { kind: "silence" }).order;
o = handleInput(db, o.id, { kind: "silence" }).order;
o = startSession(db, "SHARMA");
const qb = o.counters.questions;
o = say(db, o, "jodna hai").o;
check("resume prompt -> continue re-asks the open question without spending budget", o.stage === "clarifying" && o.counters.questions === qb, `${o.stage} ${o.counters.questions} vs ${qb}`);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
