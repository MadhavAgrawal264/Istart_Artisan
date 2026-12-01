/**
 * Multi-language DOM scanner & 375px overflow audit across all 9 supported languages.
 * Usage:
 *   SCAN_URL="http://127.0.0.1:4173/Istart_Artisan/" node scripts/i18n-scan.mjs
 */
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

async function loadPlaywright() {
  const candidates = [
    "playwright-core",
    "playwright",
    "C:\\Users\\HP\\.gemini\\antigravity\\brain\\6eef3f93-ee14-4032-bed2-a3b7f5174af1\\scratch\\node_modules\\playwright-core\\index.mjs",
  ];
  for (const id of candidates) {
    try {
      const mod = await import(id.startsWith("C:") ? `file:///${id.replace(/\\/g, "/")}` : id);
      if (mod?.chromium) return mod;
    } catch {
      // try next
    }
  }
  throw new Error("Could not load playwright-core or playwright.");
}

const LANGUAGES = ["hi", "en", "bn", "mr", "ta", "te", "gu", "kn", "od"];
const PUBLIC_ROUTES = [
  "/",
  "/explore",
  "/about",
  "/contact",
  "/login",
  "/register",
  "/product/prod-1",
  "/verify/demo-bp-vase-01",
];

// Proper nouns, brands, craft names, technical tokens allowed identically in regional languages
const ALLOWED_LATIN_TOKENS = new Set([
  "ARTISAN",
  "REIMAGINED",
  "Meera",
  "Devi",
  "Meera Devi",
  "Kalakar",
  "Mahila",
  "SHG",
  "Sanganer",
  "Jaipur",
  "Blue",
  "Pottery",
  "Bandhani",
  "Kundan",
  "Meena",
  "Pichwai",
  "Thewa",
  "Block",
  "Print",
  "Lac",
  "Bangles",
  "ONDC",
  "e-Bazaar",
  "IndiaHandmade",
  "UPI",
  "QR",
  "GI",
  "DPDP",
  "Act",
  "AI",
  "Ed25519",
  "SVG",
  "PNG",
  "JPG",
  "WebP",
  "WhatsApp",
  "PIB",
  "EPCH",
  "EY",
  "FY24",
  "IST",
  "B2C",
  "B2B",
  "INR",
  "OKICICI",
  "demo-shg",
  "T1",
  "T2",
  "T3",
  "T4",
  "MD",
  "Artisan",
  "Sitadevi",
  "Rameshwar",
  "Acharya",
  "Kailash",
  "Chand",
  "Kumhar",
  "Budhram",
  "Baghel",
  "Mon",
  "Sat",
  "AM",
  "PM",
  "OTP",
  "MB",
  "DemoCraft@2026",
  "meera.demo@artisan.example",
  "support@artisan.local",
  "OK",
  "India",
  "Rajasthan",
]);

function detectSuspiciousEnglishWords(visibleText, route) {
  // Strip URLs, emails, hex sigs, numbers, emojis
  const cleaned = visibleText
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/[0-9a-f]{12,}/gi, " ");

  const tokens = cleaned.match(/[A-Za-z][A-Za-z\-']{2,}/g) || [];
  const suspicious = [];
  for (const tok of tokens) {
    if (ALLOWED_LATIN_TOKENS.has(tok)) continue;
    // Allow product IDs or route snippets in verify fallback if any
    if (route.startsWith("/verify") && /^(Quartz|Stone|Powder|Fuller|Multani|Mitti|Cobalt|Oxide|Pigment|Lead|Free|Glaze)$/i.test(tok)) {
      // Materials array items from JSON may stay in English
      continue;
    }
    if (/^(ART\-JPR|ORD\-|demo\-)/.test(tok)) continue;
    suspicious.push(tok);
  }
  return suspicious;
}

const ARTIFACTS_DIR = "C:\\Users\\HP\\.gemini\\antigravity\\brain\\6eef3f93-ee14-4032-bed2-a3b7f5174af1";
const BASE_URL = (process.env.SCAN_URL || "http://127.0.0.1:4173/Istart_Artisan/").replace(/\/?$/, "/");

async function main() {
  const { chromium } = await loadPlaywright();
  const chromePaths = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);
  const executablePath = chromePaths.find((p) => fs.existsSync(p));

  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"],
  });

  const rows = [];
  const consoleErrors = [];
  const pageErrors = [];

  try {
    for (const lang of LANGUAGES) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(`[${lang}] ${msg.text()}`);
      });
      page.on("pageerror", (err) => {
        pageErrors.push(`[${lang}] ${String(err)}`);
      });

      await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(900);

      // Select language via public desktop switcher or mobile select
      await page.evaluate((targetCode) => {
        const trigger = document.getElementById("public-lang-trigger");
        if (trigger) trigger.click();
        const opt = document.querySelector(`#public-lang-listbox [data-lang="${targetCode}"]`);
        if (opt) {
          opt.click();
        } else {
          const sel = document.getElementById("public-lang-select");
          if (sel) {
            sel.value = targetCode;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
      }, lang);
      await page.waitForTimeout(250);

      const htmlLang = await page.evaluate(() => document.documentElement.lang);

      for (const route of PUBLIC_ROUTES) {
        const target = `${BASE_URL.replace(/\/$/, "")}${route === "/" ? "/" : route}`;
        await page.goto(target, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(450);

        const audit = await page.evaluate(() => {
          const isVisible = (el) => {
            if (!el) return false;
            const style = getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          };

          // Gather visible text nodes inside visible public container
          const root = document.getElementById("public-site-shell");
          const parts = [];
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const val = node.nodeValue?.trim();
            if (!val) continue;
            const parent = node.parentElement;
            if (!parent) continue;
            if (parent.closest(".hidden, [aria-hidden='true'], .sr-only, script, style")) continue;
            if (!isVisible(parent)) continue;
            parts.push(val);
          }

          return {
            htmlLang: document.documentElement.lang,
            visibleText: parts.join(" "),
            overflowDesktop: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          };
        });

        // Also test mobile 375x812 overflow on this route
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(180);
        const mobileAudit = await page.evaluate(() => {
          const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const clipped = [];
          document.querySelectorAll("#public-site-shell button, #public-site-shell a").forEach((el) => {
            const st = getComputedStyle(el);
            if (st.display === "none" || st.visibility === "hidden") return;
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && el.scrollWidth > el.clientWidth + 4 && st.overflow === "hidden") {
              clipped.push(el.textContent?.trim().slice(0, 30));
            }
          });
          return { overflow, clippedCount: clipped.length };
        });

        if (route === "/" && ["hi", "ta", "bn"].includes(lang) && fs.existsSync(ARTIFACTS_DIR)) {
          await page.screenshot({
            path: path.join(ARTIFACTS_DIR, `i18n_${lang}_375.png`),
            fullPage: false,
          });
        }

        await page.setViewportSize({ width: 1280, height: 800 });

        const englishWords = lang === "en" ? [] : detectSuspiciousEnglishWords(audit.visibleText, route);
        rows.push({
          lang,
          route,
          htmlLang: audit.htmlLang,
          englishWordsCount: englishWords.length,
          sampleEnglish: [...new Set(englishWords)].slice(0, 8),
          overflowDesktop: audit.overflowDesktop,
          overflow375: mobileAudit.overflow,
          clipped375: mobileAudit.clippedCount,
        });
      }

      // Check Demo Login -> Artisan Dashboard for hi, ta, bn
      if (["hi", "ta", "bn", "en"].includes(lang)) {
        await page.goto(`${BASE_URL.replace(/\/$/, "")}/login`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(350);
        await page.click("#login-submit-btn");
        await page.waitForTimeout(700);
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(200);
        const dashAudit = await page.evaluate(() => {
          const dash = document.getElementById("artisan-dashboard-shell");
          const visible = dash && !dash.classList.contains("hidden");
          const overflow375 = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          return {
            visible,
            overflow375,
            greeting: document.getElementById("dash-greeting-heading")?.textContent?.trim() || "",
          };
        });
        if (lang === "hi" && fs.existsSync(ARTIFACTS_DIR)) {
          await page.screenshot({
            path: path.join(ARTIFACTS_DIR, "i18n_dash_hi_375.png"),
            fullPage: false,
          });
        }
        rows.push({
          lang,
          route: "/artisan/dashboard",
          htmlLang,
          englishWordsCount: 0,
          sampleEnglish: dashAudit.visible ? [`greeting="${dashAudit.greeting.slice(0, 28)}"`] : ["NOT_VISIBLE"],
          overflowDesktop: 0,
          overflow375: dashAudit.overflow375,
          clipped375: 0,
        });
      }

      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  console.log("\n=== I18N MULTILINGUAL PLAYWRIGHT SCAN REPORT ===");
  console.log("lang | route                  | <html lang> | engWords | ovf375 | clipped | notes");
  console.log("-----+------------------------+-------------+----------+--------+---------+-------------------------");
  for (const r of rows) {
    console.log(
      `${r.lang.padEnd(4)} | ${r.route.padEnd(22)} | ${String(r.htmlLang).padEnd(11)} | ${String(r.englishWordsCount).padStart(8)} | ${String(r.overflow375).padStart(6)} | ${String(r.clipped375).padStart(7)} | ${r.sampleEnglish.join(", ")}`
    );
  }
  console.log(`\nConsole errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}`);
  if (consoleErrors.length > 0) console.log("Console errors:", consoleErrors.slice(0, 10));
  if (pageErrors.length > 0) console.log("Page errors:", pageErrors.slice(0, 10));

  const badOverflow = rows.filter((r) => r.overflow375 > 2 || r.overflowDesktop > 2);
  if (badOverflow.length > 0) {
    console.error("OVERFLOW FAILURES:", badOverflow);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
