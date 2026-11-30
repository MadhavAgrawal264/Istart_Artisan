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
      <span class="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#FFFDF9] border border-[#DFD5C3] text-xs font-semibold text-[#12305A] shrink-0">
        <span>${item.en}</span>
        <span class="font-hindi text-[#B5472F] font-medium" lang="hi">${item.hi}</span>
      </span>
      <span class="text-[#B5472F] text-xs select-none" aria-hidden="true">✦</span>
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
            <span class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFFDF9] border border-[#DFD5C3] text-xs font-semibold text-[#12305A]">
              <span>${item.en}</span>
              <span class="font-hindi text-[#B5472F]" lang="hi">${item.hi}</span>
            </span>`
        ).join("")}
      </div>
    `;
    return;
  }

  const singleSet = renderItemsHtml();
  host.innerHTML = `
    <div class="marquee-viewport overflow-hidden" tabindex="0" aria-label="Indian heritage crafts featured on ARTISAN">
      <div class="marquee-track items-center gap-3 py-1">
        <div class="flex items-center gap-3 shrink-0">${singleSet}</div>
        <div class="flex items-center gap-3 shrink-0" aria-hidden="true">${singleSet}</div>
      </div>
    </div>
  `;
}
