"use client";

import { useEffect, useState } from "react";
import Chat, { type ShopLite } from "@/components/Chat";
import Desk from "@/components/Desk";
import type { Product } from "@/lib/types";
import { api, postJson } from "@/lib/client";

interface Boot {
  distributor: { name: string };
  shops: ShopLite[];
  products: Product[];
  sarvam: boolean;
}

export default function Home() {
  const [boot, setBoot] = useState<Boot | null>(null);
  const [tab, setTab] = useState<"chat" | "desk">("chat");
  const [epoch, setEpoch] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Boot>("/api/bootstrap").then(setBoot, (e: Error) => setError(e.message));
  }, []);

  const reset = async () => {
    if (!confirm("Reset all demo orders and learned nicknames?")) return;
    await postJson("/api/reset", {});
    setEpoch((e) => e + 1);
  };

  if (error) return <div className="p-6 text-red-700">Could not start: {error}</div>;
  if (!boot) return <div className="p-6 text-zinc-500">Loading…</div>;

  return (
    <div className="flex h-dvh flex-col bg-zinc-100">
      <header className="flex items-center gap-3 px-4 py-2">
        <h1 className="text-lg font-bold text-emerald-900">Bolo Order</h1>
        <span className="hidden text-sm text-zinc-600 sm:inline">Voice-first ordering for India’s distributors · R0 prototype</span>
        <span className="ml-auto text-xs text-zinc-500">{boot.sarvam ? "Sarvam voice on" : "Browser voice"}</span>
        <button onClick={() => void reset()} className="min-h-11 rounded-lg px-3 text-xs text-zinc-600 underline">
          Reset demo
        </button>
      </header>

      <div className="flex gap-2 px-4 pb-2 lg:hidden">
        {(["chat", "desk"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`min-h-11 flex-1 rounded-lg text-sm font-medium ${tab === t ? "bg-emerald-800 text-white" : "bg-white text-zinc-700"}`}>
            {t === "chat" ? "Shopkeeper chat" : "Order Desk"}
          </button>
        ))}
      </div>

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-4 px-4 pb-4 lg:grid-cols-[minmax(340px,440px)_1fr]" key={epoch}>
        <div className={`min-h-0 ${tab === "chat" ? "" : "hidden"} lg:block`}>
          <Chat shops={boot.shops} sarvam={boot.sarvam} />
        </div>
        <div className={`min-h-0 ${tab === "desk" ? "" : "hidden"} lg:block`}>
          <Desk products={boot.products} distributorName={boot.distributor.name} />
        </div>
      </main>
    </div>
  );
}
