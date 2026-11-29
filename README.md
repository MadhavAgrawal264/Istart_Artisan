# ARTISAN — Voice-First Indian Handicraft Marketplace

ARTISAN connects traditional Indian craftspeople directly with buyers through an accessible, voice-first storefront and artisan studio, hosted statically on GitHub Pages (`madhavagrawal264.github.io/Istart_Artisan`).

## Demo mode

Visitors and judges can preview the existing **Artisan Dashboard** populated with **Meera Devi**'s Jaipur Blue Pottery sample data without affecting real registered accounts:

- **Sign In prefill**:
  - Opening the normal Sign In page (`/login`) automatically prefills the dedicated non-privileged demo sandbox credentials (**`meera.demo@artisan.example`** / **`DemoCraft@2026`**, overrideable via `VITE_DEMO_EMAIL` and `VITE_DEMO_PASSWORD`) with a **`Demo Account`** badge.
  - Users can edit or click **"Use my account"** at any time to sign in with their own registered account.
- **Unified Artisan Dashboard**:
  - Signing in with the demo credentials opens the regular `#artisan-dashboard-shell` (`/artisan/dashboard`) with Meera Devi's craft (`Jaipur Blue Pottery`), location (`Sanganer Craft Cluster, Jaipur, Rajasthan`), tier (`T3 – Tier 3 Verified`), products, enquiries, sample B2C/B2B/SHG orders, income ledger, Fair Pricing, AI Advisor, Profile, and Settings.
- **Data isolation & safety**:
  - Sample data lives in [`public/data/demo-craftsman.json`](public/data/demo-craftsman.json) and persists demo edits separately (`artisan_demo_*` `localStorage` keys) from real accounts.
  - Real payments, password changes, account credential edits, and external WhatsApp/email transactions are disabled in Demo Mode.
  - A **`DEMO MODE – Sample Data`** badge and **`Exit Demo`** button in the dashboard top bar return cleanly to `/login`.

## Local Development

```bash
npm install
npm run dev
```

To build and verify static output:

```bash
npm run build
```
