# 04 — Business Model & Strategic Partnerships Research

## 1. Pricing & Fee Constraints Verified from Competitors
- `[Verified Fact]` Rural artisans reject **high fixed monthly SaaS subscriptions** like Shopify Basic (`₹1,994/mo + 18% GST + 2% gateway + plugin costs`), which exceed what a low-volume craft workshop can risk upfront.
- `[Verified Fact]` Traditional marketplaces charge **6.5%–15%+** (Etsy 6.5% + 3%–4% payment + 12%–15% ads + $0.20 listing; GoCoop 10%–15%; Amazon Karigar <=8% + closing + Easy Ship). Meanwhile ONDC proves low-friction network discovery is possible around **4%–8%** combined network + buyer/seller app fees (`₹1.50` flat network fee on orders > ₹250).
- `[Verified Fact]` **Faire's hybrid "0% Direct / 15% Marketplace Discovery"** model demonstrates the strongest alignment between platform incentives and seller trust: charge **0% (or payment gateway cost only)** when artisans bring their own buyers, and charge only when the platform brings **net-new demand**!

---

## 2. Recommended Sustainable Revenue Model for ARTISAN `[Strategic Recommendation]`

To stay faithful to ARTISAN's mission ("zero middleman squeeze") while achieving commercial sustainability without forcing artisans into upfront subscriptions:

| Revenue Stream | Target Payer | Pricing Structure (Recommended) | Why It Works & Guardrails |
| :--- | :--- | :--- | :--- |
| **1. Core Artisan Studio Tools** | Individual Artisans | **₹0 Free Core Tier** (Digital catalog, Fair Pricing calculator, QR Stall Card, 1-on-1 enquiries) | Eliminates adoption barrier for non-technical rural craftspeople (`[Verified Fit]` vs Shopify ₹1,994/mo friction). |
| **2. Net-New B2B & Escrow Commission** | Buyers / Platform Transactions | **0% on Direct Artisan-Brought Leads**; **8%–12% B2B Discovery / Managed Order Fee** (paid or transparently structured on platform-matched corporate/export/B2B orders) | Mirrors Faire/GoCoop hybrid trust model: ARTISAN earns *only* when it generates verified sales and protects escrow delivery. |
| **3. Buyer Protection / Authenticity Verification Fee** | B2C & B2B Buyers | Small transparent **Buyer Trust & Escrow Service Fee (~2%–4%)** OR bundled into Buyer-side order total on verified handmade orders | Artisans visibly keep **100% of their calculated Fair Price** without secret deductions; buyers happily pay for verified authenticity + dispute protection (`[Hypothesis to validate in Stage 2]`). |
| **4. Organization / Cooperative / Export SaaS Tier** | NGOs, SHGs, Craft Brands, Exporters | **SaaS Subscription / Per-Seat Cluster Portal** (e.g., ₹2,500–₹10,000/month for managing 50–500 artisans, bulk capacity tracking, export invoices, ONDC catalog push) | Existing DB (`profiles.account_type`) already anticipates `'organization'`; institutional buyers/NGOs have budgets that rural individuals do not. |
| **5. Logistics Aggregation Margin (Optional)** | Shipping Pass-Through | Pass-through courier aggregation (e.g., Shiprocket / Delhivery / ONDC logistics partners) with small platform bulk-discount spread | Replicates Meesho's self-sustaining logistics unit economics *without* forcing race-to-the-bottom product discounting. |

> [!IMPORTANT]
> Any monetization tier introduced later must preserve strict AI quota cost controls (rate-limiting Gemini calls on the free artisan tier) so server-side AI expenses never scale unboundedly on free accounts.

---

## 3. High-Leverage Strategic Partnerships

1. **SHG Federations & Livelihood Missions (NRLM / SRLMs / ODOP):**
   - Partnering with state *One District One Product (ODOP)* cells and rural Self-Help Groups (modeled on Flipkart Samarth's NRLM MoUs) unlocks bulk artisan onboarding with zero paid customer acquisition cost (`CAC`) and builds grassroots trust via field coordinators `[Verified Analog — Flipkart Samarth / PIB]`.
2. **Authenticity & Ethical Standards Bodies (AIACA Craftmark, WFTO India, Nest):**
   - Integrate verified credential badges backed by existing audit frameworks (e.g., recording Craftmark/e-Pehchan ID or Nest home-workshop standards inside ARTISAN V2 `artisan_verifications` rather than inventing an uncredited badge) `[Strategic Recommendation]`.
3. **ONDC Seller Network Enablement:**
   - Acting as an artisan-friendly catalog/fair-pricing front-end that syndicates verified listings onto **ONDC** (via Seller Network APIs, alongside eSaras/Mystore models) gives micro-artisans multi-app discovery at **4%–8%** total fee friction instead of building isolated ad-dependent B2C traffic from zero `[Verified Analog — ONDC fee docs]`.
4. **Fair Micro-Credit & Banking Linkage (PM Vishwakarma / Mudra Banks / Cooperative NBFCs):**
   - Standardized Fair Pricing History + Verified Order History (`orders` + `material_cost_evidence`) creates real cash-flow records that rural artisans currently lack when applying for collateral-free working-capital loans `[Validated Pain Point — Section 02]`.
5. **B2B Interior, Boutique Hospitality & Corporate Gifting Buyers:**
   - Curated festival gifting (Diwali/Earth Day/CSR kits) and boutique hotel procurement in India & US/EU diaspora markets (highest growth B2B segment cited in IMARC) drive higher average order values (`AOV`) than single-unit D2C crafts.
