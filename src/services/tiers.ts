/**
 * ARTISAN MARKETPLACE: FOUR-TIER INPUT RELIABILITY DEFINITIONS (T1–T4)
 * File: src/services/tiers.ts
 *
 * Single source of truth for craft evidence tiers shown across
 * dashboard profile strip, product cards, product detail, and public artisan views.
 */

import { t } from "../i18n/index.ts";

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
    badgeBgClass: "bg-[#F4F5EE]",
    badgeTextClass: "text-[#1F2A1F]",
  },
  T2: {
    code: "T2",
    shortLabel: "T2 · Photo Evidence",
    title: "Tier 2 – Photo Evidence",
    summary: "Workshop craft photographs verify technique and raw materials visually.",
    evidenceRequired: "Timestamped craft & workshop photos.",
    badgeBgClass: "bg-[#E9EFE0]",
    badgeTextClass: "text-[#4A5A2B]",
  },
  T3: {
    code: "T3",
    shortLabel: "T3 · Bill + Photo",
    title: "Tier 3 – Bill + Photo Evidence",
    summary: "Raw material receipts matched against finished batch photos and cluster wage norms.",
    evidenceRequired: "Material purchase bills + workshop kiln/craft photos.",
    badgeBgClass: "bg-[#CEDBB3]/55",
    badgeTextClass: "text-[#1F2A1F]",
  },
  T4: {
    code: "T4",
    shortLabel: "T4 · Cluster Audited",
    title: "Tier 4 – Cluster-Officer & GI Verified",
    summary: "Inspected on-site by a cluster officer or GI cooperative representative.",
    evidenceRequired: "Cluster-officer sign-off, material bills, photos, and Ed25519 provenance seal.",
    badgeBgClass: "bg-[#B5C27A]",
    badgeTextClass: "text-[#1F2A1F]",
  },
};

export function normalizeTierCode(raw?: string | number | null): ReliabilityTierCode {
  const s = String(raw || "").toUpperCase().trim();
  if (s === "4" || s.includes("T4")) return "T4";
  if (s === "3" || s.includes("T3")) return "T3";
  if (s === "2" || s.includes("T2")) return "T2";
  return "T1";
}

const TIER_KEY_MAP: Record<ReliabilityTierCode, { shortKey: string; titleKey: string; summaryKey: string; evidenceKey: string }> = {
  T1: { shortKey: "t1Short", titleKey: "t1Title", summaryKey: "t1Summary", evidenceKey: "t1Evidence" },
  T2: { shortKey: "t2Short", titleKey: "t2Title", summaryKey: "t2Summary", evidenceKey: "t2Evidence" },
  T3: { shortKey: "t3Short", titleKey: "t3Title", summaryKey: "t3Summary", evidenceKey: "t3Evidence" },
  T4: { shortKey: "t4Short", titleKey: "t4Title", summaryKey: "t4Summary", evidenceKey: "t4Evidence" },
};

export function getTierDefinition(raw?: string | number | null): ReliabilityTierDefinition {
  const code = normalizeTierCode(raw);
  const base = RELIABILITY_TIERS[code];
  const keys = TIER_KEY_MAP[code];
  return {
    ...base,
    shortLabel: t(keys.shortKey),
    title: t(keys.titleKey),
    summary: t(keys.summaryKey),
    evidenceRequired: t(keys.evidenceKey),
  };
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
          ? `<button type="button" data-tier-info="${def.code}" aria-label="${t("tierHelpBtnAria", { title: def.title })}"
               class="w-4 h-4 rounded-full bg-white/90 hover:bg-white text-[#12305A] text-xs font-bold inline-flex items-center justify-center border border-[#DFD5C3] cursor-pointer"
               title="${t("tierHelpBtnTitle")}">?</button>`
          : ""
      }
    </span>
  `;
}

export function renderTierMeaningContentHTML(activeTierCode?: string | number | null): string {
  const active = activeTierCode ? normalizeTierCode(activeTierCode) : null;
  return (Object.keys(RELIABILITY_TIERS) as ReliabilityTierCode[])
    .map((code) => {
      const tier = getTierDefinition(code);
      const isCurrent = active === code;
      return `
        <div class="p-3.5 rounded-2xl border ${isCurrent ? "bg-[#DCE5C5]/60 border-[#3F4D22]" : "bg-[#FAFAF8] border-[#E6E4DD]"}">
          <div class="flex items-center justify-between gap-2">
            <strong class="font-serif text-sm text-[#292929]">${tier.title}</strong>
            ${isCurrent ? `<span class="px-2 py-0.5 rounded-full bg-[#3F4D22] text-white text-xs font-semibold">${t("tierCurrentBadge")}</span>` : ""}
          </div>
          <p class="text-xs text-[#5C5C57] mt-1 leading-relaxed">${tier.summary}</p>
          <p class="text-xs text-[#292929] mt-1"><strong>${t("tierEvidenceLabel")}</strong> ${tier.evidenceRequired}</p>
        </div>
      `;
    })
    .join("");
}
