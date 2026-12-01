import { t } from "./index.ts";

const CATEGORY_KEY_MAP: Record<string, string> = {
  "All Categories": "catAll",
  "Pottery": "catPottery",
  "Textiles": "catTextiles",
  "Woodwork": "catWoodwork",
  "Bamboo and Cane": "catBamboo",
  "Bamboo & Cane": "catBamboo",
  "Jewellery": "catJewellery",
  "Folk Art": "catFolkArt",
  "Paintings & Folk Art": "catPaintings",
  "Wooden Toys & Carvings": "catWoodenToys",
  "Ceramics & Pottery": "catCeramics",
  "Metalcraft & Bell Metal": "catMetalcraft",
  "Handloom & Textiles": "catHandloom",
  "Terracotta & Clay Art": "catTerracotta",
  "Jewelry & Filigree": "catFiligree",
  "Leather & Jute Crafts": "catLeatherJute",
};

const STATE_KEY_MAP: Record<string, string> = {
  "All States": "stateAll",
  "India": "stateIndia",
  "Andhra Pradesh": "stateAP",
  "Assam": "stateAS",
  "Bihar": "stateBR",
  "Chhattisgarh": "stateCG",
  "Gujarat": "stateGJ",
  "Himachal Pradesh": "stateHP",
  "Jammu & Kashmir": "stateJK",
  "Jharkhand": "stateJH",
  "Karnataka": "stateKA",
  "Kerala": "stateKL",
  "Madhya Pradesh": "stateMP",
  "Maharashtra": "stateMH",
  "Odisha": "stateOD",
  "Punjab": "statePB",
  "Rajasthan": "stateRJ",
  "Tamil Nadu": "stateTN",
  "Telangana": "stateTS",
  "Uttar Pradesh": "stateUP",
  "West Bengal": "stateWB",
};

const ORDER_TYPE_KEY_MAP: Record<string, string> = {
  "B2C Direct": "orderTypeB2c",
  "B2B Bulk": "orderTypeB2b",
  "SHG Pooled": "orderTypeShg",
};

const ORDER_STATUS_KEY_MAP: Record<string, string> = {
  "Ready to Dispatch": "orderStatusReady",
  "In Kiln Firing": "orderStatusKiln",
  "SHG Quality Checked": "orderStatusShgChecked",
};

export function translateCategoryName(raw?: string | null): string {
  const s = String(raw || "").trim();
  const key = CATEGORY_KEY_MAP[s];
  return key ? t(key) : s;
}

export function translateStateName(raw?: string | null): string {
  const s = String(raw || "").trim();
  const key = STATE_KEY_MAP[s];
  return key ? t(key) : s;
}

export function translateOrderType(raw?: string | null): string {
  const s = String(raw || "").trim();
  const key = ORDER_TYPE_KEY_MAP[s];
  return key ? t(key) : s;
}

export function translateOrderStatus(raw?: string | null): string {
  const s = String(raw || "").trim();
  const key = ORDER_STATUS_KEY_MAP[s];
  return key ? t(key) : s;
}
