/**
 * ARTISAN MARKETPLACE: FOUR-TIER INPUT RELIABILITY DEFINITIONS (T1–T4)
 * File: src/services/tiers.ts
 *
 * Single source of truth for craft evidence tiers shown across
 * dashboard profile strip, product cards, product detail, and public artisan views.
 */

export type ReliabilityTierCode = "T1" | "T2" | "T3" | "T4";

export interface ReliabilityTierDefinition {
  code: ReliabilityTierCode;
  shortLabel: string;
  title: string;
  summary: string;
  evidenceRequired: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export const RELIABILITY_TIERS: Record<ReliabilityTierCode, ReliabilityTierDefinition> = {
  T1: {
    code: "T1",
    shortLabel: "T1 · Self-Declared",
    title: "Tier 1 – Self-Declared",
    summary: "Artisan created a listing directly using voice or manual notes.",
    evidenceRequired: "Voice transcript or manual form entry by the craftsperson.",
    badgeBgClass: "bg-[#F0EFF5]",
    badgeTextClass: "text-[#292929]",
  },
  T2: {
    code: "T2",
    shortLabel: "T2 · Photo Evidence",
    title: "Tier 2 – Photo Evidence",
    summary: "Workshop craft photographs verify technique and raw materials visually.",
    evidenceRequired: "Timestamped craft & workshop photos.",
    badgeBgClass: "bg-[#EBC5A9]/75",
    badgeTextClass: "text-[#292929]",
  },
  T3: {
    code: "T3",
    shortLabel: "T3 · Bill + Photo",
    title: "Tier 3 – Bill + Photo Evidence",
    summary: "Raw material receipts matched against finished batch photos and cluster wage norms.",
    evidenceRequired: "Material purchase bills + workshop kiln/craft photos.",
    badgeBgClass: "bg-[#DCE5C5]",
    badgeTextClass: "text-[#3F4D22]",
  },
  T4: {
    code: "T4",
    shortLabel: "T4 · Cluster Audited",
    title: "Tier 4 – Cluster-Officer & GI Verified",
    summary: "Inspected on-site by a cluster officer or GI cooperative representative.",
    evidenceRequired: "Cluster-officer sign-off, material bills, photos, and Ed25519 provenance seal.",
    badgeBgClass: "bg-[#B8C77B]",
    badgeTextClass: "text-[#292929]",
  },
};

export function normalizeTierCode(raw?: string | number | null): ReliabilityTierCode {
  const s = String(raw || "").toUpperCase().trim();
  if (s === "4" || s.includes("T4")) return "T4";
  if (s === "3" || s.includes("T3")) return "T3";
  if (s === "2" || s.includes("T2")) return "T2";
  return "T1";
}

export function getTierDefinition(raw?: string | number | null): ReliabilityTierDefinition {
  return RELIABILITY_TIERS[normalizeTierCode(raw)];
}

export function getTierBadgeHTML(
  rawTier?: string | number | null,
  options: { showHelpTrigger?: boolean; compact?: boolean } = {}
): string {
  const def = getTierDefinition(rawTier);
  const { showHelpTrigger = false, compact = false } = options;
  const label = compact ? def.code : def.shortLabel;
  return `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border border-[#292929]/10 ${def.badgeBgClass} ${def.badgeTextClass}">
      <span>${label}</span>
      ${
        showHelpTrigger
          ? `<button type="button" data-tier-info="${def.code}" aria-label="What does ${def.title} mean?"
               class="w-4 h-4 rounded-full bg-white/85 hover:bg-white text-[#292929] text-[11px] font-bold inline-flex items-center justify-center border border-[#E6E4DD] cursor-pointer"
               title="What does this mean?">?</button>`
          : ""
      }
    </span>
  `;
}

export function renderTierMeaningContentHTML(activeTierCode?: string | number | null): string {
  const active = activeTierCode ? normalizeTierCode(activeTierCode) : null;
  return (Object.keys(RELIABILITY_TIERS) as ReliabilityTierCode[])
    .map((code) => {
      const tier = RELIABILITY_TIERS[code];
      const isCurrent = active === code;
      return `
        <div class="p-3.5 rounded-2xl border ${isCurrent ? "bg-[#DCE5C5]/60 border-[#3F4D22]" : "bg-[#FAFAF8] border-[#E6E4DD]"}">
          <div class="flex items-center justify-between gap-2">
            <strong class="font-serif text-sm text-[#292929]">${tier.title}</strong>
            ${isCurrent ? `<span class="px-2 py-0.5 rounded-full bg-[#3F4D22] text-white text-xs font-semibold">Current Tier</span>` : ""}
          </div>
          <p class="text-xs text-[#5C5C57] mt-1 leading-relaxed">${tier.summary}</p>
          <p class="text-xs text-[#292929] mt-1"><strong>Evidence:</strong> ${tier.evidenceRequired}</p>
        </div>
      `;
    })
    .join("");
}
