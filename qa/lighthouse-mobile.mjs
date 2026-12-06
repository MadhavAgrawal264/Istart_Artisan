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

const lighthouse = require(resolvePkg('lighthouse/core/index.cjs'));
const chromeLauncher = require(resolvePkg('chrome-launcher/dist/index.js'));

const TARGET_URL = process.env.QA_LIGHTHOUSE_URL || 'http://127.0.0.1:4179/Istart_Artisan/';
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run() {
  const chrome = await chromeLauncher.launch({
    chromePath: CHROME_PATH,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
  });

  try {
    const runnerResult = await lighthouse(TARGET_URL, {
      port: chrome.port,
      output: 'json',
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      formFactor: 'mobile',
      screenEmulation: { mobile: true, width: 375, height: 812, deviceScaleFactor: 2, disabled: false },
    });

    const cats = runnerResult.lhr.categories;
    const summary = {
      url: TARGET_URL,
      scores: {
        performance: Math.round((cats.performance?.score || 0) * 100),
        accessibility: Math.round((cats.accessibility?.score || 0) * 100),
        bestPractices: Math.round((cats['best-practices']?.score || 0) * 100),
        seo: Math.round((cats.seo?.score || 0) * 100),
      },
      metrics: {
        cls: runnerResult.lhr.audits['cumulative-layout-shift']?.numericValue ?? null,
        lcp: runnerResult.lhr.audits['largest-contentful-paint']?.displayValue ?? null,
        clsElements: (runnerResult.lhr.audits['layout-shift-elements']?.details?.items ?? []).map((it) => ({
          score: it.score,
          snippet: it.node?.snippet || it.node?.nodeLabel,
        })),
      },
      failingAudits: Object.values(runnerResult.lhr.audits)
        .filter((a) => a.score !== null && a.score < 0.9 && a.details?.items?.length)
        .slice(0, 12)
        .map((a) => ({ id: a.id, title: a.title, score: a.score, displayValue: a.displayValue })),
    };

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await chrome.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
