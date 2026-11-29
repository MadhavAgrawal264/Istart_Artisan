# ARTISAN — Voice-First Indian Handicraft Marketplace

ARTISAN connects traditional Indian craftspeople directly with buyers through an accessible, voice-first storefront and artisan studio, hosted statically on GitHub Pages (`madhavagrawal264.github.io/Istart_Artisan`).

## Demo mode

Visitors and judges can preview the full artisan workflow without signing up or requiring a backend server:

- **Entry points**:
  - Click **"Try Demo Craftsman"** on the homepage hero, Login page (`/login`), or Sign Up page (`/register`).
  - Or sign in on `/login` using the demo OTP box with **Phone `9000000001`** and **OTP `1234`** (a one-click **"Auto-fill"** button is provided).
- **Fictional persona**: **Meera Devi** (42), Jaipur blue pottery artisan and member of **Kalakar Mahila SHG**, verified at **Tier 3 (bill + photo evidence)**. Uses an illustrated SVG avatar and SVG craft illustrations (no real personal data or payments).
- **Where sample data lives**:
  - Static sample profile, tier scale, 5 products, bilingual Hindi/English voice listing template, fair-price defaults, sample orders (B2C, B2B bulk, SHG pooled), and 6-month income ledger are stored in [`public/data/demo-craftsman.json`](public/data/demo-craftsman.json).
  - Demo session state (`artisan_demo_craftsman_session_v1`), language preference (`en`/`hi`), fair-price adjustments, and voice-published sample products are stored locally in `localStorage`.
- **Exiting demo**: A persistent **"DEMO ACCOUNT – sample data"** banner appears at the top across every demo page with an **"Exit demo"** button that clears `localStorage` and returns to the normal storefront.

## Local Development

```bash
npm install
npx vite --port 5173
```

To build the static GitHub Pages bundle:

```bash
npm run build
```
