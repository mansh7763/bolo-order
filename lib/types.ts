export type Lang = "hi" | "mr" | "ta";
export type Unit = "piece" | "packet" | "case" | "box" | "kg" | "litre";

export interface Product {
  id: string;
  sku: string;
  name: string; // full catalogue name, e.g. "Thums Up 250 ml"
  family: string; // "Thums Up"
  pack: string; // "250 ml"
  pack_qty: number | null; // numeric weight/volume for kg/litre handling
  pack_unit: "kg" | "litre" | null;
  case_size: number | null;
  box_size: number | null;
  rate: number; // per piece, INR
  nicknames: string[];
  active: boolean;
  in_stock: boolean;
}

export interface HistoryLine {
  product_id: string;
  pieces: number;
}

export interface Shop {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  language: Lang;
  tally_party_name: string;
  seed_history: HistoryLine[][]; // last orders, newest first
}

export interface Nickname {
  id: string;
  shop_id: string | null; // null = whole distributor
  product_id: string;
  phrase: string; // normalised Latin phrase
  source: "seed" | "clerk" | "global";
  weight: number;
  created_by: string;
  created_at: string;
}

export type ItemState = "ok" | "clerk_check" | "out_of_stock";

export interface OrderItem {
  id: string;
  product_id: string | null;
  qty: number;
  unit: Unit;
  rate: number; // per ordered unit
  amount: number;
  confidence: number;
  heard_text: string;
  phrase: string; // product phrase portion, used for nickname learning
  state: ItemState;
  edited_by_clerk: boolean;
  needs: "product" | "qty" | null;
  options: string[]; // product ids (product question) or qty strings (qty question)
  candidates: string[];
  qty_checked: boolean;
  alt_qty: number | null;
}

export interface Card {
  item_id: string;
  name: string;
  qty: number;
  unit: Unit;
  confidence: number;
  color: "green" | "amber" | "red";
  state: ItemState;
  heard_text: string;
}

export interface ChatButton {
  label: string;
  action: "option" | "confirm" | "change" | "tap_item" | "call_me";
  value: string;
}

export interface Message {
  id: string;
  direction: "in" | "out";
  type: "voice" | "text" | "button" | "cards" | "system";
  kind?: string;
  text: string;
  speak?: string;
  lang: Lang;
  audio_id?: string;
  simulated?: boolean;
  stt_language?: string;
  stt_confidence?: number;
  stt_provider?: string;
  stt_ms?: number;
  cards?: Card[];
  buttons?: ChatButton[];
  created_at: string;
}

export type Stage =
  | "collecting"
  | "clarifying"
  | "readback"
  | "resume_prompt"
  | "confirmed"
  | "approved"
  | "rejected"
  | "draft";

export type Status =
  | "listening"
  | "needs_answer"
  | "awaiting_confirmation"
  | "confirmed"
  | "clerk_to_check"
  | "approved"
  | "rejected"
  | "draft";

export interface Pending {
  kind: "product" | "qty";
  item_id: string;
  options: string[];
  attempts: number;
}

export interface Order {
  id: string;
  shop_id: string;
  status: Status;
  stage: Stage;
  language: Lang;
  items: OrderItem[];
  messages: Message[];
  total_amount: number;
  pending: Pending | null;
  counters: { noise: number; questions: number; silence: number; langStreak: number };
  override_text: string | null; // read back this instead of the full order (voice edits)
  added_ids: string[] | null; // items added by an "aur ..." edit, read back alone
  alert?: string; // E12: raw audio needs manual processing
  delivery_slot: string;
  voucher_no: string | null;
  created_at: string;
  updated_at: string;
  first_in_at: string | null;
  confirmed_at: string | null;
  approved_at: string | null;
  approved_by: string | null;
  audio_hashes: { hash: string; at: number }[];
}

export interface AppEvent {
  id: string;
  order_id: string | null;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface DB {
  distributor: { id: string; name: string; city: string; default_language: Lang; tally_company_name: string };
  shops: Shop[];
  products: Product[];
  nicknames: Nickname[];
  orders: Order[];
  events: AppEvent[];
  seq: { id: number; voucher: number };
}
