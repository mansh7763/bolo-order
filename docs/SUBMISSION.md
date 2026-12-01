# Submission kit: demo video script and pitch deck text

Links: repo https://github.com/mansh7763/bolo-order · live (optional) https://bolo-order.vercel.app

## A. Demo video script (target 2:45, limit 3:00)

Record the **local/Docker** version for the main run (state is stable). Use Chrome. Mic on, `.env.local` with the Sarvam key.

| Time | Screen | Say |
|---|---|---|
| 0:00-0:20 | Title, then chat + Order Desk side by side | "India's distributors get orders as WhatsApp voice notes, and a clerk replays and types each one into Tally. Bolo Order turns a voice note into a confirmed order." |
| 0:20-1:05 | Shop chat, hold the mic, speak in Hindi: "do peti chhota Thums Up, paanch bada Parle aur ek namak" | "The shopkeeper just speaks. Sarvam transcribes it, and we match the items against the distributor's catalogue and the shop's own nicknames." |
| 1:05-1:35 | The app asks one clarifying question, answer it by voice; then "Parle teen karo" | "If something is ambiguous it asks one short question, in the shopkeeper's language, by voice. Changes are spoken edits." |
| 1:35-1:55 | Say "haan" to confirm | "Read-back, then confirm. Nothing reaches the clerk unconfirmed." |
| 1:55-2:20 | Dictate with the Wispr Flow app into the order box (hold the hotkey, speak, Enter) | "Wispr Flow dictation works as a second input: speak into any field, and the same pipeline takes it." |
| 2:20-2:45 | Order Desk: confirmed order, transcript, play audio, edit a line, Approve, download CSV invoice | "The clerk sees the transcript, the raw audio and confidence flags, fixes anything, approves, and exports the invoice." |
| 2:45-3:00 | Marathi demo button, then closing slide | "Hindi, Marathi and Tamil today. Distributor pays, shopkeepers use what they already do: talk." |

Pre-flight: clear the demo with **Reset demo**; test the mic once; keep the Wispr hotkey set and the cursor in the order box.

## B. Pitch deck text (PDF; keep key points as real text, 5 slides)

### Slide 1: Problem and solution
- **Who has the problem:** FMCG and pharma distributors, and the clerks who take orders from about 300 shops each (assumption, to validate in a pilot).
- **Problem:** shopkeepers order by WhatsApp voice note or phone call. A clerk replays each note, works out nicknames like "laal wala", and types it into Tally, Marg or Busy. Errors show up at delivery as returns and credit notes.
- **Solution, Bolo Order:** the shopkeeper speaks in Hindi, Marathi or Tamil. The system transcribes, matches items to the distributor's catalogue, asks one short voice question if unsure, reads the order back, and on confirmation hands the clerk a verified order and invoice file.
- **What is built (prototype):** voice chat for shops, Order Desk for clerks, clarify/read-back/voice-edit dialog, CSV invoice export, duplicate-audio detection. 60 automated dialog checks pass.

### Slide 2: Who it is for and how many
- **Buyer:** the distributor (pays a monthly fee). **Daily users:** shopkeepers (speak) and order-desk clerks (approve).
- **Rough counts (public sources, approximate):** about 1.3 crore kirana stores; about 12.4 lakh licensed chemists; over 4 lakh FMCG distributors (the trade federation's own claim); about 60,000 pharma stockists (older estimate).
- **Beachhead:** Hindi-belt FMCG and pharma distributors with 100+ shops.
- These are hypotheses; the pilot must confirm how many orders arrive by voice.

### Slide 3: What it depends on, and what if it fails
- **Sarvam (Saarika speech-to-text, Bulbul text-to-speech):** Indian languages and code-mixed speech. Verified working in the prototype (Hindi round trip in about 0.4 s).
- **Wispr Flow:** dictation input today (desktop app, speak into any field). The Wispr transcription API is wired in code, behind a key, for Hindi and Hinglish, and is the planned production route once we have API access. Wispr does not document Marathi or Tamil, so those go to Sarvam.
- **Order understanding:** deterministic matching code, not an LLM. No model cost per order and every decision is testable.
- **If a service gets costly or stops:** STT routes between providers with automatic fallback; if all fail, the browser's own speech recognition or typed input still works, and the clerk can always play the raw audio. The app starts and runs with no keys at all.
- **Cost watch:** speech is the only metered cost; audio per order is seconds long, so cost per order stays small against the clerk time saved. To be measured in the pilot.

### Slide 4: Launch plan
- **Weeks 1-4:** pilot with 3-5 distributors in one city (Indore first), 30-50 of their shops each; measure clerk minutes saved per order and mis-pick rate.
- **Channel:** distributors' salesmen onboard shops in person; shopkeepers get a link first, WhatsApp Business next.
- **Pricing hypothesis:** flat monthly fee below the cost of one clerk.
- **Grow:** more languages, Tally/Marg/Busy sync, repeat-last-order, nickname learning shared per distributor, then adjacent verticals (agri inputs, hardware).

### Slide 5: Next steps and ask
- Phase 2: WhatsApp Business API, real database and multi-distributor accounts, OTP login, Tally XML sync.
- Risks we are watching: accuracy on noisy shop audio, shopkeepers tolerating read-back, distributor willingness to pay, large players entering.
- Repo: github.com/mansh7763/bolo-order
