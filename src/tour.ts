/**
 * ARTISAN PRESENTER TOUR: 8-STEP GUIDED WALKTHROUGH (Matches iStart Deck Order)
 * File: src/tour.ts
 *
 * Accessible modal overlay (role="dialog", aria-modal="true", Escape to close, Shift+T trigger).
 */

import { t, formatNumber } from "./i18n/index.ts";

export interface TourStep {
  number: number;
  title: string;
  deckSlide: string;
  summary: string;
  note?: string;
  actionLabel: string;
  navigate: () => void | Promise<void>;
}

let currentStepIndex = 0;
let isTourOpen = false;
let stepConfigs: TourStep[] = [];

export function initGuidedTour(steps: TourStep[]): void {
  stepConfigs = steps;

  document.addEventListener("keydown", (e) => {
    const tag = (e.target as HTMLElement)?.tagName || "";
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    if (!isTyping && e.shiftKey && (e.key === "T" || e.key === "t")) {
      const dashVisible = !document.getElementById("artisan-dashboard-shell")?.classList.contains("hidden");
      if (dashVisible) {
        e.preventDefault();
        openGuidedTour(0);
      }
    }
    if (isTourOpen && e.key === "Escape") {
      e.preventDefault();
      closeGuidedTour();
    }
  });
}

export function openGuidedTour(startIndex = 0): void {
  if (stepConfigs.length === 0) return;
  currentStepIndex = Math.max(0, Math.min(stepConfigs.length - 1, startIndex));
  isTourOpen = true;
  renderTourOverlay();
}

export function closeGuidedTour(): void {
  isTourOpen = false;
  document.getElementById("artisan-guided-tour-dialog")?.remove();
}

async function goToTourStep(idx: number): Promise<void> {
  currentStepIndex = Math.max(0, Math.min(stepConfigs.length - 1, idx));
  const step = stepConfigs[currentStepIndex];
  if (step?.navigate) {
    await step.navigate();
  }
  renderTourOverlay();
}

function renderTourOverlay(): void {
  if (!isTourOpen || stepConfigs.length === 0) return;
  document.getElementById("artisan-guided-tour-dialog")?.remove();

  const step = stepConfigs[currentStepIndex];
  const dialog = document.createElement("div");
  dialog.id = "artisan-guided-tour-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "tour-step-title");
  dialog.className =
    "fixed inset-x-4 bottom-4 sm:bottom-6 sm:right-6 sm:left-auto z-50 max-w-md w-auto bg-white rounded-3xl border-2 border-[#3F4D22] shadow-2xl p-5 space-y-3";

  dialog.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div class="space-y-0.5">
        <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#3F4D22]">
          <span>${t("tourStepCounter", { num: formatNumber(step.number), total: formatNumber(stepConfigs.length) })}</span>
          <span class="px-2 py-0.5 rounded-full bg-[#DCE5C5] text-[#292929]">${step.deckSlide}</span>
        </div>
        <h3 id="tour-step-title" class="font-serif text-lg font-bold text-[#292929]">${step.title}</h3>
      </div>
      <button type="button" id="tour-btn-skip" aria-label="${t("tourSkipBtn")}"
        class="px-2.5 py-1 rounded-lg bg-[#FAFAF8] hover:bg-[#EBC5A9]/50 border border-[#E6E4DD] text-xs font-semibold text-[#5C5C57] cursor-pointer">
        ${t("tourSkipBtn")}
      </button>
    </div>

    <p class="text-xs sm:text-sm text-[#5C5C57] leading-relaxed">${step.summary}</p>
    ${step.note ? `<div class="p-2.5 rounded-xl bg-[#FAFAF8] border border-[#E6E4DD] text-xs text-[#292929]">${step.note}</div>` : ""}

    <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#E6E4DD]">
      <button type="button" id="tour-btn-prev" ${currentStepIndex === 0 ? "disabled" : ""}
        class="px-3.5 py-2 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] disabled:opacity-40 text-xs font-semibold text-[#292929] cursor-pointer">
        ${t("tourBackBtn")}
      </button>
      <button type="button" id="tour-btn-focus"
        class="px-3 py-2 rounded-xl bg-[#DCE5C5] hover:bg-[#B8C77B] text-xs font-semibold text-[#292929] cursor-pointer">
        ${step.actionLabel}
      </button>
      <button type="button" id="tour-btn-next"
        class="px-4 py-2 rounded-xl bg-[#556436] hover:bg-[#3F4D22] text-white text-xs font-semibold cursor-pointer">
        ${currentStepIndex === stepConfigs.length - 1 ? t("tourFinishBtn") : t("tourNextBtn")}
      </button>
    </div>
  `;

  document.body.appendChild(dialog);

  document.getElementById("tour-btn-skip")?.addEventListener("click", closeGuidedTour);
  document.getElementById("tour-btn-prev")?.addEventListener("click", () => goToTourStep(currentStepIndex - 1));
  document.getElementById("tour-btn-focus")?.addEventListener("click", () => {
    step.navigate();
  });
  document.getElementById("tour-btn-next")?.addEventListener("click", () => {
    if (currentStepIndex >= stepConfigs.length - 1) {
      closeGuidedTour();
    } else {
      goToTourStep(currentStepIndex + 1);
    }
  });
  (document.getElementById("tour-btn-next") as HTMLButtonElement | null)?.focus();
}
