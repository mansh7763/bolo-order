# Bolo Order: Phase 1 Prototype Plan (submission day, 1 Dec 2026)

**Goal:** turn the R0 demo (`bolo-order/`) into a deployed, working prototype.
- Real speech goes through **Wispr Flow** and **Sarvam**.
- A shopkeeper can order from their phone, and a clerk works the Order Desk on a laptop.
- It is submittable today.

**Rule for the day:** every step leaves the app working. Each step is committed before the next one starts. If time runs out, we submit whatever is deployed.

## Calls made (not user-confirmed)
- **Channel:** a mobile web app (PWA) at `/shop` instead of WhatsApp. Meta Business API approval can't happen today. WhatsApp moves to Phase 2.
- **STT routing:** Hindi and Hinglish go to Wispr Flow first, with the catalogue nicknames sent as `dictionary_context`. Marathi and Tamil go to Sarvam Saarika, because Wispr doesn't document Indic support. Sarvam is also the fallback when Wispr errors or returns empty or wrong-script text.
- **Understanding:** the Sarvam LLM (`sarvam-m`) extracts items into the existing `Mention` interface. The deterministic R0 parser remains as a fallback and as the test oracle.
- **Voice replies:** Sarvam Bulbul TTS, falling back to the browser voice.
- **Storage:** keep the JSON store, behind `lib/db.ts`. A database is Phase 2.
- **Hosting:** Render or Railway as a long-running Node service, not serverless.

## Credentials needed from you
| Env var | For |
|---|---|
| `WISPR_API_KEY` | Wispr Flow REST `POST https://platform-api.wisprflow.ai/api/v1/dash/api` |
| `SARVAM_API_KEY` | Saarika STT, Bulbul TTS, sarvam-m chat |
| Render or Railway account (or GitHub repo access) | Deploy |

## Steps (in order, each roughly time-boxed)

### 1. Real voice in (about 1.5 h) — must have
- Browser: record from the mic, then convert to **16 kHz mono int16 WAV** client-side. Wispr needs this format and Sarvam accepts it.
- New `lib/stt/wispr.ts`: send base64 WAV with `language: ["hi"]` and the catalogue nicknames as `context.dictionary_context`.
- Fix `lib/stt/sarvam.ts` against the real API. It was written from memory and never run.
- `lib/stt/index.ts`: route by shop language, fall back between providers, and log provider, latency and text for every call.
- The Desk shows, for each order, which provider transcribed it, plus the raw transcript next to the audio.
- **Verify:** 5 real Hindi clips through Wispr and 5 through Sarvam, with results written down.

### 2. LLM extraction (about 1.5 h) — must have
- `lib/extract.ts`: call sarvam-m with the PRD §10.2 prompt and the catalogue. It returns the §10.3 JSON, which is validated and then mapped to `Mention[]`.
- If the output is invalid or times out, use the deterministic parser.
- **Verify:** `npm run test:pipeline` still passes, using the deterministic path. Add a small live test with about 10 noisy transcripts and compare LLM against rules.

### 3. Voice out (about 0.5 h) — must have
- Verify Bulbul TTS for hi, mr and ta against the real API. Cache audio per reply text.

### 4. Two real screens (about 1 h) — must have
- `/shop`: a phone-first PWA. The shopkeeper picks or logs in by phone number from the seeded shop list and gets the hold-to-talk chat.
- `/desk`: the clerk Order Desk, polling every 3 s (FR-DESK-10).
- A simple PIN login for the desk. OTP is Phase 2.

### 5. Cheap P1 features (about 1.5 h) — pick in this order, stop when time is short
1. Tally XML voucher export plus a bulk export of today's orders (FR-DESK-8)
2. Catalogue and shop CSV upload (FR-DESK-12/13)
3. Out of stock, with a voice notice to the shopkeeper (FR-DESK-9, FR-POST-3)
4. "Order cancel karo" with a second confirmation (FR-EDIT-5)
5. "Pichhla order dohrao" (FR-POST-4)
6. Duplicate-item merge announcement (FR-UND-7)

### 6. Deploy and submit (about 1 h) — must have
- Deploy to Render or Railway with env vars and a persistent disk for `data/`.
- Smoke-test on a real phone over HTTPS. The mic needs HTTPS.
- Submission pack:
  - a 2-minute demo video (Hindi order, a clarify step, clerk approve, Tally export)
  - the README with architecture and how Wispr and Sarvam are used
  - the accuracy table from the recorded clips
  - known limits

## Out of scope today (Phase 2)
WhatsApp Business API, OTP login, a real database, multiple distributors (multi-tenant), Marg and Busy export, a metrics dashboard, and native-speaker review of the Marathi and Tamil lines.

## Risks
- **Wispr may not handle Hindi or Hinglish well.** The router already sends Indic audio to Sarvam, so the demo doesn't depend on Wispr.
- **API shapes may differ from the docs.** Step 1 hits each API with a curl test before writing code.
- **Running out of time.** Steps 1–4 and 6 make a complete submission. Step 5 is optional.

---
## Submission rules (added 1 Dec; they override the plan above where they conflict)
Deadline **1 Dec, 11:59 pm, one submission only.** Send: (1) public GitHub repo, (2) YouTube demo video (3 min max), (3) pitch deck PDF with text, not images. A live link is optional (small bonus).

**Repo checklist** (graders run `docker compose up`; it must work with no keys)
- [x] `docker-compose.yml` exposing port 3000, app shows the main screen, verified with no `.env`
- [x] `.env.example` with placeholder values; app starts without `.env`
- [ ] Public GitHub repo with the code pushed (needs user's go-ahead)
- [ ] Own code about 300+ lines (R0 already has about 3,000)
- [ ] Features that need keys show a "key not set" message (check Chat/Desk UI)
- [ ] A fresh clone starts via `docker compose up` (the "ask a friend" test)

**Deck (PDF, key points as text):** problem and solution; who it's for and how many; dependencies (Wispr, Sarvam) and what happens if they get costly or stop (browser-speech and rule-based fallback, already built); launch plan.

**Revised priority:** voice via real keys, then repo + Docker, then video, then deck, then optional features and live link.
