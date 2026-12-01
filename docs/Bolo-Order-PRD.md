# Bolo Order: Product Requirements Document

| | |
|---|---|
| **Product** | Bolo Order: voice-first ordering for India's distributors |
| **Version** | 1.0 (draft) |
| **Date** | 29 Nov 2026 |
| **Owner** | Himanshu |
| **Status** | Draft for build |
| **Context** | India Runs on Voice hackathon (Scaler × Wispr Flow), with a path to a startup |

---

## 1. Summary

Bolo Order turns shopkeepers' spoken restock orders into confirmed, billed orders for their distributor. Nobody has to type.

- **Problem.** Kirana and chemist owners order from distributors by WhatsApp voice note or phone call, in mixed languages and local nicknames. Clerks replay and retype every order into Tally, Marg or Busy. This is slow, error-prone and loses orders.
- **Solution.**
  - The shopkeeper speaks the order on WhatsApp.
  - Bolo Order transcribes it, matches each item to the distributor's catalogue and asks back by voice when unsure.
  - It reads the order back and waits for a spoken "haan".
  - The clerk approves it with one tap, and an invoice is exported to the billing software.
- **Users:** shopkeepers (who speak) and order-desk clerks (who approve).
- **Buyer:** the distributor owner.
- **Launch languages:** Hindi, Hinglish, Marathi and Tamil, including switching between them mid-sentence.
- **Releases:**
  - **R0, the hackathon prototype:** a web demo with a simulated WhatsApp chat and an Order Desk.
  - **R1, the pilot MVP:** real WhatsApp, 3 distributors, Tally export.
  - **R2, the paid product:** more languages, Marg and Busy sync, a salesman mode and collections.

---

## 2. Background and problem

Orders between Indian shops and distributors already happen by voice. The cost is in the manual typing that follows.

### 2.1 How ordering works today

1. The shopkeeper notices low stock, usually while serving customers.
2. They send a WhatsApp voice note to the distributor, or call the salesman: *"do peti chhota Thums Up, paanch bada Parle, ek laal packet"*.
3. A clerk at the distributor replays each note, sometimes several times, and works out what "bada wala" means for that shop.
4. The clerk types each item into Tally, Marg or Busy and creates the bill.
5. The goods are dispatched. Mistakes surface only at delivery, as returns, credit notes and disputes.

### 2.2 What goes wrong

| Failure | Example | Cost |
|---|---|---|
| Wrong item | "Thums Up" entered as 750 ml instead of 250 ml | Return trip, credit note, annoyed shop |
| Wrong quantity | "do" (2) heard as "dus" (10) | Overstock, dispute |
| Lost or late order | Note buried in a busy chat | Lost sale, empty shelf |
| Clerk dependence | Only one clerk knows each shop's nicknames | Breaks when the clerk is absent |
| No data | Orders exist only as audio | No reorder insights, no demand visibility |

### 2.3 Market size (approximate)

| Group | Rough count | Source |
|---|---|---|
| Kirana stores | about 1.3 crore | [Invest India](https://investindia.gov.in/team-india-blogs/modernization-kirana-stores-india) |
| Licensed chemists | about 12.4 lakh | [AIOCD via Outlook](https://www.outlookindia.com/healthcare-spotlight/pharma-market-grows-104-but-chemists-flag-weak-volume-growth) |
| FMCG distributors | over 4 lakh (the federation's own claim) | [AICPDF via Outlook Business](https://www.outlookbusiness.com/start-up/news/nearly-2-lakh-kirana-stores-close-as-battle-for-survival-against-quick-commerce-players-intensifies) |
| Pharma stockists | about 60,000 (older estimate) | [BioPharm International](https://www.biopharminternational.com/view/pharmaceutical-distribution-india) |

### 2.4 Competition

| Player | What they do | What they leave open |
|---|---|---|
| [Flipkart with Sarvam AI](https://www.mitsloanme.com/article/flipkart-brings-voice-led-wholesale-ordering-to-whatsapp-with-sarvam-ai/) | Voice ordering on WhatsApp for Flipkart's own wholesale business | Independent distributors and their own catalogues |
| WhatsApp bot builders (Zoko, AiSensy, DoubleTick) | Generic order bots and templates | Matching on shop nicknames, voice read-back, billing sync |
| [Edesy](https://edesy.in/blog/distributor-retailer-order-taking-ai-calls-2026) | Outbound AI calls to retailers to collect orders | Orders the shopkeeper starts, by voice note |
| [Unico Connect](https://www.speechtechmag.com/Articles/Editorial/Case-Studies/Unico-Connect-Builds-AI-Voice-to-Order-System-for-Ashokraj-Transport--Logistics-174957.aspx) | A custom voice-to-order build for one logistics firm | A product any distributor can switch on |
| Khatabook, OkCredit, Vyapar | Ledgers and billing apps | Taking in voice orders |

---

## 3. Goals, non-goals and success metrics

### 3.1 Goals

1. **G1:** A shopkeeper can place a complete order by voice, in their own language, with no typing.
2. **G2:** No order is billed without the shopkeeper's explicit confirmation.
3. **G3:** Clerk time per order drops from several minutes to under 1 minute.
4. **G4:** Matching accuracy improves with use, because every clerk correction is learned per shop.
5. **G5:** Approved orders flow into the distributor's billing software without retyping.

### 3.2 Non-goals for R0 and R1

- Payments, UPI collection or credit. These are R2 or later.
- Delivery routing or logistics.
- A standalone shopkeeper app. WhatsApp is the only channel.
- Inventory management at the distributor beyond an "out of stock" flag.
- Languages beyond Hindi, Hinglish, Marathi and Tamil.

### 3.3 Anti-goals: things that count as failure even if the product works

- Shopkeepers must not end up in long back-and-forth exchanges. An order needs no more than 3 clarifying questions in total.
- The system must never silently bill a guessed item.
- Clerks must not end up doing more work than before.

### 3.4 Success metrics

| Metric | Definition | R0 target (demo) | R1 target (pilot, 1 month, 3 distributors) |
|---|---|---|---|
| Adoption | % of a distributor's voice orders processed through Bolo Order | n/a | ≥ 70% |
| Item accuracy after read-back | % of line items not changed by the clerk | ≥ 90% on 30 test clips | ≥ 95% |
| First-pass match rate | % of items matched green with no question needed | ≥ 75% | ≥ 80% |
| Clarifications per order | Average number of questions asked back | ≤ 1.5 | ≤ 1.0 |
| Time to read-back | From end of voice note to read-back audio starting | ≤ 8 s | ≤ 6 s (p90) |
| Clerk time per order | From opening an order to approving it | n/a | < 1 min (median) |
| Wrong-item returns | Against the month before the pilot | n/a | −50% |
| Willingness to pay | Distributors agreeing to a paid plan after the pilot | n/a | ≥ 1 of 3 |

**North-star metric:** confirmed orders per week that were approved with no clerk edits.

---

## 4. Users and personas

### 4.1 Shopkeeper: "Ramesh Sharma", Sharma Kirana, Indore

- **Who:** aged 48, runs a 200 sq ft kirana shop with one helper. He reads Hindi comfortably but English slowly.
- **Language:** Hindi and Hinglish, with a Malwi accent.
- **Device:** an Android phone (₹8–12k range) on 4G that is sometimes patchy. He uses WhatsApp daily and sends voice notes much more often than text.
- **Ordering:** restocks 3–4 times a week from 2–3 distributors, 8–20 items per order.
- **Setting:** speaks orders while serving customers, with TV, traffic and other voices in the background.
- **Needs:** "Order sahi aaye, jaldi aaye. Mujhe type na karna pade." (The order should arrive correctly and quickly, without him having to type.)
- **Frustrations:** wrong pack sizes, quantities short on delivery, and not knowing whether the order was received.

### 4.2 Shopkeeper: "Lakshmi Murugan", Murugan Stores, Madurai

- **Who:** aged 35, runs a mid-sized store. She speaks Tamil and switches to English for brand names.
- **Example order:** *"Rendu case Thums Up small, anju Parle-G big pack, oru Tata salt"*.
- **Needs:** read-back in Tamil, and to place the order in under a minute.

### 4.3 Order-desk clerk: "Pooja", Sharma Distributors

- **Who:** aged 26, uses Tally daily on a desktop.
- **Workload:** processes 60–150 orders a day, mostly in the morning.
- **Needs:** a clean list of orders, the original audio one click away, quick fixes, and an export that imports into Tally without errors.
- **Frustrations:** replaying unclear notes and chasing shops for clarification.

### 4.4 Distributor owner (the buyer): "Anil Sharma"

- **Who:** an FMCG distributor serving roughly 300 shops in one city. He has 2 clerks and 4 salesmen.
- **Needs:** faster dispatch, fewer returns, and visibility into what each shop orders.
- **Buying criteria:** costs less than a clerk, causes no disruption, and works with Tally.

---

## 5. Scope by release

| Capability | R0 Hackathon prototype | R1 Pilot MVP | R2 Paid product |
|---|---|---|---|
| Channel | Simulated WhatsApp chat in the browser | Real WhatsApp Business API | WhatsApp + IVR phone line |
| Languages | Hindi, Hinglish, Marathi, Tamil | Same | + Bengali, Telugu, Kannada, Gujarati |
| Catalogue | 10 seeded products | CSV upload per distributor (up to 2,000 items) | Sync from Tally, Marg, Busy |
| Shops | 3 seeded shops | Imported from a CSV of phone numbers | Self-onboarding via a QR code |
| Voice read-back | Yes (browser audio) | Yes (WhatsApp voice note) | Yes |
| Clarifying questions | Yes | Yes | Yes |
| Voice edits | Yes | Yes | Yes |
| Order Desk | Single page | Multi-user with login | Roles, multiple branches |
| Invoice | CSV download in Tally import format | CSV + Tally XML import | Direct sync with Tally, Marg, Busy |
| Learning nicknames | Saved per shop | Per shop + per distributor | Shared model across distributors |
| Demo mode | 3 pre-recorded clips | Not shipped | Not shipped |
| Analytics | Console log | Dashboard of the §3.4 metrics | Distributor insights |
| Payments and collections | No | No | Voice payment reminders, UPI link |

**R0 is today's build. R1 starts after the finale on 13 Dec 2026.**

---

## 6. Shopkeeper voice flow: functional requirements

Requirement IDs use the format `FR-<area>-<n>`. **P0** must be in R0; **P1** is needed for R1; **P2** comes later.

### 6.1 Flow overview

```mermaid
flowchart LR
    A[Voice note on WhatsApp] --> B[Speech to text]
    B --> C[Match items to catalogue]
    C --> D{All items clear?}
    D -- no --> E[Ask back by voice]
    E -- shopkeeper answers --> C
    D -- yes --> F[Read order back in shop language]
    F --> G{Confirmed?}
    G -- edit --> H[Apply voice edit] --> F
    G -- yes --> I[Order Desk: clerk approves]
    I --> J[Invoice exported to Tally/Marg/Busy]
    J --> K[Shopkeeper notified]
```

### 6.2 Session start

| ID | Pri | Requirement |
|---|---|---|
| FR-START-1 | P0 | A session starts when a registered shop sends any message (voice or text) or, in R0, when the user picks a shop from the dropdown. |
| FR-START-2 | P0 | The system greets the shop in its default language, as text plus TTS audio. Hindi: *"Namaste {owner} ji, apna order boliye."* |
| FR-START-3 | P1 | Unregistered numbers get: *"Yeh number register nahi hai. Apne distributor se sampark karein."* No order is created. |
| FR-START-4 | P0 | If a shop has an open draft from the last 2 hours, the greeting is: *"Pichhla order adhoora hai: {n} items. Usme jodna hai ya naya order?"* |
| FR-START-5 | P1 | If the first message is itself an order voice note, skip the greeting and process it directly. |

### 6.3 Capturing the order

| ID | Pri | Requirement |
|---|---|---|
| FR-CAP-1 | P0 | R0: a hold-to-talk mic button records audio while held. Maximum length 120 s, with auto-stop at the limit. |
| FR-CAP-2 | P1 | R1: accept WhatsApp voice notes (OGG/Opus) up to 3 minutes. |
| FR-CAP-3 | P0 | Show a live or near-live transcript as a chat bubble under the audio. |
| FR-CAP-4 | P0 | Accept multiple voice notes in one session. Items accumulate into the same draft until it is confirmed. |
| FR-CAP-5 | P1 | Accept text orders too ("2 peti thums up chhota"), processed through the same pipeline. |
| FR-CAP-6 | P0 | Store the original audio with the order for clerk playback. |

### 6.4 Understanding the order

| ID | Pri | Requirement |
|---|---|---|
| FR-UND-1 | P0 | Send the transcript, the distributor's catalogue, the shop's learned nicknames and the shop's last 5 orders to the extraction step (see §10). |
| FR-UND-2 | P0 | Extraction returns structured line items: product, quantity, unit, confidence and the heard text. |
| FR-UND-3 | P0 | Units supported: `piece` (default), `packet`, `peti`/`case`, `dabba`/`box`, `kg`, `litre`. Each catalogue item defines its case and box sizes. |
| FR-UND-4 | P0 | Numbers in Hindi, Marathi, Tamil and English words or digits are supported, including "dedh" (1.5), "dhai" (2.5), "aadha" (0.5) and "sava/paune" (1.25/0.75) for weight units. |
| FR-UND-5 | P0 | Each item is shown in the chat as a card with a confidence colour: green ≥ 0.85, amber 0.60–0.84, red < 0.60. |
| FR-UND-6 | P0 | Filler and non-order speech ("ruko", "haan bhaiya ek minute") is ignored. |
| FR-UND-7 | P1 | The same product mentioned twice is merged and its quantities added, and the merge is announced in the read-back: *"Thums Up do baar bola, total 3 peti."* |

### 6.5 Clarifying

| ID | Pri | Requirement |
|---|---|---|
| FR-CLR-1 | P0 | For each amber, red or unclear item, ask **one question at a time**, with at most **2 options**: *"Thums Up 250 ml ya 750 ml?"* |
| FR-CLR-2 | P0 | Accept answers by option content ("250", "chhota wala"), position ("pehla", "doosra", "first") or yes/no when only one option is offered. |
| FR-CLR-3 | P0 | After 2 failed attempts on one item, mark it **"Clerk to check"** and move on. |
| FR-CLR-4 | P0 | At most 3 questions per order. Any further unclear items are marked "Clerk to check". |
| FR-CLR-5 | P1 | Show the options as WhatsApp quick-reply buttons as well, so the shopkeeper can tap instead of speaking. |

### 6.6 Read-back and confirmation

| ID | Pri | Requirement |
|---|---|---|
| FR-RB-1 | P0 | Read back the full order in the shop's language, using a voice note and a text bill: *"Aapka order: 2 peti Thums Up 250 ml, 5 Parle-G 800 g, 1 Tata Salt. Total ₹{sum}. Sahi hai?"* |
| FR-RB-2 | P0 | Product names are spoken as in the catalogue, not translated. |
| FR-RB-3 | P0 | For more than 8 items, read the first 8 and then say *"aur {n} items, total ₹{sum}"*, with the full list shown in text. |
| FR-RB-4 | P0 | Confirmation words: Hindi "haan", "haan ji", "theek hai", "sahi hai", "bhej do"; Marathi "ho", "barobar", "chalel"; Tamil "aamaa", "sari", "okay"; English "yes", "ok", "confirm". A tap on **Confirm** also counts. |
| FR-RB-5 | P0 | Rejection words ("nahi", "galat", "illai", "nako") lead to: *"Kya badalna hai?"* |
| FR-RB-6 | P0 | No order moves to Confirmed without an explicit confirmation word or tap. |

### 6.7 Voice edits

| ID | Pri | Requirement |
|---|---|---|
| FR-EDIT-1 | P0 | Change quantity: "Parle teen karo", "Thums Up 5 peti kar do". |
| FR-EDIT-2 | P0 | Remove an item: "namak hata do", "Maggi nahi chahiye". |
| FR-EDIT-3 | P0 | Add an item: "ek dabba Maggi aur", "aur do Lays". |
| FR-EDIT-4 | P0 | After an edit, read back **only the change** and then ask "Sahi hai?": *"Parle-G 800 g ab 3. Sahi hai?"* |
| FR-EDIT-5 | P1 | Cancel the whole order: "order cancel karo". This needs a second confirmation. |

### 6.8 After confirmation

| ID | Pri | Requirement |
|---|---|---|
| FR-POST-1 | P0 | Reply: *"Order mil gaya. Approve hote hi bataayenge."* |
| FR-POST-2 | P0 | When the clerk approves: *"Order approve ho gaya, {delivery_slot} delivery."* (default slot "kal subah") |
| FR-POST-3 | P1 | If the clerk changes anything, the shopkeeper gets a voice note saying exactly what changed and why: *"Fortune Oil stock mein nahi hai, hata diya."* |
| FR-POST-4 | P1 | "Pichhla order dohrao" re-creates the previous order as a new draft, which is then read back. |

---

## 7. Conversation design

### 7.1 Conversation states

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Listening: voice note / mic
    Listening --> Understanding: audio received
    Understanding --> Clarifying: amber/red/unclear items
    Understanding --> ReadBack: all green
    Clarifying --> Understanding: answer received
    Clarifying --> ReadBack: max questions reached
    ReadBack --> Editing: edit command
    Editing --> ReadBack: change applied
    ReadBack --> Confirmed: yes / tap
    ReadBack --> Draft: 8s silence x2
    Confirmed --> Approved: clerk approves
    Approved --> [*]
    Draft --> Listening: shopkeeper returns
```

### 7.2 Reply lines

All replies are sent as text and also as TTS audio. Variables appear in `{}`.

| Key | Hindi / Hinglish | Marathi | Tamil |
|---|---|---|---|
| greet | Namaste {name} ji, apna order boliye. | Namaskar {name}, tumcha order sanga. | Vanakkam {name}, ungal order sollunga. |
| clarify_two | {product} {opt1} ya {opt2}? | {product} {opt1} ki {opt2}? | {product} {opt1}-aa {opt2}-aa? |
| readback | Aapka order: {items}. Total ₹{sum}. Sahi hai? | Tumcha order: {items}. Ekun ₹{sum}. Barobar aahe ka? | Ungal order: {items}. Mottham ₹{sum}. Sariya? |
| ask_change | Kya badalna hai? | Kay badlaycha? | Enna maathanum? |
| more | Aur kuch? | Ajun kahi? | Vera edhavadhu? |
| not_clear | Awaaz saaf nahi aayi, ek baar phir boliye. | Awaaz spashta nahi aala, punha sanga. | Sariyaa ketkalai, innoru murai sollunga. |
| not_found | Yeh item nahi mila: "{heard}". Kuch aur? | Ha item sapadla nahi: "{heard}". Ajun kahi? | Indha item illai: "{heard}". Vera edhavadhu? |
| qty_check | {qty} {unit}? Ya {alt} {unit}? | {qty} {unit}? Ki {alt} {unit}? | {qty} {unit}-aa? Illa {alt} {unit}-aa? |
| received | Order mil gaya. Approve hote hi bataayenge. | Order milala. Approve jhala ki kalavu. | Order kidaichadhu. Approve aanadhum solrom. |
| approved | Order approve ho gaya, {slot} delivery. | Order approve jhala, {slot} delivery. | Order approve aachu, {slot} delivery. |

> Note: native speakers must review the Marathi and Tamil lines before the R1 pilot. The R0 versions are working drafts.

### 7.3 Language rules

- Reply in the **shop's default language**. If the shopkeeper speaks a different language for 2 messages in a row, switch to it.
- Never translate brand or product names.
- Speak numbers in the reply language, but show digits in the text bill.
- Keep each spoken reply under 15 seconds, except the read-back.

### 7.4 Voice and tone

- Respectful forms: "ji", "aap" (Hindi); "tumhi" (Marathi); "neenga" (Tamil).
- Short, transactional sentences, like a good salesman: never chatty, never robotic.
- TTS voice: a natural Indian voice, female by default, configurable per distributor.

---

## 8. Order Desk (clerk) requirements

### 8.1 Screens

**Order list (home)**
```
┌────────────────────────────────────────────────────────────────────┐
│ Sharma Distributors · Order Desk        [Today ▾] [Search shop…]   │
├──────────┬───────────────────┬───────┬──────────┬──────────────────┤
│ Time     │ Shop              │ Items │ Total ₹  │ Status           │
├──────────┼───────────────────┼───────┼──────────┼──────────────────┤
│ 09:12    │ Sharma Kirana     │ 6     │ 4,320    │ ● Confirmed      │
│ 09:08    │ Patil General     │ 4     │ 2,150    │ ● Clerk to check │
│ 09:01    │ Murugan Stores    │ 9     │ 7,840    │ ○ Awaiting conf. │
└──────────┴───────────────────┴───────┴──────────┴──────────────────┘
```

**Order detail**
```
┌──────────────────────────────────────────────────────────────────┐
│ Sharma Kirana · 09:12 · Hindi            [▶ Play audio 0:18]     │
│ Transcript: "do peti chhota Thums Up, paanch bada Parle aur …"   │
├──────────────────────────────┬──────┬──────┬────────┬────────────┤
│ Item                         │ Qty  │ Unit │ Rate   │ Heard as   │
├──────────────────────────────┼──────┼──────┼────────┼────────────┤
│ Thums Up 250 ml        [▾]   │ 2    │ peti │ 480    │ chhota TU  │
│ Parle-G 800 g          [▾]   │ 5    │ pc   │ 90     │ bada Parle │
│ ⚠ Clerk to check       [▾]   │ 1    │ pc   │ –      │ laal wala  │
├──────────────────────────────┴──────┴──────┴────────┴────────────┤
│ Total ₹ 1,410        [Mark out of stock] [Approve ✓] [Reject]    │
└──────────────────────────────────────────────────────────────────┘
```

### 8.2 Requirements

| ID | Pri | Requirement |
|---|---|---|
| FR-DESK-1 | P0 | List orders newest first with time, shop, item count, total and status. |
| FR-DESK-2 | P0 | Statuses: Listening, Needs answer, Awaiting confirmation, Confirmed, Clerk to check, Approved, Rejected, Draft. |
| FR-DESK-3 | P0 | Order detail shows the audio player, full transcript, line items with confidence colour, and the "heard as" text. |
| FR-DESK-4 | P0 | The clerk can change an item through a searchable dropdown of the catalogue, and edit quantity and unit. |
| FR-DESK-5 | P0 | **Learning:** when a clerk changes the product on a line, save `heard_text → product_id` as a nickname for that shop, with source = `clerk`. |
| FR-DESK-6 | P0 | Approve sets the status to Approved, sends the shopkeeper notification and makes the invoice available. |
| FR-DESK-7 | P0 | Invoice export as CSV in Tally import format: `voucher_date, party_name, item_name, quantity, unit, rate, amount, voucher_no`. |
| FR-DESK-8 | P1 | Tally XML voucher export, and a bulk export of all of today's approved orders. |
| FR-DESK-9 | P1 | Mark a line out of stock. The shopkeeper is notified (FR-POST-3). |
| FR-DESK-10 | P1 | Orders in "Confirmed" or "Clerk to check" auto-refresh within 3 seconds of arriving (websocket or polling). |
| FR-DESK-11 | P1 | Login (phone OTP). Multiple clerks per distributor. An audit log of who changed what. |
| FR-DESK-12 | P1 | Catalogue upload via CSV: `sku, name, pack_size, unit, case_size, box_size, rate, nicknames (pipe-separated)`. |
| FR-DESK-13 | P1 | Shop upload via CSV: `shop_name, owner_name, phone, language, tally_party_name`. |
| FR-DESK-14 | P2 | A metrics page showing the §3.4 metrics for this distributor. |

---

## 9. Error handling and edge cases

| # | Situation | Detection | Product behaviour |
|---|---|---|---|
| E1 | Background noise or unclear audio | STT returns an empty transcript, or average confidence < 0.4, or the clip is < 1 s | Say `not_clear`. After 2 failures, show tap buttons for the shop's 5 most-ordered items plus "Call me back". |
| E2 | Heavy accent | Items come back amber or red | Clarifying questions (FR-CLR). Never guess silently. |
| E3 | Mixed languages in one sentence | STT auto-detects the language; the transcript is mixed script | Extraction handles mixed text. Reply in the shop's language (§7.3). |
| E4 | Unknown product | No catalogue match ≥ 0.4 | Say `not_found`. Mark the line "Clerk to check" with the heard text. |
| E5 | Ambiguous variant (size or flavour) | ≥ 2 candidates within 0.1 confidence of each other | A two-option question (FR-CLR-1). |
| E6 | Implausible quantity | qty > 50 cases, or more than 5× this shop's median for the item | Say `qty_check` with the likely alternative (for example "dus" vs "do"). |
| E7 | Number confusion | "do/dus", "teen/tees", "char/chalis" | Treat as E6. In the read-back, also say the digit clearly. |
| E8 | Shopkeeper goes silent | No reply for 8 s after a question (R0), or 10 min (R1, WhatsApp) | Repeat once, then save as Draft. Resume on the next message (FR-START-4). |
| E9 | Order split across several notes | A new note arrives before confirmation | Append to the same draft and read back the full merged order. |
| E10 | Out-of-stock item | Clerk marks it | Notify the shopkeeper, remove it from the invoice and suggest an alternative if one is configured (P2). |
| E11 | Someone else speaking (customer, TV) | Items that don't fit the order, or low confidence | Ignore filler (FR-UND-6). Anything uncertain is confirmed in the read-back. |
| E12 | STT or LLM API failure or timeout | Timeout > 10 s, or a 5xx response | Retry once. If it fails again, reply *"Thodi der mein dobara bhejiye"*, queue the audio and alert the Order Desk with the raw audio so the clerk can process it manually. |
| E13 | Duplicate voice note | Same audio hash within 10 min | Ignore and say *"Yeh order pehle se mil gaya hai."* |
| E14 | Price changed since the last order | Catalogue rate differs | Use the current rate. The read-back total reflects it. |
| E15 | Very long order (> 25 items) | Item count | Process normally. The read-back follows FR-RB-3. |

---

## 10. AI pipeline

### 10.1 Steps

1. **Pre-process audio:** convert to 16 kHz mono WAV and trim leading and trailing silence. Reject clips under 1 s.
2. **Speech-to-text:** use an Indian-language STT with code-mixing support and automatic language detection (primary: Sarvam Saarika; fallback: Bhashini or Whisper large-v3).
   - Output: transcript, detected language, word-level confidence.
3. **Normalise:** convert number words to digits, map unit synonyms to the canonical unit, and lowercase everything.
   - Keep the original transcript for display.
4. **Retrieve candidates:** for each phrase, fuzzy-match against product names and nicknames, returning the top 3 per mention.
   - Score = 0.5 × string similarity (Jaro-Winkler on transliterated Latin text) + 0.3 × shop history (the item was ordered before) + 0.2 × nickname source weight (`clerk` > `seed` > `global`).
5. **LLM extraction:** pass the transcript, candidates, catalogue subset and shop history, and get structured JSON back (§10.3).
6. **Confidence:** final confidence = min(LLM confidence, retrieval score of the chosen product). Bucket into green, amber or red (FR-UND-5).
7. **Dialogue manager:** decide whether to clarify, read back or quantity-check, following the rules in §6 and §9.
8. **TTS:** generate the reply audio in the shop's language (primary: Sarvam Bulbul; fallback: Google Cloud TTS Indian voices).

### 10.2 Extraction prompt (system)

```
You turn spoken restock orders from Indian shopkeepers into structured line items.
The speech may mix Hindi, Marathi, Tamil and English, and may use local nicknames.

Rules:
- Only choose products from CANDIDATES or CATALOGUE. Never invent products.
- Units: piece, packet, peti/case, dabba/box, kg, litre. "peti" = case, "dabba" = box.
- Quantities may be words in any language ("do"=2, "paanch"=5, "rendu"=2, "dedh"=1.5).
- If a mention could be two products (e.g. pack sizes), put it in "unclear" with up to 2 candidates.
- Ignore speech that is not part of the order.
- Edits: if the text changes an existing draft ("teen karo", "hata do", "aur ek"), return them in "edits".
- confidence: 0 to 1, how sure you are of BOTH product and quantity.
Return only JSON matching the schema.
```

User message: `TRANSCRIPT`, `DRAFT_ITEMS` (if any), `CANDIDATES` (per mention), `SHOP_HISTORY` (the last 5 orders), `CATALOGUE` (a subset of up to 200 items, chosen by retrieval).

### 10.3 Output schema

```json
{
  "items": [
    {"product_id": "TU250", "qty": 2, "unit": "case", "confidence": 0.93,
     "heard_text": "do peti chhota thums up"}
  ],
  "unclear": [
    {"heard_text": "laal wala", "candidates": ["REDLABEL250", "LAYS_RED"], "qty": 1, "unit": "packet"}
  ],
  "edits": [
    {"action": "set_qty|remove|add", "product_id": "PARLE800", "qty": 3, "unit": "piece"}
  ],
  "intent": "order|confirm|reject|cancel|repeat_last|other"
}
```

Validation: product_ids must exist in the catalogue and qty must be > 0. If parsing fails, retry once with the error message, then fall back to E12.

### 10.4 Intent detection for confirmations

Short replies such as "haan", "nahi" or "pehla" are classified by a rule-based keyword match first (§6.6 word lists). The LLM is called only when no keyword matches. This keeps confirmations under 1 s.

### 10.5 Model choice

- An LLM with strong JSON output and Indian-language understanding.
- R0: any hosted frontier model.
- R1: pick a model by cost per order (target in §14). Cache the system prompt and catalogue.

---

## 11. System architecture

```mermaid
flowchart TB
    subgraph Shopkeeper
      WA[WhatsApp / R0 web chat]
    end
    subgraph Backend[Bolo Order backend]
      GW[Webhook / API gateway]
      ORCH[Order orchestrator<br/>dialogue manager]
      AUD[Audio service<br/>convert, trim, hash]
      MATCH[Catalogue matcher<br/>fuzzy + history]
      EXT[LLM extraction]
      TTSS[TTS service]
      DB[(Postgres)]
      OBJ[(Object storage<br/>audio files)]
      Q[Job queue]
    end
    subgraph External
      STT[Speech-to-text API]
      LLM[LLM API]
      TTS[TTS API]
      WAAPI[WhatsApp Business API]
    end
    subgraph Distributor
      DESK[Order Desk web app]
      TALLY[Tally / Marg / Busy]
    end

    WA -->|voice note| WAAPI --> GW
    GW --> Q --> ORCH
    ORCH --> AUD --> OBJ
    AUD --> STT
    ORCH --> MATCH --> DB
    ORCH --> EXT --> LLM
    ORCH --> TTSS --> TTS
    ORCH -->|reply text + audio| WAAPI --> WA
    ORCH --> DB
    DESK <-->|REST + websocket| GW
    DESK -->|CSV / XML export| TALLY
```

**R0 simplification:** a single Next.js (React) app. API routes call the STT, LLM and TTS APIs directly. Data lives in SQLite or Supabase. No queue, and no WhatsApp: the chat is simulated in the left panel.

**Recommended stack**

| Layer | R0 | R1 |
|---|---|---|
| Frontend | Next.js + Tailwind, two-panel layout | Next.js Order Desk (separate from WhatsApp) |
| Backend | Next.js API routes | Node (Fastify) or Python (FastAPI) + worker |
| Database | SQLite / Supabase | Postgres (Supabase or managed) |
| Audio storage | Local / Supabase storage | S3-compatible storage, 90-day retention |
| Queue | None | Redis + BullMQ or Celery |
| STT | Sarvam Saarika | Sarvam Saarika + fallback |
| TTS | Sarvam Bulbul or browser TTS | Sarvam Bulbul |
| Messaging | Simulated | WhatsApp Business Cloud API via a BSP |
| Hosting | Vercel | Vercel (desk) + a container host for the worker, in an Indian region |

---

## 12. Data model

| Table | Key fields |
|---|---|
| `distributor` | id, name, city, default_language, tally_company_name, created_at |
| `user` | id, distributor_id, name, phone, role (`clerk`/`owner`/`admin`) |
| `shop` | id, distributor_id, name, owner_name, phone (unique per distributor), language, tally_party_name, active |
| `product` | id, distributor_id, sku, name, pack_size, base_unit, case_size, box_size, rate, active, in_stock |
| `nickname` | id, distributor_id, shop_id (nullable = applies to the whole distributor), product_id, phrase, source (`seed`/`clerk`/`global`), weight, created_by, created_at |
| `order` | id, distributor_id, shop_id, status, language, total_amount, confirmed_at, approved_at, approved_by, voucher_no, created_at |
| `order_item` | id, order_id, product_id (nullable if unclear), qty, unit, rate, amount, confidence, heard_text, state (`ok`/`clerk_check`/`out_of_stock`), edited_by_clerk |
| `message` | id, order_id, direction (`in`/`out`), type (`voice`/`text`/`button`), audio_url, transcript, stt_language, stt_confidence, created_at |
| `clarification` | id, order_id, order_item_id, question, options (json), answer, attempts |
| `event` | id, order_id, type, payload (json), created_at, for analytics and audit |

Indexes: `shop(phone)`, `nickname(distributor_id, phrase)`, `order(distributor_id, status, created_at)`.

---

## 13. Integrations and APIs

### 13.1 External

| Integration | Purpose | Notes |
|---|---|---|
| WhatsApp Business Cloud API (via a BSP) | Receive voice notes and text, send text, audio and quick-reply buttons | R1. Needs a verified business number and approved message templates for proactive messages (approval notifications outside the 24-hour window). |
| Sarvam Saarika (STT) | Indian-language speech-to-text, code-mixed, automatic language detection | Fallback: Bhashini ASR or Whisper. |
| Sarvam Bulbul (TTS) | Indian-language speech | Fallback: Google Cloud TTS `hi-IN`, `mr-IN`, `ta-IN`. |
| LLM API | Extraction | JSON mode or structured output. |
| Tally | Invoice import | R0/R1: CSV and XML voucher files. R2: Tally ODBC/XML server sync. |

### 13.2 Internal API (R0 and R1)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/voice` | Upload audio (multipart) with `shop_id` and optional `order_id` → `{order_id, transcript, items, unclear, next_prompt, reply_audio_url}` |
| POST | `/api/reply` | Text or button reply to a question or read-back → the updated order and next prompt |
| GET | `/api/orders?status=&date=` | Order Desk list |
| GET | `/api/orders/:id` | Order detail with messages and items |
| PATCH | `/api/orders/:id/items/:itemId` | Clerk edit (product, qty, unit). Creates a nickname when the product changes. |
| POST | `/api/orders/:id/approve` | Approve and notify the shop |
| GET | `/api/orders/:id/invoice.csv` | Tally CSV |
| POST | `/api/catalogue/import` | Catalogue CSV upload (R1) |
| POST | `/api/shops/import` | Shop CSV upload (R1) |
| POST | `/webhooks/whatsapp` | WhatsApp inbound webhook (R1) |

---

## 14. Non-functional requirements

| Area | Requirement |
|---|---|
| Latency | From end of voice note to the first reply (question or read-back): p50 ≤ 4 s, p90 ≤ 6 s for notes under 30 s. Keyword confirmations: ≤ 1 s. |
| Order Desk freshness | New or updated orders appear within 3 s. |
| Availability | R1 pilot: 99% during 7 am–9 pm IST. Fail-safe: if the AI is down, the raw audio still reaches the clerk (E12). |
| Accuracy | See §3.4. Measure weekly on a held-out set of 100 real clips per language. |
| Cost per order | ≤ ₹2 all-in (STT + LLM + TTS + WhatsApp) at R1. Track per order. |
| Privacy | Comply with India's DPDP Act. Get shop consent at onboarding (a WhatsApp opt-in message). Keep audio 90 days, then delete it; keep transcripts with orders. Store data in an Indian region. Never use one distributor's data to train another distributor's matching without consent. |
| Security | Phone OTP login, role-based access, HTTPS everywhere, signed URLs for audio, audit log of clerk edits. |
| Devices | Order Desk: Chrome on a laptop (1366×768 and up). R0 chat panel: works on a phone browser at 360 px width. |
| Accessibility | Every spoken reply also appears as text. Buttons are at least 44 px. No step depends on reading English. |
| Scalability (R1) | 3 distributors × 300 shops × 4 orders a week ≈ 3,600 orders a week. Design for 10× that. |

---

## 15. Analytics, testing and acceptance criteria

### 15.1 Events to log

`session_started`, `voice_received` (duration, language), `stt_completed` (latency, confidence), `items_extracted` (count by colour), `clarification_asked`, `clarification_answered` (attempts), `readback_sent`, `order_confirmed` (time from first message), `order_edited_by_voice`, `clerk_item_changed` (from→to), `order_approved` (clerk time), `invoice_exported`, `error` (type).

### 15.2 Test data

- **R0:** 30 recorded clips (10 per language) covering clean audio, shop noise, number confusion (do/dus), an ambiguous pack size, an unknown item, a voice edit and a mid-order stop.
- **R1:** 100 real voice notes per language collected from pilot distributors (with consent), labelled by the clerk.

### 15.3 R0 acceptance criteria (demo-ready)

- [ ] Selecting each of the 3 shops greets in the correct language, as text and audio.
- [ ] The Hindi demo clip "do peti chhota Thums Up, paanch bada Parle aur ek namak" produces 3 correct items, with ≥ 2 of them green.
- [ ] An ambiguous "Thums Up" with no size triggers exactly one two-option question, and the spoken answer "chhota wala" resolves it.
- [ ] The read-back speaks all items and the correct total, and the text bill matches.
- [ ] "Parle teen karo" changes the quantity and reads back only the change.
- [ ] "haan" confirms. Nothing is confirmed without it.
- [ ] A clip of noise only triggers `not_clear`. A second failure shows the tap buttons.
- [ ] "20 peti Thums Up" from a shop whose median is 2 triggers `qty_check`.
- [ ] An unknown item ("Pepsi") triggers `not_found` and is marked "Clerk to check".
- [ ] The Order Desk shows the order with audio, transcript and items. Changing an item saves a nickname. Approve sends the approval message and the CSV downloads with correct totals.
- [ ] After the clerk maps "laal wala" to Red Label for Sharma Kirana, the next order with "laal wala" from that shop matches green.
- [ ] Demo mode plays all 3 clips end to end without a microphone.

### 15.4 R1 acceptance criteria (pilot exit)

- [ ] The §3.4 R1 targets are met, or there is a written reason why not.
- [ ] Zero orders were billed without confirmation.
- [ ] The CSV and XML imports into Tally succeed for 100% of approved orders on the pilot distributors' Tally setups.

---

## 16. Risks, assumptions and open questions

### 16.1 Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| STT accuracy on noisy, accented, code-mixed shop audio is too low | Medium | High | Read-back plus clerk approval, per-shop nickname learning, tap fallback after 2 failures, an STT fallback provider |
| Shopkeepers find the read-back slow or annoying | Medium | High | Read back only changes on edits, cap questions at 3, aim for latency ≤ 6 s, and let regular shops opt into "auto-confirm if all green" (P2) |
| Distributors won't pay | Medium | High | A pilot with clear ROI metrics (clerk time, returns). Price below the cost of one clerk. |
| A large player (Flipkart, Sarvam, a BSP) offers this to independent distributors | Medium | Medium | Move fast on billing integrations and distributor-specific catalogues |
| WhatsApp API cost, template approvals or policy changes | Low | Medium | Keep cost per order in budget (§14). Keep a web-link and IVR fallback. |
| Tally integration varies by version and setup | Medium | Medium | Start with a CSV/XML import the clerk runs. Build direct sync later. |
| Data privacy concerns from shops | Low | Medium | DPDP consent, audio retention limits, Indian-region storage |

### 16.2 Assumptions (to validate in the pilot)

- Distributors receive a large share of orders as WhatsApp voice notes. This is an assumption and needs counting at the pilot distributors.
- A typical distributor serves about 300 shops. This is an assumption.
- Shopkeepers will accept a voice reply from an automated system if it sounds natural and is accurate.
- Clerks will approve orders on a laptop in real time during the morning rush.

### 16.3 Open questions

1. How many voice orders does a typical distributor get per day, and what share arrives by voice note versus calls to salesmen?
2. What price would a distributor pay per month, and should it be a flat fee or per order?
3. Should salesmen be able to place orders by voice on behalf of shops in R1 or R2?
4. Which Tally versions and import formats do the pilot distributors use?
5. Is "auto-confirm when all items are green" acceptable to distributors, or must every order be read back?
6. Who owns the nickname data, the distributor or Bolo Order, and can it be shared across distributors?

---

## 17. Milestones

| Date | Milestone | Exit criteria |
|---|---|---|
| 29 Nov 2026 | **R0 build submitted** (Round 2) | §15.3 criteria pass, and the demo video is recorded |
| 2 Dec 2026 | Finalist shortlist announced | n/a |
| 3–12 Dec 2026 | R0 polish | Real voice clips from 2–3 shopkeepers and 1 distributor. Marathi and Tamil lines reviewed by native speakers. |
| 13 Dec 2026 | **Finale demo** | A live demo of the voice flow and Order Desk, plus a pitch with pilot interest |
| Dec 2026 – Jan 2027 | R1 build | WhatsApp API live, CSV catalogue and shop import, Tally XML export, login |
| Jan – Feb 2027 | **R1 pilot**: 3 distributors, 1 city, 4 weeks | §3.4 R1 targets. At least 1 distributor agrees to pay. |
| Mar 2027+ | R2 | Paid plans, more languages, Marg and Busy, salesman mode |

---

## 18. Appendix: R0 seed data

### Products

| SKU | Name | Unit | Case | Box | Rate ₹ (per piece) | Nicknames |
|---|---|---|---|---|---|---|
| TU250 | Thums Up 250 ml | piece | 24 | – | 20 | chhota thums up, 250 wala, small thums up |
| TU750 | Thums Up 750 ml | piece | 12 | – | 40 | bada thums up, big thums up |
| PARLE100 | Parle-G 100 g | piece | 48 | 12 | 10 | chhota parle, small parle |
| PARLE800 | Parle-G 800 g | piece | 12 | – | 90 | bada parle, family pack, big parle |
| SALT1 | Tata Salt 1 kg | piece | 25 | – | 28 | namak, tata namak, uppu, meeth |
| MAGGI70 | Maggi 70 g | piece | 96 | 12 | 14 | maggi |
| ATTA5 | Aashirvaad Atta 5 kg | piece | 4 | – | 260 | atta, aata |
| OIL1 | Fortune Oil 1 L | piece | 12 | – | 150 | tel, ennai, fortune |
| REDLABEL250 | Red Label Tea 250 g | piece | 24 | – | 130 | laal packet, laal wala chai, red label |
| LAYS_BLUE | Lay's Magic Masala | piece | 50 | – | 20 | neela lays, blue lays |

> Rates are placeholders for the demo, not real prices.

### Shops

| Shop | Owner | Language | Usual items (for history) |
|---|---|---|---|
| Sharma Kirana | Ramesh Sharma | Hindi | TU250 (2 cases), PARLE800 (5), SALT1 (1) |
| Patil General Store | Sunil Patil | Marathi | ATTA5 (2), OIL1 (6), MAGGI70 (2 boxes) |
| Murugan Stores | Lakshmi Murugan | Tamil | TU250 (2 cases), PARLE100 (4 boxes), SALT1 (2) |

### Demo clips (record these)

1. **Hindi (Sharma Kirana):** "Do peti chhota Thums Up, paanch bada Parle aur ek namak. Haan aur ek laal packet bhi." This includes "laal packet", which should match Red Label tea.
2. **Marathi (Patil):** "Don atta, saha Fortune tel, ani don dabba Maggi." Then the edit: "tel char kara".
3. **Tamil (Murugan):** "Rendu case Thums Up, naalu box Parle-G, rendu uppu." "Thums Up" without a size should trigger the two-option question.
