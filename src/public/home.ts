/**
 * ARTISAN PUBLIC WEBSITE: HOMEPAGE RENDERER, SEARCH, HONEST CATALOG & CONFIG
 * File: src/public/home.ts
 *
 * Isolates homepage search, Explore Indian Crafts category grid,
 * real/demo featured products (with explicit "Sample listing" badges in Demo Mode
 * and an honest empty state when no real products are published),
 * and placeholder-safe public site contact/social configuration.
 */

import { t, formatCurrency, getLocalizedProductField } from "../i18n/index.ts";
import { translateCategoryName, translateStateName } from "../i18n/catalog-labels.ts";
import { assetUrl, buildFullPath } from "../router.ts";
import { SITE_CONFIG } from "../site-config.js";
import { getSupabaseClient, hasRealSupabaseConfig } from "../services/supabase.ts";

export interface PublicCategoryItem {
  key: string;
  labelKey: string;
  image: string;
  href: string;
}

/**
 * Matches the verified craft categories supported by the platform data model.
 */
export const PUBLIC_CATEGORY_ITEMS: PublicCategoryItem[] = [
  { key: "Pottery", labelKey: "catPottery", image: "./assets/craft_pottery.webp", href: "/explore?craft=Pottery" },
  { key: "Textiles", labelKey: "catTextiles", image: "./assets/craft_textiles.webp", href: "/explore?craft=Textiles" },
  { key: "Woodwork", labelKey: "catWoodwork", image: "./assets/craft_channapatna.webp", href: "/explore?craft=Woodwork" },
  { key: "Bamboo and Cane", labelKey: "catBamboo", image: "./assets/craft_bamboo.webp", href: "/explore?craft=Bamboo%20%26%20Cane" },
  { key: "Jewellery", labelKey: "catJewellery", image: "./assets/craft_dhokra.webp", href: "/explore?craft=Jewellery" },
  { key: "Folk Art", labelKey: "catFolkArt", image: "./assets/craft_madhubani.webp", href: "/explore?craft=Folk%20Art" },
];

const SEED_PRODUCT_ID_RE = /^prod-[1-6]$/;

export function isPlaceholderConfigValue(raw: unknown): boolean {
  const s = String(raw || "").trim();
  if (!s) return true;
  const lower = s.toLowerCase();
  return (
    s === "#" ||
    lower.includes("placeholder") ||
    lower.includes("todo_") ||
    lower.includes("example.com") ||
    lower.includes("90000 0000") ||
    lower.includes("disabled")
  );
}

/**
 * Reads SITE_CONFIG cleanly and hides any contact/social element still using blank or placeholder values.
 */
export function applyPublicSiteConfig(): void {
  if (typeof document === "undefined") return;

  const emailVal = isPlaceholderConfigValue(SITE_CONFIG.contactEmail) ? "" : String(SITE_CONFIG.contactEmail).trim();
  const phoneVal = isPlaceholderConfigValue(SITE_CONFIG.contactPhone) ? "" : String(SITE_CONFIG.contactPhone).trim();
  const hoursVal = isPlaceholderConfigValue(SITE_CONFIG.supportHours) ? "" : String(SITE_CONFIG.supportHours).trim();

  // Contact page elements
  const emailEl = document.getElementById("contact-support-email");
  const phoneEl = document.getElementById("contact-support-phone");
  const fallbackEl = document.getElementById("contact-support-fallback");
  if (emailEl) {
    emailEl.textContent = emailVal;
    emailEl.classList.toggle("hidden", !emailVal);
  }
  if (phoneEl) {
    phoneEl.textContent = phoneVal;
    phoneEl.classList.toggle("hidden", !phoneVal);
  }
  if (fallbackEl) {
    fallbackEl.classList.toggle("hidden", Boolean(emailVal || phoneVal));
  }

  // Homepage compact contact band elements
  const homeEmailWrap = document.getElementById("home-contact-email-wrap");
  const homeEmailLink = document.getElementById("home-contact-email") as HTMLAnchorElement | null;
  if (homeEmailWrap && homeEmailLink) {
    homeEmailLink.textContent = emailVal;
    homeEmailLink.href = emailVal ? `mailto:${emailVal}` : "#";
    homeEmailWrap.classList.toggle("hidden", !emailVal);
  }

  const homePhoneWrap = document.getElementById("home-contact-phone-wrap");
  const homePhoneLink = document.getElementById("home-contact-phone") as HTMLAnchorElement | null;
  if (homePhoneWrap && homePhoneLink) {
    homePhoneLink.textContent = phoneVal;
    homePhoneLink.href = phoneVal ? `tel:${phoneVal.replace(/[^\d+]/g, "")}` : "#";
    homePhoneWrap.classList.toggle("hidden", !phoneVal);
  }

  const homeHoursEl = document.getElementById("home-contact-hours");
  if (homeHoursEl && hoursVal) {
    homeHoursEl.textContent = hoursVal;
  }

  // Footer social links column (hidden unless verified non-placeholder URLs are configured)
  const connectCol = document.getElementById("public-footer-connect-col");
  const socialWrap = document.getElementById("public-footer-social-links");
  if (connectCol && socialWrap) {
    const entries = [
      { label: "Instagram", url: SITE_CONFIG.social?.instagram },
      { label: "Facebook", url: SITE_CONFIG.social?.facebook },
      { label: "YouTube", url: SITE_CONFIG.social?.youtube },
    ].filter((entry) => !isPlaceholderConfigValue(entry.url) && /^https?:\/\//i.test(String(entry.url).trim()));

    if (entries.length === 0) {
      connectCol.classList.add("hidden");
      socialWrap.innerHTML = "";
    } else {
      connectCol.classList.remove("hidden");
      socialWrap.innerHTML = entries
        .map(
          (entry) =>
            `<a href="${escapeHtml(String(entry.url).trim())}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#FAFAF8] border border-[#1F2A1F]/12 text-[#1F2A1F] hover:bg-[#E9EFE0] min-h-[44px] inline-flex items-center">${escapeHtml(entry.label)}</a>`
        )
        .join("");
    }
  }
}

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Fetches published products from Supabase using a strict public column allow-list.
 * Never selects `*`, never fetches user emails, phones, owner IDs, or private drafts.
 */
export async function fetchPublishedSupabaseProducts(): Promise<any[]> {
  if (!hasRealSupabaseConfig()) return [];
  try {
    const client = await getSupabaseClient();
    if (!client) return [];

    const { data: prodRows, error } = await client
      .from("products")
      .select("id, artisan_id, product_name, material_type, calculated_price, status, image_url, is_published, created_at")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(8);

    if (error || !Array.isArray(prodRows) || prodRows.length === 0) {
      return [];
    }

    const artisanIds = Array.from(new Set(prodRows.map((r: any) => r.artisan_id).filter(Boolean)));
    const artisanMap = new Map<string, { fullName: string; location: string }>();

    if (artisanIds.length > 0) {
      const { data: artRows } = await client
        .from("artisans")
        .select("id, name, location")
        .in("id", artisanIds);
      if (Array.isArray(artRows)) {
        for (const a of artRows) {
          artisanMap.set(String(a.id), {
            fullName: String(a.name || "Verified Artisan"),
            location: String(a.location || "India"),
          });
        }
      }
    }

    return prodRows.map((r: any) => {
      const maker = artisanMap.get(String(r.artisan_id));
      return {
        id: String(r.id),
        artisanId: String(r.artisan_id || ""),
        title: String(r.product_name || "Handmade Craft"),
        category: String(r.material_type || "Handicraft"),
        finalPrice: Number(r.calculated_price) || 0,
        imageUrl: r.image_url ? String(r.image_url) : assetUrl("./assets/craft_pottery.webp"),
        enhancedImageUrl: r.image_url ? String(r.image_url) : assetUrl("./assets/craft_pottery.webp"),
        originState: maker?.location || "India",
        artisanName: maker?.fullName || "Verified Artisan",
        isApprovedByArtisan: true,
        status: "published",
        isRealPublished: true,
        createdAt: r.created_at,
      };
    });
  } catch {
    return [];
  }
}

export function isRealPublishedListing(product: any): boolean {
  if (!product || typeof product !== "object") return false;
  if (product.isApprovedByArtisan === false || product.status === "draft") return false;
  const id = String(product.id || "");
  if (!id || id.startsWith("demo-") || SEED_PRODUCT_ID_RE.test(id)) return false;
  if (product.isSeedSample === true) return false;
  return true;
}

function formatPublicLocation(product: any, artisan: any): string {
  const district = String(product?.district || artisan?.districtVillage || "").trim();
  const stateRaw = String(product?.originState || artisan?.state || "").trim();
  const stateLabel = stateRaw ? translateStateName(stateRaw) : "";
  if (district && stateLabel && !district.toLowerCase().includes(stateRaw.toLowerCase())) {
    return `${district}, ${stateLabel}`;
  }
  return district || stateLabel || translateStateName("India");
}

function getAccurateVerificationLabel(product: any, demoMode: boolean): string {
  if (product?.provenanceSig) {
    return t("statusProvenanceVerified");
  }
  if (demoMode && product?.tier) {
    return `${String(product.tier)} · ${t("sampleListingBadge")}`;
  }
  return t("statusListedCraft");
}

/**
 * Renders the Homepage Featured Products block:
 * - Demo Mode: shows up to 4 published demo sample crafts with visible "Sample listing" badge
 * - Live / Real Mode: shows up to 4 real published crafts; or compact honest empty state if 0 real published crafts exist
 */
export function renderHomeFeaturedProductsView(params: {
  products: any[];
  myProducts: any[];
  artisans: any[];
  currentArtisan: any;
  demoMode: boolean;
  buildVerifyHref: (p: any) => string;
}): void {
  const container = document.getElementById("home-featured-products");
  if (!container) return;

  const { products, myProducts, artisans, currentArtisan, demoMode, buildVerifyHref } = params;

  const displayList = demoMode
    ? myProducts.filter((p) => p && p.isApprovedByArtisan !== false && p.status !== "draft").slice(0, 4)
    : products.filter(isRealPublishedListing).slice(0, 4);

  if (displayList.length === 0) {
    container.innerHTML = `
      <div class="col-span-full rounded-[22px] bg-white border border-[#1F2A1F]/10 px-6 py-8 text-center space-y-3 shadow-2xs">
        <div class="w-10 h-10 mx-auto rounded-full bg-[#E9EFE0] text-[#4A5A2B] flex items-center justify-center" aria-hidden="true">
          <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>
          </svg>
        </div>
        <p class="font-serif text-lg font-semibold text-[#1F2A1F] max-w-xl mx-auto" data-i18n="noFeaturedPublishedYet">
          ${escapeHtml(t("noFeaturedPublishedYet"))}
        </p>
        <div class="pt-1 flex flex-wrap items-center justify-center gap-3">
          <a href="${escapeHtml(buildFullPath("/register?type=artisan"))}" data-route="/register?type=artisan"
            class="btn-sage-primary min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-xs font-semibold" data-i18n="navSignup">
            ${escapeHtml(t("navSignup"))}
          </a>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = displayList
    .map((p) => {
      const artisan = artisans.find((a) => a.id === p.artisanId) || currentArtisan;
      const artisanName = p.artisanName || artisan?.fullName || t("verifyDefaultMaker");
      const localizedTitle = getLocalizedProductField(p, "title", "titleRegional");
      const locationText = formatPublicLocation(p, artisan);
      const verificationText = getAccurateVerificationLabel(p, demoMode);
      const verifyHref = buildVerifyHref(p);

      return `
        <article class="craft-card overflow-hidden flex flex-col">
          <div class="relative aspect-[4/3] bg-[#F4F5EE] overflow-hidden">
            <img src="${escapeHtml(p.enhancedImageUrl || p.imageUrl || assetUrl("./assets/craft_pottery.webp"))}"
              alt="${escapeHtml(localizedTitle)}" loading="lazy" width="400" height="300"
              class="craft-card-media w-full h-full object-cover" />
            <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
              ${
                demoMode
                  ? `<span class="px-2.5 py-1 rounded-full bg-[#EBC5A9] text-[#1F2A1F] text-xs font-bold border border-[#1F2A1F]/10 shadow-2xs">${escapeHtml(t("sampleListingBadge"))}</span>`
                  : `<span class="px-2.5 py-1 rounded-full bg-white/95 text-[#4A5A2B] text-xs font-semibold border border-[#1F2A1F]/10">${escapeHtml(verificationText)}</span>`
              }
            </div>
          </div>
          <div class="p-5 flex-1 flex flex-col justify-between gap-4">
            <div class="space-y-1.5">
              <div class="text-xs font-semibold text-[#4A5A2B] uppercase tracking-wide">${escapeHtml(translateCategoryName(p.category || "Handicraft"))}</div>
              <h3 class="font-serif font-bold text-[#1F2A1F] text-base leading-snug line-clamp-2">${escapeHtml(localizedTitle)}</h3>
              <p class="text-xs text-[#5D6858]">
                <span class="font-medium text-[#1F2A1F]">${escapeHtml(artisanName)}</span> • ${escapeHtml(locationText)}
              </p>
              ${
                  demoMode
                  ? `<div class="text-xs font-medium text-[#4A5A2B]"><a href="${escapeHtml(buildFullPath(verifyHref))}" data-route="${escapeHtml(verifyHref)}" class="hover:underline">${escapeHtml(verificationText)}</a></div>`
                  : ""
              }
            </div>
            <div class="pt-3 border-t border-[#1F2A1F]/10 flex items-center justify-between gap-2">
              <span class="font-serif font-bold text-lg text-[#1F2A1F]">${formatCurrency(Number(p.finalPrice))}</span>
              <a href="${escapeHtml(buildFullPath(`/product/${encodeURIComponent(p.id)}`))}" data-route="/product/${encodeURIComponent(p.id)}"
                class="craft-view-chip min-h-[44px] inline-flex items-center px-4 py-2 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">
                ${escapeHtml(t("btnViewProduct"))}
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

let homeSearchBound = false;

export function initPublicHomeInteractions(onNavigate: (path: string) => void): void {
  applyPublicSiteConfig();

  if (homeSearchBound || typeof document === "undefined") return;
  homeSearchBound = true;

  const searchForm = document.getElementById("public-home-search-form") as HTMLFormElement | null;
  const searchInput = document.getElementById("public-home-search-input") as HTMLInputElement | null;

  searchForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const query = (searchInput?.value || "").trim();
    const target = query ? `/explore?q=${encodeURIComponent(query)}` : "/explore";
    onNavigate(target);
  });
}
