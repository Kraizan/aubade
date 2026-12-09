# Private Long-Distance Couple App — Master Product & Requirements Specification

> **Working Concept:** A stealth-first, end-to-end encrypted, two-person-only sanctuary app for long-distance teenage and young-adult couples who need genuine privacy from family/others—combining a believable app disguise, intimate communication, original-quality private memories, personalized relationship care, and an opt-in 100% on-device AI companion.

---

## 1. Vision & Target Audience

### Who It's For
- **Long-distance couples (teens & young adults)** living with parents, roommates, or family who may look through their phones or notice relationship apps/notifications.
- Couples who want **one private home** for everything—without ads, without leaking photos to the phone's gallery, and without their personal conversations ever being readable by servers or cloud AI.

### Market Positioning (Why This Doesn't Exist Yet)
The current market is split into three disconnected categories:
1. **Mainstream Couple Apps** (*Between, Cozy Couples, SumOne, Paired, Cupie*): Warm and fun, but zero stealth (obvious icons/notifications), mostly not E2EE, and often ad-heavy or expensive.
2. **Stealth / Disguised Messengers** (*Raazdar, ANCROM, Secretum, NEVULA*): Strong E2EE and calculator disguises, but cold utility UIs with zero relationship features, albums, or emotional care.
3. **AI Relationship Apps** (*4Couple, Amorelle, Couples AI*): Helpful conflict tools and gift ideas, but powered by **cloud LLMs** (privacy tradeoff) and zero stealth.

**Our Wedge:** Stealth + E2EE + Warm LDR Sanctuary + 100% On-Device AI.

---

## 2. Locked-In V1 Tech Stack & Core Principles

- **Mobile Client:** React Native / Expo (iOS + Android).
- **Backend, Realtime & Media Storage:** **Supabase** (Anonymous Auth, Postgres metadata, Realtime WebSocket relay for E2EE payloads, and a private **Supabase Storage** bucket for client-side encrypted original-quality photos/videos). *(Note: Can optionally offload heavy HD video blobs to Cloudflare R2 at large scale for zero egress, without changing the app's E2EE format.)*
- **Local Storage:** Encrypted SQLite (**SQLCipher**) + Hardware Keystore (`expo-secure-store` / iOS Keychain / Android Keystore).
- **Push Notifications:** Expo Push / FCM / APNs delivering **disguised, zero-plaintext payloads only**.
- **On-Device AI:** Two-tier local inference supporting **English + Hinglish / casual teen slang** (never sends plaintext to cloud LLMs).
- **Zero-Knowledge Rule:** The server never sees plaintext messages, unencrypted photos/videos, partner cheat sheets, or AI insights.

---

## 3. Complete Feature Specification

Legend: `[V1]` = Included in Version 1 (MVP) · `[V2]` = Phase 2 · `[V3]` = Future / One-Stop Expansion

---

### Module A: Stealth, Disguise & Family-Proofing
*The app must look, feel, and behave like an ordinary app to anyone glancing at or inspecting the phone.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **App Name & Disguise** | `[V1]` | Branded as **Aubade** on the store, while shipping with a selectable neutral cover shell (`2048`, `Notes`, `Study`) and neutral default icon. Android supports dynamic icon + label via `activity-alias`; iOS supports dynamic icon via `setAlternateIconName`. |
| **Selectable Disguise Shell** | `[V1]` | Each user independently chooses their disguise theme:<br>1. **Casual Puzzle Game** (e.g., 2048 / Word Puzzle — fully playable)<br>2. **Study Timer** (working Pomodoro timer + study log)<br>3. **Minimal Notes** (working plain notepad)<br>Every disguise **persists real local progress** (scores, sessions, notes) so it looks genuinely used over time. |
| **Always-Disguised Launch** | `[V1]` | After initial onboarding, opening the app **never** shows a suspicious lock screen. It launches straight into the working disguise app. |
| **Hidden Unlock Trigger** | `[V1]` | Entering the couple space requires a subtle, configurable gesture inside the disguise (e.g., tapping High Score 3x, entering a secret code in Notes/Timer) followed by **Real PIN or Biometric (FaceID/TouchID)**. *(iOS/Android do not expose which specific finger touched the sensor, so secret gesture + dual-PIN achieves the same protection reliably.)* |
| **Decoy PIN (Safe Mode)** | `[V1]` | If forced to unlock, entering a secondary **Decoy PIN** opens an innocent screen (e.g., normal game stats or fake study notes) instead of showing an "Incorrect PIN" error. |
| **App-Switcher Masking & Auto-Lock** | `[V1]` | The instant the app goes to the background, enters recents, or the screen sleeps, it immediately locks and swaps the view back to the disguise—zero chat/photo previews ever leak. |
| **Panic Flip / Quick-Hide** | `[V1]` | Flipping the phone face-down (accelerometer) or a quick shake/subtle corner double-tap instantly snaps back to the disguise app. |
| **Disguised Push Notifications** | `[V1]` | Push payloads contain zero plaintext, names, or message previews. Alerts always match the chosen disguise (e.g., *"Daily puzzle streak at risk!"*, *"Pomodoro break finished"*) with standard system sounds. |
| **"Parents Around" Total Silence** | `[V1]` | One-tap toggle (*"Family nearby — don't call/text"*) that **completely suppresses even disguised notifications** locally and shows a clear banner in the partner's chat. |
| **Screenshot & Gallery Isolation** | `[V1]` | Android `FLAG_SECURE` blocking + iOS screenshot detection alert. Photos/videos captured or saved inside the app **never** appear in the system Photos/Gallery or sync to iCloud/Google Photos. |
| **Auto-Cache Storage Cap** | `[V1]` | Keeps local app size small and unsuspicious in phone Storage Settings (e.g., configurable 250 MB–500 MB local cache cap; older HD videos stream on-demand from encrypted R2 storage). |
| **Stealth "I'm Okay" Ping** | `[V2]` | Typing a configured innocent phrase inside the Notes disguise (e.g., *"chem ch 4"*) silently pings your partner *"Parents around, I'm fine, text you later"*—**without ever unlocking the couple space**. |
| **Stealth Mood-Dot Widget** | `[V3]` | Opt-in minimal home-screen widget (tiny dot / weather / battery look) whose subtle color only the couple understands (blue = *missing you*, gold = *thinking of you*, gray = *parents around*). |

---

### Module B: Onboarding, Strict 2-Person Pairing & E2EE Recovery
*Built strictly for 2 people—no group chats, no friend lists, no phone number required.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **First-Time Guided Setup & Seal** | `[V1]` | On first install only: choose role (Boy/Girl) → pick disguise theme → set Real PIN + Decoy PIN + Unlock Gesture → save 12-word Recovery Passphrase → generate or enter Partner Code. Once finished, the app **seals permanently** into the disguise shell. |
| **One-Time Partner Code & Waiting State** | `[V1]` | User A generates a time-limited 6-character code (or QR). User B enters it once to link accounts permanently. While waiting for Partner B, the app stays disguised externally and shows a clean "Waiting for partner" state inside. |
| **Cryptographic Key Exchange** | `[V1]` | Pairing performs an on-device key exchange (X25519 + AEAD / Double Ratchet) so all messages, voice notes, and media are strictly E2EE. |
| **Recovery Passphrase + Partner-Assisted Recovery** | `[V1]` | Protects against lost/reset phones or panic uninstalls:<br>1. **12-Word Recovery Passphrase** encrypts the vault master key backup.<br>2. **Partner-Assisted Recovery:** If one phone is lost, the other partner's authenticated device can approve a new device and securely re-share the encrypted room key.<br>Includes a hidden recovery flow if a user forgets their Real PIN (no visible "Forgot Password" link on the disguise screen). |
| **Safety Number Verification** | `[V2]` | Optional emoji/fingerprint comparison screen so both partners can verify E2EE keys match. |
| **Breakup / Unpair & Emergency Leave** | `[V1]` | Either partner can trigger **Unpair & Wipe** (or Emergency Leave/Block)—immediately revoking room keys, wiping local encrypted DB, and queuing cloud encrypted blobs for deletion. |

---

### Module C: End-to-End Encrypted Chat
*Fast, intimate, reliable messaging built for long-distance students & young adults.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **E2EE Text Messaging** | `[V1]` | Real-time encrypted chat with replies, emoji reactions, typing indicators, optional read receipts, and local encrypted search. |
| **Offline-First Message Queue** | `[V1]` | Messages written on spotty Wi-Fi/campus networks encrypt locally, queue cleanly, and auto-send the moment connectivity returns. |
| **Voice Notes** | `[V1]` | One-tap encrypted audio recording with waveform playback and playback speed toggle (1x / 1.5x / 2x). |
| **Original-Quality Media + Resumable Uploads** | `[V1]` | Share full-quality photos/videos encrypted client-side with upload progress bars, automatic retry on drop, and a **Wi-Fi-only toggle for HD video uploads**. |
| **View-Once / Disappearing Media** | `[V1]` | Send sensitive photos, videos, or messages that auto-delete immediately after viewing or after a configurable timer. |
| **"Safe to Talk?" Live Banner** | `[V1]` | Subtle chat header showing partner's availability (*Free*, *Busy*, *Studying*, *Parents Nearby*). |
| **Encrypted Voice & Video Calls** | `[V2]` | WebRTC E2EE voice and video calls directly inside the private space. |
| **"Touch Together" Synced Haptics** | `[V2]` | Both place a thumb on the screen—when fingers meet on the same spot, both phones pulse with a synchronized heartbeat vibration and glowing ripple. |

---

### Module D: Private Albums & Living Memory Vault
*A permanent, original-quality, completely hidden scrapbook for two.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **Shared Encrypted HD Albums** | `[V1]` | Organize original-quality photos and videos into shared albums (*Date Nights*, *Trips*, *Screenshots*, *Favorites*). Encrypted locally (AES-256-GCM) before upload to Supabase Storage; encrypted thumbnails cached locally for smooth scrolling. |
| **In-App Private Camera** | `[V1]` | Capture photos/videos directly inside the app so they save straight into the encrypted vault without ever touching the phone's gallery. |
| **Saved Voice Vault** | `[V2]` | Star/save favorite voice notes (*laughs, sleepy goodnights, pep talks*) into a dedicated audio memory album. |
| **"Love Jar" (2 AM Emergency Comfort)** | `[V2]` | Drop sweet notes, voice clips, and photos into a jar for your partner; when sad or lonely late at night, shake the phone to pull out a random loving memory. |
| **"Open When..." Time-Locked Letters** | `[V2]` | Letters and voice notes locked until a future date or mood trigger (*"Open on your birthday"*, *"Open when you miss me"*). |
| **Future Time Capsule** | `[V3]` | Bundle photos, videos, and voice notes together to unlock on a 1-year anniversary or graduation day. |
| **Relationship Wrapped (On-Device)** | `[V3]` | Local animated monthly/yearly recap—most-used words, longest late-night chat, top photos, total voice-note minutes. |
| **Shared Memory Map** | `[V3]` | Pin places you've met + bucket-list places to visit together. |

---

### Module E: Two-Sided Personalized UI & Relationship Care Hub
*Distinct default layouts tailored for each partner—helping each remember and look out for the other (while staying customizable).*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **Boy's Home Focus ("Look Out For Her")** | `[V1]` | Default dashboard highlights:<br>1. **Her Live Mood/Need + "How to Show Up Today"** card (automatically surfaces her comfort food, reassurance style, or favorite things when she's stressed/low).<br>2. **Upcoming Dates & Gift Countdown** front-and-center, paired with **Secret Gift Radar** hints from chat.<br>3. **Her Favorites Cheat Sheet** (flowers, snacks, cravings, sizes, comfort shows). |
| **Girl's Home Focus ("Remember & Feel Close")** | `[V1]` | Default dashboard highlights:<br>1. **Meetup Countdown + His Live Status Strip** (time, weather, battery %, mood).<br>2. **1-Tap "Drop a Mood / Need / Hint"** bar (*"Need reassurance"*, *"Craving..."*, *"Just vent, don't fix"*).<br>3. **His Cheat Sheet** (favorites, stress triggers, sizes, gift hints from his chats) + **Recent Memories** strip. |
| **Customizable Themes & Card Order** | `[V1]` | Both partners can reorder home cards and pick from curated color palettes so the UI feels personal, not stereotypical. |
| **Partner Cheat Sheet ("Don't Forget")** | `[V1]` | Structured quick-reference profile for each partner: favorite snacks, flowers, coffee order, colors, clothing/ring sizes, comfort shows, stress triggers, and "what cheers them up." |
| **LDR Status Strip** | `[V1]` | Partner's local time, weather, countdown to next meetup, and optional **phone battery %** (solves overthinking when a phone dies). |
| **Opt-In Cycle & Comfort Care** | `[V2]` | Consent-based cycle/wellness sharing so her partner gets a gentle heads-up to be extra patient, check in more, or send comfort treats. |
| **Digital Care Coupons** | `[V2]` | Playful redeemable vouchers (*"1 uninterrupted rant session"*, *"You pick tonight's movie"*, *"I owe you iced coffee next meetup"*). |
| **Couple Lore & Inside-Joke Book** | `[V2]` | Searchable dictionary of private nicknames, funniest quotes, and *"remember when..."* origin stories. |
| **"Next Meetup" Bucket List & Planner** | `[V2]` | Shared checklist of *"Things we're doing the second we meet"*—cafés, songs, outfits, and plans. |
| **Cozy Shared Room / Desk** | `[V3]` | Minimal virtual desk decorated with Polaroids from private albums, sticky notes, and a live window showing your partner's actual local sky/weather. |
| **Sleep Together Ambient Mode** | `[V3]` | Subtle "goodnight / on charger" indicator + shared ambient rain/lofi soundscape. |

---

### Module F: Dates, Milestones & Smart Reminders
*Never forget an important day—with enough lead time to plan.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **Pre-Loaded Relationship Calendar** | `[V1]` | Tracks Anniversary, Both Birthdays, National Boyfriend Day, National Girlfriend Day, Valentine's Day, Monthiversaries, and custom events (*"Exam day"*, *"Next meetup"*). |
| **14-Day Early Prep Alerts** | `[V1]` | Reminders trigger **14 days, 7 days, 2 days, and day-of** (disguised in push notifications, detailed inside the app with linked Gift Radar ideas). |
| **Meetup Countdown** | `[V1]` | Dedicated countdown widget/card to the next in-person visit. |

---

### Module G: Opt-In 100% On-Device AI Companion
*Runs strictly on-device to preserve E2EE. Tuned for **English + Hinglish / casual teen slang**.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **Conflict Cool-Down & Message Softener** | `[V1]` | **Opt-in toggle.** Evaluates tone before sending:<br>- If heated/hurtful text is detected, shows a **soft nudge**: 15–30s breathing prompt + **1–2 calmer rephrased alternatives**.<br>- Always allows **"Send anyway"** or **"Just joking"** quick-dismiss (prevents false positives on playful teasing) + configurable **Sensitivity Slider (Low / Medium / High)**. |
| **Secret Gift Radar** | `[V1]` | Runs on-device (when idle/charging to protect battery) to spot subtle hints in chat (*"I really want..."*, *"My perfume ran out"*, Hinglish equivalents).<br>- Drops ideas into a **private Gift Ideas list visible ONLY to the other partner** so surprises aren't spoiled, linked to upcoming dates. |
| **Live "Tone Glow" While Typing** | `[V2]` | Subtle send-button color shift as you type (calm → tense → harsh) so you feel the temperature of a message in real time. |
| **Post-Fight "Repair Mode"** | `[V2]` | After a heated moment passes, offers a gentle 2-minute guided reset (*"What I actually meant..."* / *"One thing I appreciate about you right now"*). |
| **"Fix vs. Vent" Empathy Cue** | `[V2]` | Gently hints when a partner's messages sound overwhelmed and likely want empathy rather than advice. |
| **On-Device Weekly Recap** | `[V2]` | Cozy Sunday card generated locally: top photo, streak count, and sweet highlight. |

> **Two-Tier Local AI Implementation Strategy:**
> 1. **Tier 1 (Always-available lightweight model, ~20–50 MB):** Fast on-device multilingual/Hinglish sentiment & escalation classifier + gift-intent extractor so conflict nudges work instantaneously on *any* phone without lag.
> 2. **Tier 2 (Optional downloadable compact LLM, ~600 MB–1.2 GB):** Quantized on-device LLM (e.g., Llama-3.2-1B / Gemma / Qwen-2.5-1.5B via `llama.rn` or ExecuTorch) for nuanced Hinglish/English message rewrites, deeper gift extraction, and repair prompts on capable devices.

---

### Module H: Shared Play, Co-Existence & Rituals (Phase 2+)
*Keeping long-distance fun, playful, and sticky every day.*

| Feature | Priority | Details & UX Flow |
| :--- | :---: | :--- |
| **Daily Question (Lock & Reveal)** | `[V2]` | One daily prompt; neither partner sees the other's reply until both answer. |
| **Mini-Games for Two** | `[V2]` | Async and live games inside the couple space: Tic-Tac-Toe, Connect 4, 20 Questions, Truth or Dare (LDR edition), Would You Rather, Word Duel. |
| **Silent Co-Study / Co-Exist Room** | `[V2]` | Study together in a quiet lofi/rain room with a shared Pomodoro timer and subtle presence indicator (*doubles naturally as the Study Timer disguise*). |
| **Swipe-to-Match Movie / Date Picker** | `[V2]` | Swipe right/left on movies, shows, or student-budget virtual dates—instant match when both swipe right. |
| **Live Shared Doodle / Polaroid** | `[V2]` | Draw together on a shared canvas or send a spontaneous snap into the album. |
| **Spin-the-Wheel Tiebreaker** | `[V2]` | Quick decision spinner (*"What to watch?"*, *"Who calls first?"*, *"Pick a dare"*). |
| **Synced Watch / Listen Together** | `[V3]` | Sync ambient music or YouTube/movie timer with floating reactions and voice chat. |

---

## 4. Non-Functional Requirements & Guardrails

### Security & Cryptography
- **E2EE Standard:** X25519 key agreement + AES-256-GCM / ChaCha20-Poly1305 authenticated encryption for all messages, voice notes, cheat sheets, and media files.
- **Zero-Knowledge Media:** Media is encrypted client-side with a random per-file symmetric key; that key is sent inside the E2EE message/album metadata. Supabase Storage only ever holds opaque encrypted blobs.
- **Battery & Thermal Guard:** Heavy local AI scans (Gift Radar) run strictly while idle/charging, never draining battery in the background.

### Storage & Cost Controls
- **Per-Couple Cloud Quota:** Sensible free quota (e.g., 2–5 GB encrypted R2 storage) to support original-quality photos/videos sustainably, with optional expansion later.
- **Local Cache Cap:** Prevents the disguised app from showing up as a suspicious multi-GB entry in iOS/Android Storage Settings.

### App Store & Play Store Compliance
- Frame disguise mode honestly in store review notes as **"Privacy Mode / Custom App Icon & Quick-Hide"** (similar to privacy journals and secure messengers).
- All disguise modes (Puzzle Game, Study Timer, Notes) must be genuinely functional, high-quality experiences.
- Provide Apple/Google App Review with clear demo instructions to inspect both the disguise and the private sanctuary.

---

## 5. High-Level Technical Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                   React Native / Expo Mobile App                     │
│                                                                      │
│  ┌──────────────────────┐      ┌──────────────────────────────────┐  │
│  │   Disguise Shell     │      │     Private Couple Sanctuary     │  │
│  │  - 2048 / Puzzle     │ ──▶  │  - Boy / Girl Tailored Home Hub  │  │
│  │  - Study Timer       │ Gest │  - E2EE Chat & Voice Notes       │  │
│  │  - Minimal Notes     │ +PIN │  - Encrypted HD Albums & Camera  │  │
│  │  (Saved local state) │      │  - Dates & Partner Cheat Sheet   │  │
│  └──────────────────────┘      │  - Local AI (Cool-Down & Gifts)  │  │
│                                └──────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │ On-Device Layer: SQLCipher · Hardware Keystore · Local AI      │  │
│  │ Offline Queue · Auto-Cache Cap · Panic Flip & Screen Masking   │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ TLS + E2EE Payloads Only
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                       Zero-Knowledge Backend                         │
│  - Supabase Auth (Anonymous) + Postgres (Encrypted Room/Metadata)    │
│  - Supabase Realtime (WebSocket E2EE Message & Status Relay)         │
│  - Supabase Storage (Encrypted Original-Quality Photos/Videos/Audio) │
│  - Push Proxy (Expo Push / FCM / APNs — Disguised Payloads Only)     │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 6. Phased Delivery Roadmap

### Phase 1 — V1 MVP (Complete Core Sanctuary)
1. **Stealth Shell & Onboarding:** Neutral app branding, first-time setup & seal, 3 selectable working disguises (Puzzle Game, Study Timer, Notes), hidden unlock gesture, Real PIN + Decoy PIN, app-switcher masking, panic flip, auto-cache cap.
2. **Pairing, E2EE & Recovery:** Supabase anonymous auth, 6-char partner code + waiting state, cryptographic key exchange, SQLCipher local DB, 12-word Recovery Passphrase + Partner-Assisted Recovery, Unpair & Wipe.
3. **E2EE Chat & Media:** Offline-first E2EE text, voice notes, original-quality resumable media uploads (with Wi-Fi-only toggle), view-once media, "Parents Around" total silence mode, disguised push notifications.
4. **Private HD Albums:** In-app private camera + encrypted original-quality albums in Supabase Storage (zero phone gallery leaks).
5. **Two-Sided Home & Dates:** Distinct Boy ("Look Out For Her") and Girl ("Remember & Feel Close") customizable home hubs, Partner Cheat Sheet, LDR status strip, pre-loaded Relationship Calendar with 14-day early alerts.
6. **On-Device AI (V1):** Opt-in English + Hinglish conflict soft-nudge (15–30s pause + calmer rewrites + "Just joking" dismiss + sensitivity slider) and Secret Gift Radar (private to the other partner).

### Phase 2 — Deeper Connection & Play
- Daily Question (Lock & Reveal), 2-player mini-games, Silent Co-Study Room, Swipe-to-Match Movie/Date picker, Live Doodle, Spin-the-Wheel.
- "Touch Together" synced haptics, "Love Jar" (2 AM comfort), "Open When..." time-locked letters, Saved Voice Vault, Couple Lore Book, Next Meetup Bucket List, Digital Care Coupons, Opt-in Cycle Care.
- Live Tone Glow, Post-Fight Repair Mode, "Fix vs. Vent" cue, On-Device Weekly Recap, Stealth "I'm Okay" ping from inside Notes, E2EE Voice/Video calls.

### Phase 3 — Polish & One-Stop Expansion
- Cozy Shared Room/Desk, Relationship Wrapped (on-device), Future Time Capsule, Shared Memory Map, Sleep Together ambient mode, Synced Watch/Listen Together, Stealth Mood-Dot Widget, and optional Pro storage tier.
