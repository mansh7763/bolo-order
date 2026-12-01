# Bolo Order (Phase 1 prototype)

Voice-first ordering for distributors, built from `../docs/Bolo-Order-PRD.md`.
A simulated WhatsApp chat (left) and the Order Desk (right) on one page.

## Run with Docker (one command)

```bash
docker compose up --build
# open http://localhost:3000
```

No keys or `.env` file are needed: the app starts and shows its main screen. To enable real speech services, copy `.env.example` to `.env` and set `SARVAM_API_KEY` (and optionally `WISPR_API_KEY`); without them a "key not set" fallback uses the browser's own speech.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
# or: npm run build && npm start
npm run test:pipeline   # 45 transcript-level checks from PRD §15.3
```

Works with **no API keys**. Use Chrome or Edge.

- **Live mic:** hold the mic button. The browser's speech recognition (hi-IN / mr-IN / ta-IN) produces the transcript, and the audio is stored for the clerk.
- **Demo mode:** three buttons (Hindi, Marathi, Tamil) play the PRD §18 scripts end to end with no microphone. These are *simulated clips* (scripted transcripts through the real pipeline), not recorded audio.
- **Test clips:** noise only, Thums Up with no size, 20 peti, unknown item (Pepsi), and "laal wala" (learning).
- **Type box:** types a transcript. Useful when the mic or speech recognition is unavailable.
- Spoken replies use the browser voice. If no Marathi or Tamil voice is installed, a Hindi voice is used, and the text is always shown.

## Optional upgrades (env flags)

| Env var | Effect |
|---|---|
| `SARVAM_API_KEY` | Uploaded audio goes to Sarvam Saarika for STT, and replies use Sarvam Bulbul TTS. Falls back to the browser if a call fails. |

## How it works

`lib/text.ts` (transliteration of Devanagari/Tamil, number words, phonetic keys) → `lib/match.ts` (mentions → catalogue match, strict fuzzy) → `lib/dialog.ts` (state machine: clarify, read back, voice edits, confirm, clerk actions) → API routes in `app/api` → `components/Chat.tsx` and `components/Desk.tsx`.

The PRD describes an LLM extraction step. In R0 that step is **deterministic code** (no LLM call). That is deliberate: it needs no keys, is fast, and is testable. An LLM can be added behind the same `Mention`/`Candidate` interfaces for noisy real-world speech.

Data lives in `data/db.json` (gitignored); **Reset demo** in the header restores the seed.

## Not built (P1/P2 in the PRD)

WhatsApp, login, CSV catalogue/shop import, Tally XML, cancel-whole-order, repeat-last-order, duplicate-item merge announcement, metrics page.
(Duplicate audio detection E13, the silence timer E8, the resume prompt FR-START-4, out-of-stock marking and language switching are included.)

## Known limits

- Marathi and Tamil reply lines are working drafts and need native-speaker review.
- Accuracy on real noisy speech is untested: no recorded clips exist yet. The R0 target (≥ 90% on 30 clips) must be measured once clips are recorded.
- Rates are demo placeholders.
