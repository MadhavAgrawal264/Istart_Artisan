import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { TRANSLATIONS, SUPPORTED_LANGUAGES } from "../src/translations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

/**
 * Exact allow-list of brand names, craft proper nouns, technical tokens,
 * and neutral sample input values permitted to match English across locales.
 */
export const ALLOW_SAME_AS_EN = new Set([
  "ARTISAN",
  "ARTISAN.",
  "Artisan",
  "Bandhani",
  "Kundan Meena",
  "Pichwai",
  "Thewa",
  "Blue Pottery",
  "Jaipur Blue Pottery",
  "Madhubani",
  "Channapatna",
  "Dhokra",
  "ONDC",
  "IndiaHandmade",
  "UPI",
  "QR",
  "SHG",
  "T1",
  "T2",
  "T3",
  "T4",
  "Ed25519",
  "DPDP",
  "PNG",
  "JSON",
  "B2C",
  "B2B",
  "Meera Devi",
  "Kalakar Mahila SHG",
  "Sitadevi Devi",
  "Rameshwar Acharya",
  "Kailash Kumhar",
  "Budhram Vaidya",
  "English",
  "you@example.com",
  "+91 98765 43210",
  "meera.demo@artisan.example",
  "DemoCraft@2026",
  "“जब कारीगर को उचित मूल्य मिलता है, तब संस्कृति जीवित रहती है।”",
  "UPI: {upi}",
]);

function walkFiles(dir, exts) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

const errors = [];
const enDict = TRANSLATIONS.en || {};
const enKeys = Object.keys(enDict);
const langs = SUPPORTED_LANGUAGES.map((l) => l.code);

// 1. Verify completeness, non-empty values, and no untranslated English duplicates
for (const code of langs) {
  const dict = TRANSLATIONS[code];
  if (!dict || typeof dict !== "object") {
    errors.push(`[${code}] Missing language dictionary object.`);
    continue;
  }

  for (const key of enKeys) {
    if (!Object.prototype.hasOwnProperty.call(dict, key)) {
      errors.push(`[${code}] Missing key "${key}"`);
      continue;
    }
    const val = dict[key];
    if (typeof val !== "string" || val.trim().length === 0) {
      errors.push(`[${code}] Empty translation for key "${key}"`);
      continue;
    }
    if (code !== "en") {
      const trimmedVal = val.trim();
      const trimmedEn = String(enDict[key]).trim();
      if (trimmedVal === trimmedEn && !ALLOW_SAME_AS_EN.has(trimmedVal)) {
        errors.push(`[${code}] Untranslated value identical to English for "${key}": "${trimmedVal}"`);
      }
    }
  }
}

// 2. Verify all data-i18n* attributes & t("...") literals resolve to entries in en
const scanTargets = [path.join(ROOT, "index.html"), ...walkFiles(path.join(ROOT, "src"), [".js", ".ts"])];
const DATA_ATTR_RE = /data-i18n(?:-(?:placeholder|aria-label|title|alt|html))?="([^"]+)"/g;
const T_CALL_RE = /(?:^|[^\w$.])t\(\s*["']([A-Za-z0-9_.-]+)["']/g;

for (const filePath of scanTargets) {
  const rel = path.relative(ROOT, filePath);
  const content = fs.readFileSync(filePath, "utf8");

  let m;
  while ((m = DATA_ATTR_RE.exec(content)) !== null) {
    const key = m[1];
    if (!Object.prototype.hasOwnProperty.call(enDict, key)) {
      errors.push(`[${rel}] Unknown data-i18n* key "${key}" (missing from en dictionary)`);
    }
  }

  if (rel !== path.join("src", "i18n", "index.ts") && rel !== path.join("src", "translations.js")) {
    while ((m = T_CALL_RE.exec(content)) !== null) {
      const key = m[1];
      const hasDirect = Object.prototype.hasOwnProperty.call(enDict, key);
      const hasPlural =
        Object.prototype.hasOwnProperty.call(enDict, `${key}_one`) &&
        Object.prototype.hasOwnProperty.call(enDict, `${key}_other`);
      if (!hasDirect && !hasPlural) {
        errors.push(`[${rel}] Unknown t("${key}") key (missing from en dictionary)`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`\n[i18n:check] FAILED with ${errors.length} issue(s):\n`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[i18n:check] PASSED: ${langs.length} languages (${langs.join(", ")}) × ${enKeys.length} keys verified with 0 missing or stale references.`
);
