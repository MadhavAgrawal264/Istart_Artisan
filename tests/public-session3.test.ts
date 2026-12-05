import { describe, it, expect, beforeEach } from "vitest";
import { setLanguage } from "../src/i18n/index.ts";
import {
  resolvePublicVerification,
  resolveMakerSellerAttribution,
  formatPublicDistrictState,
  getPublicWhatsappHref,
} from "../src/public/verification.ts";
import {
  parseExploreQueryFromUrl,
  matchesExploreCraftFilter,
  normalizeCraftCategoryParam,
} from "../src/public/explore.ts";

describe("Session 3 Verification, Attribution, and Marketplace Query Logic", () => {
  beforeEach(() => {
    setLanguage("en");
  });

  it("reconciles verification state into a single deterministic status without tier fallback fabrication", () => {
    expect(resolvePublicVerification({ tier: "T3" }, { isVerified: true, tierCode: "T3" }).state).toBe("verified");
    expect(resolvePublicVerification({ tier: "T2" }, { tierCode: "T2" }).state).toBe("pending");
    expect(resolvePublicVerification({ tier: "T1" }, { isVerified: false }).state).toBe("unverified");
    // Explicit isVerified: false overrides tier badge inflation
    expect(resolvePublicVerification({ tier: "T3" }, { isVerified: false, tierCode: "T3" }).state).toBe("unverified");
    // No fallback to Verified when both records lack verification metadata
    expect(resolvePublicVerification({}, {}).state).toBe("unverified");
  });

  it("attributes direct makers accurately and only separates seller when different from maker", () => {
    const direct = resolveMakerSellerAttribution(
      { originState: "Rajasthan" },
      { fullName: "Meera Devi", districtVillage: "Sanganer, Jaipur", state: "Rajasthan" }
    );
    expect(direct.makerName).toBe("Meera Devi");
    expect(direct.isDirectMaker).toBe(true);
    expect(direct.soldByName).toBeNull();
    expect(direct.originLocation).toContain("Sanganer, Jaipur");

    const cooperative = resolveMakerSellerAttribution(
      { originState: "Bihar", sellerName: "Mithila Weavers Cooperative" },
      { fullName: "Sita Devi", districtVillage: "Madhubani", state: "Bihar" }
    );
    expect(cooperative.isDirectMaker).toBe(false);
    expect(cooperative.soldByName).toBe("Mithila Weavers Cooperative");
  });

  it("formats district and state origin without duplicating state names", () => {
    expect(
      formatPublicDistrictState(
        { originState: "Rajasthan" },
        { districtVillage: "Jaipur, Rajasthan", state: "Rajasthan" }
      )
    ).toBe("Jaipur, Rajasthan");

    expect(
      formatPublicDistrictState(
        { originState: "Assam" },
        { districtVillage: "Sivasagar", state: "Assam" }
      )
    ).toBe("Sivasagar, Assam");
  });

  it("blocks public WhatsApp links unless an explicit opt-in flag is present", () => {
    expect(getPublicWhatsappHref({}, { phone: "+91 90000 00001" })).toBeNull();
    expect(getPublicWhatsappHref({}, { publicWhatsappOptIn: true, publicWhatsappNumber: "919876543210" }, "Hello")).toBe(
      "https://wa.me/919876543210?text=Hello"
    );
  });

  it("parses and matches explore URL query params cleanly", () => {
    const parsed = parseExploreQueryFromUrl("?q=vase&craft=Bamboo%20%26%20Cane&min=500&max=3000&verified=1&sort=price_asc");
    expect(parsed.q).toBe("vase");
    expect(parsed.craft).toBe("Bamboo & Cane");
    expect(parsed.min).toBe("500");
    expect(parsed.max).toBe("3000");
    expect(parsed.verified).toBe(true);
    expect(parsed.sort).toBe("price_asc");

    expect(normalizeCraftCategoryParam("Bamboo and Cane")).toBe("Bamboo & Cane");
    expect(matchesExploreCraftFilter("Jaipur Blue Pottery", "Pottery")).toBe(true);
    expect(matchesExploreCraftFilter("Bamboo and Cane", "Bamboo & Cane")).toBe(true);
    expect(matchesExploreCraftFilter("Silk Saree", "Pottery")).toBe(false);
  });
});
