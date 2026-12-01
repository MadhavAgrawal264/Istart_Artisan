/**
 * ARTISAN MARKETPLACE: DETERMINISTIC INTEGER-PAISE PRICING & UPI SPLIT ENGINE
 * File: src/services/pricing.ts
 *
 * Principle: "Deterministic math for money; AI only assists."
 * All calculations execute in integer paise (1 INR = 100 paise) to eliminate
 * IEEE-754 floating-point drift and rounding loss.
 */

import { PricingBreakdown, SaleLikelihoodAssessment, SaleLikelihoodState } from "../types/artisan.ts";
import { t, formatCurrency } from "../i18n/index.ts";

export interface FairPriceInput {
  materialCost: number;
  labourCost: number;
  packagingCost: number;
  otherExpenses: number;
  profitMarginPercent: number;
}

export interface FairPriceSummary {
  materialCost: number;
  labourCost: number;
  packagingCost: number;
  otherExpenses: number;
  otherAndPackagingTotal: number;
  totalProductionCost: number;
  profitMarginPercent: number;
  profitAmount: number;
  suggestedSellingPrice: number;
  /** Integer paise totals for audit accuracy */
  totalProductionCostPaise: number;
  suggestedSellingPricePaise: number;
}

/**
 * Editable statutory / cluster living-wage floor baseline for Rajasthan artisans.
 * Stored as an explicit constant rather than buried inside calculation branches.
 */
export const WAGE_FLOOR_CONFIG = {
  state: "Rajasthan",
  minimumDailyWageInr: 450,
  standardWorkdayHours: 8,
  /** 450 INR * 100 paise / 8 hours = 5625 paise/hr (₹56.25/hr) */
  minimumHourlyFloorPaise: Math.round((450 * 100) / 8),
};

export interface DistrictPriceBand {
  district: string;
  category: string;
  lowPaise: number;
  typicalPaise: number;
  highPaise: number;
}

export const JAIPUR_DEFAULT_BAND: DistrictPriceBand = {
  district: "Jaipur, Rajasthan",
  category: "Ceramics & Pottery",
  lowPaise: 95000,      // ₹950
  typicalPaise: 145000, // ₹1,450
  highPaise: 240000,    // ₹2,400
};

export interface BomLineItemInput {
  name: string;
  quantity: number;
  unitCostInr: number;
}

export interface BomCalculationResult {
  lineItems: Array<{ name: string; quantity: number; unitCostPaise: number; lineTotalPaise: number }>;
  materialTotalPaise: number;
  labourTotalPaise: number;
  packingPaise: number;
  overheadPaise: number;
  totalProductionCostPaise: number;
  profitMarginPercent: number;
  profitAmountPaise: number;
  suggestedSellingPricePaise: number;
  hourlyRatePaise: number;
  belowLivingWageFloor: boolean;
  minimumHourlyFloorPaise: number;
}

export interface DistrictBandEvaluation {
  status: "within_band" | "flagged_low" | "flagged_high";
  outlierFlagged: boolean;
  headline: string;
  detail: string;
  markerPercent: number;
}

export function toPaise(amountInr: number): number {
  const safe = Number(amountInr);
  if (!Number.isFinite(safe) || safe <= 0) return 0;
  return Math.round(safe * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(Number(paise) || 0) / 100;
}

export function formatPaiseInr(paise: number): string {
  const safePaise = Math.round(Number(paise) || 0);
  const rupees = safePaise / 100;
  const hasRemainder = safePaise % 100 !== 0;
  return formatCurrency(rupees, {
    minimumFractionDigits: hasRemainder ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Deterministic Bill of Materials + Living-Wage Pricing in integer paise.
 */
export function calculateBillOfMaterialsPaise(params: {
  items: BomLineItemInput[];
  labourHours: number;
  hourlyRateInr: number;
  packingInr: number;
  overheadInr: number;
  profitMarginPercent: number;
  hourlyFloorPaise?: number;
}): BomCalculationResult {
  const minimumHourlyFloorPaise = Math.max(
    0,
    Math.round(params.hourlyFloorPaise ?? WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise)
  );
  const lineItems = (params.items || []).map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unitCostPaise = toPaise(item.unitCostInr);
    const lineTotalPaise = Math.round(qty * unitCostPaise);
    return {
      name: String(item.name || "Material"),
      quantity: qty,
      unitCostPaise,
      lineTotalPaise,
    };
  });

  const materialTotalPaise = lineItems.reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const safeHours = Math.max(0, Number(params.labourHours) || 0);
  const hourlyRatePaise = toPaise(params.hourlyRateInr);
  const labourTotalPaise = Math.round(safeHours * hourlyRatePaise);
  const packingPaise = toPaise(params.packingInr);
  const overheadPaise = toPaise(params.overheadInr);
  const totalProductionCostPaise = materialTotalPaise + labourTotalPaise + packingPaise + overheadPaise;

  const profitMarginPercent = Math.max(0, Math.min(200, Math.round(Number(params.profitMarginPercent) || 0)));
  const profitAmountPaise = Math.round((totalProductionCostPaise * profitMarginPercent) / 100);
  const suggestedSellingPricePaise = totalProductionCostPaise + profitAmountPaise;
  const belowLivingWageFloor = safeHours > 0 && hourlyRatePaise < minimumHourlyFloorPaise;

  return {
    lineItems,
    materialTotalPaise,
    labourTotalPaise,
    packingPaise,
    overheadPaise,
    totalProductionCostPaise,
    profitMarginPercent,
    profitAmountPaise,
    suggestedSellingPricePaise,
    hourlyRatePaise,
    belowLivingWageFloor,
    minimumHourlyFloorPaise,
  };
}

/**
 * Evaluates entered/suggested price against Jaipur district price band and flags outliers.
 */
export function evaluateDistrictBandPaise(
  enteredPricePaise: number,
  band: DistrictPriceBand = JAIPUR_DEFAULT_BAND,
  productionCostPaise = 0
): DistrictBandEvaluation {
  const low = Math.max(100, band.lowPaise);
  const high = Math.max(low + 100, band.highPaise);
  const span = high - low;
  const rawPct = Math.round(((enteredPricePaise - low) / span) * 100);
  const markerPercent = Math.max(2, Math.min(98, rawPct));

  if (enteredPricePaise < Math.max(low, productionCostPaise)) {
    return {
      status: "flagged_low",
      outlierFlagged: true,
      headline: t("districtBandFlaggedHeadline"),
      detail: t("districtBandLowDetail", {
        price: formatPaiseInr(enteredPricePaise),
        floor: formatPaiseInr(Math.max(low, productionCostPaise)),
      }),
      markerPercent,
    };
  }
  if (enteredPricePaise > high) {
    return {
      status: "flagged_high",
      outlierFlagged: true,
      headline: t("districtBandFlaggedHeadline"),
      detail: t("districtBandHighDetail", {
        price: formatPaiseInr(enteredPricePaise),
        district: band.district,
        high: formatPaiseInr(high),
      }),
      markerPercent,
    };
  }
  return {
    status: "within_band",
    outlierFlagged: false,
    headline: t("bandWithinStatus"),
    detail: t("districtBandWithinDetail", {
      district: band.district,
      low: formatPaiseInr(low),
      high: formatPaiseInr(high),
    }),
    markerPercent,
  };
}

/**
 * Exact integer-paise split among weighted shares (zero rounding loss; remainder
 * distributed deterministically 1 paise per member starting from index 0).
 */
export function splitAmountPaise(totalPaise: number, weights: number[]): number[] {
  const cleanTotal = Math.max(0, Math.round(Number(totalPaise) || 0));
  if (!Array.isArray(weights) || weights.length === 0) return [];

  const cleanWeights = weights.map((w) => Math.max(0, Math.round(Number(w) || 0)));
  const totalWeight = cleanWeights.reduce((acc, w) => acc + w, 0);

  if (totalWeight <= 0) {
    const base = Math.floor(cleanTotal / cleanWeights.length);
    let rem = cleanTotal - base * cleanWeights.length;
    return cleanWeights.map(() => {
      if (rem > 0) {
        rem -= 1;
        return base + 1;
      }
      return base;
    });
  }

  const shares = cleanWeights.map((w) => Math.floor((cleanTotal * w) / totalWeight));
  let remainder = cleanTotal - shares.reduce((acc, s) => acc + s, 0);
  let idx = 0;
  while (remainder > 0) {
    if (cleanWeights[idx] > 0) {
      shares[idx] += 1;
      remainder -= 1;
    }
    idx = (idx + 1) % shares.length;
  }
  return shares;
}

/**
 * Backwards-compatible summary helper using deterministic integer-paise math internally.
 */
export function calculateFairPriceSummary(input: FairPriceInput): FairPriceSummary {
  const matP = toPaise(input.materialCost);
  const labP = toPaise(input.labourCost);
  const packP = toPaise(input.packagingCost);
  const othP = toPaise(input.otherExpenses);
  const profitMarginPercent = Math.max(0, Math.min(200, Number(input.profitMarginPercent) || 0));

  const otherAndPackagingTotalPaise = packP + othP;
  const totalProductionCostPaise = matP + labP + otherAndPackagingTotalPaise;
  const profitAmountPaise = Math.round((totalProductionCostPaise * profitMarginPercent) / 100);
  const suggestedSellingPricePaise = totalProductionCostPaise + profitAmountPaise;

  return {
    materialCost: Math.round(matP / 100),
    labourCost: Math.round(labP / 100),
    packagingCost: Math.round(packP / 100),
    otherExpenses: Math.round(othP / 100),
    otherAndPackagingTotal: Math.round(otherAndPackagingTotalPaise / 100),
    totalProductionCost: Math.round(totalProductionCostPaise / 100),
    profitMarginPercent,
    profitAmount: Math.round(profitAmountPaise / 100),
    suggestedSellingPrice: Math.round(suggestedSellingPricePaise / 100),
    totalProductionCostPaise,
    suggestedSellingPricePaise,
  };
}

export const MIN_OVERRIDE_PERCENT = -25;
export const MAX_OVERRIDE_PERCENT = 25;

export function calculatePricingBreakdown(
  materialCost: number,
  laborHours: number,
  hourlyRate: number,
  overridePercent = 0
): PricingBreakdown {
  const safeMaterialPaise = toPaise(materialCost);
  const safeHours = Math.max(0, Number(laborHours) || 0);
  const safeRatePaise = toPaise(hourlyRate);
  const laborTotalPaise = Math.round(safeHours * safeRatePaise);
  const aiBasePaise = safeMaterialPaise + laborTotalPaise;

  const clampedOverride = Math.max(
    MIN_OVERRIDE_PERCENT,
    Math.min(MAX_OVERRIDE_PERCENT, Number(overridePercent) || 0)
  );
  const finalAdjustedPrice = Math.max(
    1,
    Math.round((aiBasePaise * (100 + clampedOverride)) / 10000)
  );

  return {
    materialCost: Math.round(safeMaterialPaise / 100),
    laborHours: safeHours,
    hourlyRate: Math.round(safeRatePaise / 100),
    laborTotal: Math.round(laborTotalPaise / 100),
    aiBasePrice: Math.round(aiBasePaise / 100),
    overridePercent: clampedOverride,
    finalAdjustedPrice,
  };
}

export function evaluateSaleLikelihood(overridePercent: number): SaleLikelihoodAssessment {
  const clamped = Math.max(MIN_OVERRIDE_PERCENT, Math.min(MAX_OVERRIDE_PERCENT, overridePercent));

  if (clamped <= -10) {
    const score = Math.round(85 + ((-10 - clamped) / 15) * 10);
    return {
      state: "High",
      scorePercent: Math.min(95, score),
      title: "High Likelihood of Sale",
      description: "Competitive pricing! Rapid buyer conversion expected. Ideal for high-volume orders or holiday craft markets.",
      colorClass: "text-emerald-700",
      badgeBg: "bg-emerald-100 border-emerald-300",
      badgeText: "text-emerald-800",
    };
  } else if (clamped <= 10) {
    const score = Math.round(75 + ((10 - Math.abs(clamped)) / 10) * 8);
    return {
      state: "Balanced",
      scorePercent: score,
      title: "Balanced Likelihood of Sale",
      description: "Market Recommended: Priced within the optimal sweet spot. Maximizes direct artisan income while maintaining high buyer trust.",
      colorClass: "text-amber-700",
      badgeBg: "bg-amber-100 border-amber-300",
      badgeText: "text-amber-900",
    };
  } else {
    const score = Math.round(60 - ((clamped - 10) / 15) * 25);
    return {
      state: "Low",
      scorePercent: Math.max(35, score),
      title: "Low Likelihood of Sale",
      description: "Premium craft valuation. May take longer to sell or require targeted outreach to niche art collectors and luxury exhibitions.",
      colorClass: "text-rose-700",
      badgeBg: "bg-rose-100 border-rose-300",
      badgeText: "text-rose-900",
    };
  }
}
