import { t } from "../i18n/index.ts";

const HERITAGE_CRAFTS = [
  { en: "Blue Pottery", hi: "नीली पॉटरी" },
  { en: "Bandhani", hi: "बंधेज" },
  { en: "Kundan Meena", hi: "कुंदन मीना" },
  { en: "Pichwai", hi: "पिछवाई" },
  { en: "Thewa", hi: "थेवा" },
  { en: "Block Print", hi: "ब्लॉक प्रिंट" },
  { en: "Lac Bangles", hi: "लाख की चूड़ियाँ" },
];

function renderItemsHtml(): string {
  return HERITAGE_CRAFTS.map(
    (item) => `
      <span class="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white border border-[#1F2A1F]/10 text-xs font-semibold text-[#1F2A1F] shrink-0 shadow-2xs">
        <span>${item.en}</span>
        <span class="font-hindi text-[#4A5A2B] font-medium" lang="hi">${item.hi}</span>
      </span>
      <span class="text-[#C86D51] text-[10px] select-none" aria-hidden="true">●</span>
    `
  ).join("");
}

/**
 * Renders the continuous bilingual trust craft marquee below the hero.
 * Pauses on hover/focus via CSS and collapses to a static wrapped list under reduced motion.
 */
export function initCraftMarquee(): void {
  const host = document.getElementById("hero-craft-marquee");
  if (!host) return;

  const reducedMotion =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);

  if (reducedMotion) {
    host.innerHTML = `
      <div class="flex flex-wrap items-center justify-center gap-2.5 py-2">
        ${HERITAGE_CRAFTS.map(
          (item) => `
            <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#1F2A1F]/10 text-xs font-semibold text-[#1F2A1F]">
              <span>${item.en}</span>
              <span class="font-hindi text-[#4A5A2B]" lang="hi">${item.hi}</span>
            </span>`
        ).join("")}
      </div>
    `;
    return;
  }

  const singleSet = renderItemsHtml();
  host.innerHTML = `
    <div class="marquee-viewport overflow-hidden" tabindex="0" aria-label="${t("marqueeAriaLabel")}">
      <div class="marquee-track items-center gap-3 py-1">
        <div class="flex items-center gap-3 shrink-0">${singleSet}</div>
        <div class="flex items-center gap-3 shrink-0" aria-hidden="true">${singleSet}</div>
      </div>
    </div>
  `;
}

if (typeof window !== "undefined") {
  window.addEventListener("languagechange", () => {
    initCraftMarquee();
  });
}
