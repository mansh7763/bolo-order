"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Card, ChatButton, Message, Order } from "@/lib/types";
import { toWav16k } from "@/lib/wav";
import { DEMO_SCRIPTS, LANG_BCP47, TEST_CLIPS, api, cancelSpeech, configureSpeech, postJson, speak, speechIdle, type OrderResp } from "@/lib/client";

export interface ShopLite {
  id: string;
  name: string;
  owner_name: string;
  language: "hi" | "mr" | "ta";
}

const UNIT: Record<string, string> = { piece: "", packet: "packet", case: "peti", box: "dabba", kg: "kg", litre: "litre" };
const DOT: Record<Card["color"], string> = { green: "bg-emerald-500", amber: "bg-amber-400", red: "bg-red-500" };
const LANG_LABEL = { hi: "Hindi", mr: "Marathi", ta: "Tamil" } as const;

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Chat({ shops, sarvam }: { shops: ShopLite[]; sarvam: boolean }) {
  const [shopId, setShopId] = useState(shops[0].id);
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [live, setLive] = useState("");
  const [text, setText] = useState("");
  const [demo, setDemo] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [silenceOn, setSilenceOn] = useState(true);
  const [err, setErr] = useState("");
  const [showTests, setShowTests] = useState(false);

  const orderRef = useRef<Order | null>(null);
  const seen = useRef(new Set<string>());
  const mutedRef = useRef(false);
  const demoRef = useRef<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const hasSR = useRef(true);

  // recording state
  const hold = useRef(false);
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; sr: SR | null; chunks: Blob[]; started: number; transcript: string; conf: number[]; timer: ReturnType<typeof setTimeout> } | null>(null);

  useEffect(() => {
    configureSpeech(sarvam);
    hasSR.current = typeof window !== "undefined" && !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);
  }, [sarvam]);
  useEffect(() => {
    mutedRef.current = muted;
    if (muted) cancelSpeech();
  }, [muted]);
  useEffect(() => {
    demoRef.current = demo;
  }, [demo]);

  const applyOrder = useCallback((o: Order, speakFresh: boolean, forceLast = false) => {
    orderRef.current = o;
    setOrder(o);
    for (const m of o.messages) {
      if (seen.current.has(m.id)) continue;
      seen.current.add(m.id);
      const fresh = Date.now() - Date.parse(m.created_at) < 6000;
      if (speakFresh && fresh && m.direction === "out" && m.type === "text" && m.speak && !mutedRef.current) void speak(m.speak, m.lang);
    }
    if (forceLast && !mutedRef.current) {
      // user picked a shop: always greet aloud, even when the greeting message already existed
      const last = [...o.messages].reverse().find((m) => m.direction === "out" && m.type === "text");
      if (last?.speak && (last.kind === "greet" || last.kind === "resume") && !(Date.now() - Date.parse(last.created_at) < 6000 && speakFresh)) void speak(last.speak, last.lang);
    }
  }, []);

  const openShop = useCallback(
    async (id: string, speakFresh = true, forceGreeting = false) => {
      cancelSpeech();
      try {
        const r = await postJson<OrderResp>("/api/session", { shop_id: id });
        applyOrder(r.order, speakFresh, forceGreeting);
        setErr("");
        return r.order;
      } catch (e) {
        setErr((e as Error).message);
        return null;
      }
    },
    [applyOrder],
  );

  // first load: show the conversation without speaking (browsers block speech before a click anyway)
  useEffect(() => {
    void openShop(shops[0].id, false);
  }, [openShop, shops]);

  // keep the chat in sync with the server (approval messages arrive from the Order Desk)
  useEffect(() => {
    const iv = setInterval(async () => {
      const cur = orderRef.current;
      if (!cur || busy) return;
      try {
        const r = await api<{ order: Order }>(`/api/orders/${cur.id}`);
        // ignore a poll that finished after the user switched shops or sent something
        if (orderRef.current?.id !== cur.id || orderRef.current.updated_at !== cur.updated_at) return;
        if (r.order.updated_at !== cur.updated_at || r.order.messages.length !== cur.messages.length) applyOrder(r.order, true);
      } catch {
        /* ignore */
      }
    }, 2000);
    return () => clearInterval(iv);
  }, [busy, applyOrder]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [order?.messages.length, live]);

  /* ---- sending ---- */
  const send = useCallback(
    async (body: Record<string, unknown>) => {
      const cur = orderRef.current;
      if (!cur) return null;
      setBusy(true);
      cancelSpeech();
      try {
        const r = await postJson<OrderResp>("/api/reply", { order_id: cur.id, ...body });
        applyOrder(r.order, true);
        setErr("");
        return r.order;
      } catch (e) {
        setErr((e as Error).message);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [applyOrder],
  );

  const sendText = async () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    await send({ kind: "text", text: t });
  };

  // E8: 8 s of silence after a question -> repeat once, then save as draft
  const lastMsg = order?.messages[order.messages.length - 1];
  useEffect(() => {
    if (!silenceOn || !order || demo || busy || recording) return;
    if (!(order.stage === "clarifying" || order.stage === "readback")) return;
    if (!lastMsg || lastMsg.direction !== "out") return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    void speechIdle().then(() => {
      if (cancelled) return;
      timer = setTimeout(() => {
        if (!cancelled) void send({ kind: "silence" });
      }, 8000);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [order?.id, order?.stage, lastMsg?.id, silenceOn, demo, busy, recording, send, order, lastMsg]);

  /* ---- hold to talk (FR-CAP-1) ---- */
  const finishRecording = useCallback(async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    clearTimeout(r.timer);
    setRecording(false);
    try {
      r.sr?.stop();
    } catch {
      /* ignore */
    }
    const blob: Blob = await new Promise((resolve) => {
      r.mr.onstop = () => resolve(new Blob(r.chunks, { type: r.mr.mimeType || "audio/webm" }));
      if (r.mr.state !== "inactive") r.mr.stop();
      else resolve(new Blob(r.chunks, { type: "audio/webm" }));
    });
    r.stream.getTracks().forEach((t) => t.stop());
    await sleep(250); // let the recogniser deliver its final result
    const duration = (Date.now() - r.started) / 1000;
    const form = new FormData();
    form.set("shop_id", shopId);
    form.set("order_id", orderRef.current?.id ?? "");
    form.set("transcript", r.transcript.trim());
    form.set("duration", String(duration));
    if (r.conf.length) form.set("stt_conf", String(r.conf.reduce((a, b) => a + b, 0) / r.conf.length));
    try {
      form.set("audio", await toWav16k(blob), "voice.wav");
    } catch {
      form.set("audio", blob, "voice.webm"); // conversion failed: keep the browser transcript path
    }
    setLive("");
    setBusy(true);
    try {
      const res = await api<OrderResp>("/api/voice", { method: "POST", body: form });
      applyOrder(res.order, true);
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [applyOrder, shopId]);

  const startRecording = async () => {
    if (busy || recording || demo) return;
    hold.current = true;
    cancelSpeech();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr("Microphone not available. Type below or use the demo clips.");
      hold.current = false;
      return;
    }
    if (!hold.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream);
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.start();
    const w = window as unknown as Record<string, new () => SR>;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    let sr: SR | null = null;
    const state = { mr, stream, sr: null as SR | null, chunks, started: Date.now(), transcript: "", conf: [] as number[], timer: setTimeout(() => void finishRecording(), 120000) };
    if (Ctor) {
      sr = new Ctor();
      sr.lang = LANG_BCP47[orderRef.current?.language ?? "hi"];
      sr.interimResults = true;
      sr.continuous = true;
      sr.onresult = (e) => {
        let finalT = "";
        let interim = "";
        const confs: number[] = [];
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            finalT += res[0].transcript + " ";
            confs.push(res[0].confidence);
          } else interim += res[0].transcript;
        }
        state.transcript = (finalT + interim).trim();
        state.conf = confs.filter((c) => c > 0);
        setLive(state.transcript);
      };
      sr.onerror = () => undefined;
      try {
        sr.start();
      } catch {
        /* already started */
      }
    }
    state.sr = sr;
    rec.current = state;
    setRecording(true);
    if (!hold.current) void finishRecording();
  };

  const stopRecording = () => {
    hold.current = false;
    if (rec.current) void finishRecording();
  };

  /* ---- demo + test clips (simulated, no microphone) ---- */
  const runDemo = async (id: string) => {
    const script = DEMO_SCRIPTS.find((d) => d.id === id)!;
    if (demoRef.current) return;
    setDemo(id);
    demoRef.current = id;
    try {
      setShopId(script.shop_id);
      let o = await openShop(script.shop_id, true);
      if (o?.stage === "resume_prompt") o = await send({ kind: "voice", text: "naya order", simulated: true });
      await speechIdle();
      for (const step of script.steps) {
        if (demoRef.current !== id) break;
        await sleep(700);
        o = await send({ kind: "voice", text: step.say, simulated: true });
        await speechIdle();
        await sleep(500);
      }
    } finally {
      setDemo(null);
      demoRef.current = null;
    }
  };

  const runTest = async (id: string) => {
    const clip = TEST_CLIPS.find((c) => c.id === id)!;
    if (clip.shop_id !== shopId) {
      setShopId(clip.shop_id);
      await openShop(clip.shop_id, false);
    }
    await send({ kind: "voice", text: clip.say, simulated: true });
  };

  const onShopChange = async (id: string) => {
    setShopId(id);
    await openShop(id, true, true);
  };

  const lastOut = order ? [...order.messages].reverse().find((m) => m.direction === "out") : undefined;
  const shop = shops.find((s) => s.id === shopId)!;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-zinc-300 bg-[#e5ddd5] shadow-sm">
      {/* header */}
      <div className="flex items-center gap-2 bg-[#075e54] px-3 py-2 text-white">
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-sm font-bold">BO</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">Sharma Distributors · Bolo Order</div>
          <div className="text-[11px] opacity-80">
            Simulated WhatsApp · replies in {LANG_LABEL[order?.language ?? shop.language]}
          </div>
        </div>
        <button onClick={() => setMuted((m) => !m)} className="min-h-11 min-w-11 rounded-lg px-2 text-lg hover:bg-white/10" aria-label="Toggle voice replies" title={muted ? "Voice replies off" : "Voice replies on"}>
          {muted ? "🔇" : "🔊"}
        </button>
      </div>

      {/* shop picker */}
      <div className="flex items-center gap-2 border-b border-zinc-300 bg-white/80 px-3 py-2 text-sm">
        <label htmlFor="shop" className="text-zinc-600">
          I am
        </label>
        <select id="shop" value={shopId} onChange={(e) => void onShopChange(e.target.value)} disabled={!!demo || recording} className="min-h-11 flex-1 rounded-lg border border-zinc-300 bg-white px-2">
          {shops.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} · {s.owner_name} ({LANG_LABEL[s.language]})
            </option>
          ))}
        </select>
      </div>

      {/* demo bar */}
      <div className="border-b border-zinc-300 bg-white/70 px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-semibold text-zinc-600">Demo mode (simulated clips, no mic):</span>
          {DEMO_SCRIPTS.map((d) => (
            <button key={d.id} onClick={() => void runDemo(d.id)} disabled={!!demo || busy || recording} className="min-h-11 rounded-full border border-emerald-700 px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">
              {demo === d.id ? "Playing…" : `▶ ${d.label}`}
            </button>
          ))}
          <button onClick={() => setShowTests((s) => !s)} className="min-h-11 rounded-full px-2 text-xs text-zinc-600 underline">
            {showTests ? "hide test clips" : "test clips"}
          </button>
        </div>
        {showTests && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {TEST_CLIPS.map((c) => (
              <button key={c.id} onClick={() => void runTest(c.id)} disabled={!!demo || busy || recording} className="min-h-11 rounded-full border border-zinc-400 px-3 text-xs hover:bg-zinc-100 disabled:opacity-50">
                {c.label}
              </button>
            ))}
            <label className="flex min-h-11 items-center gap-1 text-xs text-zinc-600">
              <input type="checkbox" checked={silenceOn} onChange={(e) => setSilenceOn(e.target.checked)} /> 8 s silence timer
            </label>
          </div>
        )}
      </div>

      {/* messages */}
      <div ref={scroller} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {order?.messages.map((m) => (
          <Bubble key={m.id} m={m} isLast={m.id === lastOut?.id} stage={order.stage} disabled={busy || !!demo} onButton={(b) => void send({ action: b.action, value: b.value })} />
        ))}
        {live && (
          <div className="ml-auto max-w-[85%] rounded-lg bg-[#dcf8c6] px-3 py-2 text-sm italic text-zinc-600">
            🎙 {live}…
          </div>
        )}
        {recording && !live && <div className="ml-auto max-w-[85%] rounded-lg bg-[#dcf8c6] px-3 py-2 text-sm italic text-zinc-500">🎙 listening…</div>}
        {busy && <div className="text-xs text-zinc-500">Bolo Order is thinking…</div>}
      </div>

      {err && <div className="bg-red-100 px-3 py-1.5 text-xs text-red-800">{err}</div>}

      {/* composer */}
      <div className="border-t border-zinc-300 bg-[#f0f0f0] px-3 py-2">
        <div className="flex items-center gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void sendText()}
            placeholder="Dictate with Wispr Flow, or type (e.g. 2 peti thums up chhota)"
            autoFocus
            autoComplete="off"
            spellCheck={false}
            className="min-h-11 min-w-0 flex-1 rounded-full border border-zinc-300 bg-white px-4 text-sm"
            disabled={!!demo}
          />
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              void startRecording();
            }}
            onPointerUp={stopRecording}
            onPointerLeave={() => hold.current && stopRecording()}
            onPointerCancel={stopRecording}
            onContextMenu={(e) => e.preventDefault()}
            disabled={busy || !!demo}
            aria-label="Hold to talk"
            className={`flex h-14 w-14 shrink-0 touch-none select-none items-center justify-center rounded-full text-2xl text-white shadow disabled:opacity-50 ${recording ? "animate-pulse bg-red-600" : "bg-[#128c7e]"}`}
          >
            🎤
          </button>
        </div>
        <div className="mt-1 text-center text-[11px] text-zinc-500">
          {recording ? "Release to send (max 2 min)" : hasSR.current || sarvam ? "Hold the mic and speak" : "Live transcription needs Chrome/Edge — otherwise type, or use the demo clips"}
        </div>
      </div>
    </div>
  );
}

function qtyLabel(c: Card) {
  const u = UNIT[c.unit];
  return `${Number.isInteger(c.qty) ? c.qty : c.qty.toFixed(2)}${u ? " " + u : ""}`;
}

function Bubble({ m, isLast, stage, disabled, onButton }: { m: Message; isLast: boolean; stage: Order["stage"]; disabled: boolean; onButton: (b: ChatButton) => void }) {
  const time = new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (m.direction === "in") {
    return (
      <div className="ml-auto max-w-[85%] rounded-lg rounded-tr-none bg-[#dcf8c6] px-3 py-2 text-sm shadow-sm">
        {m.type === "voice" && (
          <div className="mb-1">
            {m.audio_id ? <audio controls preload="none" src={`/api/audio/${m.audio_id}`} className="h-8 w-full" /> : <div className="text-xs font-medium text-emerald-800">▶ {m.simulated ? "simulated voice clip" : "voice note"}</div>}
          </div>
        )}
        <div className="whitespace-pre-wrap">{m.text}</div>
        <div className="mt-0.5 text-right text-[10px] text-zinc-500">{time}</div>
      </div>
    );
  }
  if (m.type === "cards" && m.cards) {
    return (
      <div className="max-w-[90%] rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm shadow-sm">
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">What I understood</div>
        <ul className="space-y-1">
          {m.cards.map((c) => (
            <li key={c.item_id} className="flex items-start gap-2 rounded border border-zinc-200 px-2 py-1">
              <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${DOT[c.color]}`} title={`confidence ${Math.round(c.confidence * 100)}%`} />
              <div className="min-w-0">
                <div className="font-medium">
                  {qtyLabel(c)} · {c.name}
                </div>
                <div className="text-[11px] text-zinc-500">
                  heard “{c.heard_text}” · {Math.round(c.confidence * 100)}%{c.state === "clerk_check" ? " · Clerk to check" : ""}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const showButtons = isLast && m.buttons && m.buttons.length > 0 && (stage === "clarifying" || stage === "readback" || m.kind === "tap");
  return (
    <div className="max-w-[88%]">
      <div className="rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm shadow-sm">
        <div className="whitespace-pre-wrap">{m.text}</div>
        <div className="mt-0.5 flex items-center justify-between gap-3 text-[10px] text-zinc-500">
          <button onClick={() => m.speak && void speak(m.speak, m.lang)} className="min-h-6 text-zinc-500 hover:text-zinc-800" aria-label="Play reply" title="Play reply">
            🔊
          </button>
          <span>{time}</span>
        </div>
      </div>
      {showButtons && (
        <div className="mt-1 flex flex-wrap gap-1.5">
          {m.buttons!.map((b) => (
            <button key={b.label + b.value} onClick={() => onButton(b)} disabled={disabled} className="min-h-11 rounded-full border border-[#128c7e] bg-white px-4 text-sm font-medium text-[#075e54] hover:bg-emerald-50 disabled:opacity-50">
              {b.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
