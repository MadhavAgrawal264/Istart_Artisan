/**
 * ARTISAN PUBLIC WEBSITE: UNIFIED VERIFICATION & ATTRIBUTION HELPERS
 * File: src/public/verification.ts
 *
 * Reconciles artisan/product records into a single public verification status
 * (`Verified Artisan`, `Verification Pending`, or `Not Verified`), enforces
 * maker/seller attribution, and prevents public exposure of artisan PII.
 */

import { t } from "../i18n/index.ts";
import { translateStateName } from "../i18n/catalog-labels.ts";

export type PublicVerificationState = "verified" | "pending" | "unverified";

export interface PublicVerificationResult {
  state: PublicVerificationState;
  label: string;
  tierCode: string | null;
  badgeClass: string;
  dotClass: string;
}

function escapeAttr(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeTier(raw: unknown): string | null {
  const code = String(raw || "").trim().toUpperCase();
  if (code === "T1" || code === "T2" || code === "T3" || code === "T4") {
    return code;
  }
  return null;
}

/**
 * Single public verification resolution rule (no fallback fabrication):
 * - Pending explicitly (`verificationStatus === "pending"`) or T2 when not verified -> Verification Pending
 * - Verified when `isVerified === true` (and status != "pending") OR status === "verified" OR tier is T3/T4 (unless `isVerified === false`)
 * - Otherwise -> Not Verified
 */
export function resolvePublicVerification(
  product?: Record<string, any> | null,
  artisan?: Record<string, any> | null
): PublicVerificationResult {
  const tierCode = normalizeTier(product?.tier) || normalizeTier(artisan?.tierCode);
  const prodStatus = String(product?.verificationStatus || "").trim().toLowerCase();
  const artStatus = String(artisan?.verificationStatus || "").trim().toLowerCase();
  const explicitVerified = artisan?.isVerified;

  let state: PublicVerificationState = "unverified";

  if (artStatus === "pending" || prodStatus === "pending") {
    state = "pending";
  } else if (explicitVerified === false) {
    state = tierCode === "T2" ? "pending" : "unverified";
  } else if (
    artStatus === "verified" ||
    prodStatus === "verified" ||
    explicitVerified === true ||
    tierCode === "T3" ||
    tierCode === "T4"
  ) {
    state = "verified";
  } else if (tierCode === "T2") {
    state = "pending";
  }

  if (state === "verified") {
    return {
      state,
      label: t("verificationStatusVerified"),
      tierCode,
      badgeClass: "bg-[#E9EFE0] text-[#2F3B1B] border-[#B8C77B]",
      dotClass: "bg-[#4A5A2B]",
    };
  }

  if (state === "pending") {
    return {
      state,
      label: t("verificationStatusPending"),
      tierCode,
      badgeClass: "bg-[#FAF0E6] text-[#6B4423] border-[#E0B996]",
      dotClass: "bg-[#C86D51]",
    };
  }

  return {
    state: "unverified",
    label: t("verificationStatusUnverified"),
    tierCode,
    badgeClass: "bg-[#F4F3EF] text-[#4E4E49] border-[#D8D6CE]",
    dotClass: "bg-[#7A7A73]",
  };
}

export function renderSingleVerificationBadgeHTML(
  product?: Record<string, any> | null,
  artisan?: Record<string, any> | null,
  compact = false
): string {
  const res = resolvePublicVerification(product, artisan);
  const padClass = compact ? "px-2.5 py-0.5 text-[11px]" : "px-3 py-1 text-xs";
  const icon =
    res.state === "verified"
      ? `<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`
      : `<span class="w-1.5 h-1.5 rounded-full ${res.dotClass} shrink-0" aria-hidden="true"></span>`;

  return `<span class="inline-flex items-center gap-1.5 ${padClass} rounded-full border font-semibold ${res.badgeClass}" data-verification-state="${res.state}">${icon}<span>${escapeAttr(res.label)}</span></span>`;
}

/**
 * Formats public origin as District / Cluster + State only (never street address or PII).
 */
export function formatPublicDistrictState(
  product?: Record<string, any> | null,
  artisan?: Record<string, any> | null
): string {
  const rawState = String(product?.originState || artisan?.state || "").trim();
  const translatedState = rawState ? translateStateName(rawState) : "";
  const rawDistrict = String(artisan?.districtVillage || product?.district || "").trim();

  if (rawDistrict && translatedState) {
    if (
      rawDistrict.toLowerCase().includes(rawState.toLowerCase()) ||
      rawDistrict.toLowerCase().includes(translatedState.toLowerCase())
    ) {
      return rawDistrict;
    }
    return `${rawDistrict}, ${translatedState}`;
  }

  if (rawDistrict) return rawDistrict;
  if (translatedState) return translatedState;
  return translateStateName("India");
}

export interface MakerSellerAttribution {
  makerName: string;
  originLocation: string;
  isDirectMaker: boolean;
  soldByName: string | null;
}

export function resolveMakerSellerAttribution(
  product?: Record<string, any> | null,
  artisan?: Record<string, any> | null
): MakerSellerAttribution {
  const makerName = String(artisan?.fullName || product?.artisanName || "").trim() || t("artisanDefaultName");
  const originLocation = formatPublicDistrictState(product, artisan);

  const explicitSeller = String(
    product?.sellerName || product?.soldBy || product?.seller_name || ""
  ).trim();

  if (explicitSeller && explicitSeller.toLowerCase() !== makerName.toLowerCase()) {
    return {
      makerName,
      originLocation,
      isDirectMaker: false,
      soldByName: explicitSeller,
    };
  }

  return {
    makerName,
    originLocation,
    isDirectMaker: true,
    soldByName: null,
  };
}

/**
 * WhatsApp contact links on public pages are permitted ONLY when an explicit
 * public opt-in flag + public WhatsApp number exist on the artisan/product record.
 */
export function getPublicWhatsappHref(
  product?: Record<string, any> | null,
  artisan?: Record<string, any> | null,
  prefillMessage?: string
): string | null {
  const optIn = Boolean(
    artisan?.publicWhatsappOptIn ||
      artisan?.public_whatsapp_opt_in ||
      product?.publicWhatsappOptIn
  );
  const rawNumber = String(
    artisan?.publicWhatsappNumber ||
      artisan?.public_whatsapp_number ||
      product?.publicWhatsappNumber ||
      ""
  ).replace(/\D/g, "");

  if (!optIn || rawNumber.length < 10) return null;
  const msg = encodeURIComponent(prefillMessage || "");
  return `https://wa.me/${rawNumber}${msg ? `?text=${msg}` : ""}`;
}
