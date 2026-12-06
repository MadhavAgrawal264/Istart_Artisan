/**
 * ARTISAN PUBLIC WEBSITE: PRODUCT DETAIL PAGE (/product/:id)
 * File: src/public/product.ts
 *
 * Renders /product/:id with:
 * - Multi-photo gallery (main photo + accessible thumbnails when > 1 photo)
 * - Graceful hiding of any empty optional fields (dimensions, story, availability)
 * - Strict maker vs seller attribution & district/state-only origin
 * - Single unified verification badge (Verified Artisan / Verification Pending / Not Verified)
 * - Zero artisan phone/email PII exposure
 */

import { t, formatCurrency, formatNumber, getLocalizedProductField } from "../i18n/index.ts";
import { translateCategoryName } from "../i18n/catalog-labels.ts";
import { assetUrl, buildFullPath, hasExpressApiBackend, isJsonResponse, resolveApiUrl } from "../router.ts";
import { fetchPublishedSupabaseProducts, isRealPublishedListing } from "./home.ts";
import {
  renderSingleVerificationBadgeHTML,
  resolveMakerSellerAttribution,
  getPublicWhatsappHref,
} from "./verification.ts";

export interface ProductDetailDeps {
  productId: string;
  getProducts: () => Record<string, any>[];
  getMyProducts: () => Record<string, any>[];
  getArtisans: () => Record<string, any>[];
  getCurrentArtisan: () => Record<string, any> | null;
  demoMode: boolean;
  loadDemoDataset: () => Promise<void>;
  onUpdateProducts: (nextProducts: Record<string, any>[]) => void;
  onContactArtisan: (product: Record<string, any>) => void;
  buildVerifyHref: (product: Record<string, any>) => string;
}

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function collectProductGalleryImages(product: Record<string, any>): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  const pushUrl = (raw: unknown) => {
    const val = String(raw || "").trim();
    if (!val || seen.has(val)) return;
    seen.add(val);
    urls.push(val);
  };
  pushUrl(product.enhancedImageUrl);
  pushUrl(product.imageUrl);
  if (Array.isArray(product.images)) {
    product.images.forEach(pushUrl);
  }
  if (urls.length === 0) {
    urls.push(assetUrl("./assets/demo_bp_vase.webp"));
  }
  return urls;
}

function renderDetailSkeletonHTML(): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-pulse" aria-busy="true" aria-label="${escapeHtml(t("loadingProductDetails"))}">
      <div class="lg:col-span-6 space-y-3">
        <div class="aspect-[4/3] rounded-2xl bg-[#E9EFE0]/60"></div>
      </div>
      <div class="lg:col-span-6 space-y-4">
        <div class="flex gap-2">
          <div class="h-6 w-24 rounded-full bg-[#E9EFE0]"></div>
          <div class="h-6 w-32 rounded-full bg-[#E9EFE0]"></div>
        </div>
        <div class="h-9 w-3/4 rounded-xl bg-[#E9EFE0]"></div>
        <div class="h-8 w-32 rounded-xl bg-[#E9EFE0]"></div>
        <div class="h-24 w-full rounded-2xl bg-[#F4F5EE]"></div>
        <div class="h-12 w-48 rounded-full bg-[#CEDBB3]"></div>
      </div>
    </div>
  `;
}

function renderDetailErrorHTML(message: string): string {
  return `
    <div class="text-center py-12 space-y-4" role="alert">
      <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">${escapeHtml(t("marketplaceErrorHeading"))}</h2>
      <p class="text-sm text-[#5D6858] max-w-md mx-auto">${escapeHtml(message)}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <button type="button" id="public-detail-retry-btn" class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-sm font-semibold cursor-pointer">${escapeHtml(t("retryBtn"))}</button>
        <a href="${escapeHtml(buildFullPath("/explore"))}" data-route="/explore" class="btn-secondary-pill min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-sm font-semibold">${escapeHtml(t("exploreAllCraftsLink"))}</a>
      </div>
    </div>
  `;
}

function renderDetailNotFoundHTML(): string {
  return `
    <div class="text-center py-12 space-y-3">
      <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">${escapeHtml(t("craftNotFoundHeading"))}</h2>
      <p class="text-sm text-[#5D6858] max-w-md mx-auto">${escapeHtml(t("craftNotFoundDesc"))}</p>
      <a href="${escapeHtml(buildFullPath("/explore"))}" data-route="/explore" class="btn-sage-primary min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-full text-sm font-semibold">${escapeHtml(t("exploreAllCraftsLink"))}</a>
    </div>
  `;
}

function findArtisanRecord(
  product: Record<string, any>,
  artisans: Record<string, any>[],
  currentArtisan: Record<string, any> | null
): Record<string, any> | null {
  return (
    product.artisan ||
    artisans.find((a) => a.id === product.artisanId) ||
    (currentArtisan && currentArtisan.id === product.artisanId ? currentArtisan : null)
  );
}

function resolveAvailabilityText(product: Record<string, any>): string | null {
  if (typeof product.stockQuantity === "number") {
    if (product.stockQuantity <= 0) return t("availabilityOutOfStock");
    return t("availabilityInStockCount", { count: formatNumber(product.stockQuantity) });
  }
  if (product.inStock === false || product.availability === "out_of_stock") {
    return t("availabilityOutOfStock");
  }
  if (product.inStock === true || product.availability === "in_stock") {
    return t("availabilityInStock");
  }
  if (typeof product.leadTime === "string" && product.leadTime.trim()) {
    return product.leadTime.trim();
  }
  return null;
}

export async function renderPublicProductDetailView(
  container: HTMLElement | null,
  deps: ProductDetailDeps
): Promise<void> {
  if (!container) return;

  const { productId, demoMode } = deps;
  const isDemoId = productId.startsWith("demo-");

  if (isDemoId && deps.getMyProducts().length === 0) {
    await deps.loadDemoDataset();
  }

  const findInMemory = (): Record<string, any> | null => {
    const myMatch = deps.getMyProducts().find((p) => p.id === productId);
    if (myMatch && (demoMode || isDemoId || isRealPublishedListing(myMatch))) {
      return myMatch;
    }
    const pubMatch = deps.getProducts().find((p) => p.id === productId);
    if (pubMatch && (demoMode || isDemoId || isRealPublishedListing(pubMatch))) {
      return pubMatch;
    }
    return null;
  };

  let product = findInMemory();

  // Attempt live lookup for non-seed, non-demo deep links
  if (!product && !demoMode && !isDemoId && !/^prod-[1-6]$/.test(productId)) {
    let fetchError = false;
    container.innerHTML = renderDetailSkeletonHTML();

    if (hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/products"));
        if (res.ok && isJsonResponse(res)) {
          const data = await res.json();
          if (Array.isArray(data?.products)) {
            deps.onUpdateProducts(data.products);
            product = data.products.find((p: any) => p.id === productId && isRealPublishedListing(p)) || null;
          }
        } else {
          fetchError = true;
        }
      } catch {
        fetchError = true;
      }
    }

    if (!product && !fetchError) {
      try {
        const sbProducts = await fetchPublishedSupabaseProducts();
        if (sbProducts && Array.isArray(sbProducts)) {
          product = sbProducts.find((p) => p.id === productId && isRealPublishedListing(p)) || null;
        }
      } catch {
        fetchError = true;
      }
    }

    if (fetchError && !product) {
      container.innerHTML = renderDetailErrorHTML(t("marketplaceLoadErrorDesc"));
      document.getElementById("public-detail-retry-btn")?.addEventListener("click", () => {
        void renderPublicProductDetailView(container, deps);
      });
      return;
    }
  }

  if (!product) {
    container.innerHTML = renderDetailNotFoundHTML();
    return;
  }

  const artisan = findArtisanRecord(product, deps.getArtisans(), deps.getCurrentArtisan());
  const localizedTitle = getLocalizedProductField(product, "title", "titleRegional");
  const localizedDesc = String(getLocalizedProductField(product, "description", "descriptionRegional") || "").trim();
  const craftStory = String(getLocalizedProductField(product, "culturalStory", "storyRegional") || "").trim();
  const artisanStory = String(artisan?.craftTradition || artisan?.bio || "").trim();
  const displayStory = craftStory || artisanStory;

  const mats = Array.isArray(product.materials)
    ? product.materials.filter(Boolean).join(", ")
    : String(product.materials || "").trim();
  const dimensions = String(product.dimensions || product.size || "").trim();
  const availability = resolveAvailabilityText(product);
  const attribution = resolveMakerSellerAttribution(product, artisan);
  const verificationBadgeHtml = renderSingleVerificationBadgeHTML(product, artisan, false);
  const isSampleListing = Boolean(demoMode || isDemoId || product.isSample);
  const galleryImages = collectProductGalleryImages(product);
  const waHref = getPublicWhatsappHref(
    product,
    artisan,
    `Namaste ${attribution.makerName}! I saw "${localizedTitle}" on ARTISAN (${formatCurrency(Number(product.finalPrice))}) and would like to enquire.`
  );
  const verifyHref = product.provenanceSig ? deps.buildVerifyHref(product) : "";

  const specs: Array<{ label: string; value: string }> = [
    { label: t("craftCategoryLabel"), value: translateCategoryName(product.category || "") },
    { label: t("originLabel"), value: attribution.originLocation },
  ];
  if (mats) specs.push({ label: t("materialsLabel"), value: mats });
  if (dimensions) specs.push({ label: t("dimensionsLabel"), value: dimensions });
  if (availability) specs.push({ label: t("availabilityLabel"), value: availability });

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div class="lg:col-span-6 space-y-3">
        <div class="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[#F4F5EE] border border-[#E6E4DD]">
          <img id="public-detail-main-img" src="${escapeHtml(galleryImages[0])}" alt="${escapeHtml(localizedTitle)}" class="w-full h-full object-cover" />
          ${
            isSampleListing
              ? `<span class="sample-listing-badge absolute top-3 left-3 px-3 py-1 rounded-full bg-[#1F2A1F]/85 text-[#FAFAF5] text-xs font-semibold tracking-wide">${escapeHtml(t("sampleListingBadge"))}</span>`
              : ""
          }
        </div>
        ${
          galleryImages.length > 1
            ? `
            <div class="flex flex-wrap gap-2.5" role="group" aria-label="${escapeHtml(t("productGalleryLabel"))}">
              ${galleryImages
                .map(
                  (imgUrl, idx) => `
                  <button type="button" data-gallery-thumb="${idx}" aria-pressed="${idx === 0 ? "true" : "false"}"
                    aria-label="${escapeHtml(t("galleryPhotoN", { n: formatNumber(idx + 1) }))}"
                    class="min-w-[56px] min-h-[56px] w-16 h-16 rounded-xl overflow-hidden border-2 transition-colors cursor-pointer ${
                      idx === 0 ? "border-[#4A5A2B]" : "border-[#E6E4DD] opacity-80 hover:opacity-100"
                    }">
                    <img src="${escapeHtml(imgUrl)}" alt="" class="w-full h-full object-cover" />
                  </button>
                `
                )
                .join("")}
            </div>
          `
            : ""
        }
      </div>

      <div class="lg:col-span-6 space-y-5">
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-3 py-1 rounded-full bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold">${escapeHtml(translateCategoryName(product.category))}</span>
          ${verificationBadgeHtml}
          ${
            product.hasGiTag
              ? `<span class="px-3 py-1 rounded-full bg-[#EBC5A9] text-[#292929] text-xs font-semibold">${escapeHtml(t("giHeritageBadge"))}</span>`
              : ""
          }
        </div>

        <h1 class="font-serif text-2xl sm:text-3xl font-bold text-[#1F2A1F] leading-snug">${escapeHtml(localizedTitle)}</h1>

        <div class="flex flex-wrap items-baseline justify-between gap-3">
          <div class="flex items-baseline gap-3">
            <span class="font-serif text-3xl font-bold text-[#1F2A1F]">${formatCurrency(Number(product.finalPrice))}</span>
            ${
              product.marketBenchmarkPrice && Number(product.marketBenchmarkPrice) > Number(product.finalPrice)
                ? `<span class="text-sm text-[#5D6858] line-through">${formatCurrency(Number(product.marketBenchmarkPrice))}</span>`
                : ""
            }
          </div>
          ${
            verifyHref
              ? `<a href="${escapeHtml(buildFullPath(verifyHref))}" data-route="${escapeHtml(verifyHref)}" class="inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-xl bg-[#FAFAF8] hover:bg-[#E9EFE0] border border-[#E6E4DD] text-xs font-semibold text-[#3F4D22]">${escapeHtml(t("verifyQrFullLink"))}</a>`
              : ""
          }
        </div>

        ${
          localizedDesc
            ? `<p class="text-sm text-[#3F453D] leading-relaxed">${escapeHtml(localizedDesc)}</p>`
            : ""
        }

        <dl class="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] text-xs">
          ${specs
            .map(
              (item) => `
              <div>
                <dt class="font-semibold text-[#5D6858]">${escapeHtml(item.label)}</dt>
                <dd class="font-medium text-[#1F2A1F] mt-0.5">${escapeHtml(item.value)}</dd>
              </div>
            `
            )
            .join("")}
        </dl>

        <div class="p-4 sm:p-5 rounded-2xl bg-[#E9EFE0]/65 border border-[#CEDBB3] space-y-3">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-center gap-3 min-w-0">
              <img src="${escapeHtml(artisan?.profileImage || assetUrl("./assets/sitadevi_profile.webp"))}" alt="${escapeHtml(attribution.makerName)}" class="w-12 h-12 rounded-xl object-cover border border-[#B8C77B] shrink-0" />
              <div class="min-w-0">
                <div class="text-xs font-semibold text-[#4A5A2B]">
                  ${
                    artisan?.id && artisan?.isPublic !== false
                      ? `<a href="${escapeHtml(buildFullPath(`/store/${encodeURIComponent(artisan.id)}`))}" data-route="/store/${encodeURIComponent(artisan.id)}" class="hover:underline">${escapeHtml(t("madeByLabel", { name: attribution.makerName }))}</a>`
                      : escapeHtml(t("madeByLabel", { name: attribution.makerName }))
                  }
                </div>
                <div class="text-xs text-[#3F453D] mt-0.5">${escapeHtml(t("productOriginLine", { place: attribution.originLocation }))}</div>
                <div class="text-xs text-[#3F453D] font-medium mt-0.5">
                  ${
                    attribution.isDirectMaker
                      ? escapeHtml(t("soldDirectlyByMaker"))
                      : escapeHtml(t("soldByLabel", { seller: attribution.soldByName || "" }))
                  }
                </div>
              </div>
            </div>

            <div class="flex flex-wrap gap-2 shrink-0">
              ${
                waHref
                  ? `<a href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer" class="btn-secondary-pill min-h-[44px] inline-flex items-center px-4 py-2.5 rounded-full text-xs font-semibold">${escapeHtml(t("openWhatsappBtn"))}</a>`
                  : ""
              }
              <button type="button" id="public-detail-enquiry-btn" class="btn-sage-primary min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold cursor-pointer">${escapeHtml(t("contactArtisanBtn"))}</button>
            </div>
          </div>

          ${
            displayStory
              ? `
              <div class="pt-3 border-t border-[#1F2A1F]/10 space-y-1">
                <div class="text-xs font-semibold text-[#3F4D22] uppercase tracking-wide">${escapeHtml(t("artisanStoryHeading"))}</div>
                <p class="text-xs sm:text-sm text-[#1F2A1F] leading-relaxed">${escapeHtml(displayStory)}</p>
              </div>
            `
              : ""
          }
        </div>
      </div>
    </div>
  `;

  // Bind gallery thumbnails
  const mainImg = document.getElementById("public-detail-main-img") as HTMLImageElement | null;
  const thumbs = Array.from(container.querySelectorAll<HTMLButtonElement>("[data-gallery-thumb]"));
  thumbs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.getAttribute("data-gallery-thumb") || 0);
      if (mainImg && galleryImages[idx]) {
        mainImg.src = galleryImages[idx];
      }
      thumbs.forEach((b) => {
        const active = b === btn;
        b.setAttribute("aria-pressed", active ? "true" : "false");
        b.classList.toggle("border-[#4A5A2B]", active);
        b.classList.toggle("border-[#E6E4DD]", !active);
        b.classList.toggle("opacity-80", !active);
      });
    });
  });

  // Bind Contact Artisan button
  document.getElementById("public-detail-enquiry-btn")?.addEventListener("click", () => {
    deps.onContactArtisan(product!);
  });
}
