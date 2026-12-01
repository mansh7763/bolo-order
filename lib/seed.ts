import type { DB, Product, Shop } from "./types";

const P = (
  id: string,
  family: string,
  pack: string,
  rate: number,
  case_size: number | null,
  box_size: number | null,
  nicknames: string[],
  extra: Partial<Product> = {},
): Product => ({
  id,
  sku: id,
  name: pack ? `${family} ${pack}` : family,
  family,
  pack,
  pack_qty: null,
  pack_unit: null,
  case_size,
  box_size,
  rate,
  nicknames,
  active: true,
  in_stock: true,
  ...extra,
});

// Appendix §18 of the PRD. Rates are placeholders for the demo, not real prices.
export const SEED_PRODUCTS: Product[] = [
  P("TU250", "Thums Up", "250 ml", 20, 24, null, ["chhota thums up", "250 wala", "small thums up"]),
  P("TU750", "Thums Up", "750 ml", 40, 12, null, ["bada thums up", "big thums up"]),
  P("PARLE100", "Parle-G", "100 g", 10, 48, 12, ["chhota parle", "small parle"]),
  P("PARLE800", "Parle-G", "800 g", 90, 12, null, ["bada parle", "family pack", "big parle"]),
  P("SALT1", "Tata Salt", "1 kg", 28, 25, null, ["namak", "tata namak", "uppu", "meeth"], { pack_qty: 1, pack_unit: "kg" }),
  P("MAGGI70", "Maggi", "70 g", 14, 96, 12, ["maggi"]),
  P("ATTA5", "Aashirvaad Atta", "5 kg", 260, 4, null, ["atta", "aata"], { pack_qty: 5, pack_unit: "kg" }),
  P("OIL1", "Fortune Oil", "1 L", 150, 12, null, ["tel", "ennai", "fortune"], { pack_qty: 1, pack_unit: "litre" }),
  P("REDLABEL250", "Red Label Tea", "250 g", 130, 24, null, ["laal packet", "laal wala chai", "red label"]),
  P("LAYS_BLUE", "Lay's Magic Masala", "", 20, 50, null, ["neela lays", "blue lays"]),
];

export const SEED_SHOPS: Shop[] = [
  {
    id: "SHARMA",
    name: "Sharma Kirana",
    owner_name: "Ramesh Sharma",
    phone: "+919800000001",
    language: "hi",
    tally_party_name: "Sharma Kirana",
    seed_history: [
      [
        { product_id: "TU250", pieces: 48 },
        { product_id: "PARLE800", pieces: 5 },
        { product_id: "SALT1", pieces: 1 },
      ],
      [
        { product_id: "TU250", pieces: 48 },
        { product_id: "PARLE800", pieces: 5 },
        { product_id: "SALT1", pieces: 1 },
      ],
      [
        { product_id: "TU250", pieces: 48 },
        { product_id: "PARLE800", pieces: 5 },
        { product_id: "SALT1", pieces: 1 },
      ],
    ],
  },
  {
    id: "PATIL",
    name: "Patil General Store",
    owner_name: "Sunil Patil",
    phone: "+919800000002",
    language: "mr",
    tally_party_name: "Patil General Store",
    seed_history: [
      [
        { product_id: "ATTA5", pieces: 2 },
        { product_id: "OIL1", pieces: 6 },
        { product_id: "MAGGI70", pieces: 24 },
      ],
      [
        { product_id: "ATTA5", pieces: 2 },
        { product_id: "OIL1", pieces: 6 },
        { product_id: "MAGGI70", pieces: 24 },
      ],
    ],
  },
  {
    id: "MURUGAN",
    name: "Murugan Stores",
    owner_name: "Lakshmi Murugan",
    phone: "+919800000003",
    language: "ta",
    tally_party_name: "Murugan Stores",
    seed_history: [
      [
        { product_id: "TU250", pieces: 48 },
        { product_id: "PARLE100", pieces: 48 },
        { product_id: "SALT1", pieces: 2 },
      ],
      [
        { product_id: "TU250", pieces: 48 },
        { product_id: "PARLE100", pieces: 48 },
        { product_id: "SALT1", pieces: 2 },
      ],
    ],
  },
];

export function makeSeedDb(): DB {
  const now = new Date().toISOString();
  return {
    distributor: {
      id: "DIST1",
      name: "Sharma Distributors",
      city: "Indore",
      default_language: "hi",
      tally_company_name: "Sharma Distributors",
    },
    shops: structuredClone(SEED_SHOPS),
    products: structuredClone(SEED_PRODUCTS),
    nicknames: SEED_PRODUCTS.flatMap((p) =>
      p.nicknames.map((phrase, i) => ({
        id: `NS_${p.id}_${i}`,
        shop_id: null,
        product_id: p.id,
        phrase,
        source: "seed" as const,
        weight: 0.95,
        created_by: "seed",
        created_at: now,
      })),
    ),
    orders: [],
    events: [],
    seq: { id: 1, voucher: 0 },
  };
}
