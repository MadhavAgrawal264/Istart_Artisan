import { describe, it, expect, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import {
  toPaise,
  fromPaise,
  formatPaiseInr,
  WAGE_FLOOR_CONFIG,
  JAIPUR_DEFAULT_BAND,
  calculateBillOfMaterialsPaise,
  evaluateDistrictBandPaise,
  splitAmountPaise,
  calculateFairPriceSummary,
} from "../src/services/pricing";
import {
  DEMO_PROVENANCE_PUBLIC_KEY_HEX,
  setDemoSigningPrivateKeyHex,
  signProvenanceRecord,
  verifyProvenanceRecord,
} from "../src/services/provenance";
import { getDemoCredentials, isValidIndianMobile } from "../src/services/auth";
import { IdempotentOutbox, generateIdempotencyKey } from "../src/services/storage";
import { simulateMemberDropoutSaga } from "../src/services/shg";

describe("Integer-paise fair pricing & wage floor", () => {
  it("computes money strictly in integer paise with zero floating-point drift", () => {
    expect(toPaise(0.1) + toPaise(0.2)).toBe(30);
    expect(fromPaise(30)).toBe(0.3);
    expect(formatPaiseInr(145000)).toBe("₹1,450");
  });

  it("calculates BoM sums and detects wage floor violations below Rajasthan ₹450/day", () => {
    const lowWage = calculateBillOfMaterialsPaise({
      items: [
        { name: "Quartz Powder", quantity: 2, unitCostInr: 75 },
        { name: "Cobalt Oxide", quantity: 1, unitCostInr: 110 },
      ],
      labourHours: 8,
      hourlyRateInr: 40, // ₹320/8h day < ₹450 floor
      packingInr: 60,
      overheadInr: 50,
      profitMarginPercent: 25,
      hourlyFloorPaise: WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise,
    });
    expect(lowWage.materialTotalPaise).toBe(26000);
    expect(lowWage.belowLivingWageFloor).toBe(true);

    const fairWage = calculateBillOfMaterialsPaise({
      items: [
        { name: "Quartz Powder", quantity: 2, unitCostInr: 75 },
        { name: "Cobalt Oxide", quantity: 1, unitCostInr: 110 },
      ],
      labourHours: 8,
      hourlyRateInr: 85, // ₹680/8h day >= ₹450 floor
      packingInr: 60,
      overheadInr: 50,
      profitMarginPercent: 25,
      hourlyFloorPaise: WAGE_FLOOR_CONFIG.minimumHourlyFloorPaise,
    });
    expect(fairWage.belowLivingWageFloor).toBe(false);
    expect(fairWage.suggestedSellingPricePaise).toBeGreaterThan(lowWage.suggestedSellingPricePaise);

    const summary = calculateFairPriceSummary({
      materialCost: 260,
      labourCost: 680,
      packagingCost: 60,
      otherExpenses: 50,
      profitMarginPercent: 25,
    });
    expect(summary.totalProductionCostPaise).toBe(105000);
    expect(summary.suggestedSellingPricePaise).toBe(131250);
  });

  it("evaluates Jaipur district price bands accurately", () => {
    expect(evaluateDistrictBandPaise(toPaise(1450), JAIPUR_DEFAULT_BAND).status).toBe("within_band");
    expect(evaluateDistrictBandPaise(toPaise(500), JAIPUR_DEFAULT_BAND).outlierFlagged).toBe(true);
    expect(evaluateDistrictBandPaise(toPaise(3000), JAIPUR_DEFAULT_BAND).outlierFlagged).toBe(true);
  });
});

describe("Exact-paise SHG collective UPI split & dropout saga", () => {
  it("distributes prime paise totals exactly with zero remainder lost or duplicated", () => {
    const totalPaise = 10600007;
    const weights = [8, 7, 7, 6, 6, 6];
    const shares = splitAmountPaise(totalPaise, weights);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(totalPaise);
    expect(shares).toHaveLength(6);
  });

  it("reallocates collective units across remaining active members when one drops out", () => {
    const demoJson = JSON.parse(
      fs.readFileSync(path.resolve("public/data/demo-craftsman.json"), "utf8")
    );
    const shg = {
      ...demoJson.shgCollectiveOrder,
      members: demoJson.shgCollectiveOrder.members.map((m: any) => ({ ...m })),
      sagaLog: [],
      dropoutSimulated: false,
    };
    const updated = simulateMemberDropoutSaga(shg);
    const activeUnits = updated.members
      .filter((m) => !m.dropped)
      .reduce((acc, m) => acc + m.assignedUnits, 0);
    expect(activeUnits).toBe(shg.totalUnits);
    expect(updated.dropoutSimulated).toBe(true);
    expect(updated.sagaLog.length).toBeGreaterThanOrEqual(4);
  });
});

describe("Ed25519 QR provenance signing & tamper detection", () => {
  it("signs a craft record and verifies authenticity, rejecting tampered payloads", async () => {
    const demoJson = JSON.parse(
      fs.readFileSync(path.resolve("public/data/demo-craftsman.json"), "utf8")
    );
    const privHex = demoJson.demoMeta?.demoSigningPrivateKeyHex;
    expect(typeof privHex).toBe("string");
    setDemoSigningPrivateKeyHex(privHex);

    const record = {
      productId: "demo-bp-vase-01",
      artisanId: "demo-artisan-meera-devi",
      craft: "Jaipur Blue Pottery Floral Vase",
      materials: ["Quartz Stone Powder", "Cobalt Glaze"],
      tier: "T3" as const,
      madeAt: "2026-11-15",
      district: "Sanganer Craft Cluster, Jaipur, Rajasthan",
    };

    const envelope = await signProvenanceRecord(record);
    expect(envelope.publicKeyHex).toBe(DEMO_PROVENANCE_PUBLIC_KEY_HEX);

    const okResult = await verifyProvenanceRecord(envelope.record, envelope.signatureHex, envelope.publicKeyHex);
    expect(okResult).toBe(true);

    const tamperedResult = await verifyProvenanceRecord(
      { ...envelope.record, craft: "Factory Mass Ceramic Copy" },
      envelope.signatureHex,
      envelope.publicKeyHex
    );
    expect(tamperedResult).toBe(false);
  });
});

describe("Demo credentials prefill & Indian mobile validation", () => {
  it("provides stable isolated Meera Devi demo credentials", () => {
    const creds = getDemoCredentials();
    expect(creds.email).toBe("meera.demo@artisan.example");
    expect(creds.password).toBe("DemoCraft@2026");
  });

  it("validates 10-digit Indian mobile numbers with optional +91", () => {
    expect(isValidIndianMobile("9000000001")).toBe(true);
    expect(isValidIndianMobile("+91 98765 43210")).toBe(true);
    expect(isValidIndianMobile("1234567890")).toBe(false);
    expect(isValidIndianMobile("98765")).toBe(false);
  });
});

describe("Offline IdempotentOutbox replay deduplication", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
  });

  it("prevents duplicate replay for identical idempotency keys", async () => {
    const outbox = new IdempotentOutbox();
    await outbox.setSimulatedOffline(true);

    const key = generateIdempotencyKey();
    await outbox.enqueue("publish", { id: "demo-1", title: "Blue Vase" }, key);
    await outbox.enqueue("publish", { id: "demo-1", title: "Blue Vase" }, key);

    const waiting = await outbox.getAll();
    expect(waiting).toHaveLength(1);

    await outbox.setSimulatedOffline(false);
    let executed = 0;
    const first = await outbox.replayAll(async () => { executed++; });
    expect(first.replayed).toBe(1);
    expect(executed).toBe(1);

    await outbox.enqueue("publish", { id: "demo-1", title: "Blue Vase" }, key);
    const second = await outbox.replayAll(async () => { executed++; });
    expect(second.replayed).toBe(0);
    expect(executed).toBe(1);
  });
});
