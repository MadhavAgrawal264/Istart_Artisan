/**
 * ARTISAN – Static Demo Craftsman Experience ("Meera Devi")
 *
 * 100% static & GitHub Pages compatible: loads sample data from
 * public/data/demo-craftsman.json and persists demo session state in localStorage.
 * No real authentication, personal data, or payment gateways.
 */

import { buildFullPath } from "./router.ts";

export type DemoLang = "en" | "hi";
export type DemoSection =
  | "all"
  | "profile"
  | "products"
  | "voice"
  | "fair-price"
  | "qr"
  | "orders"
  | "ledger";

export interface DemoProduct {
  id: string;
  artKey: string;
  titleEn: string;
  titleHi: string;
  categoryEn: string;
  categoryHi: string;
  price: number;
  leadTimeDays: number;
  tier: string;
  batchCode: string;
  clusterOfficerVerified?: boolean;
  officerNameEn?: string;
  officerNameHi?: string;
  materialNoteEn?: string;
  materialNoteHi?: string;
  isVoicePublished?: boolean;
}

interface DemoTierDef {
  code: string;
  nameEn: string;
  nameHi: string;
  descEn: string;
  descHi: string;
}

interface DemoOrder {
  id: string;
  type: string;
  typeLabelEn: string;
  typeLabelHi: string;
  buyerEn: string;
  buyerHi: string;
  itemsEn: string;
  itemsHi: string;
  amount: number;
  statusEn: string;
  statusHi: string;
  statusTone: string;
  noteEn: string;
  noteHi: string;
}

interface DemoDataset {
  demoMeta: {
    disclaimerEn: string;
    disclaimerHi: string;
    demoCredentials: { phone: string; otp: string };
  };
  persona: {
    id: string;
    nameEn: string;
    nameHi: string;
    age: number;
    initials: string;
    craftEn: string;
    craftHi: string;
    locationEn: string;
    locationHi: string;
    clusterEn: string;
    clusterHi: string;
    languagesEn: string;
    languagesHi: string;
    shgEn: string;
    shgHi: string;
    shgMembersCount: number;
    yearsExperience: number;
    tier: number;
    tierCode: string;
    tierLabelEn: string;
    tierLabelHi: string;
    tierDescriptionEn: string;
    tierDescriptionHi: string;
  };
  tiers: DemoTierDef[];
  products: DemoProduct[];
  voiceListingSample: {
    spokenTranscriptHi: string;
    spokenTranscriptEn: string;
    generatedListing: DemoProduct & { descHi: string; descEn: string };
  };
  fairPriceDefaults: {
    productNameEn: string;
    productNameHi: string;
    clayCost: number;
    glazeCost: number;
    labourHours: number;
    hourlyWageRate: number;
    kilnFuelCost: number;
    stateWageFloorDaily: number;
    districtBandMin: number;
    districtBandMax: number;
    proposedSellingPrice: number;
  };
  orders: DemoOrder[];
  incomeLedger: {
    currency: string;
    totalSixMonthEarnings: number;
    activeOrdersShare: number;
    months: { labelEn: string; labelHi: string; amount: number }[];
  };
}

interface DemoSessionState {
  active: boolean;
  lang: DemoLang;
  activeSection: DemoSection;
  voiceStage: "idle" | "listening" | "ready" | "published";
  voiceTitleEn: string;
  voiceTitleHi: string;
  voicePrice: number;
  selectedQrProductId: string;
  publishedProducts: DemoProduct[];
  fairPrice: {
    clayCost: number;
    glazeCost: number;
    labourHours: number;
    hourlyWageRate: number;
    kilnFuelCost: number;
    proposedSellingPrice: number;
  };
}

const DEMO_STORAGE_KEY = "artisan_demo_craftsman_session_v1";

let cachedDataset: DemoDataset | null = null;
let sessionState: DemoSessionState | null = null;
let voiceTimerId: number | null = null;
let isReadingSpeech = false;
let onExitCallback: (() => void) | null = null;
let onNavigatePublicCallback: ((path: string) => void) | null = null;

function createDefaultSession(data?: DemoDataset | null): DemoSessionState {
  const fp = data?.fairPriceDefaults;
  const voice = data?.voiceListingSample?.generatedListing;
  return {
    active: false,
    lang: "en",
    activeSection: "all",
    voiceStage: "idle",
    voiceTitleEn: voice?.titleEn || "Handcrafted Peacock Motif Blue Pottery Lantern & Bud Vase Set",
    voiceTitleHi: voice?.titleHi || "हाथ से बना मोर डिज़ाइन ब्लू पॉटरी लालटेन और फूलदान सेट",
    voicePrice: voice?.price || 1200,
    selectedQrProductId: data?.products?.[0]?.id || "bp-vase-01",
    publishedProducts: [],
    fairPrice: {
      clayCost: fp?.clayCost ?? 210,
      glazeCost: fp?.glazeCost ?? 165,
      labourHours: fp?.labourHours ?? 6.5,
      hourlyWageRate: fp?.hourlyWageRate ?? 95,
      kilnFuelCost: fp?.kilnFuelCost ?? 180,
      proposedSellingPrice: fp?.proposedSellingPrice ?? 1450,
    },
  };
}

function loadSession(): DemoSessionState {
  if (sessionState) return sessionState;
  const fallback = createDefaultSession(cachedDataset);
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      sessionState = fallback;
      return sessionState;
    }
    const parsed = JSON.parse(raw);
    sessionState = {
      ...fallback,
      ...parsed,
      fairPrice: { ...fallback.fairPrice, ...(parsed.fairPrice || {}) },
      publishedProducts: Array.isArray(parsed.publishedProducts) ? parsed.publishedProducts : [],
    };
  } catch {
    sessionState = fallback;
  }
  return sessionState!;
}

function saveSession(): void {
  if (!sessionState) return;
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(sessionState));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function isDemoSessionActive(): boolean {
  return Boolean(loadSession().active);
}

export async function loadDemoDataset(): Promise<DemoDataset> {
  if (cachedDataset) return cachedDataset;
  const url = buildFullPath("/data/demo-craftsman.json");
  const response = await fetch(url, { cache: "no-cache" });
  if (!response.ok) {
    throw new Error(`Unable to load demo craftsman data (${response.status})`);
  }
  cachedDataset = (await response.json()) as DemoDataset;
  // Hydrate missing defaults if session was initialized before dataset load
  const s = loadSession();
  if (!s.selectedQrProductId && cachedDataset.products[0]) {
    s.selectedQrProductId = cachedDataset.products[0].id;
  }
  return cachedDataset;
}

export function registerDemoCallbacks(opts: {
  onExit: () => void;
  onNavigatePublic: (path: string) => void;
}): void {
  onExitCallback = opts.onExit;
  onNavigatePublicCallback = opts.onNavigatePublic;
}

export function activateDemoSession(): void {
  const s = loadSession();
  s.active = true;
  saveSession();
  syncDemoBanner();
}

export function exitDemoSession(): void {
  stopSpeechPlayback();
  if (voiceTimerId !== null) {
    window.clearTimeout(voiceTimerId);
    voiceTimerId = null;
  }
  sessionState = createDefaultSession(cachedDataset);
  sessionState.active = false;
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore
  }
  syncDemoBanner();
  if (onExitCallback) onExitCallback();
}

export function syncDemoBanner(currentRouteName?: string): void {
  const banner = document.getElementById("demo-mode-banner");
  if (!banner) return;
  const s = loadSession();
  const show = s.active;
  banner.classList.toggle("hidden", !show);
  if (!show) return;

  const badge = document.getElementById("demo-banner-badge");
  const personaEl = document.getElementById("demo-banner-persona");
  const studioLink = document.getElementById("demo-banner-studio-link");
  const exitBtn = document.getElementById("demo-banner-exit-btn");
  const isHi = s.lang === "hi";

  if (badge) {
    badge.textContent = isHi ? "डेमो खाता – नमूना डेटा" : "DEMO ACCOUNT – sample data";
  }
  if (personaEl) {
    personaEl.textContent = isHi
      ? "मीरा देवी · जयपुर ब्लू पॉटरी · टियर 3"
      : "Meera Devi · Jaipur Blue Pottery · Tier 3";
  }
  if (studioLink) {
    studioLink.textContent = isHi ? "डेमो स्टूडियो खोलें" : "Demo Studio";
    studioLink.classList.toggle("hidden", currentRouteName === "demo-craftsman");
  }
  if (exitBtn) {
    exitBtn.textContent = isHi ? "डेमो से बाहर निकलें" : "Exit demo";
  }
}

export function setupGlobalDemoControls(): void {
  document.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const trigger = target.closest("[data-demo-craftsman-trigger]");
    if (trigger) {
      e.preventDefault();
      activateDemoSession();
      if (onNavigatePublicCallback) {
        onNavigatePublicCallback("/demo-craftsman");
      }
      return;
    }

    if (target.closest("#demo-banner-exit-btn")) {
      e.preventDefault();
      exitDemoSession();
    }
  });

  // Demo OTP card controls on /login
  const autoFillBtn = document.getElementById("login-demo-autofill-btn");
  const verifyBtn = document.getElementById("login-demo-verify-btn");
  const phoneInput = document.getElementById("demo-otp-phone") as HTMLInputElement | null;
  const otpInput = document.getElementById("demo-otp-code") as HTMLInputElement | null;
  const errBox = document.getElementById("demo-login-error-box");

  autoFillBtn?.addEventListener("click", () => {
    if (phoneInput) phoneInput.value = "9000000001";
    if (otpInput) otpInput.value = "1234";
    errBox?.classList.add("hidden");
    verifyBtn?.focus();
  });

  verifyBtn?.addEventListener("click", () => {
    const phone = (phoneInput?.value || "").replace(/\D/g, "");
    const otp = (otpInput?.value || "").trim();
    if (phone !== "9000000001" || otp !== "1234") {
      if (errBox) {
        errBox.textContent = "Please use demo phone 9000000001 and OTP 1234 (or click Auto-fill).";
        errBox.classList.remove("hidden");
      }
      return;
    }
    errBox?.classList.add("hidden");
    activateDemoSession();
    if (onNavigatePublicCallback) {
      onNavigatePublicCallback("/demo-craftsman");
    }
  });
}

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInr(val: number): string {
  return `₹${Math.round(Number(val) || 0).toLocaleString("en-IN")}`;
}

function stopSpeechPlayback(): void {
  isReadingSpeech = false;
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}

function renderMeeraAvatarSvg(): string {
  return `
    <svg viewBox="0 0 96 96" class="w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-2xl border-2 border-[#B8C77B] bg-[#DCE5C5]/40" role="img" aria-label="Illustrated avatar of Meera Devi">
      <defs>
        <linearGradient id="meera-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#DCE5C5"/>
          <stop offset="100%" stop-color="#EBC5A9"/>
        </linearGradient>
      </defs>
      <rect width="96" height="96" rx="18" fill="url(#meera-bg)"/>
      <!-- Decorative Jaipur pottery floral halo -->
      <circle cx="48" cy="44" r="34" fill="none" stroke="#2B5B84" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.55"/>
      <!-- Illustrated silhouette + pallu drape (non-photographic) -->
      <path d="M18 92 C20 71, 32 64, 48 64 C64 64, 76 71, 78 92 Z" fill="#2B5B84"/>
      <path d="M26 92 C29 76, 40 70, 52 70 C59 70, 66 73, 70 92 Z" fill="#3F4D22" opacity="0.9"/>
      <circle cx="48" cy="40" r="14" fill="#F4D3B8" stroke="#292929" stroke-width="1.5"/>
      <path d="M33 40 C33 25, 63 25, 63 40 C60 32, 36 32, 33 40 Z" fill="#292929"/>
      <circle cx="48" cy="34" r="1.8" fill="#B64926"/>
      <rect x="33" y="68" width="30" height="18" rx="9" fill="#FAFAF8" stroke="#B8C77B" stroke-width="1.5"/>
      <text x="48" y="81" text-anchor="middle" font-family="Lora, serif" font-size="11" font-weight="700" fill="#292929">MD</text>
    </svg>
  `;
}

function renderProductIllustrationSvg(artKey: string): string {
  const palette = {
    cobalt: "#1E4D7B",
    turquoise: "#3B8EA5",
    cream: "#FAFAF8",
    peach: "#EBC5A9",
    sage: "#DCE5C5",
  };
  if (artKey === "teaset") {
    return `
      <svg viewBox="0 0 180 120" class="w-full h-36 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]" aria-hidden="true">
        <rect width="180" height="120" rx="14" fill="${palette.cream}"/>
        <ellipse cx="90" cy="96" rx="60" ry="9" fill="${palette.sage}"/>
        <path d="M52 56 C52 40, 88 40, 88 56 L84 88 C84 92, 56 92, 56 88 Z" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.5"/>
        <path d="M88 52 C99 48, 102 68, 86 72" fill="none" stroke="${palette.cobalt}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M54 58 L41 48" stroke="${palette.cobalt}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="70" cy="68" r="8" fill="${palette.turquoise}" opacity="0.28"/>
        <circle cx="70" cy="68" r="3" fill="${palette.cobalt}"/>
        <path d="M110 66 L136 66 L131 88 L115 88 Z" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.2"/>
        <path d="M135 69 C142 69, 142 80, 133 81" fill="none" stroke="${palette.cobalt}" stroke-width="2"/>
        <circle cx="123" cy="77" r="3.5" fill="${palette.turquoise}"/>
      </svg>`;
  }
  if (artKey === "tiles") {
    return `
      <svg viewBox="0 0 180 120" class="w-full h-36 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]" aria-hidden="true">
        <rect width="180" height="120" rx="14" fill="${palette.cream}"/>
        <g transform="translate(46,16)">
          <rect x="0" y="0" width="40" height="40" rx="5" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2"/>
          <circle cx="20" cy="20" r="10" fill="${palette.turquoise}" opacity="0.35"/>
          <path d="M20 8 L24 20 L20 32 L16 20 Z" fill="${palette.cobalt}"/>
          <rect x="48" y="0" width="40" height="40" rx="5" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2"/>
          <circle cx="68" cy="20" r="9" fill="${palette.peach}"/>
          <circle cx="68" cy="20" r="4" fill="${palette.cobalt}"/>
          <rect x="0" y="48" width="40" height="40" rx="5" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2"/>
          <circle cx="20" cy="68" r="9" fill="${palette.peach}"/>
          <circle cx="20" cy="68" r="4" fill="${palette.cobalt}"/>
          <rect x="48" y="48" width="40" height="40" rx="5" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2"/>
          <circle cx="68" cy="68" r="10" fill="${palette.turquoise}" opacity="0.35"/>
          <path d="M56 68 L68 64 L80 68 L68 72 Z" fill="${palette.cobalt}"/>
        </g>
      </svg>`;
  }
  if (artKey === "planter") {
    return `
      <svg viewBox="0 0 180 120" class="w-full h-36 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]" aria-hidden="true">
        <rect width="180" height="120" rx="14" fill="${palette.cream}"/>
        <ellipse cx="90" cy="98" rx="44" ry="8" fill="${palette.sage}"/>
        <path d="M88 52 C80 34, 65 28, 62 18 C75 20, 86 30, 90 48 Z" fill="#3F4D22"/>
        <path d="M90 52 C98 30, 114 24, 120 16 C116 32, 102 42, 92 52 Z" fill="#B8C77B"/>
        <path d="M62 52 L118 52 L108 94 L72 94 Z" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.5"/>
        <line x1="65" y1="66" x2="115" y2="66" stroke="${palette.turquoise}" stroke-width="2"/>
        <line x1="68" y1="80" x2="112" y2="80" stroke="${palette.cobalt}" stroke-width="2"/>
        <circle cx="90" cy="73" r="4" fill="${palette.cobalt}"/>
      </svg>`;
  }
  if (artKey === "coasters") {
    return `
      <svg viewBox="0 0 180 120" class="w-full h-36 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]" aria-hidden="true">
        <rect width="180" height="120" rx="14" fill="${palette.cream}"/>
        <circle cx="64" cy="60" r="28" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.2"/>
        <circle cx="64" cy="60" r="18" fill="${palette.turquoise}" opacity="0.25" stroke="${palette.cobalt}" stroke-dasharray="3 2"/>
        <circle cx="64" cy="60" r="5" fill="${palette.cobalt}"/>
        <circle cx="114" cy="62" r="28" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.2"/>
        <circle cx="114" cy="62" r="18" fill="${palette.peach}" opacity="0.45" stroke="${palette.cobalt}" stroke-dasharray="3 2"/>
        <circle cx="114" cy="62" r="5" fill="${palette.cobalt}"/>
      </svg>`;
  }
  return `
    <svg viewBox="0 0 180 120" class="w-full h-36 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]" aria-hidden="true">
      <rect width="180" height="120" rx="14" fill="${palette.cream}"/>
      <ellipse cx="90" cy="100" rx="42" ry="7" fill="${palette.sage}"/>
      <path d="M76 24 L104 24 L100 38 C118 46, 122 72, 106 96 L74 96 C58 72, 62 46, 80 38 Z" fill="#FFFFFF" stroke="${palette.cobalt}" stroke-width="2.5"/>
      <path d="M72 62 Q90 50 108 62 Q90 78 72 62 Z" fill="${palette.turquoise}" opacity="0.32"/>
      <circle cx="90" cy="64" r="7" fill="${palette.cobalt}"/>
      <circle cx="77" cy="70" r="3.5" fill="${palette.turquoise}"/>
      <circle cx="103" cy="70" r="3.5" fill="${palette.turquoise}"/>
    </svg>`;
}

// ============================================================================
// Pure TypeScript Client-Side QR Encoder (ISO-18004 Version 4-L, 33x33)
// Generates genuine scannable QR SVGs for provenance URLs up to 78 UTF-8 bytes
// ============================================================================
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildRsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function encodeQrVersion4L(payload: string): boolean[][] {
  const SIZE = 33;
  const DATA_CODEWORDS = 80;
  const EC_CODEWORDS = 20;

  const bytes = Array.from(new TextEncoder().encode(payload)).slice(0, DATA_CODEWORDS - 2);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = DATA_CODEWORDS * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    dataCw.push(val);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCw.length < DATA_CODEWORDS) {
    dataCw.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Reed-Solomon error correction
  const gen = buildRsGenerator(EC_CODEWORDS);
  const rem = [...dataCw, ...new Array(EC_CODEWORDS).fill(0)];
  for (let i = 0; i < DATA_CODEWORDS; i++) {
    const coef = rem[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        rem[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  const allCodewords = [...dataCw, ...rem.slice(DATA_CODEWORDS)];
  const streamBits: number[] = [];
  for (const cw of allCodewords) {
    for (let b = 7; b >= 0; b--) streamBits.push((cw >> b) & 1);
  }
  while (streamBits.length < allCodewords.length * 8 + 7) streamBits.push(0);

  const grid: (boolean | null)[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  const reserved: boolean[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));

  const setModule = (r: number, c: number, dark: boolean, lock = true) => {
    if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) return;
    grid[r][c] = dark;
    if (lock) reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) continue;
        const isSeparator = r === -1 || r === 7 || c === -1 || c === 7;
        const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, !isSeparator && (isOuter || isInner));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, SIZE - 7);
  placeFinder(SIZE - 7, 0);

  // Version 4 alignment pattern center at (26, 26)
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
      setModule(26 + r, 26 + c, dark);
    }
  }

  // Timing patterns
  for (let i = 8; i < SIZE - 8; i++) {
    setModule(6, i, i % 2 === 0);
    setModule(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setModule(SIZE - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][SIZE - 1 - i] = true;
    reserved[SIZE - 1 - i][8] = true;
  }

  // Place data bits (zigzag upwards/downwards)
  let bitIdx = 0;
  let goingUp = true;
  for (let col = SIZE - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < SIZE; step++) {
      const r = goingUp ? SIZE - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < streamBits.length ? streamBits[bitIdx++] === 1 : false;
          // Apply mask 0: (r + c) % 2 === 0
          const masked = (r + c) % 2 === 0 ? !bit : bit;
          grid[r][c] = masked;
        }
      }
    }
    goingUp = !goingUp;
  }

  // Format information for EC Level L (01) + Mask 0 (000) -> 15 bits: 111011111000100
  const fmtBits = "111011111000100";
  for (let i = 0; i < 15; i++) {
    const dark = fmtBits[i] === "1";
    // Top-left horizontal & bottom-left vertical
    if (i < 6) setModule(8, i, dark, true);
    else if (i === 6) setModule(8, 7, dark, true);
    else if (i === 7) setModule(8, 8, dark, true);
    else setModule(14 - i, 8, dark, true);

    if (i < 7) setModule(SIZE - 1 - i, 8, dark, true);
    else setModule(8, SIZE - 15 + i, dark, true);
  }

  return grid.map(row => row.map(Boolean));
}

function renderQrSvg(payload: string, productTitle: string): string {
  const matrix = encodeQrVersion4L(payload);
  const quiet = 3;
  const total = matrix.length + quiet * 2;
  let rects = "";
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix.length; c++) {
      if (matrix[r][c]) {
        rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#292929"/>`;
      }
    }
  }
  return `<svg id="demo-qr-svg-graphic" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" class="w-44 h-44 sm:w-48 sm:h-48 mx-auto rounded-2xl border border-[#E6E4DD] bg-white p-2 shadow-2xs" role="img" aria-label="${escapeHtml(`Provenance QR code for ${productTitle}`)}"><rect width="${total}" height="${total}" fill="#FFFFFF"/>${rects}</svg>`;
}

export async function renderDemoCraftsmanDashboard(): Promise<void> {
  const shell = document.getElementById("demo-craftsman-shell");
  if (!shell) return;

  activateDemoSession();
  const s = loadSession();
  let data: DemoDataset;
  try {
    data = await loadDemoDataset();
  } catch (err) {
    shell.innerHTML = `<div class="max-w-xl mx-auto p-8 my-12 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3"><h2 class="font-serif text-xl font-bold">Unable to load sample data</h2><p class="text-sm text-[#5C5C57]">${escapeHtml(String(err))}</p></div>`;
    return;
  }

  const isHi = s.lang === "hi";
  const t = (en: string, hi: string) => (isHi ? hi : en);
  const allProducts = [...data.products, ...s.publishedProducts];
  const selectedQrProduct =
    allProducts.find(p => p.id === s.selectedQrProductId) || allProducts[0];

  // Fair price math
  const fp = s.fairPrice;
  const materialFuelTotal = fp.clayCost + fp.glazeCost + fp.kilnFuelCost;
  const labourCost = Math.round(fp.labourHours * fp.hourlyWageRate);
  const dailyEquivalentRate = fp.labourHours > 0 ? Math.round((labourCost / fp.labourHours) * 8) : 0;
  const stateFloorPerDay = data.fairPriceDefaults.stateWageFloorDaily;
  const stateFloorMeets = dailyEquivalentRate >= stateFloorPerDay;
  const breakEvenCost = materialFuelTotal + labourCost;
  const suggestedFairPrice = Math.max(
    Math.round(breakEvenCost * 1.25),
    data.fairPriceDefaults.districtBandMin
  );
  const bandMin = data.fairPriceDefaults.districtBandMin;
  const bandMax = data.fairPriceDefaults.districtBandMax;
  const priceBelowFloor = fp.proposedSellingPrice < Math.max(bandMin, breakEvenCost);
  const priceAboveBand = fp.proposedSellingPrice > bandMax;
  const isWithinBand = !priceBelowFloor && !priceAboveBand && stateFloorMeets;

  const qrPayload = `https://madhavagrawal264.github.io/Istart_Artisan/#qr=${selectedQrProduct.batchCode}`;
  const maxMonthAmount = Math.max(...data.incomeLedger.months.map(m => m.amount), 1);

  const navItems: { id: DemoSection; labelEn: string; labelHi: string }[] = [
    { id: "all", labelEn: "Overview (All 8)", labelHi: "सभी अनुभाग (8)" },
    { id: "profile", labelEn: "Profile & Tier", labelHi: "प्रोफ़ाइल व टियर" },
    { id: "products", labelEn: "My Products", labelHi: "मेरे उत्पाद" },
    { id: "voice", labelEn: "Voice Listing", labelHi: "आवाज़ से लिस्टिंग" },
    { id: "fair-price", labelEn: "Fair-Price Check", labelHi: "उचित मूल्य जांच" },
    { id: "qr", labelEn: "QR Provenance", labelHi: "QR प्रमाणन" },
    { id: "orders", labelEn: "Orders", labelHi: "ऑर्डर" },
    { id: "ledger", labelEn: "Income Ledger", labelHi: "आय बहीखाता" },
  ];

  const showSection = (id: DemoSection) => s.activeSection === "all" || s.activeSection === id;

  shell.innerHTML = `
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <!-- Top Demo Dashboard Bar -->
      <header class="bg-white rounded-3xl border border-[#E6E4DD] p-4 sm:p-6 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-serif font-bold text-lg tracking-wider text-[#292929] uppercase">ARTISAN</span>
            <span class="px-2.5 py-1 rounded-full bg-[#EBC5A9] text-[#292929] text-[11px] font-bold uppercase tracking-wide">
              ${t("DEMO ACCOUNT – sample data", "डेमो खाता – नमूना डेटा")}
            </span>
          </div>
          <h1 class="font-serif text-2xl sm:text-3xl font-bold text-[#292929]">
            ${t(`Namaste, ${data.persona.nameEn}!`, `नमस्ते, ${data.persona.nameHi}!`)}
          </h1>
          <p class="text-xs sm:text-sm text-[#5C5C57]">
            ${t(data.demoMeta.disclaimerEn, data.demoMeta.disclaimerHi)}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- 8. Language Switcher: English / Hindi -->
          <div class="inline-flex rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] p-1" role="group" aria-label="${t("Language switcher", "भाषा बदलें")}">
            <button type="button" id="demo-lang-en" aria-pressed="${!isHi}"
              class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${!isHi ? "bg-[#3F4D22] text-white" : "text-[#292929] hover:bg-[#DCE5C5]/60"}">
              English
            </button>
            <button type="button" id="demo-lang-hi" aria-pressed="${isHi}"
              class="min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${isHi ? "bg-[#3F4D22] text-white" : "text-[#292929] hover:bg-[#DCE5C5]/60"}">
              हिन्दी
            </button>
          </div>

          <button type="button" id="demo-btn-browse-public"
            class="min-h-[44px] px-4 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] hover:bg-[#DCE5C5]/60 text-xs font-semibold text-[#292929] cursor-pointer transition-colors">
            ${t("Browse Public Storefront", "सार्वजनिक स्टोर देखें")}
          </button>

          <button type="button" id="demo-shell-exit-btn"
            class="min-h-[44px] px-4 py-2 rounded-xl bg-[#EBC5A9] hover:bg-[#e1b594] text-xs font-bold text-[#292929] cursor-pointer transition-colors">
            ${t("Exit demo", "डेमो से बाहर निकलें")}
          </button>
        </div>
      </header>

      <!-- Responsive Section Jump / Filter Navigation (Mobile-first scrollable pills) -->
      <nav aria-label="${t("Demo dashboard sections", "डेमो डैशबोर्ड अनुभाग")}" class="flex gap-2 overflow-x-auto pb-1">
        ${navItems
          .map(
            item => `
            <button type="button" data-demo-section="${item.id}" aria-pressed="${s.activeSection === item.id}"
              class="min-h-[44px] shrink-0 px-4 py-2 rounded-2xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors ${
                s.activeSection === item.id
                  ? "bg-[#B8C77B] border-[#3F4D22]/40 text-[#292929] shadow-2xs"
                  : "bg-white border-[#E6E4DD] text-[#5C5C57] hover:bg-[#DCE5C5]/50 hover:text-[#292929]"
              }">
              ${t(item.labelEn, item.labelHi)}
            </button>`
          )
          .join("")}
      </nav>

      <!-- 1. PROFILE CARD -->
      ${
        showSection("profile")
          ? `
        <section id="demo-sec-profile" aria-labelledby="demo-heading-profile"
          class="bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-5">
          <div class="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div class="flex items-start sm:items-center gap-4">
              ${renderMeeraAvatarSvg()}
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 id="demo-heading-profile" class="font-serif text-xl sm:text-2xl font-bold text-[#292929]">
                    ${t(data.persona.nameEn, data.persona.nameHi)} (${t(`Age ${data.persona.age}`, `आयु ${data.persona.age}`)})
                  </h2>
                  <span class="px-3 py-1 rounded-full bg-[#DCE5C5] text-[#3F4D22] text-xs font-bold">
                    ${data.persona.tierCode} · ${t("Tier 3 Verified", "टियर 3 सत्यापित")}
                  </span>
                </div>
                <p class="text-sm font-medium text-[#292929]">
                  ${t(data.persona.craftEn, data.persona.craftHi)} · ${t(data.persona.locationEn, data.persona.locationHi)}
                </p>
                <div class="flex flex-wrap gap-2 text-xs text-[#5C5C57] pt-0.5">
                  <span class="px-2.5 py-1 rounded-lg bg-[#FAFAF8] border border-[#E6E4DD]">
                    <strong class="text-[#292929]">${t("SHG:", "SHG:")}</strong> ${t(data.persona.shgEn, data.persona.shgHi)} (${data.persona.shgMembersCount} ${t("members", "सदस्य")})
                  </span>
                  <span class="px-2.5 py-1 rounded-lg bg-[#FAFAF8] border border-[#E6E4DD]">
                    <strong class="text-[#292929]">${t("Languages:", "भाषाएँ:")}</strong> ${t(data.persona.languagesEn, data.persona.languagesHi)}
                  </span>
                  <span class="px-2.5 py-1 rounded-lg bg-[#FAFAF8] border border-[#E6E4DD]">
                    <strong class="text-[#292929]">${t("Verification:", "सत्यापन:")}</strong> ${t(data.persona.tierLabelEn, data.persona.tierLabelHi)}
                  </span>
                </div>
              </div>
            </div>
            <div class="p-4 rounded-2xl bg-[#F0EFF5] border border-[#E6E4DD] max-w-sm space-y-1">
              <div class="text-xs font-bold uppercase tracking-wider text-[#3F4D22]">
                ${t("Reliability Tier Scale (T1–T4)", "विश्वसनीयता टियर स्तर (T1–T4)")}
              </div>
              <p class="text-xs text-[#5C5C57] leading-relaxed">
                ${t(data.persona.tierDescriptionEn, data.persona.tierDescriptionHi)}
              </p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            ${data.tiers
              .map(tier => {
                const active = tier.code === data.persona.tierCode;
                return `
                  <div class="p-3.5 rounded-2xl border ${
                    active ? "bg-[#DCE5C5]/55 border-[#3F4D22]" : "bg-[#FAFAF8] border-[#E6E4DD]"
                  }">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold text-[#292929]">${t(tier.nameEn, tier.nameHi)}</span>
                      ${active ? `<span class="text-[10px] px-2 py-0.5 rounded-full bg-[#3F4D22] text-white font-semibold">${t("Current", "वर्तमान")}</span>` : ""}
                    </div>
                    <p class="text-xs text-[#5C5C57] mt-1 leading-snug">${t(tier.descEn, tier.descHi)}</p>
                  </div>`;
              })
              .join("")}
          </div>
        </section>`
          : ""
      }

      <!-- 3. VOICE LISTING FLOW + 4. FAIR-PRICE CHECK (Side-by-side on desktop) -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        ${
          showSection("voice")
            ? `
          <section id="demo-sec-voice" aria-labelledby="demo-heading-voice"
            class="${showSection("fair-price") ? "lg:col-span-6" : "lg:col-span-12"} bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-5">
            <div class="flex items-start justify-between gap-3">
              <div>
                <span class="inline-block px-2.5 py-0.5 rounded-full bg-[#DCE5C5] text-[#3F4D22] text-[11px] font-bold uppercase tracking-wide">
                  ${t("Voice-First Cataloging", "आवाज़ से कैटलॉग")}
                </span>
                <h2 id="demo-heading-voice" class="font-serif text-xl font-bold text-[#292929] mt-1.5">
                  ${t("Speak to List Your Craft", "बोलकर अपना उत्पाद जोड़ें")}
                </h2>
                <p class="text-xs sm:text-sm text-[#5C5C57] mt-0.5">
                  ${t("Simulated Hindi & Rajasthani voice flow with live read-back.", "हिन्दी व राजस्थानी में सिम्युलेटेड वॉयस लिस्टिंग और ऑडियो रीड-बैक।")}
                </p>
              </div>
            </div>

            <!-- Tap to speak + Animated Waveform -->
            <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-4">
              <div class="flex flex-wrap items-center gap-3">
                <button type="button" id="demo-voice-tap-btn"
                  class="min-h-[48px] px-5 py-3 rounded-2xl bg-[#3F4D22] hover:bg-[#2f3a19] text-white font-semibold text-sm flex items-center gap-2.5 cursor-pointer shadow-xs transition-colors">
                  <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    <line x1="12" y1="19" x2="12" y2="23"/>
                  </svg>
                  <span>${
                    s.voiceStage === "listening"
                      ? t("Listening...", "सुन रहा है...")
                      : t("Tap to speak", "बोलने के लिए टैप करें")
                  }</span>
                </button>
                <span id="demo-voice-status" class="text-xs font-medium text-[#5C5C57]" aria-live="polite">
                  ${
                    s.voiceStage === "idle"
                      ? t("Tap the mic button to simulate Meera Devi speaking in Hindi.", "मीरा देवी की हिन्दी आवाज़ का नमूना सुनने के लिए बटन दबाएँ।")
                      : s.voiceStage === "listening"
                      ? t("Capturing voice notes & craft materials...", "आवाज़ और शिल्प सामग्री दर्ज हो रही है...")
                      : s.voiceStage === "published"
                      ? t("Approved & added to My Products below!", "स्वीकृत! नीचे 'मेरे उत्पाद' में जोड़ा गया।")
                      : t("Bilingual listing ready to read back and publish.", "हिन्दी व अंग्रेज़ी लिस्टिंग तैयार है।")
                  }
                </span>
              </div>

              <!-- Animated Waveform Bars -->
              <div class="h-12 px-3 rounded-xl bg-white border border-[#E6E4DD] flex items-center justify-center gap-1.5" aria-hidden="true">
                ${Array.from({ length: 18 })
                  .map(
                    (_, i) => `
                  <span class="demo-wave-bar w-1.5 rounded-full bg-[#B8C77B] ${s.voiceStage === "listening" ? "is-listening" : ""}"
                    style="height: ${18 + ((i * 7) % 24)}px; animation-delay: ${(i * 55) % 420}ms;"></span>`
                  )
                  .join("")}
              </div>
            </div>

            ${
              s.voiceStage === "ready" || s.voiceStage === "published"
                ? `
              <div class="p-4 rounded-2xl bg-[#DCE5C5]/35 border border-[#B8C77B] space-y-3.5">
                <div class="text-xs font-bold uppercase tracking-wide text-[#3F4D22]">
                  ${t("Spoken Transcript & Auto-Generated Listing", "बोला गया विवरण व स्वचालित लिस्टिंग")}
                </div>
                <div class="p-3 rounded-xl bg-white border border-[#E6E4DD] text-xs text-[#292929] space-y-1.5">
                  <p><strong class="text-[#3F4D22]">हिन्दी:</strong> ${escapeHtml(data.voiceListingSample.spokenTranscriptHi)}</p>
                  <p class="text-[#5C5C57]"><strong>English:</strong> ${escapeHtml(data.voiceListingSample.spokenTranscriptEn)}</p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label for="demo-voice-title-en" class="block text-xs font-semibold text-[#292929] mb-1">Title (English)</label>
                    <input id="demo-voice-title-en" type="text" value="${escapeHtml(s.voiceTitleEn)}"
                      class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-white text-xs text-[#292929]" />
                  </div>
                  <div>
                    <label for="demo-voice-title-hi" class="block text-xs font-semibold text-[#292929] mb-1">शीर्षक (हिन्दी)</label>
                    <input id="demo-voice-title-hi" type="text" value="${escapeHtml(s.voiceTitleHi)}"
                      class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-white text-xs text-[#292929]" />
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label for="demo-voice-price" class="block text-xs font-semibold text-[#292929] mb-1">${t("Listing Price (₹)", "बिक्री मूल्य (₹)")}</label>
                    <input id="demo-voice-price" type="number" min="100" value="${s.voicePrice}"
                      class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-white text-sm font-semibold text-[#292929]" />
                  </div>
                  <div class="text-xs text-[#5C5C57] p-2.5 rounded-xl bg-white/80 border border-[#E6E4DD]">
                    ${t("Category: Blue Pottery · Lead time: 5 days · Tier 3", "श्रेणी: ब्लू पॉटरी · समय: 5 दिन · टियर 3")}
                  </div>
                </div>

                <div class="flex flex-wrap gap-2.5 pt-1">
                  <button type="button" id="demo-voice-readback-btn"
                    class="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-[#F0EFF5] border border-[#E6E4DD] text-xs font-semibold text-[#292929] cursor-pointer transition-colors">
                    ${isReadingSpeech ? t("Stop read back", "पढ़ना रोकें") : t("Read back (Audio)", "सुनें (ऑडियो रीड-बैक)")}
                  </button>
                  <button type="button" id="demo-voice-publish-btn"
                    class="min-h-[44px] px-5 py-2 rounded-xl bg-[#B8C77B] hover:bg-[#a6b668] text-xs font-bold text-[#292929] cursor-pointer transition-colors">
                    ${s.voiceStage === "published" ? t("Published ✓ (Publish another)", "प्रकाशित ✓ (एक और जोड़ें)") : t("Approve & publish", "स्वीकृत व प्रकाशित करें")}
                  </button>
                </div>
              </div>`
                : ""
            }
          </section>`
            : ""
        }

        <!-- 4. FAIR-PRICE CHECK -->
        ${
          showSection("fair-price")
            ? `
          <section id="demo-sec-fair-price" aria-labelledby="demo-heading-fair-price"
            class="${showSection("voice") ? "lg:col-span-6" : "lg:col-span-12"} bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span class="inline-block px-2.5 py-0.5 rounded-full bg-[#EBC5A9]/70 text-[#292929] text-[11px] font-bold uppercase tracking-wide">
                  ${t("Cost + Wage Floor Protection", "लागत और न्यूनतम मजदूरी सुरक्षा")}
                </span>
                <h2 id="demo-heading-fair-price" class="font-serif text-xl font-bold text-[#292929] mt-1.5">
                  ${t("Fair-Price Check", "उचित मूल्य जांच")}
                </h2>
                <p class="text-xs sm:text-sm text-[#5C5C57] mt-0.5">
                  ${t(data.fairPriceDefaults.productNameEn, data.fairPriceDefaults.productNameHi)}
                </p>
              </div>
              <span id="demo-fair-status-pill"
                class="px-3.5 py-1.5 rounded-full text-xs font-bold ${
                  isWithinBand ? "bg-[#DCE5C5] text-[#3F4D22]" : "bg-[#EBC5A9] text-[#292929]"
                }">
                ${
                  isWithinBand
                    ? t("Within band ✓", "उचित सीमा के भीतर ✓")
                    : t("Flagged ⚠", "चेतावनी: सीमा से बाहर ⚠")
                }
              </span>
            </div>

            <!-- Bill of Materials & Labour Inputs -->
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label for="fp-clay" class="block text-xs font-semibold text-[#292929] mb-1">${t("Clay (₹)", "मिट्टी (₹)")}</label>
                <input id="fp-clay" type="number" min="0" value="${fp.clayCost}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-semibold" />
              </div>
              <div>
                <label for="fp-glaze" class="block text-xs font-semibold text-[#292929] mb-1">${t("Glaze (₹)", "ग्लेज़ (₹)")}</label>
                <input id="fp-glaze" type="number" min="0" value="${fp.glazeCost}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-semibold" />
              </div>
              <div>
                <label for="fp-kiln" class="block text-xs font-semibold text-[#292929] mb-1">${t("Kiln Fuel (₹)", "भट्टी ईंधन (₹)")}</label>
                <input id="fp-kiln" type="number" min="0" value="${fp.kilnFuelCost}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-semibold" />
              </div>
              <div>
                <label for="fp-hours" class="block text-xs font-semibold text-[#292929] mb-1">${t("Labour Hours", "श्रम घंटे")}</label>
                <input id="fp-hours" type="number" min="0.5" step="0.5" value="${fp.labourHours}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-semibold" />
              </div>
              <div>
                <label for="fp-wage" class="block text-xs font-semibold text-[#292929] mb-1">${t("Hourly Wage (₹/hr)", "प्रति घंटा दर (₹)")}</label>
                <input id="fp-wage" type="number" min="20" value="${fp.hourlyWageRate}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-semibold" />
              </div>
              <div>
                <label for="fp-selling" class="block text-xs font-semibold text-[#3F4D22] mb-1">${t("Your Price (₹)", "आपका मूल्य (₹)")}</label>
                <input id="fp-selling" type="number" min="100" value="${fp.proposedSellingPrice}"
                  class="w-full min-h-[44px] px-3 py-2 rounded-xl border-2 border-[#B8C77B] bg-white text-sm font-bold text-[#292929]" />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div class="p-3.5 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]">
                <div class="text-[#5C5C57]">${t("State-Wage Floor", "राज्य न्यूनतम मजदूरी")}</div>
                <div class="font-serif text-lg font-bold text-[#292929] mt-0.5">${formatInr(stateFloorPerDay)} / ${t("day", "दिन")}</div>
                <div class="mt-1 font-medium ${stateFloorMeets ? "text-[#3F4D22]" : "text-[#9A3412]"}">
                  ${t(`Your rate: ${formatInr(dailyEquivalentRate)}/day`, `आपकी दर: ${formatInr(dailyEquivalentRate)}/दिन`)}
                </div>
              </div>
              <div class="p-3.5 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]">
                <div class="text-[#5C5C57]">${t("District Price Band", "जिला मूल्य सीमा")}</div>
                <div class="font-serif text-lg font-bold text-[#292929] mt-0.5">${formatInr(bandMin)} – ${formatInr(bandMax)}</div>
                <div class="text-[#5C5C57] mt-1">${t("Jaipur Blue Pottery Cluster", "जयपुर ब्लू पॉटरी क्लस्टर")}</div>
              </div>
              <div class="p-3.5 rounded-2xl bg-[#DCE5C5]/45 border border-[#B8C77B]">
                <div class="text-[#3F4D22] font-semibold">${t("Suggested Fair Price", "सुझाया गया उचित मूल्य")}</div>
                <div class="font-serif text-lg font-bold text-[#292929] mt-0.5">${formatInr(suggestedFairPrice)}</div>
                <div class="text-[#5C5C57] mt-1">${t(`Cost base: ${formatInr(breakEvenCost)}`, `कुल लागत: ${formatInr(breakEvenCost)}`)}</div>
              </div>
            </div>

            ${
              !isWithinBand
                ? `<div class="p-3 rounded-xl bg-[#EBC5A9]/55 border border-[#EBC5A9] text-xs font-medium text-[#292929]">
                    ${
                      !stateFloorMeets
                        ? t("Flagged: Hourly rate is below Rajasthan skilled artisan wage floor.", "चेतावनी: श्रम दर राज्य की न्यूनतम मजदूरी से कम है।")
                        : priceBelowFloor
                        ? t(`Flagged: Selling price is below cost & cluster minimum (${formatInr(Math.max(bandMin, breakEvenCost))}).`, `चेतावनी: मूल्य लागत व जिला न्यूनतम (${formatInr(Math.max(bandMin, breakEvenCost))}) से कम है।`)
                        : t(`Flagged: Selling price exceeds Jaipur district price band (${formatInr(bandMax)}).`, `चेतावनी: मूल्य जयपुर जिला सीमा (${formatInr(bandMax)}) से अधिक है।`)
                    }
                  </div>`
                : ""
            }
          </section>`
            : ""
        }
      </div>

      <!-- 2. MY PRODUCTS -->
      ${
        showSection("products")
          ? `
        <section id="demo-sec-products" aria-labelledby="demo-heading-products"
          class="bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="demo-heading-products" class="font-serif text-xl sm:text-2xl font-bold text-[#292929]">
                ${t("My Products", "मेरे उत्पाद")} (${allProducts.length})
              </h2>
              <p class="text-xs sm:text-sm text-[#5C5C57]">
                ${t("Handcrafted sample catalog with transparent lead times and verification tiers.", "सत्यापन टियर और निर्माण समय के साथ हस्तशिल्प उत्पाद।")}
              </p>
            </div>
            ${
              s.publishedProducts.length > 0
                ? `<button type="button" id="demo-reset-published-btn"
                    class="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] hover:bg-[#EBC5A9]/40 text-xs font-semibold text-[#5C5C57] cursor-pointer">
                    ${t("Reset voice additions", "वॉयस उत्पाद रीसेट करें")}
                  </button>`
                : ""
            }
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            ${allProducts
              .map(
                prod => `
              <article class="rounded-2xl border border-[#E6E4DD] bg-[#FAFAF8] p-4 flex flex-col justify-between gap-3">
                <div class="space-y-3">
                  ${renderProductIllustrationSvg(prod.artKey)}
                  <div class="flex items-start justify-between gap-2">
                    <span class="text-[11px] font-semibold uppercase tracking-wider text-[#3F4D22]">
                      ${t(prod.categoryEn, prod.categoryHi)}
                    </span>
                    <span class="px-2.5 py-0.5 rounded-full bg-[#DCE5C5] text-[#292929] text-[11px] font-bold">
                      ${escapeHtml(prod.tier)} ${prod.isVoicePublished ? t("· Voice", "· आवाज़") : ""}
                    </span>
                  </div>
                  <h3 class="font-serif text-base font-bold text-[#292929] leading-snug">
                    ${escapeHtml(t(prod.titleEn, prod.titleHi))}
                  </h3>
                  ${
                    prod.materialNoteEn
                      ? `<p class="text-xs text-[#5C5C57] line-clamp-2">${escapeHtml(t(prod.materialNoteEn, prod.materialNoteHi || prod.materialNoteEn))}</p>`
                      : ""
                  }
                </div>
                <div class="pt-3 border-t border-[#E6E4DD] flex items-center justify-between gap-2">
                  <div>
                    <div class="font-serif text-lg font-bold text-[#292929]">${formatInr(prod.price)}</div>
                    <div class="text-[11px] text-[#5C5C57]">${t(`Lead time: ${prod.leadTimeDays} days`, `तैयारी समय: ${prod.leadTimeDays} दिन`)}</div>
                  </div>
                  <button type="button" data-demo-select-qr="${escapeHtml(prod.id)}"
                    class="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#DCE5C5] border border-[#E6E4DD] text-xs font-semibold text-[#292929] cursor-pointer transition-colors">
                    ${t("Show QR", "QR देखें")}
                  </button>
                </div>
              </article>`
              )
              .join("")}
          </div>
        </section>`
          : ""
      }

      <!-- 5. QR PROVENANCE + 6. ORDERS -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
        ${
          showSection("qr")
            ? `
          <section id="demo-sec-qr" aria-labelledby="demo-heading-qr"
            class="${showSection("orders") ? "lg:col-span-5" : "lg:col-span-12"} bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 id="demo-heading-qr" class="font-serif text-xl font-bold text-[#292929]">
                ${t("QR Provenance", "QR प्रमाणन एवं पहचान")}
              </h2>
              <span class="px-3 py-1 rounded-full bg-[#DCE5C5] text-[#3F4D22] text-[11px] font-bold">
                ${t("Verified by cluster officer", "क्लस्टर अधिकारी द्वारा सत्यापित")}
              </span>
            </div>

            <div>
              <label for="demo-qr-product-select" class="block text-xs font-semibold text-[#292929] mb-1">
                ${t("Select Craft Batch", "उत्पाद बैच चुनें")}
              </label>
              <select id="demo-qr-product-select"
                class="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#292929]">
                ${allProducts
                  .map(
                    p =>
                      `<option value="${escapeHtml(p.id)}" ${p.id === selectedQrProduct.id ? "selected" : ""}>${escapeHtml(
                        `${t(p.titleEn, p.titleHi)} (${p.batchCode})`
                      )}</option>`
                  )
                  .join("")}
              </select>
            </div>

            <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] text-center space-y-3">
              ${renderQrSvg(qrPayload, t(selectedQrProduct.titleEn, selectedQrProduct.titleHi))}
              <div class="text-xs text-[#5C5C57] space-y-1">
                <div class="font-mono font-semibold text-[#292929]">${escapeHtml(selectedQrProduct.batchCode)}</div>
                <div>${t(data.persona.clusterEn, data.persona.clusterHi)} · ${escapeHtml(selectedQrProduct.tier)}</div>
                <div class="text-[#3F4D22] font-semibold">
                  ✓ ${t(selectedQrProduct.officerNameEn || "Cluster Development Officer (Jaipur)", selectedQrProduct.officerNameHi || "क्लस्टर विकास अधिकारी (जयपुर)")}
                </div>
              </div>
              <button type="button" id="demo-download-qr-btn"
                class="min-h-[44px] px-4 py-2 rounded-xl bg-[#B8C77B] hover:bg-[#a6b668] text-xs font-bold text-[#292929] cursor-pointer transition-colors">
                ${t("Download Provenance QR (SVG)", "QR कोड डाउनलोड करें (SVG)")}
              </button>
            </div>
          </section>`
            : ""
        }

        ${
          showSection("orders")
            ? `
          <section id="demo-sec-orders" aria-labelledby="demo-heading-orders"
            class="${showSection("qr") ? "lg:col-span-7" : "lg:col-span-12"} bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-4">
            <div>
              <h2 id="demo-heading-orders" class="font-serif text-xl font-bold text-[#292929]">
                ${t("Orders (Sample B2C, B2B & SHG Pooled)", "ऑर्डर (B2C, थोक B2B और सामूहिक SHG)")}
              </h2>
              <p class="text-xs sm:text-sm text-[#5C5C57]">
                ${t("Sample active dispatches across individual buyers, boutiques, and SHG pools.", "व्यक्तिगत खरीदार, बुटीक और महिला SHG सामूहिक ऑर्डर।")}
              </p>
            </div>

            <div class="space-y-3">
              ${data.orders
                .map(ord => {
                  const chipColor =
                    ord.statusTone === "botanical"
                      ? "bg-[#DCE5C5] text-[#3F4D22]"
                      : ord.statusTone === "peach"
                      ? "bg-[#EBC5A9] text-[#292929]"
                      : "bg-[#F0EFF5] text-[#292929]";
                  return `
                    <article class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-2">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="px-2.5 py-0.5 rounded-full bg-white border border-[#E6E4DD] text-[11px] font-bold text-[#292929]">
                            ${escapeHtml(t(ord.typeLabelEn, ord.typeLabelHi))}
                          </span>
                          <span class="font-mono text-xs text-[#5C5C57]">${escapeHtml(ord.id)}</span>
                        </div>
                        <span class="px-3 py-1 rounded-full text-xs font-bold ${chipColor}">
                          ${escapeHtml(t(ord.statusEn, ord.statusHi))}
                        </span>
                      </div>
                      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div class="font-serif font-bold text-base text-[#292929]">${escapeHtml(t(ord.itemsEn, ord.itemsHi))}</div>
                          <div class="text-xs text-[#5C5C57]">${escapeHtml(t(ord.buyerEn, ord.buyerHi))}</div>
                        </div>
                        <div class="font-serif text-lg font-bold text-[#292929]">${formatInr(ord.amount)}</div>
                      </div>
                      <p class="text-xs text-[#5C5C57] pt-1 border-t border-[#E6E4DD]">
                        ${escapeHtml(t(ord.noteEn, ord.noteHi))}
                      </p>
                    </article>`;
                })
                .join("")}
            </div>
          </section>`
            : ""
        }
      </div>

      <!-- 7. INCOME LEDGER -->
      ${
        showSection("ledger")
          ? `
        <section id="demo-sec-ledger" aria-labelledby="demo-heading-ledger"
          class="bg-white rounded-3xl border border-[#E6E4DD] p-5 sm:p-7 shadow-2xs space-y-5">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 id="demo-heading-ledger" class="font-serif text-xl sm:text-2xl font-bold text-[#292929]">
                ${t("Income Ledger (6-Month Sample)", "आय बहीखाता (6 माह का नमूना)")}
              </h2>
              <p class="text-xs sm:text-sm text-[#5C5C57]">
                ${t("Monthly workshop earnings from direct orders and SHG pooled batches.", "सीधे ऑर्डर और SHG सामूहिक बैच से प्राप्त मासिक आय।")}
              </p>
            </div>
            <div class="flex flex-wrap gap-3">
              <div class="px-4 py-3 rounded-2xl bg-[#DCE5C5]/60 border border-[#B8C77B]">
                <div class="text-[11px] font-semibold uppercase tracking-wide text-[#3F4D22]">${t("Total Earnings (6 Mo)", "कुल आय (6 माह)")}</div>
                <div class="font-serif text-2xl font-bold text-[#292929]">${formatInr(data.incomeLedger.totalSixMonthEarnings)}</div>
              </div>
              <div class="px-4 py-3 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]">
                <div class="text-[11px] font-semibold uppercase tracking-wide text-[#5C5C57]">${t("Monthly Average", "औसत मासिक आय")}</div>
                <div class="font-serif text-2xl font-bold text-[#292929]">${formatInr(Math.round(data.incomeLedger.totalSixMonthEarnings / data.incomeLedger.months.length))}</div>
              </div>
            </div>
          </div>

          <!-- Simple Responsive Monthly Bar Chart (No Heavy Library Needed) -->
          <div class="p-4 sm:p-6 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD]">
            <div class="grid grid-cols-6 gap-2 sm:gap-4 items-end h-44 pt-4" role="img"
              aria-label="${t("Bar chart of monthly sample earnings from June to November", "जून से नवंबर तक मासिक नमूना आय का बार चार्ट")}">
              ${data.incomeLedger.months
                .map(m => {
                  const pct = Math.max(18, Math.round((m.amount / maxMonthAmount) * 100));
                  return `
                    <div class="h-full flex flex-col items-center justify-end gap-1.5">
                      <span class="text-[10px] sm:text-xs font-bold text-[#292929]">${formatInr(m.amount)}</span>
                      <div class="w-full max-w-[48px] rounded-t-xl bg-[#B8C77B] border border-[#3F4D22]/25 transition-all"
                        style="height: ${pct}%;" title="${escapeHtml(t(m.labelEn, m.labelHi))}: ${formatInr(m.amount)}"></div>
                      <span class="text-xs font-semibold text-[#5C5C57]">${escapeHtml(t(m.labelEn, m.labelHi))}</span>
                    </div>`;
                })
                .join("")}
            </div>
          </div>
        </section>`
          : ""
      }
    </div>
  `;

  bindDemoDashboardEvents(data);
  syncDemoBanner("demo-craftsman");
}

function bindDemoDashboardEvents(data: DemoDataset): void {
  const s = loadSession();

  document.getElementById("demo-lang-en")?.addEventListener("click", () => {
    s.lang = "en";
    saveSession();
    renderDemoCraftsmanDashboard();
  });

  document.getElementById("demo-lang-hi")?.addEventListener("click", () => {
    s.lang = "hi";
    saveSession();
    renderDemoCraftsmanDashboard();
  });

  document.getElementById("demo-btn-browse-public")?.addEventListener("click", () => {
    if (onNavigatePublicCallback) onNavigatePublicCallback("/explore");
  });

  document.getElementById("demo-shell-exit-btn")?.addEventListener("click", () => {
    exitDemoSession();
  });

  document.querySelectorAll("[data-demo-section]").forEach(btn => {
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("data-demo-section") as DemoSection | null;
      if (!next) return;
      s.activeSection = next;
      saveSession();
      renderDemoCraftsmanDashboard();
    });
  });

  document.querySelectorAll("[data-demo-select-qr]").forEach(btn => {
    btn.addEventListener("click", () => {
      const prodId = btn.getAttribute("data-demo-select-qr");
      if (!prodId) return;
      s.selectedQrProductId = prodId;
      s.activeSection = s.activeSection === "all" ? "all" : "qr";
      saveSession();
      renderDemoCraftsmanDashboard().then(() => {
        document.getElementById("demo-sec-qr")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });
  });

  document.getElementById("demo-qr-product-select")?.addEventListener("change", (e) => {
    const val = (e.target as HTMLSelectElement).value;
    s.selectedQrProductId = val;
    saveSession();
    renderDemoCraftsmanDashboard();
  });

  document.getElementById("demo-download-qr-btn")?.addEventListener("click", () => {
    const svgEl = document.getElementById("demo-qr-svg-graphic");
    if (!svgEl) return;
    const xml = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `artisan-demo-qr-${s.selectedQrProductId}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  });

  // Voice listing interactions
  document.getElementById("demo-voice-tap-btn")?.addEventListener("click", () => {
    if (s.voiceStage === "listening") return;
    stopSpeechPlayback();
    s.voiceStage = "listening";
    saveSession();
    renderDemoCraftsmanDashboard();

    if (voiceTimerId !== null) window.clearTimeout(voiceTimerId);
    voiceTimerId = window.setTimeout(() => {
      voiceTimerId = null;
      s.voiceStage = "ready";
      saveSession();
      renderDemoCraftsmanDashboard();
    }, 1800);
  });

  document.getElementById("demo-voice-title-en")?.addEventListener("input", (e) => {
    s.voiceTitleEn = (e.target as HTMLInputElement).value;
    saveSession();
  });

  document.getElementById("demo-voice-title-hi")?.addEventListener("input", (e) => {
    s.voiceTitleHi = (e.target as HTMLInputElement).value;
    saveSession();
  });

  document.getElementById("demo-voice-price")?.addEventListener("input", (e) => {
    s.voicePrice = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
    saveSession();
  });

  document.getElementById("demo-voice-readback-btn")?.addEventListener("click", () => {
    if (isReadingSpeech) {
      stopSpeechPlayback();
      renderDemoCraftsmanDashboard();
      return;
    }
    const synth = (window as unknown as { speechSynthesis?: SpeechSynthesis }).speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
      window.dispatchEvent(
        new CustomEvent("artisan-toast", {
          detail: { message: "SpeechSynthesis audio is not supported in this browser.", type: "warning" },
        })
      );
      return;
    }
    stopSpeechPlayback();
    const isHi = s.lang === "hi";
    const textToRead = isHi
      ? `${s.voiceTitleHi}. कीमत ${s.voicePrice} रुपये। ${data.voiceListingSample.generatedListing.descHi}`
      : `${s.voiceTitleEn}. Priced at ${s.voicePrice} rupees. ${data.voiceListingSample.generatedListing.descEn}`;
    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = isHi ? "hi-IN" : "en-IN";
    utterance.rate = 0.95;
    utterance.onend = () => {
      isReadingSpeech = false;
      renderDemoCraftsmanDashboard();
    };
    utterance.onerror = () => {
      isReadingSpeech = false;
      renderDemoCraftsmanDashboard();
    };
    isReadingSpeech = true;
    synth.speak(utterance);
    renderDemoCraftsmanDashboard();
  });

  document.getElementById("demo-voice-publish-btn")?.addEventListener("click", () => {
    const newItem: DemoProduct = {
      ...data.voiceListingSample.generatedListing,
      id: `bp-voice-${Date.now()}`,
      titleEn: s.voiceTitleEn.trim() || data.voiceListingSample.generatedListing.titleEn,
      titleHi: s.voiceTitleHi.trim() || data.voiceListingSample.generatedListing.titleHi,
      price: s.voicePrice > 0 ? s.voicePrice : data.voiceListingSample.generatedListing.price,
      batchCode: `ART-JPR-2026-V${s.publishedProducts.length + 1}`,
      isVoicePublished: true,
    };
    s.publishedProducts = [...s.publishedProducts, newItem];
    s.voiceStage = "published";
    saveSession();
    window.dispatchEvent(
      new CustomEvent("artisan-toast", {
        detail: {
          message:
            s.lang === "hi"
              ? "नमूना उत्पाद 'मेरे उत्पाद' में प्रकाशित हो गया!"
              : "Sample craft published to My Products!",
          type: "success",
        },
      })
    );
    renderDemoCraftsmanDashboard();
  });

  document.getElementById("demo-reset-published-btn")?.addEventListener("click", () => {
    s.publishedProducts = [];
    s.voiceStage = "idle";
    if (!data.products.some(p => p.id === s.selectedQrProductId)) {
      s.selectedQrProductId = data.products[0].id;
    }
    saveSession();
    renderDemoCraftsmanDashboard();
  });

  // Live Fair-Price inputs
  const bindNum = (id: string, key: keyof DemoSessionState["fairPrice"]) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      const val = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
      s.fairPrice[key] = val;
      saveSession();
      renderDemoCraftsmanDashboard();
    });
  };
  bindNum("fp-clay", "clayCost");
  bindNum("fp-glaze", "glazeCost");
  bindNum("fp-kiln", "kilnFuelCost");
  bindNum("fp-hours", "labourHours");
  bindNum("fp-wage", "hourlyWageRate");
  bindNum("fp-selling", "proposedSellingPrice");
}
