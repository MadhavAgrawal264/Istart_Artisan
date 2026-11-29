# 05 — Grounding Strategy in ARTISAN's Current Codebase & Long-Term Vision

## 1. Verified Current State of ARTISAN (from Direct Code Inspection)

Before proposing any industry strategy, strategic plans must honor what actually runs today versus what is partial or missing (`[Verified Fact]` via audit documented in [ARTISAN_V2_DEVELOPMENT.md](../ARTISAN_V2_DEVELOPMENT.md)):

| Capability Area | Actual Verified Reality in Current Repo | Implications for Business Strategy |
| :--- | :--- | :--- |
| **UI & UX Surfaces** | Rich public storefront (`/`, `/explore`, `/product/:id`, `/artisan/:id`) + full 10-item collapsible Artisan Dashboard (`#artisan-dashboard-shell`) already built in Tailwind v4 + HTML5/JS. | **Do not rebuild the UI.** Design strength already supports non-technical users, Hindi/regional toggles, and calm editorial storytelling. |
| **Persistence & Hosting** | `server.ts` stores accounts, products, profiles, and enquiries in **volatile RAM**; `.github/workflows/deploy.yaml` deploys static Vite files to GitHub Pages (where Express `/api/*` routes do not run); `.env` has no live keys locally. | **Immediate Blocker (`P0`):** Neither B2C transactions nor B2B onboarding can launch safely until persistent Postgres/Supabase storage + unified backend hosting are live. |
| **Security & Auth** | Express write routes (`PUT/DELETE /api/products/:id`, `PATCH /api/inquiries/:id`) and private reads skip ownership enforcement if `Authorization` is omitted; Supabase `artisans`/`products` RLS uses `USING (true)`. | **Must fix before public onboarding:** Any multi-artisan pilot risks cross-tenant tampering or buyer PII leakage until mandatory server auth & strict RLS are enforced. |
| **Media Storage** | Images convert to Base64 data URLs stored in JSON & browser `localStorage` (~5MB cap). | **Must fix before real catalog scale:** Uploading 5 smartphone photos per product will fail client storage unless migrated to object storage (Supabase Storage/S3/R2). |
| **Pricing & Offline Tools** | `calculateFairPriceSummary` (`src/services/pricing.ts`) accurately calculates Materials + Labour + Packaging + Other + Margin; `OfflineStorageQueue` (`src/services/storage.ts`) queues offline listings in IndexedDB; `validateMaterialCost` (`src/services/validation.ts`) exists but is unwired in Phase 2 wizard. | **Strongest Immediate Differentiator:** With minimal refactoring (wiring regional benchmarks, evidence uploads, and pricing history), ARTISAN already owns a pricing transparency core zero global competitors have. |
| **AI Capabilities** | Honest Gemini integration (`/api/ai/analyze-product`, `/chat`, `/translate`) returns `503` manual fallback when unconfigured; needs verification of live free-tier model IDs & rate limiting. | Keep AI as a **free assistive layer** with strict rate limits and manual resilience — never a brittle mandatory dependency. |

---

## 2. Strategic Positioning: Don't Compete as "Another Etsy Clone"

- `[Strategic Assessment]` Launching ARTISAN directly against Amazon, Flipkart, Meesho, and Etsy on paid B2C customer acquisition (`Meta/Google Ads`) is **capital-destructive** and unnecessary.
- **Where Competitors Are Weakest:**
  1. Helping low-literacy rural workshops turn raw craft work into structured, honestly priced, story-rich catalogs (**SaaS + AI Co-Pilot**).
  2. Proving authentic handmade origin + living-wage fairness with real evidence (**Trust Infrastructure** that counters Etsy's dropshipping backlash and marketplace replicas).
  3. Connecting verified artisan clusters cleanly to **high-AOV B2B wholesale/corporate gifting** and **multi-channel distribution (Direct WhatsApp + Public Storefront + ONDC Network)**.

---

## 3. Long-Term Vision: From Digital Catalog App → Trust Infrastructure & Operating System for Heritage Crafts

Over a 24–36 month horizon, ARTISAN can evolve across three compounding layers:

1. **Layer 1 — Artisan Workshop OS (Utility SaaS):**
   - Vernacular voice/photo cataloging, offline-first draft sync, fair-price & margin defense, GST/invoice/catalog PDF exports, and production capacity tracking.
2. **Layer 2 — Verifiable Provenance & Fair-Price Protocol (Trust Layer):**
   - Artisan KYC (e-Pehchan / cluster linkage), workshop/process photo proof, regional raw material price index, cost evidence validation, and verified-delivery reviews — issuing a tamper-evident **ARTISAN Craft Passport (QR + URL)** printable for fairs and packaging.
3. **Layer 3 — Multi-Rail B2B & Open Commerce Distribution:**
   - **Direct Trade:** Zero-commission direct storefront (`/artisan/:id`) and buyer-escrow checkout.
   - **B2B / Institutional RFQs:** Wholesale MOQ pricing tiers, custom corporate hospitality/gifting procurement with milestone payouts.
   - **Open Network Syndication:** Push verified catalogs out to **ONDC Buyer Apps** (and wholesale export buyers) from one single artisan dashboard.
