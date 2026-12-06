/**
 * ARTISAN PUBLIC WEBSITE: MARKETPLACE PAGE (/explore)
 * File: src/public/explore.ts
 *
 * Implements the public marketplace without requiring buyer login:
 * - Real published records only (Demo Mode shows sample listings with clear badge)
 * - Data-driven filters (Category, Price min/max, Location, Verified Artisans, Availability) & Sort
 * - Bidirectional URL query parameter sync (/explore?q=&craft=&min=&max=&state=&verified=&sort=)
 * - Honest states: skeleton loading, error with Retry, filtered empty + clear-filters, no-products empty
 */

import { t, formatCurrency, getLocalizedProductField } from "../i18n/index.ts";
import { translateCategoryName, translateStateName } from "../i18n/catalog-labels.ts";
import {
  assetUrl,
  buildFullPath,
  hasExpressApiBackend,
  isJsonResponse,
  resolveApiUrl,
} from "../router.ts";
import {
  fetchPublishedSupabaseProducts,
  isRealPublishedListing,
} from "./home.ts";
import {
  renderSingleVerificationBadgeHTML,
  resolvePublicVerification,
  formatPublicDistrictState,
} from "./verification.ts";

export type ExploreSortMode = "newest" | "price_asc" | "price_desc";

export interface ExploreQueryState {
  q: string;
  craft: string;
  min: string;
  max: string;
  state: string;
  verified: boolean;
  available: boolean;
  sort: ExploreSortMode;
}

export interface ExploreDeps {
  getProducts: () => Record<string, any>[];
  setProducts: (next: Record<string, any>[]) => void;
  getMyProducts: () => Record<string, any>[];
  getArtisans: () => Record<string, any>[];
  getCurrentArtisan: () => Record<string, any> | null;
  isDemoMode: () => boolean;
  getSpeechLang: () => string;
  onToast: (message: string, tone: "info" | "success" | "warning" | "error", durationMs?: number) => void;
}

const CRAFT_GROUP_ALIASES: Record<string, string[]> = {
  Pottery: ["pottery", "pottery & terracotta", "jaipur blue pottery", "terracotta & clay art", "blue pottery"],
  Textiles: ["textiles", "handloom textiles", "handloom textile", "embroidery & weaves", "silk", "textile"],
  Woodwork: ["woodwork", "carving", "bamboo"],
  "Bamboo & Cane": ["bamboo & cane", "bamboo and cane", "cane"],
  "Bamboo and Cane": ["bamboo & cane", "bamboo and cane", "cane"],
  Jewellery: ["jewellery", "jewelry & filigree", "metalcraft & bell metal"],
  "Folk Art": ["folk art", "paintings & folk art", "madhubani"],
};

let depsRef: ExploreDeps | null = null;
let exploreBound = false;
let liveFetchAttempted = false;
let liveFetchLoading = false;
let liveFetchFailed = false;
let queryState: ExploreQueryState = {
  q: "",
  craft: "",
  min: "",
  max: "",
  state: "",
  verified: false,
  available: false,
  sort: "newest",
};

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeCraftCategoryParam(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === "all" || trimmed === "All Categories") return "";
  if (trimmed === "Bamboo and Cane") return "Bamboo & Cane";
  return trimmed;
}

export function matchesExploreCraftFilter(productCategory: string, selectedCraft: string): boolean {
  if (!selectedCraft) return true;
  const prodLower = String(productCategory || "").toLowerCase();
  const norm = normalizeCraftCategoryParam(selectedCraft);
  const aliases = CRAFT_GROUP_ALIASES[norm] || CRAFT_GROUP_ALIASES[selectedCraft];
  if (aliases) {
    return aliases.some((a) => prodLower === a || prodLower.includes(a));
  }
  return prodLower === norm.toLowerCase() || prodLower.includes(norm.toLowerCase());
}

export function parseExploreQueryFromUrl(searchStr = typeof window !== "undefined" ? window.location.search : ""): ExploreQueryState {
  const params = new URLSearchParams(searchStr);
  const q = (params.get("q") || "").trim();
  const craftRaw = params.get("craft") ?? params.get("category") ?? "";
  const craft = normalizeCraftCategoryParam(craftRaw);
  const minRaw = (params.get("min") || "").trim();
  const maxRaw = (params.get("max") || "").trim();
  const min = /^\d+$/.test(minRaw) ? minRaw : "";
  const max = /^\d+$/.test(maxRaw) ? maxRaw : "";
  const stateVal = (params.get("state") || "").trim();
  const state = stateVal === "All States" ? "" : stateVal;
  const verified = params.get("verified") === "1" || params.get("verified") === "true";
  const available = params.get("available") === "1" || params.get("available") === "true";
  const rawSort = params.get("sort") || "newest";
  const sort: ExploreSortMode =
    rawSort === "price_asc" || rawSort === "price_desc" ? rawSort : "newest";

  return { q, craft, min, max, state, verified, available, sort };
}

function buildExploreSearchString(stateObj: ExploreQueryState): string {
  const params = new URLSearchParams();
  if (stateObj.q.trim()) params.set("q", stateObj.q.trim());
  if (stateObj.craft) params.set("craft", stateObj.craft);
  if (stateObj.min) params.set("min", stateObj.min);
  if (stateObj.max) params.set("max", stateObj.max);
  if (stateObj.state) params.set("state", stateObj.state);
  if (stateObj.verified) params.set("verified", "1");
  if (stateObj.available) params.set("available", "1");
  if (stateObj.sort && stateObj.sort !== "newest") params.set("sort", stateObj.sort);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function syncQueryToBrowserUrl(pushHistory = false): void {
  if (typeof window === "undefined") return;
  const nextPath = `/explore${buildExploreSearchString(queryState)}`;
  const fullTarget = buildFullPath(nextPath);
  const currentFull = `${window.location.pathname}${window.location.search}`;
  if (currentFull === fullTarget) return;
  if (pushHistory) {
    window.history.pushState({ routePath: nextPath }, "", fullTarget);
  } else {
    window.history.replaceState({ routePath: nextPath }, "", fullTarget);
  }
}

function getMarketplacePool(): Record<string, any>[] {
  if (!depsRef) return [];
  const demo = depsRef.isDemoMode();
  if (demo) {
    return depsRef
      .getMyProducts()
      .filter((p) => p && p.status !== "draft" && p.isApprovedByArtisan !== false)
      .map((p) => ({ ...p, isSample: true }));
  }

  const combined = [...depsRef.getProducts(), ...depsRef.getMyProducts()];
  const seen = new Set<string>();
  const realList: Record<string, any>[] = [];
  for (const p of combined) {
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    if (isRealPublishedListing(p)) {
      realList.push(p);
    }
  }
  return realList;
}

function findArtisanFor(product: Record<string, any>): Record<string, any> | null {
  if (!depsRef) return null;
  if (product.artisan && typeof product.artisan === "object") return product.artisan;
  const current = depsRef.getCurrentArtisan();
  return (
    depsRef.getArtisans().find((a) => a.id === product.artisanId) ||
    (current && current.id === product.artisanId ? current : null)
  );
}

function isProductAvailable(product: Record<string, any>): boolean {
  if (typeof product.stockQuantity === "number") return product.stockQuantity > 0;
  if (product.inStock === false || product.availability === "out_of_stock") return false;
  return true;
}

function renderExploreSkeletonHTML(): string {
  return Array.from({ length: 4 })
    .map(
      () => `
      <div class="craft-card overflow-hidden flex flex-col animate-pulse" aria-hidden="true">
        <div class="aspect-[4/3] bg-[#E9EFE0]/60"></div>
        <div class="p-5 space-y-3">
          <div class="h-3 w-24 rounded bg-[#E9EFE0]"></div>
          <div class="h-5 w-4/5 rounded bg-[#E9EFE0]"></div>
          <div class="h-3.5 w-1/2 rounded bg-[#F4F5EE]"></div>
          <div class="pt-3 border-t border-[#1F2A1F]/10 flex items-center justify-between">
            <div class="h-5 w-20 rounded bg-[#E9EFE0]"></div>
            <div class="h-9 w-24 rounded-full bg-[#CEDBB3]"></div>
          </div>
        </div>
      </div>
    `
    )
    .join("");
}

function syncInputsFromState(pool: Record<string, any>[]): void {
  const filterBar = document.getElementById("public-explore-filters-bar");
  const searchEl = document.getElementById("public-explore-search") as HTMLInputElement | null;
  const catWrap = document.getElementById("public-explore-category-wrap");
  const catEl = document.getElementById("public-explore-category") as HTMLSelectElement | null;
  const stateWrap = document.getElementById("public-explore-state-wrap");
  const stateEl = document.getElementById("public-explore-state") as HTMLSelectElement | null;
  const priceWrap = document.getElementById("public-explore-price-wrap");
  const minEl = document.getElementById("public-explore-min-price") as HTMLInputElement | null;
  const maxEl = document.getElementById("public-explore-max-price") as HTMLInputElement | null;
  const verifiedWrap = document.getElementById("public-explore-verified-wrap");
  const verifiedEl = document.getElementById("public-explore-verified") as HTMLInputElement | null;
  const availWrap = document.getElementById("public-explore-available-wrap");
  const availEl = document.getElementById("public-explore-available") as HTMLInputElement | null;
  const sortWrap = document.getElementById("public-explore-sort-wrap");
  const sortEl = document.getElementById("public-explore-sort") as HTMLSelectElement | null;

  const hasData = pool.length > 0;
  if (filterBar) {
    filterBar.classList.toggle("hidden", !hasData && !liveFetchLoading);
  }

  if (searchEl) searchEl.value = queryState.q;

  // Compute data-backed facet options
  const categorySet = new Set<string>();
  const stateSet = new Set<string>();
  const verificationStates = new Set<string>();
  const availabilityStates = new Set<boolean>();
  let hasExplicitAvailabilityField = false;
  let hasDateField = false;
  let minPrice = Infinity;
  let maxPrice = 0;

  for (const p of pool) {
    const cat = String(p.category || "").trim();
    if (cat) categorySet.add(cat);
    const st = String(p.originState || findArtisanFor(p)?.state || "").trim();
    if (st) stateSet.add(st);
    const vRes = resolvePublicVerification(p, findArtisanFor(p));
    verificationStates.add(vRes.state);
    if (
      typeof p.stockQuantity === "number" ||
      typeof p.inStock === "boolean" ||
      Boolean(p.availability)
    ) {
      hasExplicitAvailabilityField = true;
      availabilityStates.add(isProductAvailable(p));
    }
    if (p.createdAt || p.madeAt) hasDateField = true;
    const price = Number(p.finalPrice || 0);
    if (price > 0) {
      minPrice = Math.min(minPrice, price);
      maxPrice = Math.max(maxPrice, price);
    }
  }

  const distinctCats = Array.from(categorySet);
  if (catWrap && catEl) {
    const showCat = distinctCats.length > 1 || Boolean(queryState.craft);
    catWrap.classList.toggle("hidden", !showCat);
    if (showCat) {
      const options = [`<option value="">${escapeHtml(t("catAll"))}</option>`];
      const opts = new Set(distinctCats);
      if (queryState.craft) opts.add(queryState.craft);
      opts.forEach((c) => {
        options.push(`<option value="${escapeHtml(c)}">${escapeHtml(translateCategoryName(c))}</option>`);
      });
      catEl.innerHTML = options.join("");
      catEl.value = queryState.craft || "";
    }
  }

  const distinctStates = Array.from(stateSet);
  if (stateWrap && stateEl) {
    const showState = distinctStates.length > 1 || Boolean(queryState.state);
    stateWrap.classList.toggle("hidden", !showState);
    if (showState) {
      const options = [`<option value="">${escapeHtml(t("stateAll"))}</option>`];
      const opts = new Set(distinctStates);
      if (queryState.state) opts.add(queryState.state);
      opts.forEach((s) => {
        options.push(`<option value="${escapeHtml(s)}">${escapeHtml(translateStateName(s))}</option>`);
      });
      stateEl.innerHTML = options.join("");
      stateEl.value = queryState.state || "";
    }
  }

  if (priceWrap && minEl && maxEl) {
    const showPrice =
      (pool.length >= 2 && Number.isFinite(minPrice) && maxPrice > minPrice) ||
      Boolean(queryState.min) ||
      Boolean(queryState.max);
    priceWrap.classList.toggle("hidden", !showPrice);
    if (showPrice) {
      if (Number.isFinite(minPrice)) minEl.placeholder = String(Math.floor(minPrice));
      if (maxPrice > 0) maxEl.placeholder = String(Math.ceil(maxPrice));
      minEl.value = queryState.min;
      maxEl.value = queryState.max;
    }
  }

  if (verifiedWrap && verifiedEl) {
    const hasMixedVerification =
      verificationStates.has("verified") &&
      (verificationStates.has("pending") || verificationStates.has("unverified"));
    const showVerified = hasMixedVerification || queryState.verified;
    verifiedWrap.classList.toggle("hidden", !showVerified);
    verifiedEl.checked = queryState.verified;
  }

  if (availWrap && availEl) {
    const showAvail =
      (hasExplicitAvailabilityField && availabilityStates.size > 1) || queryState.available;
    availWrap.classList.toggle("hidden", !showAvail);
    availEl.checked = queryState.available;
  }

  if (sortWrap && sortEl) {
    const showSort = pool.length >= 2;
    sortWrap.classList.toggle("hidden", !showSort);
    if (showSort) {
      const sortOpts: string[] = [];
      if (hasDateField) {
        sortOpts.push(`<option value="newest">${escapeHtml(t("sortNewest"))}</option>`);
      }
      sortOpts.push(`<option value="price_asc">${escapeHtml(t("sortPriceAsc"))}</option>`);
      sortOpts.push(`<option value="price_desc">${escapeHtml(t("sortPriceDesc"))}</option>`);
      sortEl.innerHTML = sortOpts.join("");
      const activeSort =
        !hasDateField && queryState.sort === "newest" ? "price_asc" : queryState.sort;
      sortEl.value = activeSort;
    }
  }
}

export function resetExploreFilters(pushHistory = true): void {
  queryState = {
    q: "",
    craft: "",
    min: "",
    max: "",
    state: "",
    verified: false,
    available: false,
    sort: "newest",
  };
  syncQueryToBrowserUrl(pushHistory);
  renderPublicExploreView();
}

export function renderPublicExploreView(): void {
  if (!depsRef) return;
  const grid = document.getElementById("public-explore-grid");
  const countEl = document.getElementById("public-explore-count");
  if (!grid) return;

  const pool = getMarketplacePool();
  syncInputsFromState(pool);

  if (liveFetchLoading && pool.length === 0) {
    if (countEl) countEl.textContent = t("loadingMarketplaceCount");
    grid.innerHTML = renderExploreSkeletonHTML();
    return;
  }

  if (liveFetchFailed && pool.length === 0 && !depsRef.isDemoMode()) {
    if (countEl) countEl.textContent = t("countProducts", { count: 0 });
    grid.innerHTML = `
      <div class="col-span-full py-12 px-6 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3" role="alert">
        <p class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeHtml(t("marketplaceErrorHeading"))}</p>
        <p class="text-xs sm:text-sm text-[#5D6858] max-w-md mx-auto">${escapeHtml(t("marketplaceLoadErrorDesc"))}</p>
        <button type="button" id="public-explore-retry-btn" class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">${escapeHtml(t("retryBtn"))}</button>
      </div>
    `;
    document.getElementById("public-explore-retry-btn")?.addEventListener("click", () => {
      liveFetchAttempted = false;
      liveFetchFailed = false;
      void refreshLiveMarketplaceAndRender();
    });
    return;
  }

  if (pool.length === 0) {
    if (countEl) countEl.textContent = t("countProducts", { count: 0 });
    grid.innerHTML = `
      <div class="col-span-full py-12 px-6 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3">
        <p class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeHtml(t("noPublishedProductsYet"))}</p>
        <a href="${escapeHtml(buildFullPath("/register?type=artisan"))}" data-route="/register?type=artisan" class="btn-sage-primary min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold">${escapeHtml(t("navSignup"))}</a>
      </div>
    `;
    return;
  }

  const q = queryState.q.toLowerCase().trim();
  const minBound = queryState.min ? Number(queryState.min) : null;
  const maxBound = queryState.max ? Number(queryState.max) : null;

  const filtered = pool.filter((p) => {
    const artisan = findArtisanFor(p);
    const price = Number(p.finalPrice || 0);
    if (minBound !== null && Number.isFinite(minBound) && price < minBound) return false;
    if (maxBound !== null && Number.isFinite(maxBound) && price > maxBound) return false;
    if (!matchesExploreCraftFilter(p.category || "", queryState.craft)) return false;

    const originState = String(p.originState || artisan?.state || "");
    if (queryState.state && originState.toLowerCase() !== queryState.state.toLowerCase()) {
      return false;
    }

    if (queryState.verified) {
      const vRes = resolvePublicVerification(p, artisan);
      if (vRes.state !== "verified") return false;
    }

    if (queryState.available && !isProductAvailable(p)) {
      return false;
    }

    if (!q) return true;

    const localizedTitle = getLocalizedProductField(p, "title", "titleRegional").toLowerCase();
    const localizedDesc = getLocalizedProductField(p, "description", "descriptionRegional").toLowerCase();
    const materialsText = Array.isArray(p.materials)
      ? p.materials.join(" ").toLowerCase()
      : String(p.materials || "").toLowerCase();
    const locationText = formatPublicDistrictState(p, artisan).toLowerCase();
    const artisanName = String(artisan?.fullName || "").toLowerCase();

    return (
      String(p.title || "").toLowerCase().includes(q) ||
      localizedTitle.includes(q) ||
      String(p.category || "").toLowerCase().includes(q) ||
      translateCategoryName(p.category || "").toLowerCase().includes(q) ||
      materialsText.includes(q) ||
      artisanName.includes(q) ||
      originState.toLowerCase().includes(q) ||
      locationText.includes(q) ||
      String(p.description || "").toLowerCase().includes(q) ||
      localizedDesc.includes(q)
    );
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (queryState.sort === "price_asc") {
      return Number(a.finalPrice || 0) - Number(b.finalPrice || 0);
    }
    if (queryState.sort === "price_desc") {
      return Number(b.finalPrice || 0) - Number(a.finalPrice || 0);
    }
    const ta = new Date(a.createdAt || a.madeAt || 0).getTime() || 0;
    const tb = new Date(b.createdAt || b.madeAt || 0).getTime() || 0;
    return tb - ta;
  });

  if (countEl) countEl.textContent = t("countProducts", { count: sorted.length });

  if (sorted.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full py-14 px-6 bg-white rounded-3xl border border-[#E6E4DD] text-center space-y-3">
        <p class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeHtml(t("noMatchingCrafts"))}</p>
        <p class="text-xs sm:text-sm text-[#5D6858]">${escapeHtml(t("tryClearingSearch"))}</p>
        <button type="button" id="public-reset-explore-btn" class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">${escapeHtml(t("resetFiltersBtn"))}</button>
      </div>
    `;
    document.getElementById("public-reset-explore-btn")?.addEventListener("click", () => {
      resetExploreFilters(true);
    });
    return;
  }

  const demo = depsRef.isDemoMode();

  grid.innerHTML = sorted
    .map((p) => {
      const artisan = findArtisanFor(p);
      const localizedTitle = getLocalizedProductField(p, "title", "titleRegional");
      const badgeHtml = renderSingleVerificationBadgeHTML(p, artisan, true);
      const locationStr = formatPublicDistrictState(p, artisan);
      const artisanName = String(artisan?.fullName || t("artisanDefaultName"));
      const isSample = Boolean(demo || p.isSample || String(p.id).startsWith("demo-"));
      const productHref = `/product/${encodeURIComponent(p.id)}`;
      const fullProductHref = buildFullPath(productHref);

      return `
        <article class="craft-card overflow-hidden flex flex-col">
          <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="relative aspect-[4/3] bg-[#F4F5EE] overflow-hidden block">
            <img src="${escapeHtml(p.enhancedImageUrl || p.imageUrl || assetUrl("./assets/demo_bp_vase.webp"))}" alt="${escapeHtml(localizedTitle)}" loading="lazy" width="400" height="300" class="craft-card-media w-full h-full object-cover" />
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
                ${badgeHtml}
              </div>
              <h2 class="font-serif font-bold text-[#1F2A1F] text-base leading-snug line-clamp-2">
                <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="hover:underline">${escapeHtml(localizedTitle)}</a>
              </h2>
              <p class="text-xs text-[#5D6858]">${escapeHtml(artisanName)} • ${escapeHtml(locationStr)}</p>
            </div>
            <div class="pt-3 border-t border-[#1F2A1F]/10 flex items-center justify-between gap-2">
              <span class="font-serif font-bold text-lg text-[#1F2A1F]">${formatCurrency(Number(p.finalPrice || 0))}</span>
              <a href="${escapeHtml(fullProductHref)}" data-route="${escapeHtml(productHref)}" class="craft-view-chip min-h-[44px] inline-flex items-center px-4 py-2 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">
                ${escapeHtml(t("btnView"))}
              </a>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

export async function refreshLiveMarketplaceAndRender(): Promise<void> {
  if (!depsRef) return;
  if (depsRef.isDemoMode()) {
    liveFetchLoading = false;
    liveFetchFailed = false;
    renderPublicExploreView();
    return;
  }

  const existingReal = depsRef.getProducts().filter((p) => isRealPublishedListing(p));
  if (liveFetchAttempted && existingReal.length > 0) {
    renderPublicExploreView();
    return;
  }

  liveFetchAttempted = true;
  liveFetchLoading = true;
  liveFetchFailed = false;
  renderPublicExploreView();

  try {
    if (hasExpressApiBackend()) {
      const res = await fetch(resolveApiUrl("/api/products"));
      if (!res.ok || !isJsonResponse(res)) {
        liveFetchFailed = true;
      } else {
        const data = await res.json();
        if (Array.isArray(data?.products)) {
          depsRef.setProducts(data.products);
        }
      }
    } else {
      const sbProducts = await fetchPublishedSupabaseProducts();
      if (sbProducts && Array.isArray(sbProducts)) {
        const merged = [...sbProducts, ...depsRef.getProducts()];
        const dedup = new Map<string, Record<string, any>>();
        merged.forEach((p) => {
          if (p?.id && !dedup.has(p.id)) dedup.set(p.id, p);
        });
        depsRef.setProducts(Array.from(dedup.values()));
      }
    }
  } catch {
    liveFetchFailed = true;
  } finally {
    liveFetchLoading = false;
    renderPublicExploreView();
  }
}

export function enterExploreFromRoute(searchStr = typeof window !== "undefined" ? window.location.search : ""): void {
  queryState = parseExploreQueryFromUrl(searchStr);
  renderPublicExploreView();
  if (!depsRef?.isDemoMode() && !liveFetchAttempted) {
    void refreshLiveMarketplaceAndRender();
  }
}

export function initPublicExplore(deps: ExploreDeps): void {
  depsRef = deps;
  if (exploreBound || typeof document === "undefined") return;
  exploreBound = true;

  const searchEl = document.getElementById("public-explore-search") as HTMLInputElement | null;
  const catEl = document.getElementById("public-explore-category") as HTMLSelectElement | null;
  const stateEl = document.getElementById("public-explore-state") as HTMLSelectElement | null;
  const minEl = document.getElementById("public-explore-min-price") as HTMLInputElement | null;
  const maxEl = document.getElementById("public-explore-max-price") as HTMLInputElement | null;
  const verifiedEl = document.getElementById("public-explore-verified") as HTMLInputElement | null;
  const availEl = document.getElementById("public-explore-available") as HTMLInputElement | null;
  const sortEl = document.getElementById("public-explore-sort") as HTMLSelectElement | null;
  const voiceBtn = document.getElementById("public-explore-voice-btn");
  const sampleVoiceBtn = document.getElementById("public-explore-sample-voice-btn");

  const applySearchQuery = (q: string) => {
    queryState.q = q;
    if (searchEl) searchEl.value = q;
    syncQueryToBrowserUrl(false);
    renderPublicExploreView();
  };

  searchEl?.addEventListener("input", () => {
    applySearchQuery(searchEl.value);
  });

  catEl?.addEventListener("change", () => {
    queryState.craft = catEl.value;
    syncQueryToBrowserUrl(true);
    renderPublicExploreView();
  });

  stateEl?.addEventListener("change", () => {
    queryState.state = stateEl.value;
    syncQueryToBrowserUrl(true);
    renderPublicExploreView();
  });

  const handlePriceInput = () => {
    const rawMin = minEl?.value?.trim() || "";
    const rawMax = maxEl?.value?.trim() || "";
    queryState.min = rawMin && /^\d+$/.test(rawMin) ? rawMin : "";
    queryState.max = rawMax && /^\d+$/.test(rawMax) ? rawMax : "";
    syncQueryToBrowserUrl(false);
    renderPublicExploreView();
  };

  minEl?.addEventListener("input", handlePriceInput);
  maxEl?.addEventListener("input", handlePriceInput);

  verifiedEl?.addEventListener("change", () => {
    queryState.verified = Boolean(verifiedEl.checked);
    syncQueryToBrowserUrl(true);
    renderPublicExploreView();
  });

  availEl?.addEventListener("change", () => {
    queryState.available = Boolean(availEl.checked);
    syncQueryToBrowserUrl(true);
    renderPublicExploreView();
  });

  sortEl?.addEventListener("change", () => {
    const val = sortEl.value;
    queryState.sort = val === "price_asc" || val === "price_desc" ? val : "newest";
    syncQueryToBrowserUrl(true);
    renderPublicExploreView();
  });

  voiceBtn?.addEventListener("click", () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      deps.onToast(t("voiceUnavailableToast"), "info");
      applySearchQuery("Pottery");
      return;
    }
    try {
      const rec = new SpeechRecognition();
      rec.lang = deps.getSpeechLang();
      rec.interimResults = false;
      voiceBtn.classList.add("ring-2", "ring-[#556436]");
      rec.onresult = (ev: any) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || "";
        if (transcript) {
          applySearchQuery(transcript);
          deps.onToast(t("voiceSearchFoundToast", { query: transcript }), "success");
        }
      };
      rec.onerror = () => {
        voiceBtn.classList.remove("ring-2", "ring-[#556436]");
        deps.onToast(t("voiceUnavailableToast"), "warning");
      };
      rec.onend = () => voiceBtn.classList.remove("ring-2", "ring-[#556436]");
      rec.start();
    } catch {
      voiceBtn.classList.remove("ring-2", "ring-[#556436]");
      applySearchQuery("Pottery");
    }
  });

  sampleVoiceBtn?.addEventListener("click", () => {
    applySearchQuery("Jaipur Blue Pottery");
    deps.onToast(t("voiceSampleQueryToast", { query: "Jaipur Blue Pottery" }), "info");
  });
}
