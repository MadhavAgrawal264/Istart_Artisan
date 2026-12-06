/**
 * ARTISAN PUBLIC WEBSITE: DIRECT BUYER ENQUIRIES (NO ACCOUNT REQUIRED)
 * File: src/public/enquiry.ts
 *
 * Handles buyer-to-artisan direct enquiries from /product/:id with:
 * - Client-side translated inline validation (Indian 10-digit mobile, optional email, message length, consent)
 * - Honeypot, interaction/dwell check, and client submission cooldown throttle
 * - Honest persistence:
 *   * Demo Mode -> writes matching inquiry record to state.inquiries + artisan_demo_inquiries_v1
 *   * Real Mode -> writes ONLY if a live backend confirms persistence; otherwise displays an honest error
 */

import { t, formatCurrency, getLocalizedProductField } from "../i18n/index.ts";
import { isValidIndianMobile } from "../services/auth.ts";
import { hasExpressApiBackend, isJsonResponse, resolveApiUrl } from "../router.ts";
import { resolveMakerSellerAttribution } from "./verification.ts";

const THROTTLE_STORAGE_KEY = "artisan_enquiry_throttle_v1";
const MIN_COOLDOWN_MS = 15_000;
const MAX_PER_HOUR = 5;
const ONE_HOUR_MS = 3_600_000;
const MIN_DWELL_MS = 100;

export interface DirectEnquiryRecord {
  id: string;
  productId: string;
  artisanId: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  buyerLocation: string;
  quantity: number;
  inquiryType: "direct";
  message: string;
  consentAccepted: boolean;
  consentAt: string;
  status: "new" | "responded" | "closed";
  artisanReply: string;
  createdAt: string;
  isSample?: boolean;
}

export interface DirectEnquiryDeps {
  isDemoMode: () => boolean;
  getArtisanForProduct: (product: Record<string, any>) => Record<string, any> | null;
  onDemoSaved: (record: DirectEnquiryRecord) => void;
  onRealSaved: (record: DirectEnquiryRecord) => void;
  onToast: (message: string, tone: "info" | "success" | "warning" | "error", durationMs?: number) => void;
}

let depsRef: DirectEnquiryDeps | null = null;
let activeProduct: Record<string, any> | null = null;
let activeArtisan: Record<string, any> | null = null;
let modalOpenedAtMs = 0;
let userInteractedWithForm = false;
let bound = false;

function setFieldError(fieldId: string, errorId: string, message: string | null): void {
  const field = document.getElementById(fieldId);
  const errEl = document.getElementById(errorId);
  if (field) {
    field.setAttribute("aria-invalid", message ? "true" : "false");
    field.classList.toggle("border-[#C86D51]", Boolean(message));
  }
  if (errEl) {
    if (message) {
      errEl.textContent = message;
      errEl.classList.remove("hidden");
    } else {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }
  }
}

function setFormAlert(message: string | null, tone: "error" | "success" = "error"): void {
  const alertEl = document.getElementById("inq-form-alert");
  if (!alertEl) return;
  if (!message) {
    alertEl.textContent = "";
    alertEl.classList.add("hidden");
    return;
  }
  alertEl.textContent = message;
  alertEl.classList.remove(
    "hidden",
    "bg-[#FDECE8]",
    "border-[#C86D51]",
    "text-[#8E351F]",
    "bg-[#E9EFE0]",
    "border-[#B8C77B]",
    "text-[#1F2A1F]"
  );
  if (tone === "success") {
    alertEl.classList.add("bg-[#E9EFE0]", "border-[#B8C77B]", "text-[#1F2A1F]");
  } else {
    alertEl.classList.add("bg-[#FDECE8]", "border-[#C86D51]", "text-[#8E351F]");
  }
}

export function clearEnquiryValidationErrors(): void {
  setFormAlert(null);
  setFieldError("inq-buyer-name", "inq-err-name", null);
  setFieldError("inq-buyer-phone", "inq-err-phone", null);
  setFieldError("inq-buyer-email", "inq-err-email", null);
  setFieldError("inq-quantity", "inq-err-quantity", null);
  setFieldError("inq-message", "inq-err-message", null);
  setFieldError("inq-consent-checkbox", "inq-err-consent", null);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function getRecentSubmissions(): number[] {
  try {
    const raw = JSON.parse(sessionStorage.getItem(THROTTLE_STORAGE_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const cutoff = Date.now() - ONE_HOUR_MS;
    return raw.filter((ts) => typeof ts === "number" && Number.isFinite(ts) && ts > cutoff);
  } catch {
    return [];
  }
}

function recordSubmissionTimestamp(): void {
  try {
    const next = [...getRecentSubmissions(), Date.now()];
    sessionStorage.setItem(THROTTLE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function checkClientThrottle(): string | null {
  const recent = getRecentSubmissions();
  if (recent.length === 0) return null;
  const last = recent[recent.length - 1];
  const elapsed = Date.now() - last;
  if (elapsed < MIN_COOLDOWN_MS) {
    return t("enquiryRateLimitCooldown");
  }
  if (recent.length >= MAX_PER_HOUR) {
    return t("enquiryRateLimitHourly");
  }
  return null;
}

export function openDirectEnquiryModal(product: Record<string, any>): void {
  activeProduct = product;
  activeArtisan = depsRef?.getArtisanForProduct(product) || null;
  modalOpenedAtMs = Date.now();
  userInteractedWithForm = false;

  const modal = document.getElementById("buyer-inquiry-modal");
  const titleEl = document.getElementById("inq-product-title-display");
  const makerEl = document.getElementById("inq-product-maker-display");
  const priceEl = document.getElementById("inq-product-price-display");
  const sampleNote = document.getElementById("inq-demo-sample-note");

  const localizedTitle = getLocalizedProductField(product, "title", "titleRegional");
  const attribution = resolveMakerSellerAttribution(product, activeArtisan);

  if (titleEl) titleEl.textContent = localizedTitle || product.title || "";
  if (makerEl) {
    makerEl.textContent = `${t("madeByLabel", { name: attribution.makerName })} • ${attribution.originLocation}`;
  }
  if (priceEl) {
    const rawPrice = Number(product.finalPrice || 0);
    priceEl.textContent = rawPrice > 0 ? formatCurrency(rawPrice) : "";
    priceEl.classList.toggle("hidden", rawPrice <= 0);
  }
  if (sampleNote) {
    const demo = Boolean(depsRef?.isDemoMode());
    sampleNote.classList.toggle("hidden", !demo);
  }

  clearEnquiryValidationErrors();

  if (modal) {
    modal.classList.remove("hidden");
    window.requestAnimationFrame(() => {
      document.getElementById("inq-buyer-name")?.focus();
    });
  }
}

export function closeDirectEnquiryModal(): void {
  const modal = document.getElementById("buyer-inquiry-modal");
  modal?.classList.add("hidden");
}

export function initDirectEnquiryModal(deps: DirectEnquiryDeps): void {
  depsRef = deps;
  if (bound || typeof document === "undefined") return;
  bound = true;

  const modal = document.getElementById("buyer-inquiry-modal");
  const form = document.getElementById("buyer-inquiry-form") as HTMLFormElement | null;
  const closeBtn = document.getElementById("btn-close-inquiry-modal");
  const submitBtn = document.getElementById("inq-submit-btn") as HTMLButtonElement | null;

  closeBtn?.addEventListener("click", closeDirectEnquiryModal);

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) closeDirectEnquiryModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      const infoModal = document.getElementById("info-policy-modal");
      if (infoModal && !infoModal.classList.contains("hidden")) return;
      closeDirectEnquiryModal();
    }
  });

  const markInteracted = () => {
    userInteractedWithForm = true;
  };
  form?.addEventListener("input", (e) => {
    markInteracted();
    const target = e.target as HTMLElement | null;
    if (!target?.id) return;
    if (target.id === "inq-buyer-name") setFieldError("inq-buyer-name", "inq-err-name", null);
    if (target.id === "inq-buyer-phone") setFieldError("inq-buyer-phone", "inq-err-phone", null);
    if (target.id === "inq-buyer-email") setFieldError("inq-buyer-email", "inq-err-email", null);
    if (target.id === "inq-quantity") setFieldError("inq-quantity", "inq-err-quantity", null);
    if (target.id === "inq-message") setFieldError("inq-message", "inq-err-message", null);
  });
  form?.addEventListener("change", (e) => {
    markInteracted();
    const target = e.target as HTMLElement | null;
    if (target?.id === "inq-consent-checkbox") {
      setFieldError("inq-consent-checkbox", "inq-err-consent", null);
    }
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!depsRef) return;

    clearEnquiryValidationErrors();

    const hpValue = (document.getElementById("inq-hp-website") as HTMLInputElement | null)?.value?.trim() || "";
    if (hpValue) {
      setFormAlert(t("enquirySpamBlocked"), "error");
      return;
    }

    const dwellMs = Date.now() - modalOpenedAtMs;
    if (dwellMs < MIN_DWELL_MS && !userInteractedWithForm) {
      setFormAlert(t("enquirySpamBlocked"), "error");
      return;
    }

    const buyerName = ((document.getElementById("inq-buyer-name") as HTMLInputElement | null)?.value || "").trim();
    const buyerPhone = ((document.getElementById("inq-buyer-phone") as HTMLInputElement | null)?.value || "").trim();
    const buyerEmail = ((document.getElementById("inq-buyer-email") as HTMLInputElement | null)?.value || "").trim();
    const buyerLocation = ((document.getElementById("inq-buyer-location") as HTMLInputElement | null)?.value || "").trim();
    const qtyRaw = (document.getElementById("inq-quantity") as HTMLInputElement | null)?.value || "1";
    const quantity = Number(qtyRaw);
    const message = ((document.getElementById("inq-message") as HTMLTextAreaElement | null)?.value || "").trim();
    const consentChecked = Boolean((document.getElementById("inq-consent-checkbox") as HTMLInputElement | null)?.checked);

    let firstInvalid: HTMLElement | null = null;
    let hasErrors = false;

    if (buyerName.length < 2) {
      setFieldError("inq-buyer-name", "inq-err-name", t("enquiryValidationName"));
      firstInvalid ||= document.getElementById("inq-buyer-name");
      hasErrors = true;
    }

    if (!isValidIndianMobile(buyerPhone)) {
      setFieldError("inq-buyer-phone", "inq-err-phone", t("enquiryValidationPhone"));
      firstInvalid ||= document.getElementById("inq-buyer-phone");
      hasErrors = true;
    }

    if (buyerEmail && !isValidEmail(buyerEmail)) {
      setFieldError("inq-buyer-email", "inq-err-email", t("enquiryValidationEmail"));
      firstInvalid ||= document.getElementById("inq-buyer-email");
      hasErrors = true;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
      setFieldError("inq-quantity", "inq-err-quantity", t("enquiryValidationQuantity"));
      firstInvalid ||= document.getElementById("inq-quantity");
      hasErrors = true;
    }

    if (message.length < 10 || message.length > 1000) {
      setFieldError("inq-message", "inq-err-message", t("enquiryValidationMessage"));
      firstInvalid ||= document.getElementById("inq-message");
      hasErrors = true;
    }

    if (!consentChecked) {
      setFieldError("inq-consent-checkbox", "inq-err-consent", t("enquiryValidationConsent"));
      firstInvalid ||= document.getElementById("inq-consent-checkbox");
      hasErrors = true;
    }

    if (hasErrors) {
      setFormAlert(t("enquiryValidationSummary"), "error");
      firstInvalid?.focus();
      return;
    }

    const demoMode = depsRef.isDemoMode();
    if (!demoMode) {
      const throttleError = checkClientThrottle();
      if (throttleError) {
        setFormAlert(throttleError, "error");
        return;
      }
    }

    const recordPayload = {
      productId: String(activeProduct?.id || ""),
      artisanId: String(activeArtisan?.id || activeProduct?.artisanId || ""),
      buyerName,
      buyerPhone,
      buyerEmail,
      buyerLocation,
      quantity,
      inquiryType: "direct" as const,
      message,
      consentAccepted: true,
      consentAt: new Date().toISOString(),
    };

    if (submitBtn) submitBtn.disabled = true;

    try {
      if (demoMode) {
        const sampleRecord: DirectEnquiryRecord = {
          id: `inq-demo-${Date.now()}`,
          ...recordPayload,
          status: "new",
          artisanReply: "",
          createdAt: new Date().toISOString(),
          isSample: true,
        };
        depsRef.onDemoSaved(sampleRecord);
        depsRef.onToast(t("enquirySampleSuccess"), "success", 5000);
        form.reset();
        closeDirectEnquiryModal();
        return;
      }

      // Real mode: NEVER fake success on static hosting or failed backend requests
      if (!hasExpressApiBackend()) {
        setFormAlert(`${t("enquirySendFailed")} ${t("enquiryStaticUnavailableHint")}`, "error");
        depsRef.onToast(t("enquirySendFailed"), "error", 5000);
        return;
      }

      const res = await fetch(resolveApiUrl("/api/inquiries"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(recordPayload),
      });

      if (!res.ok || !isJsonResponse(res)) {
        setFormAlert(t("enquirySendFailed"), "error");
        depsRef.onToast(t("enquirySendFailed"), "error", 5000);
        return;
      }

      const data = await res.json();
      if (!data?.success || !data?.inquiry) {
        setFormAlert(t("enquirySendFailed"), "error");
        depsRef.onToast(t("enquirySendFailed"), "error", 5000);
        return;
      }

      recordSubmissionTimestamp();
      const saved: DirectEnquiryRecord = {
        ...data.inquiry,
        inquiryType: "direct",
        consentAccepted: true,
        consentAt: recordPayload.consentAt,
      };
      depsRef.onRealSaved(saved);
      depsRef.onToast(t("inquirySuccess"), "success", 5000);
      form.reset();
      closeDirectEnquiryModal();
    } catch {
      setFormAlert(t("enquirySendFailed"), "error");
      depsRef.onToast(t("enquirySendFailed"), "error", 5000);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
