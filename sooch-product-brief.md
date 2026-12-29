# Sooch: Product Brief, Stack & Roadmap

## 1. Overview

**Sooch** is a mobile app where creators post short-form content, go live, and earn from gifts. It launches in Nigeria first, with expansion to other African countries planned after launch.

**Economy:** users buy **coins** with real money. Coins are spent on:
- Commenting on posts
- Gifts sent to streamers. Gifts are digital icons of Nigerian landmarks (Aso Rock, Third Mainland Bridge, Zuma Rock, Olumo Rock, etc.).

**Revenue split:** 70% to the streamer, 30% to the platform. Example: a ₦100 gift credits the streamer ₦70.

**Three currencies:** users spend **coins**; streamers receive **diamonds** when gifts arrive; diamonds convert to **naira** at an adjustable published rate and are withdrawn after KYC (see section 5.1).

**MVP deadline:** 31 January 2027.

---

## 2. Core Features

### Auth & Onboarding
- Sign up and log in with TikTok, Google, or Apple. Apple Sign-In is mandatory on iOS if any other social login is offered.

### Feed
- Three tabs: **For You**, **Following**, **Live**.
- Vertical swipe, autoplay, preloading of the next videos.

### Content
- Post images, videos, and text (with sound and caption).
- Like, comment (costs coins), share, repost.
- **Sounds:** add a sound before upload (see the licensing note in section 6).
- **Videos edited outside the app** (CapCut, InShot, laptop editors): gallery upload is planned for v2. The MVP publishes only videos created in the app.
- **Drafts:** save locally and resume later.
- **Cross-posting:** one-tap export or share to TikTok, WhatsApp, Instagram, and others.

### Live Streaming
- Creators go live. Viewers join, chat, and send gifts with animations.

### Wallet & Monetization
- Buy coins, spend coins (comments and gifts). Streamers see diamonds, convert them to naira at the published rate, and withdraw above a minimum amount.
- **KYC is required before withdrawal.**
- Withdrawals go to a Nigerian bank account.

---

## 3. Non-Functional Requirements

| Requirement | Target |
|---|---|
| Speed | Cold start under 2s. First video frame under 1s on 4G. |
| Slow networks | Adaptive bitrate video. Small data payloads. Works on 3G/EDGE and low-end Android. |
| Resilience | Resumable uploads. Offline drafts. Retry queues. Cached feed on a weak connection. |
| Scalability | Stateless services, horizontal scaling, queue-based processing. |
| Financial integrity | Every coin movement is ledgered, idempotent, and auditable. |
| Security | Encrypted data, rate limiting, anti-fraud on gifting, and content moderation. |

---

## 4. Recommended Stack (industry standard, not hype)

**Principle:** use boring, proven technology. Buy commodity pieces (video, streaming, KYC, payments). Build only what differentiates you: the feed, gifting, and the creator economy.

### Client
- **Flutter** (as decided). Key packages: `video_player` or `media_kit`, `camera`, `ffmpeg_kit_flutter` (trimming and audio mixing), `drift` or `isar` (drafts and cache), `dio` with retry, and a state manager (Riverpod or Bloc).
- **Android performance:** target low-end Android first. Most Nigerian users are on Android.

### Backend
| Layer | Choice | Why |
|---|---|---|
| Language/framework | **NestJS (TypeScript)** | Structured, widely adopted, and fits a full-stack developer. Go is a good alternative for hot paths later. |
| Architecture | **Modular monolith** | Splitting into microservices at MVP slows delivery. Keep clean module boundaries (auth, feed, wallet, live, media) so they can be extracted later. |
| Primary database | **PostgreSQL** | Relational integrity is essential for money. |
| Cache / counters / rate limits | **Redis** | Feeds, like counts, sessions, live chat fan-out. |
| Queue / jobs | **BullMQ (Redis)** at MVP, **SQS** at scale | Video processing, notifications, payouts. |
| Realtime | **WebSockets** (Socket.IO or native WS) over Redis pub/sub | Live chat and gift events. |
| Search | **Postgres full-text** at MVP, **OpenSearch** later | |
| API style | **REST + JSON** (OpenAPI documented) | Simple, cacheable, and easy for Flutter clients. |

### Media & Live (buy, don't build)
- **VOD video:** Mux, Cloudflare Stream, or AWS MediaConvert + S3 + CloudFront. Output **HLS with multiple renditions** (240p/360p/480p/720p) for slow networks.
- **Live streaming:** **LiveKit**, **Agora**, or **Amazon IVS**. Building your own WebRTC/RTMP infrastructure is a trap.
- **CDN:** CloudFront or Cloudflare. Both have Nigerian or West African edge presence.
- **Uploads:** resumable (tus protocol or S3 multipart) directly to object storage with presigned URLs.

### Payments, KYC, Payouts (Nigeria)
- **Pay-ins:** Apple/Google in-app billing inside the app (see section 6), plus Paystack or Flutterwave for cards, bank transfer, USSD, and **per-user virtual accounts** (see section 6.1) outside the app's purchase flow.
- **Zenith Bank partnership:** Zenith will provide the virtual accounts (see section 6.5). Build payments behind one internal interface so Zenith and Paystack/Flutterwave can be swapped without rewriting the wallet.
- **Payouts:** Zenith transfer APIs if available, otherwise Paystack Transfers or Flutterwave Payouts. The creator pays the withdrawal fee.
- **KYC:** Smile ID, Dojah, or Prembly (BVN/NIN verification plus face match).
- **Ledger:** a double-entry ledger in Postgres. Store money as **integers (kobo)**, never floats. Use idempotency keys on every transaction.

### Infrastructure
- **Cloud:** AWS (`af-south-1` Cape Town is the closest region) or GCP. Containers on ECS Fargate (simplest) or Kubernetes only when needed.
- **IaC:** Terraform. **CI/CD:** GitHub Actions. **Observability:** Sentry, Grafana/Prometheus or Datadog, structured logs.
- **Push notifications:** Firebase Cloud Messaging.
- **Moderation:** AWS Rekognition or a similar API for automated screening, plus a report-and-review queue.

### High-level architecture

```
Flutter App
   │  REST / WebSocket
   ▼
API Gateway / Load Balancer
   ▼
NestJS Modular Monolith  (auth · feed · posts · wallet · gifts · live · kyc · notifications)
   ├── PostgreSQL (users, content, ledger)
   ├── Redis (cache, counters, pub/sub, queues)
   ├── Object Storage (S3) → Transcoding → HLS → CDN
   ├── Live provider (LiveKit/Agora/IVS)
   └── Zenith / Paystack / Flutterwave · KYC provider · FCM
```

---

## 5. Key Technical Decisions

1. **Feed algorithm (MVP):** no ML. Use recency + engagement score + following graph, with candidates cached in Redis. Add personalization after launch when data exists.
2. **Gift flow:** an atomic transaction that debits the sender's coins, credits the streamer's diamonds (the gift's diamond value, which embeds the 70% share), and records the platform's 30% in a revenue account. All entries are written in the same database transaction. See section 5.1.
3. **Coin ↔ Naira rate:** define it explicitly (e.g. ₦1 = 1 coin, or bundles with bonuses) and store the rate with each transaction.
4. **Gift animations:** lightweight Lottie or SVGA files, cached on the device and downloaded once.
5. **Slow-network strategy:** thumbnail-first feed, preload only the next 1–2 videos, a data-saver mode, and an aggressive CDN cache.
6. **Drafts:** stored on the device (video file + metadata in a local database), uploaded only on publish.

### 5.1 Gifting Economy: Coins → Diamonds → Naira

**Flow:**

| Step | What happens |
|---|---|
| 1. Buy coins | User pays naira and receives coins. |
| 2. Send gift | User spends coins on a gift (e.g. Aso Rock = 100 coins). |
| 3. Receive diamonds | Streamer is credited the gift's fixed diamond value. |
| 4. Convert | Streamer converts diamonds to naira at the published rate. |
| 5. Withdraw | After KYC, naira goes to the streamer's bank account. |

**The 70/30 split lives in the gift's diamond value.** Each gift stores `coin_price` and `diamond_value`. Example: Aso Rock costs 100 coins and is worth 70 diamonds. With 1 diamond = ₦1, the streamer receives ₦70 and the platform keeps ₦30. The 30% is calculated before app-store and payment-processor fees.

**Confirmed rules:**

| Topic | Decision |
|---|---|
| Diamond rate | **Adjustable** (configuration value, e.g. 1 diamond = ₦1 or 100 diamonds = ₦1,000). Store the rate version on every conversion. |
| Minimum withdrawal | A **specified minimum amount** (value to be set). |
| Diamond expiry | Diamonds expire after **1 year of inactivity**. |
| Promo / free coins | Gifts bought with promo coins **pay the streamer less** (ratio to be set). |
| Withdrawal fee | **Paid by the creator**, deducted from the withdrawal. |

**Ledger design:**
- Three separate balances per user: `coins`, `diamonds`, `naira_earnings`. Store all as integers.
- A gift is one atomic transaction: debit the sender's coins, credit the streamer's diamonds, and record the platform's share in a revenue account.
- Diamond-to-naira conversion is a second transaction that debits diamonds and credits naira earnings.
- Diamonds are earned only through gifts. They cannot be bought or transferred.
- Track promo coins separately from purchased coins, so the lower payout can be applied per gift.
- Withdrawals require KYC and a short payout hold (e.g. 3–7 days) for fraud review.

**Margin by coin source (assuming 1 coin = ₦1 and a 15% Google fee):**

| Coin source | Gift value | Store fee | Streamer gets | Platform keeps |
|---|---|---|---|---|
| In-app purchase | ₦100 | ₦15 | ₦70 | ₦15 |
| Web or virtual account | ₦100 | ₦0 | ₦70 | ₦30 |

Processor fees come off the web path. Consider a different in-app coin price to protect the margin.

**Still to define:**
- Minimum withdrawal amount and how much less promo-coin gifts pay.
- What counts as "inactivity" for expiry (no login, no gifts received, no withdrawals?), and how users are warned before diamonds expire. Have the expiry rule written into the creator agreement and reviewed by a Nigerian lawyer.
- How much notice creators get before a diamond-rate change, and whether it applies to existing balances.
- The withdrawal fee amount (flat or percentage).

---

## 6. Risks to Resolve Early

| Risk | Detail | Action |
|---|---|---|
| **App store billing rules** | Apple and Google generally require their own in-app purchase systems for virtual currency bought inside the app (~15–30% fee). Apple has rejected apps where users gift items that convert to money without using IAP. Paystack, Flutterwave, or a bank account number shown inside the app may get the app rejected. External-payment exceptions exist in some regions (US, EU, Japan, Brazil), but none is confirmed for Nigeria. | Decide now. Recommended: IAP for in-app coin purchases, plus per-user virtual account top-ups that live outside the app's purchase flow (see 6.1). Confirm the current Apple and Google rules for the Nigerian storefront before building the wallet. |
| **Music/sound licensing** | A TikTok-style sound library needs licenses. Copyrighted music will cause takedowns. | MVP: royalty-free library, original audio, and "use original sound". Pursue music licensing later. |
| **TikTok integration** | Login Kit and Share Kit need an approved TikTok developer app. Approval takes time. | Apply this week. Google and Apple login must work even if TikTok approval is late. |
| **Regulation** | Virtual currency, payouts, and user data fall under CBN guidelines and the Nigeria Data Protection Act (NDPA). | Get a short legal review. Terms of service, a privacy policy, and a creator agreement are needed before launch. |
| **Fraud** | Stolen cards, fake gifting to launder money, and self-gifting loops. | Velocity limits, payout holds (e.g. 7 days), KYC gate, and manual review of large withdrawals. |
| **Content moderation** | Required by both app stores for user-generated content. | Report/block, a moderation queue, and automated screening from day one. |

### 6.1 Virtual Account Top-Ups (per-user bank account number)

**Idea:** every user gets a dedicated Nigerian bank account number (NUBAN) at signup. A bank transfer to it credits their coin balance automatically.

**Why it fits Nigeria:** bank transfer is the most trusted local payment method, it avoids card failures, and processor fees are often lower than card fees. Paystack (Dedicated Virtual Accounts) and Flutterwave (virtual accounts) both offer it.

**How it works:**
1. Create the virtual account for the user through the provider's API, usually after BVN or basic identity details.
2. The user transfers money from any bank app or USSD.
3. The provider sends a webhook. Verify its signature, then credit coins through the ledger using the transaction reference as the idempotency key.
4. Notify the user by push.

**Handle these cases:** duplicate webhooks, delayed transfers, wrong or odd amounts (credit exactly what arrived at the current coin rate), and reconciliation of provider settlements against the ledger every day.

**What it does not solve:** it is still a payment outside Apple/Google billing. If the app shows the account number or tells iOS/Android users to pay this way inside the app, reviewers may treat it as bypassing in-app purchase. Safer pattern:
- Offer **in-app purchase** inside the app for coins (the store-compliant path).
- Offer the virtual account on the **web or a companion page** (e.g. a top-up page on your site), with the balance synced to the app, and **no in-app buttons, links, or calls to action** pointing to it.
- Document the flow honestly for app review. Hidden payment paths risk rejection or removal.
- Re-check the policies close to launch, since rules on external payments are changing and vary by region.

**Impact on the 30% platform share:** top-ups made outside the stores avoid the store fee, so margin improves on that volume. Model both paths in the coin pricing.

**MVP recommendation:** ship IAP in the app plus virtual-account top-up on the web only if the schedule allows. If it doesn't, ship IAP only and add virtual accounts in v1.1.

### 6.2 Coin Purchase Channels: In-App Purchase, Web, and Vendors

**Plan:** offer in-app purchase inside the app, plus web top-ups and authorized vendors outside the app's purchase flow.

| Channel | Where it lives | Store fee | Ship at MVP? |
|---|---|---|---|
| In-app purchase (Apple/Google) | Inside the app | Yes (Google 15% on the first $1M a year; confirm Apple's rate) | Yes |
| Web top-up (Zenith virtual account or card checkout) | Your website or PWA, promoted off-app | No | Yes, if the schedule allows |
| Vendor program (authorized resellers) | Vendor dashboard and off-app channels | No | After launch (v1.1) |

**A web link inside the app is risky.**
- On iOS, external-link programs apply in the US, Japan, Brazil, and the EU. No exception is confirmed for Nigeria, so a "Buy coins on web" button in the iOS app would likely be rejected.
- On Android, check Play Console for the programs available to you today before adding any link.
- Safer: promote the web top-up through your website, social pages, WhatsApp, creator communities, and email or SMS to existing users. Bonus coins on web purchases encourage the switch.
- Do not hide a payment path from App Review or turn it on after approval.

**Vendor program design:**
- Vendors buy coins in bulk at a discount by funding a vendor wallet through a Zenith virtual account or another bank transfer, then resell to users.
- Coins are transferred from a **vendor dashboard** (web or separate vendor app), not from a "buy from a vendor" screen in the user app. An in-app vendor directory or payment button counts as steering and carries the same rejection risk as an in-app web link.
- Vendor onboarding: KYC, a signed agreement, a verified-vendor badge, and limits on transfer volume and daily transactions.
- Fraud controls: publish the official vendor list on your website (not in the app), and add dispute and refund handling, because scammers will impersonate vendors.
- Ledger: every vendor purchase and coin transfer is a ledger entry with idempotency keys. Add rules against coin laundering, such as vendors buying coins with stolen funds.

**Check with a Nigerian fintech lawyer:**
- Whether coins that move from a vendor to a user, then convert to naira through gifts, diamonds, and withdrawal, count as stored value or money transmission.
- AML and CFT obligations for vendors who handle large volumes.

**Do not:** call coins "donations" or "tips" to avoid in-app purchase, present them as physical goods or services, or hide payment paths from reviewers.

### 6.3 Store Fees and Why Bank/Crypto Apps Differ

**Google Play:** 15% on the first $1M of annual revenue, then 30% above that, if enrolled in the 15% tier. Auto-renewing subscriptions are 15%. Google's new fee model (10% service fee on the first $1M plus a 5% billing fee when using Play Billing) started 30 June 2026 in the US, EEA, and UK, and is scheduled to reach the rest of the world, including Nigeria, by 30 September 2027. Plan around **15% in year one** and re-check later.

**Apple:** the rate for Nigeria has not been verified. Confirm it, including any small-business reduced rate, before pricing coins.

**Impact:** the 30% platform share is calculated before store fees, so store fees come out of the platform's share (see the margin table in 5.1). Price in-app coins to protect the margin.

**Why bank and crypto apps can use bank transfer and Sooch cannot:** apps like Opay, Moniepoint, Kuda, Binance, and Luno move real money in regulated accounts, which the store billing rules for digital goods do not target. Sooch coins are an in-app virtual currency spent on gifts and comments inside the app, the same model as TikTok and Bigo, which sell coins through in-app purchase. Calling the balance a "wallet" does not change that. Holding users' funds as a real naira balance with a licensed partner is possible in principle, but it needs CBN licensing or a licensed partner, reviewers may still treat it as in-app currency, and it is not an MVP path.

### 6.4 Ways to Reduce Store-Fee Exposure

- **Web top-up outside the app** (Zenith virtual account or card checkout), with the balance synced to the app and no in-app calls to action.
- **Bonus coins on web purchases**, promoted on social media, WhatsApp, creator communities, and your site.
- **Android first, iOS later.** Most Nigerian users are on Android, and Apple's review is stricter.
- **Alternative Android distribution** (direct APK, Samsung Galaxy Store) as a complement to Google Play, not a replacement. You lose Play's trust, discovery, and automatic updates.
- **Google's billing-choice programs:** check Play Console for what is available in Nigeria today.
- **Apple's external-link programs** cover the US, Japan, Brazil, and the EU, not Nigeria.
- **Vendor program** (section 6.2), after launch.

**Never:** hide a payment path from App Review, turn one on after approval, call coins "donations" or "tips" to avoid in-app purchase, or present them as physical goods.

### 6.5 Zenith Bank Partnership (virtual accounts)

Sooch has a partnership with Zenith Bank to provide virtual accounts. It helps with trust, possibly lower fees and direct settlement, and a payout rail. It does **not** change app store policy: coins spent inside Sooch are still in-app virtual currency.

**Plan:** integrate behind the internal payments interface, with Paystack or Flutterwave virtual accounts as a fallback if Zenith's integration slips past the MVP date.

**Questions for Zenith (the answers decide the MVP timeline):**
1. Is there an API for bulk virtual account creation (one per user), a sandbox, and inbound-credit webhooks, or is it batch or manual?
2. What is the integration and approval timeline?
3. Is there a limit on the number of virtual accounts, and what identity details does each require?
4. How are settlement timing, reversals, mismatched amounts, and daily reconciliation files handled?
5. Are funds credited to Sooch's own collection account, or held for users? If it is a payment for coins, it is a sale. If it is a refundable stored balance, licensing may apply. Confirm with a Nigerian fintech lawyer.
6. What are the per-transfer and payout fees?

---

## 7. Roadmap

> **Reality check:** today is 18 Dec 2026, which gives about **6 weeks** to 31 Jan 2027. A full TikTok-plus-live-plus-wallet app is not realistic in that time, so the MVP must be cut hard. The cut below prioritizes the loop that makes money: **watch, gift, earn, withdraw**.

### MVP scope (by 31 Jan 2027)

**In:**
- Google and Apple login (TikTok login if approved)
- For You and Following feeds
- Video and image posts with captions, likes, comments (coin-based), share
- Basic in-app recording, drafts, and publishing of videos created in the app (uploading videos edited elsewhere is v2)
- Coin purchase, gift catalog (6–10 landmark gifts), and gifting on posts
- Wallet, earnings balance, KYC, and withdrawal
- Live streaming (basic, via a managed provider) *only if the core loop is stable by mid-January*
- Report and block, basic moderation

**Out (post-MVP):** uploading videos edited outside the app (gallery upload, v2), sound library and in-app sound mixing, repost, advanced editing, personalized recommendations, other African countries, creator analytics.

### Timeline

| Week | Dates | Focus |
|---|---|---|
| **0** | Now – 20 Dec | Finalize scope. Apply for TikTok developer access. Decide the payments and IAP strategy. Send the Zenith questions (6.5). Choose providers (video, live, KYC). Set up repos, CI/CD, AWS, and the design system. |
| **1** | 21 – 27 Dec | Auth (Google/Apple), user profiles, DB schema, Flutter app shell, navigation. Upload pipeline and HLS transcoding set up. |
| **2** | 28 Dec – 3 Jan | Feed (For You, Following), video playback with preloading, post creation, likes, comments. |
| **3** | 4 – 10 Jan | Wallet and ledger, coin purchase (in-app purchase; web top-up via Zenith with Paystack/Flutterwave as fallback), gift catalog and gifting flow, 70/30 split. |
| **4** | 11 – 17 Jan | KYC integration, withdrawals, creator earnings screen, drafts, cross-share. Start live streaming integration. |
| **5** | 18 – 24 Jan | Live streaming (chat plus gifts), moderation and reporting, push notifications, performance tuning on low-end devices and throttled networks. |
| **6** | 25 – 31 Jan | Bug fixing, load testing, security review, store submission (allow 2–5 days for review), beta release. **Submit by ~26 Jan.** |

### Post-MVP

| Phase | Timeframe | Goals |
|---|---|---|
| **v1.1** | Feb – Mar 2027 | Sound library with licensing, repost, better video editor, feed ranking improvements, creator analytics, vendor program (coin resellers). |
| **v1.2** | Apr – Jun 2027 | Recommendation engine, search and discovery, creator tiers and incentives, anti-fraud upgrades. |
| **v2** | H2 2027 | Upload of videos edited outside the app (gallery upload). Requires terms of service covering user-uploaded content, a report and takedown process, a repeat-infringer policy, audio fingerprinting for copyrighted music, and a decision on whether sounds from uploaded videos can be reused. Also expansion to Ghana, Kenya, South Africa (local payments, currencies, languages, regional gifts), and extracting services from the monolith where scale demands it. |

---

## 8. Success Metrics

- **Performance:** time-to-first-frame, crash-free sessions (above 99%), app size.
- **Engagement:** D1/D7 retention, average watch time, posts per creator.
- **Monetization:** coin purchase conversion, gift volume, ARPPU, creator payout volume.
- **Trust:** KYC completion rate, fraud rate, report-resolution time.

---

## 9. Open Questions

**Answered**
- Coins are bought through in-app purchase, plus web top-up (Zenith virtual accounts) outside the app; vendors after launch.
- The 30% platform share is calculated before app-store and payment-processor fees.
- Diamond rate is adjustable, diamonds expire after 1 year of inactivity, promo-coin gifts pay the streamer less, and the creator pays the withdrawal fee.

**Still open**
1. What is the coin price and bundle structure, and should in-app coins cost more than web coins?
2. What is the minimum withdrawal amount and the payout schedule?
3. How much less do promo-coin gifts pay?
4. What counts as "inactivity" for diamond expiry, and how are creators warned beforehand?
5. How much notice do creators get before a diamond-rate change, and does it apply to existing balances?
6. What is the withdrawal fee (flat or percentage)?
7. What are Zenith's API, timeline, and fund-holding terms (section 6.5)?
8. What is Apple's rate for Sooch in Nigeria?
9. Is live streaming a hard requirement for the 31 Jan MVP, or can it follow in v1.1?
10. What is the minimum age for creators, and how will it be enforced?
11. Has a Nigerian fintech lawyer reviewed the coin, diamond, vendor, and withdrawal flows (CBN, AML, tax, creator agreement)?
