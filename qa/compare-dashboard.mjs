import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);

function resolvePkg(pkgSubpath) {
  const candidates = [
    path.resolve('node_modules', pkgSubpath),
    path.resolve('C:/Users/HP/.gemini/antigravity/brain/6eef3f93-ee14-4032-bed2-a3b7f5174af1/scratch/node_modules', pkgSubpath),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return require.resolve(pkgSubpath);
}

const { chromium } = require(resolvePkg('playwright-core/index.mjs'));

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:4179/Istart_Artisan';
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const BASELINE_DIR = path.resolve('qa/baseline');
const CURRENT_DIR = path.resolve('qa/after-session2');
fs.mkdirSync(CURRENT_DIR, { recursive: true });

const VIEWPORTS = [
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];

const TABS = [
  'home',
  'catalog',
  'cataloging',
  'pricing-engine',
  'inquiries',
  'ai-advisor',
  'artisan-profile',
  'settings',
  'help',
];

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
    exactEqualTo: (otherBuf) => buf.equals(otherBuf),
  };
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  const comparisons = [];

  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({ viewport: vp });
      const page = await context.newPage();
      await page.route('https://fonts.googleapis.com/**', (r) => r.abort());
      await page.route('https://fonts.gstatic.com/**', (r) => r.abort());

      await page.goto(`${BASE_URL}/login`, { waitUntil: 'load' });
      await page.click('#login-submit-btn');
      await page.waitForFunction(() => {
        const dash = document.getElementById('artisan-dashboard-shell');
        return dash && !dash.classList.contains('hidden');
      }, { timeout: 10000 });
      await page.waitForTimeout(500);

      for (const tab of TABS) {
        await page.evaluate((tName) => {
          const btn = document.querySelector(`#artisan-sidebar .nav-tab-btn[data-tab="${tName}"]`);
          if (btn) btn.click();
        }, tab);
        await page.waitForFunction((tName) => {
          const sec = document.getElementById(`view-${tName}`);
          return sec && !sec.classList.contains('hidden');
        }, tab, { timeout: 5000 });
        await page.waitForTimeout(350);

        const fileName = `${tab}-${vp.width}.png`;
        const outPath = path.join(CURRENT_DIR, fileName);
        await page.screenshot({ path: outPath, fullPage: true });

        const basePath = path.join(BASELINE_DIR, fileName);
        const baseMeta = fs.existsSync(basePath) ? readPngDimensions(basePath) : null;
        const currMeta = readPngDimensions(outPath);
        const sameDimensions = Boolean(
          baseMeta && currMeta && baseMeta.width === currMeta.width && Math.abs(baseMeta.height - currMeta.height) <= 4
        );
        const exactBytesMatch = Boolean(baseMeta && fs.existsSync(outPath) && baseMeta.exactEqualTo(fs.readFileSync(outPath)));

        comparisons.push({
          file: fileName,
          baselineDims: baseMeta ? `${baseMeta.width}x${baseMeta.height}` : 'missing',
          currentDims: currMeta ? `${currMeta.width}x${currMeta.height}` : 'missing',
          sameDimensions,
          exactBytesMatch,
          byteDelta: baseMeta && currMeta ? currMeta.bytes - baseMeta.bytes : null,
        });
      }

      await context.close();
    }
  } finally {
    await browser.close();
  }

  console.log(JSON.stringify(comparisons, null, 2));
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
