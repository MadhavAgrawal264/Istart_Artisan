/**
 * ARTISAN MARKETPLACE: FAIR PRICING ASSISTANT
 * File: src/components/material-pricing-wizard.ts
 *
 * Simple, plain-language pricing assistant for Indian artisans:
 *   Total Production Cost = Material Cost + Labour Cost + Packaging Cost + Other Expenses
 *   Suggested Selling Price = Total Production Cost * (1 + Profit Margin / 100)
 * Allows manual final price adjustment and saving directly to a product listing.
 */

import { ProductListingPayload, MilestoneStatus } from "../types/artisan.ts";
import { OfflineSyncManager } from "../services/storage.ts";
import { INTERNAL_MATERIAL_BENCHMARKS } from "../services/validation.ts";
import { calculateFairPriceSummary, FairPriceSummary, WAGE_FLOOR_CONFIG, JAIPUR_DEFAULT_BAND, toPaise, formatPaiseInr, evaluateDistrictBandPaise } from "../services/pricing.ts";
import { VillageAudioAssistant } from "../services/accessibility.ts";
import { SupabaseArtisanService } from "../services/supabase.ts";
import { renderFinancialTimelineHTML } from "./milestone-timeline.ts";
import { authService } from "../services/auth.ts";
import { resolveApiUrl, assetUrl, hasExpressApiBackend } from "../router.ts";
import { t, formatCurrency, formatNumber, getSpeechLang } from "../i18n/index.ts";

export function renderMaterialPricingWizardHTML(): string {
  const defaultTimelineHTML = renderFinancialTimelineHTML("listed");

  return `
    <div id="artisan-pricing-suite" class="max-w-5xl mx-auto space-y-6 font-sans">

      <!-- Page Header & Sync Status -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 class="font-serif text-2xl sm:text-3xl font-bold text-[#292929]">${t("pricingAssistantTitle")}</h1>
          <p class="text-xs sm:text-sm text-[#5C5C57] mt-1">${t("pricingAssistantSub")}</p>
        </div>

        <div id="sync-status-banner" class="rounded-xl px-3.5 py-2 bg-[#DCE5C5] border border-[#B8C77B] flex items-center gap-2.5 text-xs self-start sm:self-auto">
          <span id="sync-status-indicator" class="w-2.5 h-2.5 rounded-full bg-[#3F4D22] pulse-subtle"></span>
          <span id="sync-status-text" class="font-semibold text-[#292929]">${t("syncSavedReady")}</span>
          <span id="offline-queue-badge" class="hidden px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EBC5A9] text-[#292929]">0</span>
          <button type="button" id="btn-force-sync" class="hidden px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-[#292929] border border-[#E6E4DD] cursor-pointer">
            ${t("syncBtnNow")}
          </button>
        </div>
      </div>

      <form id="craft-pricing-form" class="grid grid-cols-1 lg:grid-cols-12 gap-6" novalidate>

        <!-- Left Column: Everyday Inputs -->
        <div class="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-7 border border-[#E6E4DD] shadow-xs space-y-5">
          <div class="flex items-center justify-between pb-3 border-b border-[#E6E4DD]">
            <div>
              <h2 class="text-lg sm:text-xl font-bold text-[#292929] font-serif">${t("wizardHeading")}</h2>
              <p class="text-xs text-[#5C5C57]">${t("wizardSub")}</p>
            </div>
            <button
              type="button"
              class="audio-btn w-9 h-9 rounded-full text-[#292929] bg-[#DCE5C5] hover:bg-[#B8C77B] flex items-center justify-center cursor-pointer"
              data-audio-text="${t("wizardAudioPrompt").replace(/"/g, "&quot;")}"
              aria-label="${t("listenInstructionsAria")}"
              title="${t("listenInstructionsAria")}"
            >
              🔊
            </button>
          </div>

          <!-- Optional: Apply directly to an existing product -->
          <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-2">
            <label for="pricing-target-product" class="block text-xs sm:text-sm font-semibold text-[#292929]">
              ${t("applyPriceSectionTitle")}
            </label>
            <select
              id="pricing-target-product"
              class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-white text-sm text-[#292929]"
            >
              <option value="">${t("applyPriceNewOption")}</option>
            </select>
            <p class="text-[11px] text-[#5C5C57]">${t("applyPriceHint")}</p>
          </div>

          <!-- 1. Raw Material Cost -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="material-catalog-select" class="block text-xs sm:text-sm font-semibold text-[#292929] mb-1">
                ${t("mainMaterialLabel")}
              </label>
              <select
                id="material-catalog-select"
                name="material_type"
                class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-medium text-[#292929]"
              >
                <option value="Clay">${t("materialClayOpt")}</option>
                <option value="Yarn">${t("materialYarnOpt")}</option>
                <option value="Wood">${t("materialWoodOpt")}</option>
                <option value="Silk">${t("materialSilkOpt")}</option>
                <option value="Brass">${t("materialBrassOpt")}</option>
                <option value="Bamboo">${t("materialBambooOpt")}</option>
                <option value="Stone">${t("materialStoneOpt")}</option>
                <option value="Leather">${t("materialLeatherOpt")}</option>
              </select>
            </div>

            <div>
              <label for="material-cost-input" class="block text-xs sm:text-sm font-semibold text-[#292929] mb-1">
                ${t("materialCostNumLabel")}
              </label>
              <div class="relative">
                <span class="absolute left-3.5 top-3 text-[#5C5C57] font-bold">₹</span>
                <input
                  type="number"
                  id="material-cost-input"
                  name="custom_material_cost"
                  min="0"
                  step="1"
                  value="300"
                  required
                  class="w-full pl-8 pr-3.5 py-3 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-bold text-[#292929]"
                />
              </div>
              <p class="text-[11px] text-[#5C5C57] mt-1">${t("materialCostHint")}</p>
            </div>
          </div>

          <!-- 2. Labour Cost (Hours × Rate OR Direct Amount) -->
          <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs sm:text-sm font-semibold text-[#292929]">${t("labourSectionNumLabel")}</span>
              <div class="inline-flex rounded-xl bg-white p-0.5 border border-[#E6E4DD] text-xs">
                <button type="button" id="labour-mode-hours" class="px-3 py-1 rounded-lg bg-[#B8C77B] text-[#292929] font-semibold cursor-pointer">${t("labourByHoursMode")}</button>
                <button type="button" id="labour-mode-direct" class="px-3 py-1 rounded-lg text-[#5C5C57] font-medium cursor-pointer">${t("labourFixedRateMode")}</button>
              </div>
            </div>

            <div id="labour-hours-panel" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="labor-hours-input" class="block text-xs font-semibold text-[#292929] mb-1">${t("hoursWorkedLabel")}</label>
                <input
                  type="number"
                  id="labor-hours-input"
                  name="labor_hours"
                  min="0"
                  step="0.5"
                  value="10"
                  class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-white text-sm font-bold text-[#292929]"
                />
              </div>
              <div>
                <label for="hourly-wage-input" class="block text-xs font-semibold text-[#292929] mb-1">${t("hourlyRateLabel")}</label>
                <input
                  type="number"
                  id="hourly-wage-input"
                  name="hourly_rate"
                  min="0"
                  step="5"
                  value="90"
                  class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-white text-sm font-bold text-[#292929]"
                />
              </div>
            </div>

            <div id="labour-direct-panel" class="hidden">
              <label for="direct-labour-cost-input" class="block text-xs font-semibold text-[#292929] mb-1">${t("fixedLabourLabel")}</label>
              <input
                type="number"
                id="direct-labour-cost-input"
                min="0"
                step="10"
                value="900"
                class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-white text-sm font-bold text-[#292929]"
              />
            </div>

            <p class="text-[11px] text-[#5C5C57]">${t("labourHint")}</p>

            <!-- Living-Wage Floor Line & Warning -->
            <div class="pt-2 border-t border-[#E6E4DD] space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <label for="living-wage-floor-input" class="font-semibold text-[#3F4D22]">
                  ${t("wageFloorLabel")}
                </label>
                <div class="flex items-center gap-1.5">
                  <input type="number" id="living-wage-floor-input" min="20" step="0.25"
                    value="${(WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise / 100).toFixed(2)}"
                    class="w-24 px-2.5 py-1.5 rounded-lg border border-[#E6E4DD] bg-white text-xs font-bold text-right text-[#292929]" />
                  <span class="text-xs text-[#5C5C57]">${t("wageFloorDailyNote", { daily: formatNumber(WAGE_FLOOR_CONFIG.minimumDailyWageInr) })}</span>
                </div>
              </div>
              <div id="wage-floor-warning" class="hidden p-2.5 rounded-xl bg-[#EBC5A9]/75 border border-[#EBC5A9] text-xs font-semibold text-[#292929]">
                ${t("wageFloorWarning", { floor: formatPaiseInr(WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise) })}
              </div>
            </div>
          </div>

          <!-- Bill of Materials Table (Deterministic Paise Line Items) -->
          <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs sm:text-sm font-semibold text-[#292929]">${t("bomHeading")}</span>
              <span class="text-xs font-medium text-[#5C5C57]">${t("bomNoAiNote")}</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-xs text-left border-collapse">
                <thead>
                  <tr class="border-b border-[#E6E4DD] text-[#5C5C57]">
                    <th class="py-1.5 pr-2 font-semibold">${t("bomColItem")}</th>
                    <th class="py-1.5 px-2 font-semibold w-16">${t("bomColQty")}</th>
                    <th class="py-1.5 px-2 font-semibold w-24">${t("bomColUnit")}</th>
                    <th class="py-1.5 pl-2 text-right font-semibold">${t("bomColTotal")}</th>
                  </tr>
                </thead>
                <tbody id="bom-table-rows">
                  <tr class="border-b border-[#E6E4DD]/60">
                    <td class="py-2 pr-2"><input type="text" value="${t("bomRowClay").replace(/"/g, "&quot;")}" class="bom-name w-full bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs" /></td>
                    <td class="py-2 px-2"><input type="number" min="0" step="0.5" value="2" class="bom-qty w-16 bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs font-semibold" /></td>
                    <td class="py-2 px-2"><input type="number" min="0" step="5" value="95" class="bom-unit w-20 bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs font-semibold" /></td>
                    <td class="py-2 pl-2 text-right font-bold bom-line-total">${formatCurrency(190)}</td>
                  </tr>
                  <tr class="border-b border-[#E6E4DD]/60">
                    <td class="py-2 pr-2"><input type="text" value="${t("bomRowGlaze").replace(/"/g, "&quot;")}" class="bom-name w-full bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs" /></td>
                    <td class="py-2 px-2"><input type="number" min="0" step="0.5" value="1" class="bom-qty w-16 bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs font-semibold" /></td>
                    <td class="py-2 px-2"><input type="number" min="0" step="5" value="185" class="bom-unit w-20 bg-white px-2 py-1 rounded-lg border border-[#E6E4DD] text-xs font-semibold" /></td>
                    <td class="py-2 pl-2 text-right font-bold bom-line-total">${formatCurrency(185)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- 3 & 4. Packaging & Other Production Expenses -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="packaging-cost-input" class="block text-xs sm:text-sm font-semibold text-[#292929] mb-1">
                ${t("packingCostNumLabel")}
              </label>
              <div class="relative">
                <span class="absolute left-3.5 top-3 text-[#5C5C57] font-bold">₹</span>
                <input
                  type="number"
                  id="packaging-cost-input"
                  min="0"
                  step="1"
                  value="80"
                  class="w-full pl-8 pr-3.5 py-3 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-bold text-[#292929]"
                />
              </div>
              <p class="text-[11px] text-[#5C5C57] mt-1">${t("packingHint")}</p>
            </div>

            <div>
              <label for="other-expenses-input" class="block text-xs sm:text-sm font-semibold text-[#292929] mb-1">
                ${t("otherExpensesNumLabel")}
              </label>
              <div class="relative">
                <span class="absolute left-3.5 top-3 text-[#5C5C57] font-bold">₹</span>
                <input
                  type="number"
                  id="other-expenses-input"
                  min="0"
                  step="1"
                  value="70"
                  class="w-full pl-8 pr-3.5 py-3 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-bold text-[#292929]"
                />
              </div>
              <p class="text-[11px] text-[#5C5C57] mt-1">${t("overheadHint")}</p>
            </div>
          </div>

          <!-- 5. Desired Profit Margin -->
          <div>
            <div class="flex items-center justify-between mb-1">
              <label for="profit-margin-input" class="text-xs sm:text-sm font-semibold text-[#292929]">
                ${t("desiredMarginNumLabel")}
              </label>
              <span class="text-xs font-semibold text-[#3F4D22]" id="margin-preview-label">20%</span>
            </div>
            <div class="flex items-center gap-3">
              <input
                type="range"
                id="profit-margin-slider"
                min="0"
                max="100"
                value="20"
                class="flex-1 h-2 bg-[#DCE5C5] rounded-lg accent-[#B8C77B] cursor-pointer"
              />
              <input
                type="number"
                id="profit-margin-input"
                min="0"
                max="200"
                value="20"
                class="w-20 p-2.5 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm font-bold text-center text-[#292929]"
              />
            </div>
            <p class="text-[11px] text-[#5C5C57] mt-1">${t("marginHint")}</p>
          </div>

          <!-- Optional: Save as New Product Name -->
          <div class="pt-3 border-t border-[#E6E4DD] space-y-3">
            <div>
              <label for="product-name-input" class="block text-xs sm:text-sm font-semibold text-[#292929] mb-1">
                ${t("productNameSaveLabel")}
              </label>
              <input
                type="text"
                id="product-name-input"
                name="product_name"
                placeholder="${t("productNameSavePlaceholder").replace(/"/g, "&quot;")}"
                class="w-full p-3 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] text-sm text-[#292929]"
              />
            </div>

            <div class="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                id="btn-apply-price-to-product"
                class="hidden min-h-[44px] px-5 py-2.5 rounded-xl bg-[#556436] hover:bg-[#46532c] text-white font-semibold text-xs sm:text-sm cursor-pointer"
              >
                ${t("savePriceSelectedBtn")}
              </button>
              <button
                type="submit"
                id="btn-submit-listing"
                class="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B8C77B] hover:bg-[#a6b668] text-[#292929] font-semibold text-xs sm:text-sm cursor-pointer"
              >
                ${t("saveNewCraftListingBtn")} →
              </button>
            </div>
          </div>
        </div>

        <!-- Right Column: Plain-Language Breakdown & Final Price Adjustment -->
        <div class="lg:col-span-5 space-y-5">

          <!-- Prominent Suggested Selling Price Card -->
          <div class="rounded-3xl bg-[#DCE5C5]/70 p-6 border border-[#B8C77B] space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="text-xs font-semibold uppercase tracking-wider text-[#3F4D22]">${t("suggestedSellingPriceLabel")}</span>
                <div id="final-price-display" class="font-serif text-4xl sm:text-5xl font-bold text-[#292929] mt-1">
                  ${formatCurrency(1620)}
                </div>
              </div>
              <button
                type="button"
                id="btn-tts-final-price"
                class="audio-btn px-3 py-2 rounded-xl text-xs font-semibold bg-white text-[#292929] border border-[#E6E4DD] hover:bg-[#FAFAF8] flex items-center gap-1 cursor-pointer"
                data-audio-text="${t("pricingSpokenText", { cost: 1350, pct: 20, price: 1620 }).replace(/"/g, "&quot;")}"
                aria-label="${t("listenPriceAria")}"
              >
                <span>🔊</span> <span>${t("listenShortLabel")}</span>
              </button>
            </div>

            <!-- Everyday Explanation Breakdown -->
            <div class="bg-white rounded-2xl p-4 border border-[#E6E4DD] space-y-2.5 text-xs sm:text-sm">
              <div class="flex items-center justify-between">
                <span class="text-[#5C5C57]">${t("materialCostRowLabel")}</span>
                <span id="formula-mat-display" class="font-semibold text-[#292929]">${formatCurrency(300)}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#5C5C57]">${t("labourCostRowLabel")} (<span id="formula-labor-subtext">${t("labourHoursSubtext", { hours: formatNumber(10), wage: formatNumber(90) })}</span>)</span>
                <span id="formula-labor-display" class="font-semibold text-[#292929]">${formatCurrency(900)}</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[#5C5C57]">${t("expensesRowLabel")}</span>
                <span id="formula-expenses-display" class="font-semibold text-[#292929]">${formatCurrency(150)}</span>
              </div>
              <div class="flex items-center justify-between pt-2 border-t border-[#E6E4DD] font-semibold">
                <span class="text-[#292929]">${t("totalCostRowLabel")}</span>
                <span id="formula-total-cost-display" class="text-[#292929]">${formatCurrency(1350)}</span>
              </div>
              <div class="flex items-center justify-between text-[#3F4D22] font-semibold">
                <span>${t("profitAmountRowLabel")} (<span id="formula-margin-pct">20%</span>)</span>
                <span id="formula-profit-display">+ ${formatCurrency(270)}</span>
              </div>
            </div>

            <!-- Artisan Final Price Override -->
            <div class="bg-white rounded-2xl p-4 border border-[#E6E4DD] space-y-2">
              <div class="flex items-center justify-between">
                <label for="final-manual-price-input" class="text-xs font-semibold text-[#292929]">
                  ${t("adjustFinalPriceLabel")}
                </label>
                <button type="button" id="btn-reset-suggested-price" class="text-[11px] font-semibold text-[#3F4D22] hover:underline cursor-pointer">
                  ${t("resetSuggestedBtn")}
                </button>
              </div>
              <div class="relative">
                <span class="absolute left-3.5 top-3 text-[#5C5C57] font-bold">₹</span>
                <input
                  type="number"
                  id="final-manual-price-input"
                  min="1"
                  step="1"
                  value="1620"
                  class="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-[#E6E4DD] bg-[#FAFAF8] font-serif text-lg font-bold text-[#292929]"
                />
              </div>
              <p class="text-[11px] text-[#5C5C57] leading-relaxed">
                ${t("pricingFormulaNote")}
              </p>
            </div>

            <!-- District Price Band Bar & Outlier Flag (Human-in-the-Loop) -->
            <div id="district-band-card" class="bg-white rounded-2xl p-4 border border-[#E6E4DD] space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold text-[#292929]">${t("districtBandTitle", { district: JAIPUR_DEFAULT_BAND.district })}</span>
                <span id="district-band-status-pill" class="px-2.5 py-0.5 rounded-full bg-[#DCE5C5] text-[#3F4D22] text-xs font-bold">
                  ${t("bandWithinStatus")}
                </span>
              </div>
              <div class="relative pt-4 pb-1">
                <div class="h-3 rounded-full bg-gradient-to-r from-[#EBC5A9] via-[#B8C77B] to-[#EBC5A9] border border-[#E6E4DD]"></div>
                <div id="district-band-marker" class="absolute top-1 -translate-x-1/2 w-3.5 h-6 rounded-full bg-[#3F4D22] border-2 border-white shadow-xs transition-all" style="left: 50%;"></div>
              </div>
              <div class="flex items-center justify-between text-xs text-[#5C5C57] font-medium">
                <span>${t("bandLowShort", { val: formatPaiseInr(JAIPUR_DEFAULT_BAND.lowPaise) })}</span>
                <span>${t("bandTypicalShort", { val: formatPaiseInr(JAIPUR_DEFAULT_BAND.typicalPaise) })}</span>
                <span>${t("bandHighShort", { val: formatPaiseInr(JAIPUR_DEFAULT_BAND.highPaise) })}</span>
              </div>
              <p id="district-band-detail" class="text-xs text-[#5C5C57] leading-relaxed"></p>
            </div>
          </div>

          <!-- Optional Payment Journey Timeline -->
          <details class="bg-white rounded-2xl p-5 border border-[#E6E4DD]">
            <summary class="flex items-center justify-between cursor-pointer font-serif font-bold text-sm text-[#292929]">
              <span>${t("viewCraftStepsSummary")}</span>
              <svg class="details-chevron w-4 h-4 text-[#5C5C57] transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>
            </summary>
            <div id="milestone-timeline-container" class="pt-4">
              ${defaultTimelineHTML}
            </div>
          </details>

        </div>
      </form>
    </div>
  `;
}

export class MaterialPricingWizardController {
  private syncManager: OfflineSyncManager;
  private audioAssistant: VillageAudioAssistant;
  private supabaseService: SupabaseArtisanService;

  private mountContainer: HTMLElement | null = null;
  private productsUpdatedBound = false;
  private langListenerBound = false;
  private activeTimelineStatus: MilestoneStatus = "listed";
  private benchmarks: Record<string, number> = { ...INTERNAL_MATERIAL_BENCHMARKS };
  private activeArtisanId = "artisan-1";
  private labourMode: "hours" | "direct" = "hours";
  private manualFinalPriceEdited = false;
  private lastSummary: FairPriceSummary = calculateFairPriceSummary({
    materialCost: 300,
    labourCost: 900,
    packagingCost: 80,
    otherExpenses: 70,
    profitMarginPercent: 20,
  });

  constructor() {
    this.audioAssistant = new VillageAudioAssistant(getSpeechLang());
    this.supabaseService = new SupabaseArtisanService();

    this.syncManager = new OfflineSyncManager(
      "/api/sync/products",
      (isOnline, queuedCount) => this.handleNetworkStatusChange(isOnline, queuedCount)
    );
  }

  public async init(containerElement: HTMLElement): Promise<void> {
    this.mountContainer = containerElement;
    this.audioAssistant.setLanguage(getSpeechLang());
    containerElement.innerHTML = renderMaterialPricingWizardHTML();
    await this.hydrateMaterialBenchmarks();
    this.audioAssistant.attachToAllButtons(containerElement);
    this.bindFormEvents();
    this.bindSyncBannerEvents();
    this.recalculatePricing();
    this.refreshProductOptions();

    if (!this.productsUpdatedBound) {
      this.productsUpdatedBound = true;
      window.addEventListener("artisan-products-updated", () => this.refreshProductOptions());
    }
    if (!this.langListenerBound) {
      this.langListenerBound = true;
      window.addEventListener("languagechange", () => this.rerenderPreservingState());
    }
  }

  private rerenderPreservingState(): void {
    const container = this.mountContainer;
    if (!container || !document.body.contains(container) || !container.querySelector("#craft-pricing-form")) {
      return;
    }
    const readVal = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value;
    const saved = {
      targetProduct: readVal("pricing-target-product") || "",
      materialType: readVal("material-catalog-select") || "Clay",
      materialCost: readVal("material-cost-input") || "300",
      hours: readVal("labor-hours-input") || "10",
      wage: readVal("hourly-wage-input") || "90",
      directLabour: readVal("direct-labour-cost-input") || "900",
      floor: readVal("living-wage-floor-input"),
      packing: readVal("packaging-cost-input") || "80",
      other: readVal("other-expenses-input") || "70",
      margin: readVal("profit-margin-input") || "20",
      productName: readVal("product-name-input") || "",
      manualPrice: readVal("final-manual-price-input") || "",
    };

    this.audioAssistant.setLanguage(getSpeechLang());
    container.innerHTML = renderMaterialPricingWizardHTML();

    const writeVal = (id: string, val?: string) => {
      if (val === undefined) return;
      const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement | null;
      if (el) el.value = val;
    };
    writeVal("material-catalog-select", saved.materialType);
    writeVal("material-cost-input", saved.materialCost);
    writeVal("labor-hours-input", saved.hours);
    writeVal("hourly-wage-input", saved.wage);
    writeVal("direct-labour-cost-input", saved.directLabour);
    writeVal("living-wage-floor-input", saved.floor);
    writeVal("packaging-cost-input", saved.packing);
    writeVal("other-expenses-input", saved.other);
    writeVal("profit-margin-input", saved.margin);
    writeVal("profit-margin-slider", saved.margin);
    writeVal("product-name-input", saved.productName);
    if (this.manualFinalPriceEdited && saved.manualPrice) {
      writeVal("final-manual-price-input", saved.manualPrice);
    }

    const hoursPanel = document.getElementById("labour-hours-panel");
    const directPanel = document.getElementById("labour-direct-panel");
    const btnModeHours = document.getElementById("labour-mode-hours");
    const btnModeDirect = document.getElementById("labour-mode-direct");
    if (this.labourMode === "direct") {
      directPanel?.classList.remove("hidden");
      hoursPanel?.classList.add("hidden");
      if (btnModeDirect) btnModeDirect.className = "px-3 py-1 rounded-lg bg-[#B8C77B] text-[#292929] font-semibold cursor-pointer";
      if (btnModeHours) btnModeHours.className = "px-3 py-1 rounded-lg text-[#5C5C57] font-medium cursor-pointer";
    }

    this.setTimelineStatus(this.activeTimelineStatus);
    this.audioAssistant.attachToAllButtons(container);
    this.bindFormEvents();
    this.bindSyncBannerEvents();
    this.refreshProductOptions();
    writeVal("pricing-target-product", saved.targetProduct);
    this.recalculatePricing();
  }

  public refreshProductOptions(): void {
    const selectEl = document.getElementById("pricing-target-product") as HTMLSelectElement | null;
    const applyBtn = document.getElementById("btn-apply-price-to-product");
    if (!selectEl) return;

    const currentVal = selectEl.value;
    let myProducts: Array<{ id: string; title: string; finalPrice: number }> = [];
    try {
      const detail = (window as any).__artisanGetMyProducts?.();
      if (Array.isArray(detail)) myProducts = detail;
    } catch {
      myProducts = [];
    }

    selectEl.innerHTML = `<option value="">${t("applyPriceNewOption")}</option>` +
      myProducts.map(p => `<option value="${p.id}">${t("selectedProductOptionLabel", { title: p.title, price: formatCurrency(Number(p.finalPrice)) })}</option>`).join("");

    if (currentVal && myProducts.some(p => p.id === currentVal)) {
      selectEl.value = currentVal;
    }
    if (applyBtn) {
      applyBtn.classList.toggle("hidden", !selectEl.value);
    }
  }

  private async hydrateMaterialBenchmarks(): Promise<void> {
    try {
      const records = await this.supabaseService.fetchMaterialBenchmarks();
      if (records && records.length > 0) {
        this.benchmarks = {};
        records.forEach((b) => {
          this.benchmarks[b.material_name] = Number(b.average_cost);
        });
      }
    } catch {
      // keep local benchmarks
    }
  }

  private bindFormEvents(): void {
    const costInput = document.getElementById("material-cost-input") as HTMLInputElement | null;
    const hoursInput = document.getElementById("labor-hours-input") as HTMLInputElement | null;
    const wageInput = document.getElementById("hourly-wage-input") as HTMLInputElement | null;
    const directLabourInput = document.getElementById("direct-labour-cost-input") as HTMLInputElement | null;
    const packagingInput = document.getElementById("packaging-cost-input") as HTMLInputElement | null;
    const otherInput = document.getElementById("other-expenses-input") as HTMLInputElement | null;
    const marginSlider = document.getElementById("profit-margin-slider") as HTMLInputElement | null;
    const marginInput = document.getElementById("profit-margin-input") as HTMLInputElement | null;
    const finalManualInput = document.getElementById("final-manual-price-input") as HTMLInputElement | null;
    const resetSuggestedBtn = document.getElementById("btn-reset-suggested-price");
    const productSelect = document.getElementById("pricing-target-product") as HTMLSelectElement | null;
    const applyPriceBtn = document.getElementById("btn-apply-price-to-product");
    const btnModeHours = document.getElementById("labour-mode-hours");
    const btnModeDirect = document.getElementById("labour-mode-direct");
    const hoursPanel = document.getElementById("labour-hours-panel");
    const directPanel = document.getElementById("labour-direct-panel");
    const form = document.getElementById("craft-pricing-form") as HTMLFormElement | null;

    btnModeHours?.addEventListener("click", () => {
      this.labourMode = "hours";
      hoursPanel?.classList.remove("hidden");
      directPanel?.classList.add("hidden");
      btnModeHours.className = "px-3 py-1 rounded-lg bg-[#B8C77B] text-[#292929] font-semibold cursor-pointer";
      if (btnModeDirect) btnModeDirect.className = "px-3 py-1 rounded-lg text-[#5C5C57] font-medium cursor-pointer";
      this.recalculatePricing();
    });

    btnModeDirect?.addEventListener("click", () => {
      this.labourMode = "direct";
      directPanel?.classList.remove("hidden");
      hoursPanel?.classList.add("hidden");
      if (btnModeDirect) btnModeDirect.className = "px-3 py-1 rounded-lg bg-[#B8C77B] text-[#292929] font-semibold cursor-pointer";
      if (btnModeHours) btnModeHours.className = "px-3 py-1 rounded-lg text-[#5C5C57] font-medium cursor-pointer";
      this.recalculatePricing();
    });

    marginSlider?.addEventListener("input", () => {
      if (marginInput) marginInput.value = marginSlider.value;
      this.recalculatePricing();
    });

    marginInput?.addEventListener("input", () => {
      if (marginSlider) marginSlider.value = String(Math.min(100, Math.max(0, Number(marginInput.value) || 0)));
      this.recalculatePricing();
    });

    [costInput, hoursInput, wageInput, directLabourInput, packagingInput, otherInput].forEach((el) => {
      el?.addEventListener("input", () => this.recalculatePricing());
    });

    finalManualInput?.addEventListener("input", () => {
      this.manualFinalPriceEdited = true;
    });

    resetSuggestedBtn?.addEventListener("click", () => {
      this.manualFinalPriceEdited = false;
      if (finalManualInput) {
        finalManualInput.value = String(this.lastSummary.suggestedSellingPrice);
      }
      this.notifyUser(t("pricingResetToast"), "info");
    });

    productSelect?.addEventListener("change", () => {
      applyPriceBtn?.classList.toggle("hidden", !productSelect.value);
    });

    applyPriceBtn?.addEventListener("click", async () => {
      await this.applyPriceToSelectedProduct();
    });

    document.querySelectorAll("#bom-table-rows .bom-qty, #bom-table-rows .bom-unit").forEach((inp) => {
      inp.addEventListener("input", () => {
        let bomTotalPaise = 0;
        document.querySelectorAll("#bom-table-rows tr").forEach((row) => {
          const qty = Math.max(0, Number((row.querySelector(".bom-qty") as HTMLInputElement | null)?.value) || 0);
          const unitInr = Math.max(0, Number((row.querySelector(".bom-unit") as HTMLInputElement | null)?.value) || 0);
          const linePaise = Math.round(qty * toPaise(unitInr));
          bomTotalPaise += linePaise;
          const totalCell = row.querySelector(".bom-line-total");
          if (totalCell) totalCell.textContent = formatPaiseInr(linePaise);
        });
        const matInputEl = document.getElementById("material-cost-input") as HTMLInputElement | null;
        if (matInputEl) matInputEl.value = String(Math.round(bomTotalPaise / 100));
        this.recalculatePricing();
      });
    });

    document.getElementById("living-wage-floor-input")?.addEventListener("input", () => {
      this.recalculatePricing();
    });

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await this.handleFormSubmit();
    });
  }

  private getComputedLabourCost(): { labourCost: number; subtext: string } {
    if (this.labourMode === "direct") {
      const directEl = document.getElementById("direct-labour-cost-input") as HTMLInputElement | null;
      const val = Math.max(0, Number(directEl?.value) || 0);
      return { labourCost: val, subtext: t("labourDirectAmountSubtext") };
    }
    const hoursEl = document.getElementById("labor-hours-input") as HTMLInputElement | null;
    const wageEl = document.getElementById("hourly-wage-input") as HTMLInputElement | null;
    const hours = Math.max(0, Number(hoursEl?.value) || 0);
    const wage = Math.max(0, Number(wageEl?.value) || 0);
    return {
      labourCost: Math.round(hours * wage),
      subtext: t("labourHoursSubtext", { hours: formatNumber(hours), wage: formatNumber(wage) }),
    };
  }

  private recalculatePricing(): void {
    const costInput = document.getElementById("material-cost-input") as HTMLInputElement | null;
    const packagingInput = document.getElementById("packaging-cost-input") as HTMLInputElement | null;
    const otherInput = document.getElementById("other-expenses-input") as HTMLInputElement | null;
    const marginInput = document.getElementById("profit-margin-input") as HTMLInputElement | null;
    const finalManualInput = document.getElementById("final-manual-price-input") as HTMLInputElement | null;

    const { labourCost, subtext } = this.getComputedLabourCost();

    const summary = calculateFairPriceSummary({
      materialCost: Number(costInput?.value) || 0,
      labourCost,
      packagingCost: Number(packagingInput?.value) || 0,
      otherExpenses: Number(otherInput?.value) || 0,
      profitMarginPercent: Number(marginInput?.value) || 0,
    });
    this.lastSummary = summary;

    const setEl = (id: string, text: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setEl("formula-mat-display", formatCurrency(summary.materialCost));
    setEl("formula-labor-display", formatCurrency(summary.labourCost));
    setEl("formula-labor-subtext", subtext);
    setEl("formula-expenses-display", formatCurrency(summary.otherAndPackagingTotal));
    setEl("formula-total-cost-display", formatCurrency(summary.totalProductionCost));
    setEl("formula-margin-pct", `${formatNumber(summary.profitMarginPercent)}%`);
    setEl("margin-preview-label", `${formatNumber(summary.profitMarginPercent)}%`);
    setEl("formula-profit-display", `+ ${formatCurrency(summary.profitAmount)}`);
    setEl("final-price-display", formatCurrency(summary.suggestedSellingPrice));

    if (finalManualInput && !this.manualFinalPriceEdited) {
      finalManualInput.value = String(summary.suggestedSellingPrice);
    }

    // Living-wage floor warning check (integer paise)
    const floorInput = document.getElementById("living-wage-floor-input") as HTMLInputElement | null;
    const wageInput = document.getElementById("hourly-wage-input") as HTMLInputElement | null;
    const wageWarning = document.getElementById("wage-floor-warning");
    const floorPaise = toPaise(Number(floorInput?.value) || 0) || WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise;
    const activeHourlyPaise = toPaise(Number(wageInput?.value) || 0);
    if (wageWarning) {
      const belowFloor = this.labourMode === "hours" && activeHourlyPaise < floorPaise;
      wageWarning.textContent = t("wageFloorWarning", { floor: formatPaiseInr(floorPaise) });
      wageWarning.classList.toggle("hidden", !belowFloor);
    }

    // District price band evaluation & outlier flag
    const chosenPaise = toPaise(this.getFinalChosenPrice());
    const bandEval = evaluateDistrictBandPaise(chosenPaise, JAIPUR_DEFAULT_BAND, summary.totalProductionCostPaise);
    const pillEl = document.getElementById("district-band-status-pill");
    const markerEl = document.getElementById("district-band-marker");
    const detailEl = document.getElementById("district-band-detail");
    if (pillEl) {
      pillEl.textContent = bandEval.headline;
      pillEl.className = bandEval.outlierFlagged
        ? "px-2.5 py-0.5 rounded-full bg-[#EBC5A9] text-[#292929] text-xs font-bold"
        : "px-2.5 py-0.5 rounded-full bg-[#DCE5C5] text-[#3F4D22] text-xs font-bold";
    }
    if (markerEl) markerEl.style.left = `${bandEval.markerPercent}%`;
    if (detailEl) detailEl.textContent = bandEval.detail;

    const ttsFinalBtn = document.getElementById("btn-tts-final-price");
    if (ttsFinalBtn) {
      ttsFinalBtn.setAttribute(
        "data-audio-text",
        t("pricingSpokenText", {
          cost: summary.totalProductionCost,
          pct: summary.profitMarginPercent,
          price: summary.suggestedSellingPrice,
        })
      );
    }
  }

  private getFinalChosenPrice(): number {
    const finalManualInput = document.getElementById("final-manual-price-input") as HTMLInputElement | null;
    const manualVal = Number(finalManualInput?.value);
    if (!isNaN(manualVal) && manualVal > 0) {
      return Math.round(manualVal);
    }
    return Math.max(1, this.lastSummary.suggestedSellingPrice);
  }

  private async applyPriceToSelectedProduct(): Promise<void> {
    const productSelect = document.getElementById("pricing-target-product") as HTMLSelectElement | null;
    const productId = productSelect?.value;
    if (!productId) {
      this.notifyUser(t("selectProductFirst"), "warning");
      return;
    }

    const finalPrice = this.getFinalChosenPrice();
    const hoursEl = document.getElementById("labor-hours-input") as HTMLInputElement | null;
    const wageEl = document.getElementById("hourly-wage-input") as HTMLInputElement | null;
    const token = localStorage.getItem("artisan_auth_token_v1");

    const updates = {
      materialCost: this.lastSummary.materialCost,
      laborHours: Number(hoursEl?.value) || 0,
      hourlyRate: Number(wageEl?.value) || 0,
      packagingCost: this.lastSummary.packagingCost,
      overheadCost: this.lastSummary.otherExpenses,
      profitMarginPercent: this.lastSummary.profitMarginPercent,
      finalPrice,
    };

    if (!authService.isDemoSession() && hasExpressApiBackend()) {
      try {
        await fetch(resolveApiUrl(`/api/products/${encodeURIComponent(productId)}`), {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(updates),
        });
      } catch {
        // local state listener below keeps UI synced
      }
    }

    window.dispatchEvent(
      new CustomEvent("artisan-price-applied", { detail: { productId, updates } })
    );
    this.notifyUser(t("pricingUpdatedToast", { price: formatCurrency(finalPrice) }), "success");
    this.refreshProductOptions();
  }

  private notifyUser(message: string, type: "success" | "warning" | "error" | "info" = "info"): void {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("artisan-toast", { detail: { message, type } }));
    }
  }

  private async handleFormSubmit(): Promise<void> {
    const nameInput = document.getElementById("product-name-input") as HTMLInputElement | null;
    const materialSelect = document.getElementById("material-catalog-select") as HTMLSelectElement | null;
    const hoursInput = document.getElementById("labor-hours-input") as HTMLInputElement | null;
    const wageInput = document.getElementById("hourly-wage-input") as HTMLInputElement | null;

    const productName = nameInput?.value.trim() || "";
    if (!productName) {
      this.notifyUser(t("pricingNeedNameToast"), "warning");
      nameInput?.focus();
      return;
    }

    const chosenPrice = this.getFinalChosenPrice();
    const payload: ProductListingPayload = {
      artisan_id: (window as any).__artisanGetCurrentId?.() || this.activeArtisanId,
      product_name: productName,
      material_type: materialSelect?.value || "Clay",
      custom_material_cost: this.lastSummary.materialCost,
      labor_hours: this.labourMode === "hours" ? Number(hoursInput?.value) || 0 : 0,
      hourly_rate: this.labourMode === "hours" ? Number(wageInput?.value) || 0 : 0,
      calculated_price: chosenPrice,
      price_override_percent: this.lastSummary.profitMarginPercent,
      status: "listed",
      image_url: assetUrl("./assets/demo_bp_vase.webp"),
    };

    if (authService.isDemoSession()) {
      window.dispatchEvent(new CustomEvent("artisan-demo-create-product", { detail: payload }));
      this.notifyUser(t("pricingSavedDemoToast", { name: productName }), "success");
      this.setTimelineStatus("listed");
      nameInput.value = "";
      return;
    }

    const result = await this.syncManager.submitListing(payload);
    if (result.success) {
      this.notifyUser(
        result.isOffline
          ? t("pricingSavedOfflineToast")
          : t("pricingSavedLiveToast", { name: productName, price: formatCurrency(chosenPrice) }),
        "success"
      );
      this.setTimelineStatus("listed");
      nameInput.value = "";
      window.dispatchEvent(new CustomEvent("artisan-refresh-products"));
    } else {
      this.notifyUser(result.message || t("pricingSaveErrorToast"), "error");
    }
  }

  public setTimelineStatus(status: MilestoneStatus): void {
    this.activeTimelineStatus = status;
    const container = document.getElementById("milestone-timeline-container");
    if (container) {
      container.innerHTML = renderFinancialTimelineHTML(status);
      this.audioAssistant.attachToAllButtons(container);
    }
  }

  private handleNetworkStatusChange(isOnline: boolean, queuedCount: number): void {
    const banner = document.getElementById("sync-status-banner");
    const indicator = document.getElementById("sync-status-indicator");
    const text = document.getElementById("sync-status-text");
    const badge = document.getElementById("offline-queue-badge");
    const syncBtn = document.getElementById("btn-force-sync");

    if (!banner || !indicator || !text) return;

    if (isOnline) {
      indicator.className = "w-2.5 h-2.5 rounded-full bg-[#3F4D22] pulse-subtle";
      text.textContent = queuedCount > 0
        ? t("syncSyncingCount", { count: formatNumber(queuedCount) })
        : t("syncSavedReady");
      banner.className = "rounded-xl px-3.5 py-2 bg-[#DCE5C5] border border-[#B8C77B] flex items-center gap-2.5 text-xs self-start sm:self-auto";
    } else {
      indicator.className = "w-2.5 h-2.5 rounded-full bg-[#292929] animate-pulse";
      text.textContent = t("syncOfflineSaving");
      banner.className = "rounded-xl px-3.5 py-2 bg-[#EBC5A9] border border-[#E6E4DD] flex items-center gap-2.5 text-xs self-start sm:self-auto";
    }

    if (badge) {
      badge.classList.toggle("hidden", queuedCount === 0);
      badge.textContent = `${formatNumber(queuedCount)}`;
    }
    if (syncBtn) {
      syncBtn.classList.toggle("hidden", !(isOnline && queuedCount > 0));
    }
  }

  private bindSyncBannerEvents(): void {
    const syncBtn = document.getElementById("btn-force-sync");
    syncBtn?.addEventListener("click", async () => {
      syncBtn.textContent = t("syncBtnSyncing");
      await this.syncManager.flushQueue();
      syncBtn.textContent = t("syncBtnNow");
    });
  }
}
