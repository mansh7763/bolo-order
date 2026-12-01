import type { Lang, Unit } from "./types";

// PRD §7.2. Marathi and Tamil lines are working drafts and need native-speaker review before R1.
const T: Record<string, Record<Lang, string>> = {
  greet: {
    hi: "Namaste {name} ji, apna order boliye.",
    mr: "Namaskar {name}, tumcha order sanga.",
    ta: "Vanakkam {name}, ungal order sollunga.",
  },
  resume: {
    hi: "Pichhla order adhoora hai: {n} items. Usme jodna hai ya naya order?",
    mr: "Magcha order adhura aahe: {n} items. Tyat vadhvaycha ki navin order?",
    ta: "Munnadi order mudiyala: {n} items. Adhula serkkanuma illa pudhu order-a?",
  },
  clarify_two: {
    hi: "{product} {opt1} ya {opt2}?",
    mr: "{product} {opt1} ki {opt2}?",
    ta: "{product} {opt1}-aa {opt2}-aa?",
  },
  clarify_one: { hi: "{product}?", mr: "{product}?", ta: "{product}?" },
  readback: {
    hi: "Aapka order: {items}. Total ₹{sum}. Sahi hai?",
    mr: "Tumcha order: {items}. Ekun ₹{sum}. Barobar aahe ka?",
    ta: "Ungal order: {items}. Mottham ₹{sum}. Sariya?",
  },
  readback_more: {
    hi: "Aapka order: {items}, aur {n} items. Total ₹{sum}. Sahi hai?",
    mr: "Tumcha order: {items}, ajun {n} items. Ekun ₹{sum}. Barobar aahe ka?",
    ta: "Ungal order: {items}, innum {n} items. Mottham ₹{sum}. Sariya?",
  },
  clerk_note: {
    hi: "{n} item clerk check karega.",
    mr: "{n} item clerk tapasel.",
    ta: "{n} item clerk paarpaar.",
  },
  ask_change: { hi: "Kya badalna hai?", mr: "Kay badlaycha?", ta: "Enna maathanum?" },
  more: { hi: "Aur kuch?", mr: "Ajun kahi?", ta: "Vera edhavadhu?" },
  not_clear: {
    hi: "Awaaz saaf nahi aayi, ek baar phir boliye.",
    mr: "Awaaz spashta nahi aala, punha sanga.",
    ta: "Sariyaa ketkalai, innoru murai sollunga.",
  },
  not_found: {
    hi: 'Yeh item nahi mila: "{heard}". Kuch aur?',
    mr: 'Ha item sapadla nahi: "{heard}". Ajun kahi?',
    ta: 'Indha item illai: "{heard}". Vera edhavadhu?',
  },
  qty_check: {
    hi: "{product}: {qty} {unit}? Ya {alt} {unit}?",
    mr: "{product}: {qty} {unit}? Ki {alt} {unit}?",
    ta: "{product}: {qty} {unit}-aa? Illa {alt} {unit}-aa?",
  },
  qty_check_one: {
    hi: "{product}: {qty} {unit}, sahi hai?",
    mr: "{product}: {qty} {unit}, barobar?",
    ta: "{product}: {qty} {unit}, sariya?",
  },
  received: {
    hi: "Order mil gaya. Approve hote hi bataayenge.",
    mr: "Order milala. Approve jhala ki kalavu.",
    ta: "Order kidaichadhu. Approve aanadhum solrom.",
  },
  approved: {
    hi: "Order approve ho gaya, {slot} delivery.",
    mr: "Order approve jhala, {slot} delivery.",
    ta: "Order approve aachu, {slot} delivery.",
  },
  rejected: {
    hi: "Maaf kijiye, yeh order approve nahi ho paaya. Distributor aapse baat karenge.",
    mr: "Kshama kara, ha order approve zhala nahi. Distributor tumchyashi bolteel.",
    ta: "Mannikkavum, indha order approve aagala. Distributor pesuvaanga.",
  },
  edit_qty: { hi: "{product} ab {qty}. Sahi hai?", mr: "{product} ata {qty}. Barobar aahe ka?", ta: "{product} ippo {qty}. Sariya?" },
  edit_remove: { hi: "{product} hata diya. Sahi hai?", mr: "{product} kadhla. Barobar aahe ka?", ta: "{product} neekiten. Sariya?" },
  edit_add: { hi: "{items} jod diya. Sahi hai?", mr: "{items} jodla. Barobar aahe ka?", ta: "{items} serthaachu. Sariya?" },
  not_in_order: {
    hi: 'Yeh order mein nahi hai: "{heard}". Kya badalna hai?',
    mr: 'Ha order madhe nahi: "{heard}". Kay badlaycha?',
    ta: 'Idhu order-la illai: "{heard}". Enna maathanum?',
  },
  tap_items: {
    hi: "Awaaz saaf nahi aa rahi. Neeche se item chuniye ya 'Call me back' dabaiye.",
    mr: "Awaaz spashta yet nahi. Khalun item nivda kinva 'Call me back' dabha.",
    ta: "Sariyaa ketkala. Keezhe item thervu seiyungal illa 'Call me back' amukkungal.",
  },
  callback: {
    hi: "Theek hai, distributor aapko call karenge.",
    mr: "Theek aahe, distributor tumhala call karteel.",
    ta: "Sari, distributor ungalukku call pannuvaanga.",
  },
  added_tap: { hi: "{items} jod diya.", mr: "{items} jodla.", ta: "{items} serthaachu." },
  duplicate: {
    hi: "Yeh order pehle se mil gaya hai.",
    mr: "Ha order adhich milala aahe.",
    ta: "Idhu order munnadiye kidaichuduchu.",
  },
  failure: {
    hi: "Thodi der mein dobara bhejiye.",
    mr: "Thodya velane punha pathva.",
    ta: "Konjam neram kazhichu marubadiyum anuppunga.",
  },
  draft_saved: {
    hi: "Order draft mein save kar diya. Jab chahein wapas aaiye.",
    mr: "Order draft madhe save kela. Jevha hava tevha parat ya.",
    ta: "Order draft-la save pannitten. Marubadi varalaam.",
  },
  out_of_stock: {
    hi: "{product} stock mein nahi hai, hata diya.",
    mr: "{product} stock madhe nahi, kadhla.",
    ta: "{product} stock-la illai, neekiten.",
  },
};

export function t(key: string, lang: Lang, vars: Record<string, string | number> = {}): string {
  const tpl = T[key]?.[lang] ?? T[key]?.hi ?? key;
  return tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

export function unitLabel(unit: Unit): string {
  switch (unit) {
    case "case":
      return "peti";
    case "box":
      return "dabba";
    case "packet":
      return "packet";
    case "kg":
      return "kg";
    case "litre":
      return "litre";
    default:
      return "";
  }
}

export const LANG_BCP47: Record<Lang, string> = { hi: "hi-IN", mr: "mr-IN", ta: "ta-IN" };
export const LANG_NAME: Record<Lang, string> = { hi: "Hindi", mr: "Marathi", ta: "Tamil" };

/** Text for TTS: money read as "N rupaye". */
export function toSpeech(text: string): string {
  return text.replace(/₹\s?([\d,]+(?:\.\d+)?)/g, (_, n) => `${String(n).replace(/,/g, "")} rupaye`);
}
