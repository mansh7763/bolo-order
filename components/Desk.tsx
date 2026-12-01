"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Order, OrderItem, Product, Status, Unit } from "@/lib/types";
import { api, postJson } from "@/lib/client";

interface Row {
  id: string;
  created_at: string;
  shop_name: string;
  language: string;
  items: number;
  total_amount: number;
  status: Status;
  alert: string | null;
}

const STATUS: Record<Status, { label: string; cls: string }> = {
  listening: { label: "Listening", cls: "bg-zinc-100 text-zinc-700" },
  needs_answer: { label: "Needs answer", cls: "bg-sky-100 text-sky-800" },
  awaiting_confirmation: { label: "Awaiting confirmation", cls: "bg-indigo-100 text-indigo-800" },
  confirmed: { label: "Confirmed", cls: "bg-emerald-100 text-emerald-800" },
  clerk_to_check: { label: "Clerk to check", cls: "bg-amber-100 text-amber-900" },
  approved: { label: "Approved", cls: "bg-green-600 text-white" },
  rejected: { label: "Rejected", cls: "bg-red-100 text-red-800" },
  draft: { label: "Draft", cls: "bg-zinc-200 text-zinc-700" },
};
const UNITS: Unit[] = ["piece", "packet", "case", "box", "kg", "litre"];
const UNIT_SHORT: Record<Unit, string> = { piece: "pc", packet: "pkt", case: "peti", box: "dabba", kg: "kg", litre: "L" };

const money = (n: number) => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const colorOf = (c: number) => (c >= 0.85 ? "bg-emerald-500" : c >= 0.6 ? "bg-amber-400" : "bg-red-500");

export default function Desk({ products, distributorName }: { products: Product[]; distributorName: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [selId, setSelId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{ order: Order; shop: { name: string; owner_name: string } } | null>(null);
  const [filter, setFilter] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const selRef = useRef<string | null>(null);

  const loadList = useCallback(async () => {
    try {
      const r = await api<{ orders: Row[] }>("/api/orders");
      setRows(r.orders);
    } catch {
      /* ignore transient errors */
    }
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    try {
      setDetail(await api(`/api/orders/${id}`));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void loadList();
    const iv = setInterval(() => {
      void loadList();
      if (selRef.current) void loadDetail(selRef.current);
    }, 2000); // FR-DESK-10: new orders appear within 3 s
    return () => clearInterval(iv);
  }, [loadList, loadDetail]);

  const select = (id: string) => {
    setSelId(id);
    selRef.current = id;
    setError("");
    void loadDetail(id);
  };

  const flash = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 5000);
  };

  const patchItem = async (it: OrderItem, patch: Record<string, unknown>) => {
    if (!detail) return;
    try {
      const r = await api<{ order: Order }>(`/api/orders/${detail.order.id}/items/${it.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      setDetail({ ...detail, order: r.order });
      void loadList();
      if (patch.product_id && patch.product_id !== it.product_id && it.phrase) {
        const p = products.find((x) => x.id === patch.product_id);
        flash(`Learned for ${detail.shop.name}: “${it.phrase}” → ${p?.name}`);
      }
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const act = async (kind: "approve" | "reject") => {
    if (!detail) return;
    try {
      const r = await postJson<{ order: Order }>(`/api/orders/${detail.order.id}/${kind}`, {});
      setDetail({ ...detail, order: r.order });
      void loadList();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const shown = useMemo(() => rows.filter((r) => r.shop_name.toLowerCase().includes(filter.toLowerCase())), [rows, filter]);
  const order = detail?.order;
  const unresolved = order?.items.filter((i) => i.state === "clerk_check").length ?? 0;
  const canApprove = order?.stage === "confirmed" && unresolved === 0;
  const voiceMsgs = order?.messages.filter((m) => m.direction === "in" && m.type === "voice") ?? [];
  const transcript = order?.messages.filter((m) => m.direction === "in" && m.text).map((m) => m.text).join(" · ") ?? "";
  const sttInfo = order?.messages.filter((m) => m.direction === "in" && m.stt_provider).map((m) => `${m.stt_provider} ${m.stt_ms}ms`).join(", ") ?? "";

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-zinc-300 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-2">
        <div className="min-w-0 flex-1 truncate text-sm font-semibold">{distributorName} · Order Desk</div>
        <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search shop…" className="min-h-11 w-40 rounded-lg border border-zinc-300 px-3 text-sm" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* order list */}
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Shop</th>
              <th className="px-3 py-2 text-right">Items</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-zinc-500">
                  No orders yet. Speak one in the chat, or run a demo clip.
                </td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.id} onClick={() => select(r.id)} className={`cursor-pointer border-t border-zinc-100 hover:bg-zinc-50 ${selId === r.id ? "bg-emerald-50" : ""}`}>
                <td className="whitespace-nowrap px-3 py-2">{new Date(r.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td>
                <td className="px-3 py-2">
                  {r.shop_name}
                  {r.alert && <span title={r.alert} className="ml-1">⚠️</span>}
                </td>
                <td className="px-3 py-2 text-right">{r.items}</td>
                <td className="px-3 py-2 text-right">{money(r.total_amount)}</td>
                <td className="px-3 py-2">
                  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[r.status].cls}`}>{STATUS[r.status].label}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* order detail */}
        {order && detail && (
          <div className="border-t-4 border-zinc-200 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold">
                {detail.shop.name} · {new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {order.language.toUpperCase()}
              </h2>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS[order.status].cls}`}>{STATUS[order.status].label}</span>
              {order.voucher_no && <span className="text-xs text-zinc-500">Voucher {order.voucher_no}</span>}
            </div>

            {order.alert && <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">⚠️ {order.alert}</div>}

            <div className="mt-2 space-y-1">
              {voiceMsgs.length === 0 && <div className="text-xs text-zinc-500">No voice notes on this order yet.</div>}
              {voiceMsgs.map((m) =>
                m.audio_id ? (
                  <audio key={m.id} controls preload="none" src={`/api/audio/${m.audio_id}`} className="h-9 w-full max-w-sm" />
                ) : (
                  <div key={m.id} className="text-xs text-zinc-500">
                    ▶ {m.simulated ? "simulated clip (no audio file)" : "voice note"}
                  </div>
                ),
              )}
            </div>
            <p className="mt-2 rounded bg-zinc-50 p-2 text-sm text-zinc-700">
              <span className="font-medium">Transcript: </span>“{transcript || "—"}”{sttInfo ? <span className="ml-2 text-xs text-gray-500">via {sttInfo}</span> : null}
            </p>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="py-1 pr-2">Item</th>
                    <th className="py-1 pr-2">Qty</th>
                    <th className="py-1 pr-2">Unit</th>
                    <th className="py-1 pr-2 text-right">Rate</th>
                    <th className="py-1 pr-2">Heard as</th>
                    <th className="py-1" />
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((it) => (
                    <ItemRow key={it.id + (it.product_id ?? "") + it.state} it={it} products={products} onPatch={(p) => void patchItem(it, p)} locked={order.stage === "approved" || order.stage === "rejected"} />
                  ))}
                  {order.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-3 text-zinc-500">
                        No items yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {error && <div className="mt-2 rounded bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3">
              <div className="mr-auto text-base font-semibold">Total {money(order.total_amount)}</div>
              {order.stage === "approved" ? (
                <a href={`/api/orders/${order.id}/invoice.csv`} className="flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800">
                  ⬇ Tally CSV
                </a>
              ) : (
                <>
                  <button onClick={() => void act("reject")} disabled={order.stage === "rejected"} className="min-h-11 rounded-lg border border-red-300 px-4 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40">
                    Reject
                  </button>
                  <button
                    onClick={() => void act("approve")}
                    disabled={!canApprove}
                    title={canApprove ? "" : order.stage !== "confirmed" ? "Waiting for the shopkeeper to confirm" : `${unresolved} line(s) marked Clerk to check`}
                    className="min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Approve ✓
                  </button>
                </>
              )}
            </div>
            {!canApprove && order.stage !== "approved" && order.stage !== "rejected" && (
              <div className="mt-1 text-right text-xs text-zinc-500">
                {order.stage !== "confirmed" ? "Waiting for the shopkeeper to confirm." : `${unresolved} line(s) marked Clerk to check: pick the right product first.`}
              </div>
            )}
          </div>
        )}
        {!order && rows.length > 0 && <div className="p-4 text-sm text-zinc-500">Select an order to see its details.</div>}
      </div>

      {toast && <div className="bg-emerald-700 px-4 py-2 text-sm text-white">🧠 {toast}</div>}
    </div>
  );
}

function ItemRow({ it, products, onPatch, locked }: { it: OrderItem; products: Product[]; onPatch: (p: Record<string, unknown>) => void; locked: boolean }) {
  const p = products.find((x) => x.id === it.product_id);
  const [qty, setQty] = useState(String(it.qty));
  useEffect(() => setQty(String(it.qty)), [it.qty]);
  const oos = it.state === "out_of_stock";
  return (
    <tr className={`border-t border-zinc-100 ${it.state === "clerk_check" ? "bg-amber-50" : ""} ${oos ? "opacity-60 line-through" : ""}`}>
      <td className="py-1.5 pr-2">
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 shrink-0 rounded-full ${colorOf(it.confidence)}`} title={`confidence ${Math.round(it.confidence * 100)}%`} />
          <ProductPicker products={products} value={p ?? null} warn={it.state === "clerk_check"} disabled={locked} onPick={(id) => onPatch({ product_id: id })} />
        </div>
      </td>
      <td className="py-1.5 pr-2">
        <input
          type="number"
          min={0.25}
          step={0.25}
          value={qty}
          disabled={locked}
          onChange={(e) => setQty(e.target.value)}
          onBlur={() => {
            const v = parseFloat(qty);
            if (v > 0 && v !== it.qty) onPatch({ qty: v });
          }}
          className="min-h-11 w-20 rounded border border-zinc-300 px-2"
        />
      </td>
      <td className="py-1.5 pr-2">
        <select value={it.unit} disabled={locked} onChange={(e) => onPatch({ unit: e.target.value })} className="min-h-11 rounded border border-zinc-300 px-1">
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {UNIT_SHORT[u]}
            </option>
          ))}
        </select>
      </td>
      <td className="py-1.5 pr-2 text-right">{p ? money(it.rate) : "–"}</td>
      <td className="py-1.5 pr-2 text-zinc-600">{it.heard_text}</td>
      <td className="py-1.5 text-right">
        {!locked && (
          <button
            onClick={() => onPatch({ state: oos ? (p ? "ok" : "clerk_check") : p ? "out_of_stock" : "out_of_stock" })}
            className="min-h-11 rounded border border-zinc-300 px-2 text-xs hover:bg-zinc-50"
          >
            {p ? (oos ? "Back in stock" : "Out of stock") : oos ? "Restore line" : "Remove line"}
          </button>
        )}
      </td>
    </tr>
  );
}

function ProductPicker({ products, value, warn, disabled, onPick }: { products: Product[]; value: Product | null; warn: boolean; disabled: boolean; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.nicknames.some((n) => n.includes(q.toLowerCase())));
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={disabled}
        className={`min-h-11 min-w-44 rounded border px-2 text-left ${warn ? "border-amber-500 bg-amber-100 font-medium text-amber-900" : "border-zinc-300 bg-white"}`}
      >
        {value ? value.name : "⚠ Clerk to check"} <span className="text-zinc-400">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 z-20 mt-1 w-64 rounded-lg border border-zinc-300 bg-white p-2 shadow-lg">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search catalogue…" className="mb-1 min-h-11 w-full rounded border border-zinc-300 px-2" />
          <ul className="max-h-56 overflow-y-auto">
            {list.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => {
                    setOpen(false);
                    setQ("");
                    onPick(p.id);
                  }}
                  className="min-h-11 w-full rounded px-2 text-left text-sm hover:bg-emerald-50"
                >
                  {p.name} <span className="text-xs text-zinc-400">₹{p.rate}/pc</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-2 py-2 text-sm text-zinc-500">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
