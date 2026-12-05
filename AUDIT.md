# ARTISAN Public Website & Platform Audit (Session 1 of 4)

- **Branch:** `public-site-redesign` (created from `main` at commit `5953bb1`)
- **Pre-redesign safety tag:** `pre-public-redesign` -> `5953bb1`
- **Build Target:** Static GitHub Pages project site (`https://madhavagrawal264.github.io/Istart_Artisan/`), `VITE_BASE_PATH="/Istart_Artisan/"`, with optional Express server (`server.ts`, not deployed to Pages) and optional Supabase backend (`src/services/supabase.ts`, `supabase/migrations/`).
- **Baseline Checks Run During Audit:**
  - `npm run lint` (`i18n:check` across 9 languages x 966 keys + `tsc --noEmit`): **PASSED**
  - `npm test` (`vitest run`: `tests/i18n.test.ts` 4 passed, `tests/artisan.test.ts` 9 passed): **PASSED (13/13)**
  - `VITE_BASE_PATH="/Istart_Artisan/" npm run build`: **PASSED** (note: `dist/assets/index-*.js` is `1,113.41 kB` raw / `280.75 kB` gzip, triggering Vite's >500 kB chunk warning; PWA precache emits `36 entries`, `1868.78 KiB`).
  - Baseline dashboard screenshots (`qa/baseline/*.png`) at `375px`, `768px`, and `1280px` across all 9 active tabs (`home`, `catalog`, `cataloging`, `pricing-engine`, `inquiries`, `ai-advisor`, `artisan-profile`, `settings`, `help`): **27 screenshots captured, `0px` horizontal overflow, `0` uncaught `pageerror`s**.
  - Playwright live public UI click-through against `vite preview --base /Istart_Artisan/` at `1280px` and `375px`: **`0px` horizontal overflow on every public route, `0` uncaught `pageerror`s**, plus concrete functional/network/copy issues documented below.

---

## 1. What Works

- **GitHub Pages Base-Path Asset & Client Routing:** `.github/workflows/deploy.yaml` (`L28-L55`) injects `VITE_BASE_PATH` at build time. `src/router.ts` (`L19-L80`, `L118-L154`) normalizes base prefixes via `import.meta.env.BASE_URL`, `assetUrl()`, and `buildFullPath()`, while `public/404.html` (`L1-L19`) captures unknown deep-link paths in `sessionStorage.artisan_spa_redirect` and redirects to `/Istart_Artisan/` where `parseCurrentLocation()` restores the SPA route via `history.replaceState`.
- **Landing Page & Scrollytelling UI:** `index.html` (`L167-L507`), `src/ui/hero.ts`, `src/ui/marquee.ts`, `src/ui/counters.ts`, `src/ui/reveal.ts`, `src/services/scrollytelling.ts` render without horizontal overflow at `1280px` and `375px`. Category links (`/explore?category=Pottery`), featured product cards (4 items from `INITIAL_PRODUCTS`), sticky navigation pill (`src/ui/nav.ts`), and View Transitions work cleanly.
- **9-Language i18n Across Public & Dashboard Views:** `src/i18n/index.ts`, `src/i18n/locale-public.js`, and `scripts/i18n-check.mjs` verify parity across all 9 languages (`en`, `hi`, `bn`, `mr`, `ta`, `te`, `gu`, `kn`, `od` x 966 keys). Desktop globe listbox (`#public-lang-trigger` / `#public-lang-listbox`) and mobile drawer select (`#public-mobile-lang-select`) dynamically translate DOM elements, select options, `html[lang]`, and Indic typography classes (`.font-indic`).
- **Explore Crafts Client-Side Filtering (`src/app.js:L1339-L1512`):** Search input, Category select, State select, Price range slider (`₹500–₹10,000`), "Sample voice" (`Jaipur Blue Pottery`), and empty-state "Reset filters" work offline against the 6 seeded crafts in `src/catalog-data.js`.
- **Login, Register, Buyer Dashboard & Isolated Demo Mode:**
  - `/login` (`index.html:L678-L757`, `src/app.js:L1129-L1147`, `L1830-L1923`) prefills `meera.demo@artisan.example` / `DemoCraft@2026`, toggles password visibility (`#login-toggle-password`), clears via "Use my account" (`#login-clear-demo-btn`), and launches `#artisan-dashboard-shell` loaded from `public/data/demo-craftsman.json` (`Meera Devi`) using isolated `artisan_demo_*` localStorage keys (`src/app.js:L162-L164`, `src/services/auth.ts:L777-L802`).
  - `/register` (`index.html:L762-L867`, `src/app.js:L1925-L2029`) validates 10-digit Indian mobile numbers (`isValidIndianMobile`), scores password strength, blocks registration using the demo email (`src/services/auth.ts:L395-L401`), and creates isolated `browser_local` accounts when Supabase/Express are unavailable, routing buyers to `#public-page-buyer-dashboard`.
- **Ed25519 Provenance Verification on Demo Crafts (`src/services/provenance.ts`, `src/services/shg.ts:L218-L350`):** Visiting `/artisan/demo-artisan-meera-devi` loads and signs demo crafts (`demo-bp-vase-01`, etc.) with `demoSigningPrivateKeyHex`, renders scannable QR codes (`qrcode`), verifies signatures with `DEMO_PROVENANCE_PUBLIC_KEY_HEX`, and toggles valid vs tampered states (`#btn-verify-tamper-toggle`).
- **Accessibility & Modals:** Footer modal triggers (`FAQs`, `Privacy Policy`, `Terms and Conditions`), Tier `?` info buttons (`data-tier-info`), focus trapping, and `Escape` dismissal (`src/app.js:L1672-L1727`) passed live desktop and mobile tests.

---

## 2. Incomplete

- **Organization Signup Role Mismatch:** `server.ts` (`L1180`) and `src/services/auth.ts` (`L12`, `L164`, `L192`) support `accountType: "organization"`, and `applyRoute` (`src/app.js:L1207`) allows `"organization"` into `/artisan/dashboard`. However, `<select id="reg-account-type">` (`index.html:L814-L818`) only exposes `"artisan"` and `"buyer"`.
- **Direct Maker Contact (WhatsApp / Call) on Seeded Crafts:** In `src/catalog-data.js` (`L7-L76`), all 4 initial artisans (`artisan-1` through `artisan-4`) have `phone: ""` and `email: ""`. As a result, `renderPublicProductDetail` (`src/app.js:L1588`) and `renderPublicArtisanPage` (`src/app.js:L4460-L4461`) render **zero** WhatsApp or Call buttons for every seeded public craft (`waLinks=0`, `telLinks=0` confirmed via Playwright).
- **Public Contact & Social Configuration Unset:** `src/site-config.js` (`L6-L15`) leaves `contactEmail`, `contactPhone`, and all `social` links (`instagram`, `facebook`, `youtube`) blank `""`, keeping `#contact-support-email`, `#contact-support-phone` (`index.html:L633-L634`), and `#public-footer-connect-col` (`index.html:L956`) permanently hidden in production.
- **Buyer Enquiry Cross-Session / Buyer-Dashboard Visibility (`src/app.js:L1601-L1628`, `L3926-L3961`):** On static GitHub Pages, `#buyer-inquiry-form` POSTs to `/api/inquiries` (which fails on Pages), falls back to writing `state.inquiries` + `artisan_local_inquiries_v1`, and returns silently. Because `localStorage` is per-browser and un-synced on GitHub Pages, enquiries submitted by a visitor never reach another artisan device, and `renderBuyerDashboard()` shows `state.inquiries` unscoped (`state.inquiries.slice(0, 5)` even if submitted before login or mixed across roles).
- **Sitemap & Crawlability Coverage (`public/sitemap.xml`):** Only 4 static routes (`/`, `/explore`, `/about`, `/contact`) are listed; product (`/product/:id`), artisan (`/artisan/:id`), and verify (`/verify/:id`) routes are omitted, and all non-root routes rely on HTTP `404` -> JS redirect via `public/404.html` on GitHub Pages.
- **Public Preloader Element Missing (`src/ui/preloader.ts:L16-L21`, `index.html`):** `app.js:L607` calls `runHeritagePreloader()`, which looks up `document.getElementById("artisan-preloader")`. That element no longer exists in `index.html`, so `preloader.ts` returns immediately (benign no-op, leaving dead JS in the main bundle and `#artisan-preloader` CSS in `src/index.css:L542`).
- **Supabase `artisans` / `products` Schema Incomplete for Real Marketplace Writes:**
  - `supabase/migrations/20260928000000_artisan_marketplace_schema.sql` (`L5-L38`) has minimal columns (`artisans`: `id, name, location, phone_number`; `products`: `id, artisan_id, product_name, material_type, calculated_price, status, image_url`). It lacks `title`, `category`, `description`, `cultural_story`, `materials[]`, `origin_state`, `tier_code`, `district_village`, `has_gi_tag`, and has **no `inquiries` or `contact_messages` table** at all.
  - `src/services/supabase.ts` (`L103-L143`) omits `owner_id` when inserting into `products` (which can fail `WITH CHECK (auth.uid() = owner_id)` added in `20261130000000_rls_owner_hardening.sql` unless a DB trigger/default sets `owner_id`, and no trigger exists in the 3 migrations).
  - Whether `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are populated in GitHub Repository Actions Variables/Secrets (`.github/workflows/deploy.yaml:L35-L36`) cannot be verified locally without GitHub repo access (local `.env` does not exist; only `.env.example` exists).

---

## 3. Duplicated

- **Repeated Brand Copy & Storytelling Messages on Public Pages:**
  - Tagline `"Every Craft Has a Story. Every Artisan Deserves a Market."` appears in `<meta>` (`index.html:L11`), Home Hero (`L250`), About Us lead (`L589`), and partly in Footer (`L935`).
  - Heading `"Preserving Tradition. Creating Opportunities."` is duplicated identically on **Home E. About Artisan banner** (`index.html:L466`) and **About Us `/about` H1** (`index.html:L588`), sharing the exact same `data-i18n="aboutBannerHeading"` key.
  - Primary onboarding CTA (`"Join Artisan"` / `"Join as an Artisan"`) appears twice on the landing page (`index.html:L262` hero button and `L497` bottom banner), both routing to `/register?type=artisan`.
  - Overlapping value-prop explanations across the same landing scroll: Home Scrollytelling 4 chapters (`L335-L363`), Home E. About pillars (`L472-L483`), and `/about` 3 cards (`L592-L614`) repeat voice cataloging, deterministic paise math, and direct buyer connection.
- **Duplicate Category Names in Explore Filter (`src/catalog-data.js:L473-L489`):** `CRAFT_CATEGORIES` mixes the 6 high-level public bucket names (`Pottery`, `Textiles`, `Woodwork`, `Bamboo and Cane`, `Jewellery`, `Folk Art`) with 8 artisan-dashboard sub-categories (`Paintings & Folk Art`, `Wooden Toys & Carvings`, `Ceramics & Pottery`, `Metalcraft & Bell Metal`, `Handloom & Textiles`, `Terracotta & Clay Art`, `Jewelry & Filigree`, `Leather & Jute Crafts`). In `#public-explore-category`, choosing `Pottery` or `Ceramics & Pottery` returns the same single item (`prod-3`), while `Terracotta & Clay Art` and `Leather & Jute Crafts` return **0 products**.
- **Duplicate / Shadowed Product & Artisan Card Rendering (`src/app.js`):**
  - Featured cards (`renderHomeFeaturedProducts`, `L1293-L1337`), Explore cards (`renderPublicExplore`, `L1475-L1511`), and Artisan profile cards (`renderPublicArtisanPage`, `L4471-L4497`) duplicate HTML card markup instead of sharing one component helper.
- **Orphaned Studio View Alongside Active Dashboard Overview (`index.html:L1894-L1935`, `L1009-L1137`):** `#view-studio` duplicates profile header, product/lead counts, and lists outside the active sidebar navigation (no `[data-tab="studio"]` button exists anywhere in `index.html`).
- **Duplicated Product Detail View Markup:** Public `/product/:id` (`renderPublicProductDetail`, `src/app.js:L1514-L1599`) coexists alongside legacy dashboard modal `#product-detail-modal` (`openProductDetailModal`, `src/app.js:L3823-L3886`).

---

## 4. Broken

- **Eager Unconfigured `/api/*` Calls Cause ~23 Browser Console `500`/`404` Errors Per Session (`src/app.js:L388-L390`, `L612-L615`, `L3319-L3363`, `L3981-L3998`, `L4410-L4421`):**
  - When `VITE_API_BASE_URL` is unset and no Express backend is running (production GitHub Pages or `npm run preview`), `resolveApiUrl("/api/...")` (`src/router.ts:L100-L113`) sends requests to the static origin (`https://madhavagrawal264.github.io/api/...` -> `404` on Pages, or Vite dev proxy -> `500` in `vite preview` as observed in Chromium telemetry).
  - Observed live failure count during Playwright click-through (`task-2840`): **23 console errors per viewport** (`GET /api/products`, `GET /api/inquiries?artisanId=artisan-1`, `GET /api/artisans/artisan-1`, `POST /api/inquiries`, `POST /api/contact`, `POST /api/auth/login`, `POST /api/auth/register`).
- **Contact Form Submission Always Fails on GitHub Pages (`src/app.js:L1793-L1814`):** Submitting `#public-contact-form` POSTs to `/api/contact` (`server.ts:L1335`, volatile RAM only). On static hosting, it always catches and shows `"We could not submit online right now because the live messaging server is offline."` (`contactServerOfflineFeedback`), with no email/persistence/Supabase fallback and `contactEmail` left blank.
- **Unbound Verification Tier Badges on Public Catalog vs Verified Flag Mismatch (`src/app.js:L1306`, `L1478`, `L1537` vs `src/catalog-data.js`):**
  - Every seeded product (`prod-1`..`prod-6`) in `INITIAL_PRODUCTS` lacks a `tier` property, and `INITIAL_ARTISANS` lack `tierCode` (having only `isVerified: true`).
  - Both Home and Explore default unconditionally to `"T3"` (`p.tier || artisan?.tierCode || "T3"`), labeling all 6 seeded crafts as **`T3 · Bill + Photo`** ("Raw material receipts matched against finished batch photos...") even though no bills, cluster audits, or Ed25519 signatures exist for them. Clicking `Verify Seal ->` (`/verify/prod-1`) immediately contradicts that badge by displaying **`Unverified Preview Seal`**.
- **Public Artisan / Product Demo Phone Leak Risk (`src/app.js:L1588` vs `L4458`):** `renderPublicArtisanPage` hides WhatsApp/tel for `demo-artisan-meera-devi`, whereas `renderPublicProductDetail` only checks `rawPhone && !isDemoMode()`. Viewing `/product/demo-bp-vase-01` after `state.myProducts` is populated outside Demo Mode exposes `wa.me/919000000001`.
- **Voice Search Unhandled Capability State on Unsupported Browsers (`src/app.js:L1354-L1383`):** When `window.SpeechRecognition || webkitSpeechRecognition` is absent (desktop Firefox/headless Chromium), clicking `#public-explore-voice-btn` shows a toast and silently forces a `"Pottery"` query instead of focusing/prompting manual search.
- **`#btn-toggle-role` Hidden Marker Unhidden by JS (`index.html:L1200` vs `src/app.js:L825-L835`):** `index.html:L1200` sets `class="hidden"` on `#btn-toggle-role` (and it has no buyer/artisan role switching effect inside the dashboard), yet `updateRoleBadge()` overwrites `roleBtn.className`, making a non-functional `"Artisan Mode"` pill visible in the dashboard top bar (`qa/baseline/home-1280.png`).

---

## 5. Safe-to-Improve List (Public Website Scope Only)

These files, sections, and elements belong strictly to the public-facing experience and auth entry pages, and can be refined/redesigned without breaking the protected Artisan Dashboard:

- **HTML Sections in `index.html`:**
  - `#public-site-shell` (`L43-L963`), specifically `#public-site-header` (`L51-L159`), `#public-page-home` (`L167-L507`), `#public-page-explore` (`L512-L565`), `#public-page-product` (`L570-L579`), `#public-page-about` (`L584-L615`), `#public-page-contact` (`L620-L673`), `#public-page-login` (`L678-L757`), `#public-page-register` (`L762-L867`), `#public-page-buyer-dashboard` (`L872-L897`), `#public-page-public-artisan` (`L902-L907`), `#public-page-verify` (`L912-L919`), public `<footer>` (`L924-L962`), and public modal copy (`#buyer-inquiry-modal` `L2374-L2413`, `#info-policy-modal` `L2474-L2483`).
- **Public UI / Motion / Style Modules:**
  - `src/ui/hero.ts`, `src/ui/marquee.ts`, `src/ui/counters.ts`, `src/ui/reveal.ts`, `src/ui/nav.ts`, `src/ui/preloader.ts`, `src/services/scrollytelling.ts`
  - Public utility/layout classes in `src/index.css` (`.hero-*`, `.public-nav-link`, `#public-site-header`, `#public-nav-pill`, `.marquee-*`, `.scrolly-step-card`) while preserving tokens in `src/styles/tokens.css` and `#artisan-dashboard-shell` rules (`L420-L519`).
- **Public Static Config & SEO / Translation Files:**
  - `src/site-config.js` (when real email/support metadata or static form endpoints are approved)
  - `public/robots.txt`, `public/sitemap.xml`, `public/404.html`
  - Public-only i18n keys in `src/i18n/locale-public.js` (preserving key parity across all 9 languages so `npm run i18n:check` continues passing).
- **Public Rendering Functions in `src/app.js`:**
  - `renderHomeFeaturedProducts` (`L1293`), `setupPublicExploreFilters` & `renderPublicExplore` (`L1339-L1512`), `renderPublicProductDetail` (`L1514-L1599`), `renderPublicArtisanPage` (`L4394-L4501`), `renderBuyerDashboard` (`L1601-L1628`), `setupPublicInteractions` contact handler (`L1779-L1816`).
  - **Requirement:** Keep existing route paths (`/`, `/explore`, `/product/:id`, `/artisan/:id`, `/verify/:id`, `/about`, `/contact`, `/login`, `/register`, `/buyer/dashboard`, `/artisan/dashboard`) and DOM IDs expected by Playwright/demo prefill (`#login-email`, `#login-password`, `#login-submit-btn`, `#login-direct-demo-btn`, `#login-clear-demo-btn`, `#public-lang-*`).

---

## 6. Dashboard Protect List and Shared-Component List

### Must NOT Be Broken or Materially Altered (Artisan Dashboard)
- **`#artisan-dashboard-shell`** (`index.html:L969-L2283`) and all 9 reachable dashboard views:
  - Overview (`#view-home`), My Products (`#view-catalog`), AI Cataloging (`#view-cataloging`), Fair Pricing (`#view-pricing-engine`), Buyer Enquiries (`#view-inquiries`), AI Advisor (`#view-ai-advisor`), My Profile (`#view-artisan-profile`), Settings (`#view-settings`), Help & Support (`#view-help`).
- **Dashboard Modals & Controls:** `#product-detail-modal`, `#product-edit-modal`, `#product-delete-modal`, `#enquiry-response-modal`, `#market-card-modal`, sidebar collapse & mobile drawer (`#artisan-sidebar`, `#artisan-mobile-bottom-nav`), accessibility toggles (`#btn-toggle-contrast`, `#btn-toggle-font`), `#dash-demo-mode-badge`, `#dash-outbox-badge`, `#dash-demo-orders-ledger`.
- **Dashboard Logic & Engines:**
  - `src/components/material-pricing-wizard.ts`, `src/components/milestone-timeline.ts`
  - `src/services/pricing.ts` (integer paise math & Rajasthan wage floor), `src/services/validation.ts`, `src/services/storage.ts` (`IdempotentOutbox`, `OfflineStorageQueue`), `src/services/shg.ts` (`simulateMemberDropoutSaga` & UPI split), `src/services/accessibility.ts`, `src/tour.ts`, `src/canvas-tools.js`
  - Demo initialization & dashboard handlers in `src/app.js`: `loadDemoDashboardData` (`L238-L352`), `replayDemoOutboxActions` (`L186`), `renderDashboard`, `renderCatalog`, `renderArtisanStudio`, `renderArtisanProfilePage`, `renderSettingsPage`, `setupAIChatAdvisor`, `setupWizardControls`, `setupInquiryModal`, `setupEnquiryFiltersAndResponseModal`.
  - Baseline visual regression reference: `qa/baseline/*.png` (all 27 PNGs at `375px`, `768px`, `1280px`).

### Shared Components / Dependencies Used by Both Public Site & Dashboard
- `src/styles/tokens.css` & `src/index.css` (`.craft-card`, `.btn-sage-primary`, `.btn-secondary-pill`, `.artisan-input`, `.artisan-dropzone`, typography & contrast/large-text rules)
- `src/router.ts` (`RouteName`, `parseCurrentLocation`, `navigateTo`, `buildFullPath`, `assetUrl`, `resolveApiUrl`)
- `src/services/auth.ts` (`authService`, `getDemoCredentials`, `getDashboardRouteForRole`, `isValidIndianMobile`, `artisan_demo_*` / `artisan_local_*` keys)
- `src/services/tiers.ts` (`getTierBadgeHTML`, `renderTierMeaningContentHTML`)
- `src/services/provenance.ts` (`signProvenanceRecord`, `verifyProvenanceRecord`, `renderQrToSvgString`)
- `src/i18n/index.ts`, `src/i18n/catalog-labels.ts`, `src/translations.js`
- `src/catalog-data.js` (`INITIAL_ARTISANS`, `INITIAL_PRODUCTS`, `CRAFT_CATEGORIES`, `INDIAN_STATES`)
- `#info-policy-modal` & `#toast-container` (`index.html:L2474-L2486`)

---

## 7. Data Model and Enquiry Flow

### Current Data Stores (4 Disconnected Paths)
1. **Static Seed Data (`src/catalog-data.js`):** Loaded into client `state.products` (6 items) and `state.artisans` (4 makers) on startup (`src/app.js:L55-L69`). Also duplicated to initialize Express `inMemoryProducts` & `inMemoryArtisans` (`server.ts:L74-L103`).
2. **Isolated Demo Persona (`public/data/demo-craftsman.json`):** Loaded into `state.myProducts` (5 products: 4 published, 1 draft), `state.inquiries` (3 enquiries), `state.demoOrders` (3 orders: B2C/B2B/SHG), `state.demoIncomeLedger` (6 months), and `state.currentArtisan` (`Meera Devi`, `demo-artisan-meera-devi`), persisted per-browser in `artisan_demo_products_v1`, `artisan_demo_inquiries_v1`, `artisan_demo_profile_v1`. Note: demo crafts stay out of public `state.products` unless `/artisan/demo-artisan-meera-devi` loads `demo-craftsman.json`.
3. **Browser `localStorage` & `IndexedDB` Fallbacks (`src/app.js:L159-L164`, `src/services/storage.ts`):**
   - Real local accounts: `artisan_local_accounts_v1`, `artisan_local_session_v1` (with `crypto.subtle` PBKDF2/SHA-256 salted digest in `auth.ts`!).
   - Non-demo overrides: `artisan_local_products_v1`, `artisan_local_my_products_v1`, `artisan_local_inquiries_v1`.
   - Provenance cache: `artisan_demo_provenance_records_v1`.
   - Offline pricing/catalog queue: IndexedDB `ArtisanHubOfflineDB` (`offline_products_queue`, `artisan_demo_outbox_v1`).
4. **Express RAM Store (`server.ts` — NOT running on GitHub Pages) & Partial Supabase Schema (`supabase/migrations/`):**
   - `server.ts` stores products, artisans, enquiries, and `contactMessages` strictly in process RAM (reset on restart); only `registeredAccounts` persists to `.data/accounts.json` (`server.ts:L37-L68`).
   - Supabase schema defines `artisans`, `material_benchmarks`, `products`, `profiles`, but `src/app.js` never queries Supabase for products, artisans, or enquiries—only `SupabaseArtisanService` (`src/services/supabase.ts`) talks to `material_benchmarks` and `products` from `material-pricing-wizard.ts`.

### Current Enquiry Flow (`#buyer-inquiry-modal` -> Dashboard / Buyer)
1. Visitor clicks **Send Enquiry** on `/product/:id` -> `openInquiryModal(product)` (`src/app.js:L3964`).
2. Submit handler (`L3901-L3961`) validates `buyerName` + `buyerPhone` (non-empty only; no phone/email regex) and attempts `POST /api/inquiries`.
3. **On GitHub Pages:** `/api/inquiries` returns HTTP `404` HTML (`!isJsonResponse(res)`), fails silently into client fallback, generates `id: inq-${Date.now()}`, pushes into `state.inquiries`, writes `artisan_local_inquiries_v1`, shows `"Enquiry sent"` toast (`inquirySuccess`), and updates the local browser's Buyer/Artisan views. **No email, WhatsApp, database row, or server notification is triggered.**
4. **On Local Express Dev:** `server.ts:L1068` pushes the enquiry into `inMemoryInquiries` RAM (never written to disk or Supabase) and returns `201`.

---

## 8. Claims Table and Statistics Table

### Statistics Table

| Metric / Number | Location (File & Line) | Exact Text Shown | Status / Verification | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `64.66 Lakh` | `index.html:L277-L281`, `locale-public.js:L36-L38` | `64.66 Lakh` — `Handloom & handicraft artisans across India` (`Source: Ministry of Textiles / PIB`) | **Verify date/scope.** Cited to Ministry of Textiles / PIB without year or combined-census breakup (~35.22L handloom + ~29.44L handicraft vs older ~31.45L/29L PIB releases). Note `statArtisansVal` uses static text instead of `.heritage-stat-counter`. | Verify exact PIB Press Release date & breakdown or footnote year; add date suffix (e.g. `PIB Release, <Year>`). |
| `64%` | `index.html:L285-L290`, `locale-public.js:L39-L40` | `64%` — `Women craftspeople leading home workshops` (`Source: Ministry of Textiles`) | **Unverified wording/figure.** Fourth All India Handloom Census reported ~72.29% female handloom weavers and ~56% female handicraft artisans per Development Commissioner (Handicrafts) Pehchan data; `64%` "leading home workshops" has no date or combined source URL. | Verify against official PIB/MoT citation (combined vs specific census) or replace with exact documented Ministry figure + year. |
| `₹7,987 Crore` | `index.html:L293-L297`, `locale-public.js:L41-L43` | `₹7,987 Crore` — `Rajasthan handicraft exports (FY24)` (`Source: EPCH–EY Report`) | **Needs citation confirmation.** Attributed to "EPCH–EY Report" for FY24; needs source link/report title check before public pitch. | Confirm exact EPCH–EY report citation & scope (state export share vs total handicraft export), or link citation in About/Footnotes. |
| `9 Indian Languages` | `index.html:L481`, `L2124`, `src/i18n/index.ts` | `9 Indian Languages` (`en`, `hi`, `bn`, `mr`, `ta`, `te`, `gu`, `kn`, `od`) | **Verified true (UI strings).** `i18n:check` passes 9 languages x 966 keys. *(Note: dynamic `/api/ai/translate` & Web Speech voice depend on browser voices & server Gemini availability).* | Accurate for static UI + canned demo; qualify voice/AI translation availability accurately. |
| `100%` / `4.9 / 5` | `index.html:L1925-L1930` (`#view-studio`) | `Fair Pay Share (Sample): 100%`, `Trust Rating (Sample): 4.9 / 5` | **Hidden hardcoded placeholder values** inside unreachable `#view-studio`. | Keep out of public views; remove or scope `#view-studio` in dashboard cleanup if ever touched later. |
| `₹950–₹2,400` / `₹450/day` (`₹56.25/hr`) | `src/services/pricing.ts:L40-L62`, `public/data/demo-craftsman.json:L36-L42` | `Rajasthan Living-Wage Floor: ₹56.25/hr (₹450/day)`, `Jaipur District Band: ₹950 – ₹2,400` | **App-internal reference config** inside Fair Pricing Assistant (`pricing.ts` comments explicitly say prototype/editable baseline). Not shown on public marketing pages. | Safe in Fair Pricing Studio as an editable reference baseline; clarify label ("Prototype / Editable Rajasthan Reference Floor"). |

### Claims Table

| Public Claim | Location | What Actually Happens Today | Gap / Risk | Action Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `"Discover authentic Indian handicrafts ... and connect directly with the people who create them"` / `"Zero hidden cuts / Direct"` | `index.html:L251`, `L355`, `L474`, `L495`, `L612` | Only 6 static showcase items exist (`INITIAL_PRODUCTS`); all 4 seeded artisans have blank `phone`/`email`, so **WhatsApp & Call links do not appear**; enquiry modal saves only to visitor `localStorage` on GitHub Pages. | **High:** Judges clicking any craft to contact an artisan see no WhatsApp/Call button and their enquiry never leaves their browser. | Seed realistic demo-safe or real pilot contact channel options / clearly persist & surface enquiries via Supabase + clarify prototype showcase status vs live onboarding. |
| `"Deterministic Living Wages ... calculated deterministically in paise"` | `index.html:L354-L355` | Deterministic integer-paise BoM & living-wage engine (`src/services/pricing.ts`) **genuinely exists** and passes Vitest (`tests/artisan.test.ts`), inside `/artisan/dashboard` (Fair Pricing tab). | **Minor wording gap:** Claim is true for the artisan studio calculator, though public pages show final prices without displaying a per-product Fair Price breakdown to buyers. | Optionally surface the transparent Fair Price breakdown badge/drawer on `/product/:id` to back up the claim publicly. |
| `"Signed Ed25519 QR seals verify origin"` & `T3 · Bill + Photo` badges | `index.html:L361`, cards in `app.js:L1306`, `L1478`, `L1537` | Ed25519 signing/QR **genuinely works** on Demo crafts (`public/data/demo-craftsman.json` + `src/services/provenance.ts`). However, all 6 public homepage/Explore crafts are unsigned (`Unverified Preview Seal`) yet still display hardcoded `"T3"` fallback badges. | **High credibility gap:** Public cards claim `"T3 · Bill + Photo"` while `/verify/prod-1` says `"Unverified Preview Seal"`. | Pre-sign or remove fake `"T3"` fallback from unverified/seeded items (`"Unverified / Showcase"` or genuine `"T1"` unless backed by evidence). |
| `"SHG collective orders connect rural workshops directly with global buyers"` | `index.html:L361`, `L495` | Inside Demo Dashboard, SHG collective pooling & dropout saga simulation (`src/services/shg.ts`) is an interactive **prototype simulation** (`"Prototype simulation"`, `"Demo Payments Disabled"`). No real SHG order checkout or payment split runs publicly. | **Medium:** Public hero copy makes live global SHG procurement sound operational in production. | Frame accurately on public site as pilot/SHG-ready studio capability, or link cleanly to demo showcase. |
| `"Catalog your handmade creations by voice in minutes"` / Voice Search | `index.html:L349`, `L495`, `L532`, `L598` | Voice search & studio voice input rely on browser Web Speech API (`SpeechRecognition`) and fallback to canned English/demo keywords (`"Pottery"`, `"Jaipur Blue Pottery"`). AI analysis hits Express `/api/ai/*` (offline on GitHub Pages, falls back cleanly only in Demo Mode). | **Low–Medium:** Works nicely in Chrome with mic permission & Demo Mode, degrades silently elsewhere. | Ensure graceful UI prompt when Web Speech is unavailable or offline. |
| `"No hidden middlemen / Zero hidden markups"` | `index.html:L355`, `L612`, `L771` | No payment processing, shipping, or tax/platform fee engine is implemented in production (`Demo Payments Disabled`). Direct buyer enquiries bypass marketplaces in concept, not yet end-to-end fulfillment. | **Low:** Reasonable mission statement if paired with "direct enquiry" phrasing rather than implied payment settlement. | Keep wording focused on "direct buyer-to-artisan enquiry with zero commission markup on listed price". |
| Privacy & Terms Modal + DPDP Consent (`index.html:L844-L850`, Footer modals) | `locale-public.js` & `index.html` | Consent notice appears on `/register`, and static info modal works; `SITE_CONFIG.contactEmail` for grievance/contact is currently `""`. | **Legal readiness:** DPDP consent without a published contact/grievance email or server-side deletion endpoint is incomplete for real public users. | Add a real support/grievance email in `SITE_CONFIG` before accepting real user signups. |

---

## 9. Routing Decision

- **Current State:** Client-side History API routing (`history.pushState`) anchored at `import.meta.env.BASE_URL` (`/Istart_Artisan/`), paired with `public/404.html` redirect hack for GitHub Pages.
- **Comparison:**
  - *Option A — Keep History API + `404.html` hack:* Clean URLs (`/explore`, `/product/prod-1`), preserves existing `<a href="/..." data-route="/...">` links and `sitemap.xml` URLs. Drawback: GitHub Pages serves HTTP `404` status on any direct reload/deep link before `404.html` JS runs; social share previews (`og:title` / `og:url`) on non-root URLs fail unfurling, and headless crawlers may treat `404` status codes negatively.
  - *Option B — Switch to Hash routing (`#/explore`):* Direct reloads always hit `/Istart_Artisan/index.html` with HTTP `200`, never hitting `404.html`. Drawback: changes all URLs/QR verification links (`/verify/:id` already encoded on printed stall cards / QR codes!) and breaks clean `sitemap.xml` URLs unless redirect support is maintained.
  - *Option C (Recommended if keeping GitHub Pages):* **Keep History API routing in `src/router.ts` as primary (preserving QR `/verify/:id` URLs and all routes), AND harden `public/404.html` + optional static route HTML copies at build time (or clean base-path handling if switching to custom domain/Vercel/Cloudflare later).** Even on `404.html`, current `404.html` works for single-project hosting (`/Istart_Artisan/`), and build-time copying of `dist/index.html` to `dist/explore/index.html`, `dist/about/index.html`, `dist/contact/index.html`, `dist/login/index.html`, `dist/register/index.html` eliminates `404` responses for top-level sitemap pages on GitHub Pages with zero runtime code complexity!
- **Recommendation for Session 2–4:** Preserve existing clean History URLs (`/`, `/explore`, `/product/:id`, `/artisan/:id`, `/verify/:id`, `/about`, `/contact`, `/login`, `/register`, `/buyer/dashboard`, `/artisan/dashboard`), ensure dynamic `<title>` and `<meta name="description">` update on client route transitions, and evaluate generating static fallback `index.html` files for top-level routes in Vite build/workflow so GitHub Pages returns `200 OK` on reloads.

---

## 10. Proposed Backend Changes (Listed Only — NOT Applied in Session 1)

1. **Harden Existing Supabase RLS & Eliminate Public PII Exposure (`supabase/migrations/`):**
   - Inspect `public.artisans` SELECT policy (`FOR SELECT USING (true)` from `20260928000000` still untouched by `20261130000000`): expose only a public view/RPC (`public_artisans_view`: `id, name, district_village, state, craft_specialty, bio, tier_code, has_gi_tag, is_public`) so `phone_number` and `owner_id` are not scrapable via anonymous REST `SELECT * FROM artisans`.
   - Ensure `products` table trigger/default sets `owner_id = auth.uid()` on INSERT (and `src/services/supabase.ts` passes `owner_id` explicitly), and add missing public showcase columns (`title`, `category`, `description`, `cultural_story`, `materials`, `final_price`, `origin_state`, `tier_code`, `has_gi_tag`, `provenance_sig`).
2. **Add Real Backend Persistence for Public Buyer Enquiries & Contact Messages (Only If Supabase Is Enabled in Production):**
   - Create `public.inquiries` table (`id, product_id, artisan_id, buyer_id nullable, buyer_name, buyer_phone, buyer_email, buyer_location, quantity, message, status CHECK IN ('new','responded','closed'), artisan_reply, created_at`) with RLS: `WITH CHECK (true)` or authenticated/rate-limited Edge Function for public buyer submission (or Edge Function/Turnstile anti-spam), `SELECT` / `UPDATE` restricted to `auth.uid() = artisan_owner_id` or `auth.uid() = buyer_id`.
   - Create `public.contact_messages` (insert-only public via Edge Function or restricted policy, read-only admin/service role) OR configure a static form endpoint (`Web3Forms` / `Formspree` / Supabase Edge Function) so `#public-contact-form` actually delivers messages instead of always reporting offline on GitHub Pages.
3. **Eliminate Unconfigured `/api/*` Network Noise in Static Builds:**
   - Gate Express fetches (`fetchProducts`, `fetchInquiries`, `/api/artisans/:id`, `/api/contact`, `/api/inquiries`) behind an explicit runtime check (`hasApiServer()`, true only when `VITE_API_BASE_URL` is set or running under local Express `server.ts`, NOT blindly on GitHub Pages), eliminating the 23 console `404`/`500` errors per session cleanly.
4. **Express `server.ts` Hardening (if still used in local/Node deployments):**
   - Currently `POST /api/products`, `POST /api/artisans`, `PUT /api/artisans/me`, `POST /api/sync/products`, `GET /api/inquiries`, and `PATCH /api/inquiries/:id` (`server.ts:L676-L1134`) only enforce ownership *if* an auth token happens to be supplied (`if (authUser && ...)`), allowing unauthenticated mutations when no `Authorization` header is sent! Require `getAuthenticatedAccount(req)` on write/private endpoints before any Express production use.

---

## 11. Risks

- **Dashboard Regression Risk (`src/app.js` 4,976 lines):** `src/app.js` mixes public site handlers, i18n refresh, demo state, and the entire Artisan Dashboard. Editing global styles (`src/index.css`), shared cards (`.craft-card`), or `src/app.js` without re-checking all 27 baseline screenshots risks subtle layout or functional breakage inside `#artisan-dashboard-shell`.
- **i18n Regression Risk (`npm run i18n:check`):** Changing/adding public headings or button text without adding matching keys to **all 9 languages** in `src/i18n/locale-public.js` will immediately fail `npm run lint` (`i18n-check.mjs`).
- **Demo Mode & Showcase Login Breakage Risk:** Judges rely on `/login` prefilling `meera.demo@artisan.example` / `DemoCraft@2026` cleanly and isolating demo state (`artisan_demo_*`) from real accounts (`artisan_local_*`). Any auth refactor must keep existing DOM IDs and demo isolation intact.
- **PWA Service Worker Caching Stale Builds (`src/sw.ts`):** `CACHE_NAME = 'artisan-offline-v3'` precaches `index.html`, bundles, and `demo-craftsman.json` cache-first; future public redesign updates may need a `CACHE_NAME` bump or `vite-plugin-pwa` `skipWaiting` check so returning visitors/judges don't see cached old UI.
- **Unverified Live Deployment State:** We could not verify live production `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` GitHub Actions repository variables or run Lighthouse against the external URL inside this local audit.

---

## 12. Questions for User

1. **Support Contact & Social Links (`src/site-config.js`):** Should we populate real support email, WhatsApp/phone helpline, and social media URLs for ARTISAN, or display a clear "iStart Rajasthan Pilot Desk" / form-based contact flow cleanly on `/contact` and footer without hidden empty columns?
2. **Public Contact Form Delivery on Static GitHub Pages:** How do you want `/contact` messages and `/product/:id` **Buyer Enquiries** delivered on the static GitHub Pages deployment — (a) Supabase database/Edge Function (requires your Supabase project URL/anon key configured in GitHub), (b) a free static form endpoint / `mailto:` fallback, or (c) transparent "Demo / Prototype Local Capture + Optional Live Endpoint" handling?
3. **Seeded Catalog Phone/WhatsApp & Tier T1–T4 Honesty:** All 4 seeded showcase artisans currently have blank phone numbers (hiding WhatsApp/Call) and unsigned products showing `"T3 · Bill + Photo"` badges that say `"Unverified Preview Seal"` on `/verify/:id`. Should public showcase items either (a) use honest **`Unverified Showcase` / `T1 Sample`** badges (keeping `"T3 + Ed25519 Verified"` strictly for cryptographically signed crafts like Meera Devi's), OR (b) pre-sign the showcase items with a documented demo/showcase key?
4. **Hero & Narrative Copy Cleanup:** Would you like us to tighten the duplicate copy across the Home Hero, About banner (`"Preserving Tradition. Creating Opportunities."`), Scrollytelling chapters, and `/about` page so each section has distinct value, and unify `CRAFT_CATEGORIES` in `/explore` so zero categories return empty 0-item results?
5. **Public Site Visual Direction & Statistics:** For the `64.66 Lakh`, `64%`, and `₹7,987 Crore` stat cards on the homepage, can you confirm or share the exact PIB / Ministry of Textiles / EPCH report dates/sources you have in your 7-slide iStart deck so we cite them verbatim (or adjust any unverified figure)?
