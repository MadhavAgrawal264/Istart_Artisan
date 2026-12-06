/**
 * ARTISAN PUBLIC WEBSITE: ARTISAN STORES (/store/:id) & MEET ARTISANS (/artisans)
 * File: src/public/store.ts
 *
 * Implements:
 * - Public Artisan Store (/store/:id & alias /artisan/:id) using stable artisan IDs
 *   with strict allow-listed queries, district/state-only origin, single verification badge,
 *   Contact Artisan, Copy Store Link, and phone-free Share on WhatsApp.
 * - Meet Artisans directory (/artisans) with craft/location search and honest empty state.
 * - Homepage Featured Artisans strip (#home-featured-artisans-section), hidden when no real artisans exist
 *   and clearly badged "Sample" in Demo Mode.
 */

import { t, formatCurrency, formatNumber, getLocalizedProductField } from "../i18n/index.ts";
import { translateCategoryName, translateStateName } from "../i18n/catalog-labels.ts";
import { assetUrl, buildFullPath, hasExpressApiBackend, isJsonResponse, resolveApiUrl } from "../router.ts";
import { getSupabaseClient, hasRealSupabaseConfig } from "../services/supabase.ts";
import { isRealPublishedListing } from "./home.ts";
import { renderSingleVerificationBadgeHTML, formatPublicDistrictState } from "./verification.ts";

export interface StoreAndDirectoryDeps {
  getProducts: () => Record<string, any>[];
  getMyProducts: () => Record<string, any>[];
  getArtisans: () => Record<string, any>[];
  getCurrentArtisan: () => Record<string, any> | null;
  isDemoMode: () => boolean;
  loadDemoDataset: () => Promise<void>;
  onContactArtisan: (product: Record<string, any>) => void;
  onToast: (message: string, tone: "info" | "success" | "warning" | "error", durationMs?: number) => void;
}

const SEED_ARTISAN_ID_RE = /^artisan-[1-4]$/;
let directorySearchQuery = "";
let directoryBound = false;
let cachedSupabaseArtisans: Record<string, any>[] | null = null;
let supabaseArtisanFetchPromise: Promise<Record<string, any>[]> | null = null;

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isRealPublishedArtisan(artisan: Record<string, any> | null | undefined): boolean {
  if (!artisan || typeof artisan !== "object") return false;
  if (artisan.isPublic === false) return false;
  const id = String(artisan.id || "").trim();
  if (!id || id.startsWith("demo-") || SEED_ARTISAN_ID_RE.test(id)) return false;
  if (artisan.isSeedSample === true) return false;
  return true;
}

/**
 * Fetches public artisans from Supabase using an explicit allow-listed column subset ONLY
 * (never select *, never phone_number, never email, never owner_id).
 */
export async function fetchPublicSupabaseArtisans(): Promise<Record<string, any>[]> {
  if (!hasRealSupabaseConfig()) return [];
  if (cachedSupabaseArtisans) return cachedSupabaseArtisans;
  if (supabaseArtisanFetchPromise) return supabaseArtisanFetchPromise;

  supabaseArtisanFetchPromise = (async () => {
    try {
      const client = await getSupabaseClient();
      if (!client) return [];

      // Strict column allow-list matching schema safely (never phone_number / email / owner_id)
      const { data: artRows, error } = await client
        .from("artisans")
        .select("id, name, location")
        .limit(24);

      if (error || !Array.isArray(artRows)) {
        return [];
      }

      const mapped = artRows
        .filter((r: any) => r?.id && r?.name)
        .map((r: any) => ({
          id: String(r.id),
          fullName: String(r.name),
          districtVillage: String(r.location || ""),
          state: "",
          craftSpecialty: "",
          bio: "",
          profileImage: assetUrl("./assets/sitadevi_profile.webp"),
          isPublic: true,
          isRealPublished: true,
        }));

      cachedSupabaseArtisans = mapped;
      return mapped;
    } catch {
      return [];
    } finally {
      supabaseArtisanFetchPromise = null;
    }
  })();

  return supabaseArtisanFetchPromise;
}

function getArtisanDirectoryPool(deps: StoreAndDirectoryDeps): Record<string, any>[] {
  if (deps.isDemoMode()) {
    const cur = deps.getCurrentArtisan();
    if (!cur || !cur.id) return [];
    return [{ ...cur, isSample: true }];
  }

  const realMap = new Map<string, Record<string, any>>();
  for (const a of deps.getArtisans()) {
    if (isRealPublishedArtisan(a)) {
      realMap.set(String(a.id), a);
    }
  }
  const cur = deps.getCurrentArtisan();
  if (cur && isRealPublishedArtisan(cur) && !realMap.has(String(cur.id))) {
    realMap.set(String(cur.id), cur);
  }
  if (cachedSupabaseArtisans) {
    for (const a of cachedSupabaseArtisans) {
      if (isRealPublishedArtisan(a) && !realMap.has(String(a.id))) {
        realMap.set(String(a.id), a);
      }
    }
  }

  // Also include makers referenced on real published products if not yet in artisan map
  for (const p of deps.getProducts()) {
    if (!isRealPublishedListing(p) || !p.artisanId) continue;
    const aid = String(p.artisanId);
    if (!SEED_ARTISAN_ID_RE.test(aid) && !aid.startsWith("demo-") && !realMap.has(aid)) {
      realMap.set(aid, {
        id: aid,
        fullName: p.artisanName || t("artisanDefaultName"),
        districtVillage: p.district || "",
        state: p.originState || "",
        craftSpecialty: p.category || "",
        isPublic: true,
        isVerified: p.artisan?.isVerified,
        tierCode: p.tier || p.artisan?.tierCode,
      });
    }
  }

  return Array.from(realMap.values());
}

function renderArtisanCardHTML(artisan: Record<string, any>, isSample: boolean): string {
  const storeHref = `/store/${encodeURIComponent(String(artisan.id))}`;
  const fullStoreHref = buildFullPath(storeHref);
  const locationStr = formatPublicDistrictState(null, artisan);
  const badgeHtml = renderSingleVerificationBadgeHTML(null, artisan, true);
  const specialty = String(artisan.craftSpecialty || "").trim();

  return `
    <article class="craft-card overflow-hidden flex flex-col">
      <a href="${escapeHtml(fullStoreHref)}" data-route="${escapeHtml(storeHref)}" class="relative aspect-[4/3] bg-[#F4F5EE] overflow-hidden block">
        <img src="${escapeHtml(artisan.profileImage || assetUrl("./assets/sitadevi_profile.webp"))}"
          alt="${escapeHtml(artisan.fullName || t("artisanDefaultName"))}"
          loading="lazy" width="400" height="300" class="craft-card-media w-full h-full object-cover" />
        ${
          isSample
            ? `<span class="sample-listing-badge absolute top-3 right-3 bg-[#1F2A1F]/85 text-[#FAFAF5] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">${escapeHtml(t("sampleBadge"))}</span>`
            : ""
        }
      </a>
      <div class="p-5 flex-1 flex flex-col justify-between gap-4">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            ${
              specialty
                ? `<span class="text-xs font-semibold text-[#4A5A2B] uppercase tracking-wide">${escapeHtml(translateCategoryName(specialty))}</span>`
                : `<span></span>`
            }
            ${badgeHtml}
          </div>
          <h2 class="font-serif font-bold text-[#1F2A1F] text-base leading-snug">
            <a href="${escapeHtml(fullStoreHref)}" data-route="${escapeHtml(storeHref)}" class="hover:underline">${escapeHtml(artisan.fullName || t("artisanDefaultName"))}</a>
          </h2>
          <p class="text-xs text-[#5D6858]">${escapeHtml(locationStr)}</p>
        </div>
        <div class="pt-3 border-t border-[#1F2A1F]/10 flex items-center justify-end">
          <a href="${escapeHtml(fullStoreHref)}" data-route="${escapeHtml(storeHref)}"
            class="craft-view-chip min-h-[44px] inline-flex items-center px-4 py-2 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">
            ${escapeHtml(t("visitStoreBtn"))}
          </a>
        </div>
      </div>
    </article>
  `;
}

export function renderHomeFeaturedArtisansStrip(deps: StoreAndDirectoryDeps): void {
  const section = document.getElementById("home-featured-artisans-section");
  const grid = document.getElementById("home-featured-artisans-grid");
  if (!section || !grid) return;

  const demo = deps.isDemoMode();
  const pool = getArtisanDirectoryPool(deps).slice(0, 4);

  // Rule: show ONLY real artisans; hidden if none; sample artisans ONLY in Demo Mode with "Sample" badge
  if (pool.length === 0) {
    section.classList.add("hidden");
    grid.innerHTML = "";
    return;
  }

  section.classList.remove("hidden");
  grid.innerHTML = pool
    .map((a) => renderArtisanCardHTML(a, Boolean(demo || a.isSample)))
    .join("");
}

export function renderMeetArtisansDirectoryView(deps: StoreAndDirectoryDeps): void {
  const grid = document.getElementById("public-artisans-grid");
  const countEl = document.getElementById("public-artisans-count");
  const searchWrap = document.getElementById("public-artisans-search-wrap");
  if (!grid) return;

  const demo = deps.isDemoMode();
  const pool = getArtisanDirectoryPool(deps);

  if (searchWrap) {
    searchWrap.classList.toggle("hidden", pool.length === 0);
  }

  if (pool.length === 0) {
    if (countEl) countEl.textContent = t("countArtisans", { count: formatNumber(0) });
    grid.innerHTML = `
      <div class="col-span-full py-12 px-6 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3">
        <p class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeHtml(t("noPublishedArtisansYet"))}</p>
        <div class="flex flex-wrap justify-center gap-3 pt-1">
          <a href="${escapeHtml(buildFullPath("/explore"))}" data-route="/explore" class="btn-secondary-pill min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold">${escapeHtml(t("navExplore"))}</a>
          <a href="${escapeHtml(buildFullPath("/register?type=artisan"))}" data-route="/register?type=artisan" class="btn-sage-primary min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold">${escapeHtml(t("navSignup"))}</a>
        </div>
      </div>
    `;
    return;
  }

  const q = directorySearchQuery.toLowerCase().trim();
  const filtered = pool.filter((a) => {
    if (!q) return true;
    const name = String(a.fullName || "").toLowerCase();
    const craft = String(a.craftSpecialty || "").toLowerCase();
    const loc = formatPublicDistrictState(null, a).toLowerCase();
    const stateName = String(a.state || "").toLowerCase();
    return name.includes(q) || craft.includes(q) || loc.includes(q) || stateName.includes(q);
  });

  if (countEl) {
    countEl.textContent = t("countArtisans", { count: formatNumber(filtered.length) });
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-12 px-6 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3">
        <p class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeHtml(t("noMatchingArtisans"))}</p>
        <button type="button" id="public-artisans-reset-btn" class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">${escapeHtml(t("resetFiltersBtn"))}</button>
      </div>
    `;
    document.getElementById("public-artisans-reset-btn")?.addEventListener("click", () => {
      directorySearchQuery = "";
      const input = document.getElementById("public-artisans-search") as HTMLInputElement | null;
      if (input) input.value = "";
      renderMeetArtisansDirectoryView(deps);
    });
    return;
  }

  grid.innerHTML = filtered
    .map((a) => renderArtisanCardHTML(a, Boolean(demo || a.isSample)))
    .join("");
}

export async function enterMeetArtisansDirectory(deps: StoreAndDirectoryDeps): Promise<void> {
  if (!directoryBound && typeof document !== "undefined") {
    directoryBound = true;
    const searchEl = document.getElementById("public-artisans-search") as HTMLInputElement | null;
    searchEl?.addEventListener("input", () => {
      directorySearchQuery = searchEl.value;
      renderMeetArtisansDirectoryView(deps);
    });
  }

  renderMeetArtisansDirectoryView(deps);

  if (!deps.isDemoMode() && hasRealSupabaseConfig()) {
    await fetchPublicSupabaseArtisans();
    renderMeetArtisansDirectoryView(deps);
  }
}

export async function renderPublicArtisanStoreView(
  container: HTMLElement | null,
  artisanId: string,
  deps: StoreAndDirectoryDeps
): Promise<void> {
  if (!container) return;

  const cleanId = String(artisanId || "").trim();
  const isDemoProfile = cleanId === "demo-artisan-meera-devi";

  if (isDemoProfile && !deps.isDemoMode()) {
    await deps.loadDemoDataset();
  }

  let artisan: Record<string, any> | null = null;
  let artisanProducts: Record<string, any>[] = [];

  if (isDemoProfile) {
    artisan = deps.getCurrentArtisan();
    artisanProducts = deps
      .getMyProducts()
      .filter((p) => p && p.status !== "draft" && p.isApprovedByArtisan !== false);
  } else if (cleanId && !SEED_ARTISAN_ID_RE.test(cleanId)) {
    const current = deps.getCurrentArtisan();
    const candidateArtisan =
      deps.getArtisans().find((a) => a.id === cleanId) ||
      (current && current.id === cleanId ? current : null);

    if (candidateArtisan && isRealPublishedArtisan(candidateArtisan)) {
      artisan = candidateArtisan;
    }

    artisanProducts = [...deps.getProducts(), ...deps.getMyProducts()].filter(
      (p) => p && p.artisanId === cleanId && isRealPublishedListing(p)
    );

    if (!artisan && hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl(`/api/artisans/${encodeURIComponent(cleanId)}`));
        if (res.ok && isJsonResponse(res)) {
          const data = await res.json();
          if (data?.artisan && data.artisan.isPublic !== false) {
            // Strip any sensitive fields strictly on client consumption too
            artisan = {
              id: String(data.artisan.id),
              fullName: String(data.artisan.fullName || ""),
              districtVillage: String(data.artisan.districtVillage || ""),
              state: String(data.artisan.state || ""),
              craftSpecialty: String(data.artisan.craftSpecialty || ""),
              craftTradition: String(data.artisan.craftTradition || ""),
              bio: String(data.artisan.bio || ""),
              profileImage: data.artisan.profileImage || "",
              isVerified: Boolean(data.artisan.isVerified),
              verificationStatus: data.artisan.verificationStatus,
              tierCode: data.artisan.tierCode,
              isPublic: data.artisan.isPublic !== false,
            };
          }
          if (Array.isArray(data?.products)) {
            artisanProducts = data.products.filter((p: any) => isRealPublishedListing(p));
          }
        }
      } catch {
        // Handled cleanly via not-found state below
      }
    }

    if (!artisan && hasRealSupabaseConfig()) {
      const sbList = await fetchPublicSupabaseArtisans();
      const sbMatch = sbList.find((a) => a.id === cleanId);
      if (sbMatch) artisan = sbMatch;
    }
  }

  if (!artisan || artisan.isPublic === false) {
    container.innerHTML = `
      <div class="bg-white rounded-3xl border border-[#E6E4DD] p-8 sm:p-12 text-center space-y-3">
        <h1 class="font-serif text-2xl sm:text-3xl font-bold text-[#1F2A1F]">${escapeHtml(t("storeNotFoundHeading"))}</h1>
        <p class="text-sm text-[#5D6858] max-w-md mx-auto">${escapeHtml(t("storeNotFoundDesc"))}</p>
        <div class="pt-2 flex flex-wrap justify-center gap-3">
          <a href="${escapeHtml(buildFullPath("/explore"))}" data-route="/explore" class="btn-sage-primary min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-sm font-semibold">${escapeHtml(t("exploreAllCraftsLink"))}</a>
          <a href="${escapeHtml(buildFullPath("/artisans"))}" data-route="/artisans" class="btn-secondary-pill min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-sm font-semibold">${escapeHtml(t("navMeetArtisans"))}</a>
        </div>
      </div>
    `;
    return;
  }

  const locationStr = formatPublicDistrictState(null, artisan);
  const badgeHtml = renderSingleVerificationBadgeHTML(null, artisan, false);
  const storyText = String(artisan.bio || artisan.craftTradition || "").trim();
  const craftSpec = String(artisan.craftSpecialty || "").trim();
  const isSample = Boolean(isDemoProfile || deps.isDemoMode() || artisan.isSample);

  const storeRelativePath = buildFullPath(`/store/${encodeURIComponent(cleanId)}`);
  const shareUrl =
    typeof window !== "undefined" ? `${window.location.origin}${storeRelativePath}` : storeRelativePath;
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${t("whatsappStoreShareText", { name: String(artisan.fullName || t("artisanDefaultName")) })} ${shareUrl}`
  )}`;

  container.innerHTML = `
    <div class="bg-white rounded-3xl border border-[#E6E4DD] p-6 sm:p-10 flex flex-col md:flex-row items-center md:items-start gap-6 sm:gap-8">
      <div class="relative shrink-0">
        <img src="${escapeHtml(artisan.profileImage || assetUrl("./assets/sitadevi_profile.webp"))}"
          alt="${escapeHtml(artisan.fullName)}"
          class="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover border-2 border-[#B8C77B]" />
      </div>
      <div class="flex-1 space-y-3 text-center md:text-left min-w-0">
        <div class="flex flex-wrap items-center justify-center md:justify-start gap-2">
          ${badgeHtml}
          ${
            isSample
              ? `<span class="sample-listing-badge px-3 py-1 rounded-full bg-[#1F2A1F]/85 text-[#FAFAF5] text-xs font-semibold">${escapeHtml(t("sampleBadge"))}</span>`
              : ""
          }
          ${
            craftSpec
              ? `<span class="px-3 py-1 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">${escapeHtml(translateCategoryName(craftSpec))}</span>`
              : ""
          }
          <span class="px-3 py-1 rounded-full bg-[#FAFAF8] border border-[#E6E4DD] text-[#5D6858] text-xs font-medium">${escapeHtml(locationStr)}</span>
        </div>

        <h1 class="font-serif text-2xl sm:text-4xl font-bold text-[#1F2A1F] leading-tight">${escapeHtml(artisan.fullName)}</h1>

        ${
          storyText
            ? `
            <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] text-left">
              <div class="text-xs font-semibold uppercase tracking-wide text-[#4A5A2B] mb-1">${escapeHtml(t("artisanStoryHeading"))}</div>
              <p class="text-xs sm:text-sm text-[#3F453D] leading-relaxed">${escapeHtml(storyText)}</p>
            </div>
          `
            : ""
        }

        <div class="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
          <button type="button" id="store-contact-artisan-btn"
            class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">
            ${escapeHtml(t("contactArtisanBtn"))}
          </button>
          <button type="button" id="store-copy-link-btn"
            class="btn-secondary-pill min-h-[44px] px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">
            ${escapeHtml(t("copyStoreLinkBtn"))}
          </button>
          <a href="${escapeHtml(waShareHref)}" target="_blank" rel="noopener noreferrer"
            class="btn-secondary-pill min-h-[44px] inline-flex items-center px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold">
            ${escapeHtml(t("shareWhatsappBtn"))}
          </a>
        </div>
      </div>
    </div>

    <div class="space-y-4">
      <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">
        ${escapeHtml(t("craftsByArtisanHeading", { name: String(artisan.fullName || t("artisanDefaultName")) }))} (${escapeHtml(formatNumber(artisanProducts.length))})
      </h2>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        ${
          artisanProducts.length === 0
            ? `<div class="col-span-full p-8 bg-white rounded-3xl border border-[#E6E4DD] text-center text-sm text-[#5D6858]">${escapeHtml(t("noPublishedByArtisanYet"))}</div>`
            : artisanProducts
                .map((p) => {
                  const pLocalizedTitle = getLocalizedProductField(p, "title", "titleRegional");
                  const pBadgeHtml = renderSingleVerificationBadgeHTML(p, artisan, true);
                  const productHref = `/product/${encodeURIComponent(p.id)}`;
                  const fullProductHref = buildFullPath(productHref);
                  return `
                    <article class="craft-card overflow-hidden flex flex-col">
                      <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="relative aspect-[4/3] bg-[#F4F5EE] overflow-hidden block">
                        <img src="${escapeHtml(p.enhancedImageUrl || p.imageUrl || assetUrl("./assets/demo_bp_vase.webp"))}"
                          alt="${escapeHtml(pLocalizedTitle)}" loading="lazy" width="400" height="300" class="craft-card-media w-full h-full object-cover" />
                        ${
                          isSample
                            ? `<span class="sample-listing-badge absolute top-3 right-3 bg-[#1F2A1F]/85 text-[#FAFAF5] text-[11px] font-semibold px-2.5 py-0.5 rounded-full">${escapeHtml(t("sampleListingBadge"))}</span>`
                            : ""
                        }
                      </a>
                      <div class="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div class="space-y-1.5">
                          <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-xs font-semibold text-[#4A5A2B] uppercase tracking-wide">${escapeHtml(translateCategoryName(p.category || ""))}</span>
                            ${pBadgeHtml}
                          </div>
                          <h3 class="font-serif font-bold text-sm text-[#1F2A1F] line-clamp-2">
                            <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="hover:underline">${escapeHtml(pLocalizedTitle)}</a>
                          </h3>
                        </div>
                        <div class="pt-3 border-t border-[#1F2A1F]/10 flex items-center justify-between gap-2">
                          <span class="font-serif font-bold text-lg text-[#1F2A1F]">${formatCurrency(Number(p.finalPrice || 0))}</span>
                          <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="craft-view-chip min-h-[44px] inline-flex items-center px-4 py-2 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">${escapeHtml(t("btnView"))}</a>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join("")
        }
      </div>
    </div>
  `;

  document.getElementById("store-contact-artisan-btn")?.addEventListener("click", () => {
    const enquiryTargetProduct = artisanProducts[0] || {
      id: "",
      artisanId: artisan!.id,
      artisanName: artisan!.fullName,
      title: `${artisan!.fullName} — ${craftSpec || translateCategoryName("All Categories")}`,
      finalPrice: 0,
      originState: artisan!.state || "",
    };
    deps.onContactArtisan(enquiryTargetProduct);
  });

  document.getElementById("store-copy-link-btn")?.addEventListener("click", async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const tmp = document.createElement("textarea");
        tmp.value = shareUrl;
        tmp.setAttribute("readonly", "");
        tmp.style.position = "absolute";
        tmp.style.left = "-9999px";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
      }
      deps.onToast(t("storeLinkCopiedToast"), "success");
    } catch {
      deps.onToast(t("storeLinkCopyError"), "warning");
    }
  });
}
