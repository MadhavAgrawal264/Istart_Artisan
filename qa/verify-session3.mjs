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
const axeSourcePath = resolvePkg('axe-core/axe.min.js');
const axeSource = fs.readFileSync(axeSourcePath, 'utf8');

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:4179/Istart_Artisan';
const CHROME_PATH = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 425, height: 800 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

const LANGUAGES = ['en', 'hi', 'bn', 'mr', 'ta', 'te', 'gu', 'kn', 'od'];

function windowUrlSearch(href) {
  try {
    return new URL(href).search;
  } catch {
    return '';
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function signInAsDemoArtisan(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#login-form');
  await page.click('#login-submit-btn');
  await page.waitForFunction(() => window.location.pathname.includes('/artisan/dashboard'), null, { timeout: 10000 });
  await page.waitForTimeout(450);
}

async function attachErrorCollectors(page) {
  await page.route((u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com', (route) => route.abort());
  const appConsoleErrors = [];
  const fontNetworkWarnings = [];
  const pageErrors = [];
  page.on('requestfailed', (req) => {
    const url = req.url();
    const errText = req.failure()?.errorText || '';
    if (url.startsWith('https://fonts.googleapis.com') || url.startsWith('https://fonts.gstatic.com')) {
      fontNetworkWarnings.push(`${url} (${errText})`);
    } else {
      appConsoleErrors.push(`requestfailed: ${url} (${errText})`);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const locUrl = msg.location()?.url || '';
      const text = msg.text();
      if (locUrl.startsWith('https://fonts.googleapis.com') || locUrl.startsWith('https://fonts.gstatic.com')) {
        return;
      }
      if (text === 'Failed to load resource: net::ERR_NAME_NOT_RESOLVED' && fontNetworkWarnings.length > 0) {
        return;
      }
      appConsoleErrors.push(text);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  return { appConsoleErrors, fontNetworkWarnings, pageErrors };
}

async function runRealModeChecks(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const { appConsoleErrors: consoleErrors, pageErrors } = await attachErrorCollectors(page);

  // 1. Default Real Mode /explore shows honest empty-marketplace state & hides empty filter selects
  await page.goto(`${BASE_URL}/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);

  const realExploreState = await page.evaluate(() => {
    const gridText = document.getElementById('public-explore-grid')?.innerText || '';
    const filterHidden = document.getElementById('public-explore-filters-bar')?.classList.contains('hidden');
    const countText = document.getElementById('public-explore-count')?.innerText || '';
    return { gridText, filterHidden, countText };
  });

  assert(
    realExploreState.gridText.includes('No handmade products have been published yet'),
    `Expected honest empty-marketplace state on Real /explore, got: ${realExploreState.gridText}`
  );
  assert(realExploreState.filterHidden, 'Filters bar should hide cleanly when 0 real listings exist');

  // 2. Real Mode deep link to seed prod-1 returns honest not-found instead of mock fixture
  await page.goto(`${BASE_URL}/product/prod-1`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const seedDetailText = await page.evaluate(
    () => document.getElementById('public-product-detail-container')?.innerText || ''
  );
  assert(
    seedDetailText.includes('Craft Not Found') || seedDetailText.includes('not been published'),
    `Expected seed prod-1 to not appear as real product, got: ${seedDetailText}`
  );

  // 3. Honest enquiry error on Real Mode static site: first get a demo product link from demo-craftsman.json, visit in Real Mode
  const dsJson = JSON.parse(fs.readFileSync(path.resolve('public/data/demo-craftsman.json'), 'utf8'));
  const firstDemoId = dsJson.products[0].id;
  await page.goto(`${BASE_URL}/product/${encodeURIComponent(firstDemoId)}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);

  const detailAuditReal = await page.evaluate(() => {
    const text = document.getElementById('public-product-detail-container')?.innerText || '';
    const html = document.getElementById('public-product-detail-container')?.innerHTML || '';
    return {
      text,
      hasTel: html.includes('tel:'),
      hasWa: /wa\.me\/\d+/.test(html),
      hasPhoneNumber: /\+91\s*90000\s*00001/.test(text) || /meera\.demo@/.test(text),
      badgeCount: document.querySelectorAll('#public-product-detail-container [data-verification-state]').length,
      hasSampleBadge: Boolean(document.querySelector('#public-product-detail-container .sample-listing-badge')),
      hasMadeBy: text.includes('Made by Meera Devi'),
      hasDirectMaker: text.includes('Sold directly by the maker'),
      hasOrigin: text.includes('Product origin:'),
    };
  });

  assert(detailAuditReal.hasMadeBy, 'Product detail missing Made by label');
  assert(detailAuditReal.hasDirectMaker, 'Product detail missing Sold directly by the maker attribution');
  assert(detailAuditReal.hasOrigin, 'Product detail missing Product origin label');
  assert(detailAuditReal.hasSampleBadge, 'Sample listing badge expected for demo-* deep link');
  assert(detailAuditReal.badgeCount === 1, `Expected 1 unified verification badge, got ${detailAuditReal.badgeCount}`);
  assert(!detailAuditReal.hasTel && !detailAuditReal.hasWa && !detailAuditReal.hasPhoneNumber, 'Artisan phone/email/WhatsApp leaked publicly!');

  // Test Contact Artisan modal: validation, privacy link, honeypot, and Real Mode failure error
  await page.click('#public-detail-enquiry-btn');
  await page.waitForSelector('#buyer-inquiry-modal:not(.hidden)');

  // Validation on empty form submit
  await page.fill('#inq-buyer-name', 'A');
  await page.fill('#inq-buyer-phone', '12345');
  await page.fill('#inq-buyer-email', 'not-an-email');
  await page.fill('#inq-message', 'Hi');
  await page.click('#inq-submit-btn');

  const valState = await page.evaluate(() => ({
    nameErr: !document.getElementById('inq-err-name')?.classList.contains('hidden'),
    phoneErr: !document.getElementById('inq-err-phone')?.classList.contains('hidden'),
    emailErr: !document.getElementById('inq-err-email')?.classList.contains('hidden'),
    msgErr: !document.getElementById('inq-err-message')?.classList.contains('hidden'),
    consentErr: !document.getElementById('inq-err-consent')?.classList.contains('hidden'),
  }));
  assert(valState.nameErr && valState.phoneErr && valState.emailErr && valState.msgErr && valState.consentErr, `Inline validation errors failed: ${JSON.stringify(valState)}`);

  // Privacy Policy link from inside inquiry modal
  await page.click('#buyer-inquiry-modal button[data-info-modal="privacy"]');
  await page.waitForSelector('#info-policy-modal:not(.hidden)');
  await page.click('#btn-close-info-modal');
  await page.waitForSelector('#info-policy-modal.hidden', { state: 'attached' });

  // Honeypot spam rejection
  await page.fill('#inq-hp-website', 'https://spam.example');
  await page.click('#inq-submit-btn');
  const hpBlocked = await page.evaluate(() => !document.getElementById('inq-form-alert')?.classList.contains('hidden'));
  assert(hpBlocked, 'Honeypot spam field did not block submission');
  await page.fill('#inq-hp-website', '');

  // Real Mode valid enquiry on static preview -> MUST show honest error and NOT fake save
  await page.fill('#inq-buyer-name', 'Rohan Kulkarni');
  await page.fill('#inq-buyer-phone', '9876543210');
  await page.fill('#inq-buyer-email', 'rohan@example.org');
  await page.fill('#inq-buyer-location', 'Pune, Maharashtra');
  await page.fill('#inq-quantity', '2');
  await page.fill('#inq-message', 'Could you confirm lead time and safe packaging for shipping to Pune?');
  await page.check('#inq-consent-checkbox');
  await page.waitForTimeout(150);
  await page.click('#inq-submit-btn');
  await page.waitForTimeout(200);

  const realFailState = await page.evaluate(() => ({
    modalOpen: !document.getElementById('buyer-inquiry-modal')?.classList.contains('hidden'),
    alertText: document.getElementById('inq-form-alert')?.innerText || '',
    fakeSaved: Boolean(localStorage.getItem('artisan_local_inquiries_v1')),
  }));
  assert(realFailState.modalOpen, 'Real Mode enquiry modal closed on failed static delivery');
  assert(realFailState.alertText.includes('We could not send your enquiry right now'), `Expected honest failure error, got: ${realFailState.alertText}`);
  assert(!realFailState.fakeSaved, 'Real Mode silently wrote fake localStorage inquiry despite failed delivery!');

  await page.click('#btn-close-inquiry-modal');
  await context.close();
  assert(consoleErrors.length === 0 && pageErrors.length === 0, `Real Mode errors: console=${consoleErrors.join('; ')} page=${pageErrors.join('; ')}`);
  const publishedDemo = (dsJson.products || []).filter((p) => p.status !== 'draft' && p.isApprovedByArtisan !== false);
  return { firstDemoId, demoProductsCount: publishedDemo.length };
}

async function runDemoMarketplaceAndEnquiryFlow(browser, firstDemoId, expectedDemoCount) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const { appConsoleErrors: consoleErrors, pageErrors } = await attachErrorCollectors(page);

  await signInAsDemoArtisan(page);

  // Navigate cleanly via SPA link / router to /explore
  await page.goto(`${BASE_URL}/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);

  const initialDemoExplore = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('#public-explore-grid article'));
    const sampleBadges = document.querySelectorAll('#public-explore-grid .sample-listing-badge').length;
    const verificationBadges = document.querySelectorAll('#public-explore-grid [data-verification-state]').length;
    const catHidden = document.getElementById('public-explore-category-wrap')?.classList.contains('hidden');
    const stateHidden = document.getElementById('public-explore-state-wrap')?.classList.contains('hidden');
    const verifiedHidden = document.getElementById('public-explore-verified-wrap')?.classList.contains('hidden');
    const priceHidden = document.getElementById('public-explore-price-wrap')?.classList.contains('hidden');
    const sortHidden = document.getElementById('public-explore-sort-wrap')?.classList.contains('hidden');
    return {
      cardCount: cards.length,
      sampleBadges,
      verificationBadges,
      catHidden,
      stateHidden,
      verifiedHidden,
      priceHidden,
      sortHidden,
    };
  });

  assert(initialDemoExplore.cardCount === expectedDemoCount, `Expected ${expectedDemoCount} demo cards, got ${initialDemoExplore.cardCount}`);
  assert(initialDemoExplore.sampleBadges === expectedDemoCount, 'Missing Sample listing badge on demo cards');
  assert(initialDemoExplore.verificationBadges === expectedDemoCount, 'Expected exactly 1 verification badge per card');
  assert(!initialDemoExplore.priceHidden && !initialDemoExplore.sortHidden, 'Price range and sort controls should show when demo prices vary');

  // Filter + sort + URL sync test
  await page.fill('#public-explore-min-price', '2000');
  await page.selectOption('#public-explore-sort', 'price_asc');
  await page.waitForTimeout(200);

  const filteredUrlAndPrices = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('#public-explore-grid article'));
    const prices = cards.map((c) => Number((c.textContent || '').replace(/[^0-9]/g, '').slice(-5)) || 0);
    return {
      pathname: window.location.pathname,
      search: window.location.search,
      basePathOk: window.location.pathname.startsWith('/Istart_Artisan/explore'),
      count: cards.length,
    };
  });
  assert(filteredUrlAndPrices.basePathOk, `Base path lost on explore filter: ${filteredUrlAndPrices.pathname}`);
  assert(filteredUrlAndPrices.search.includes('min=2000') && filteredUrlAndPrices.search.includes('sort=price_asc'), `Query sync failed: ${filteredUrlAndPrices.search}`);
  assert(filteredUrlAndPrices.count > 0 && filteredUrlAndPrices.count < expectedDemoCount, `Expected filtered subset, got ${filteredUrlAndPrices.count}`);

  // Page refresh preserves URL filter state
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);
  const reloadedMin = await page.inputValue('#public-explore-min-price');
  const reloadedSort = await page.inputValue('#public-explore-sort');
  assert(reloadedMin === '2000' && reloadedSort === 'price_asc', `Reload did not preserve explore state (${reloadedMin}, ${reloadedSort})`);

  // Browser Back & Forward restores explore query state via popstate
  await page.selectOption('#public-explore-sort', 'price_desc');
  await page.waitForTimeout(200);
  assert(windowUrlSearch(await page.url()).includes('sort=price_desc'), 'Sort price_desc not reflected in URL');
  await page.goBack();
  await page.waitForTimeout(250);
  assert((await page.inputValue('#public-explore-sort')) === 'price_asc', 'Browser Back did not restore previous sort state');
  await page.goForward();
  await page.waitForTimeout(250);
  assert((await page.inputValue('#public-explore-sort')) === 'price_desc', 'Browser Forward did not restore sort state');

  // Visit public artisan profile -> ensure zero raw phone/email/WhatsApp leak
  await page.goto(`${BASE_URL}/artisan/demo-artisan-meera-devi`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const artisanProfilePii = await page.evaluate(() => {
    const html = document.getElementById('public-artisan-profile-container')?.innerHTML || '';
    const text = document.getElementById('public-artisan-profile-container')?.innerText || '';
    return {
      hasTel: html.includes('tel:'),
      hasWa: /wa\.me\/\d+/.test(html),
      hasMailto: html.includes('mailto:'),
      hasPhone: /\+91\s*90000\s*00001/.test(text),
      hasEmail: /meera\.demo@/.test(text),
    };
  });
  assert(
    !artisanProfilePii.hasTel && !artisanProfilePii.hasWa && !artisanProfilePii.hasMailto && !artisanProfilePii.hasPhone && !artisanProfilePii.hasEmail,
    `Public artisan page exposed PII: ${JSON.stringify(artisanProfilePii)}`
  );

  // Return to explore & test Empty search -> Reset filters restores catalog
  await page.goto(`${BASE_URL}/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(300);

  // Empty search -> Reset filters restores catalog
  await page.fill('#public-explore-search', 'nonexistentcraftxyz999');
  await page.waitForTimeout(200);
  const emptyText = await page.evaluate(() => document.getElementById('public-explore-grid')?.innerText || '');
  assert(emptyText.includes('No handmade products match your search'), `Missing no-matching-crafts message: ${emptyText}`);
  await page.click('#public-reset-explore-btn');
  await page.waitForTimeout(200);
  const restoredCount = await page.locator('#public-explore-grid article').count();
  assert(restoredCount === expectedDemoCount, `Reset filters did not restore ${expectedDemoCount} cards (got ${restoredCount})`);

  // Open detail and submit Demo Mode enquiry -> verifies roundtrip into Demo Buyer Enquiries tab
  await page.click(`#public-explore-grid a[data-route="/product/${encodeURIComponent(firstDemoId)}"]`);
  await page.waitForFunction(() => window.location.pathname.includes('/product/'));
  await page.waitForTimeout(300);

  await page.click('#public-detail-enquiry-btn');
  await page.waitForSelector('#buyer-inquiry-modal:not(.hidden)');
  await page.fill('#inq-buyer-name', 'Ananya Sharma');
  await page.fill('#inq-buyer-phone', '+91 98765 43210');
  await page.fill('#inq-buyer-email', 'ananya@example.com');
  await page.fill('#inq-buyer-location', 'Mumbai, Maharashtra');
  await page.fill('#inq-quantity', '2');
  await page.fill('#inq-message', 'Interested in 2 handcrafted blue pottery pieces for Diwali.');
  await page.check('#inq-consent-checkbox');
  await page.waitForTimeout(150);
  await page.click('#inq-submit-btn');

  await page.waitForSelector('#buyer-inquiry-modal.hidden', { state: 'attached', timeout: 5000 });
  const demoStoredInq = await page.evaluate(() => localStorage.getItem('artisan_demo_inquiries_v1') || '');
  assert(demoStoredInq.includes('Ananya Sharma'), 'Demo Mode enquiry not persisted in artisan_demo_inquiries_v1');

  // Verify it renders inside Dashboard Buyer Enquiries without breaking dashboard
  await page.goto(`${BASE_URL}/artisan/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);
  await page.click('#artisan-sidebar .nav-tab-btn[data-tab="inquiries"]');
  await page.waitForTimeout(250);
  const inqListText = await page.evaluate(() => document.getElementById('inquiries-page-list')?.innerText || '');
  assert(inqListText.includes('Ananya Sharma'), 'Submitted Demo Mode enquiry missing in Buyer Enquiries dashboard tab');

  await context.close();
  assert(consoleErrors.length === 0 && pageErrors.length === 0, `Demo Flow errors: console=${consoleErrors.join('; ')} page=${pageErrors.join('; ')}`);
}

async function runResponsiveSweep(browser, firstDemoId) {
  const results = [];
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: vp });
    await context.route((u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com', (route) => route.abort());
    const page = await context.newPage();
    await signInAsDemoArtisan(page);

    for (const target of [`/explore`, `/product/${encodeURIComponent(firstDemoId)}`]) {
      await page.goto(`${BASE_URL}${target}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(350);
      const metrics = await page.evaluate((vw) => {
        const sw = document.documentElement.scrollWidth;
        const iw = window.innerWidth;
        const smallInteractive = Array.from(
          document.querySelectorAll('a[data-route], button:not(.hidden)')
        )
          .filter((el) => {
            if (el.closest('.hidden') || el.offsetParent === null) return false;
            const b = el.getBoundingClientRect();
            return b.width > 0 && b.height > 0 && b.height < 40 && !el.closest('p, nav, dl, h3');
          })
          .map((el) => `${el.tagName}:${el.id || el.textContent?.trim()?.slice(0, 20)}:${Math.round(el.getBoundingClientRect().height)}`);
        return { sw, iw, overflow: sw > iw + 1, smallInteractive };
      }, vp.width);
      assert(!metrics.overflow, `Horizontal overflow at ${vp.width}px on ${target}: scrollWidth=${metrics.sw} innerWidth=${metrics.iw}`);
      results.push({ width: vp.width, target, overflow: metrics.overflow });
    }
    await context.close();
  }
  return results;
}

async function runAxeAndLanguageAudits(browser, firstDemoId) {
  // Axe audit in Demo Mode (populates explore cards + product detail)
  const demoCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const demoPage = await demoCtx.newPage();
  await signInAsDemoArtisan(demoPage);

  const axeSummary = [];
  for (const route of ['/', '/explore', `/product/${encodeURIComponent(firstDemoId)}`, '/login', '/register']) {
    const targetCtx = route === '/explore' || route.startsWith('/product/') ? demoCtx : await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const p = targetCtx === demoCtx ? demoPage : await targetCtx.newPage();
    await p.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(450);
    await p.addScriptTag({ content: axeSource });
    const axe = await p.evaluate(async () => await window.axe.run(document));
    const seriousPlus = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious' || v.impact === 'moderate');
    axeSummary.push({
      route,
      totalViolations: axe.violations.length,
      seriousOrHigher: seriousPlus.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
    });
    assert(
      seriousPlus.length === 0,
      `Axe accessibility issues on ${route}: ${JSON.stringify(seriousPlus)}`
    );
    if (targetCtx !== demoCtx) await targetCtx.close();
  }

  // Switch across all 9 languages on /explore
  const langResults = [];
  await demoPage.goto(`${BASE_URL}/explore`, { waitUntil: 'domcontentloaded' });
  await demoPage.waitForTimeout(350);
  for (const lang of LANGUAGES) {
    await demoPage.evaluate((code) => {
      localStorage.setItem('artisan_lang', code);
    }, lang);
    await demoPage.reload({ waitUntil: 'domcontentloaded' });
    await demoPage.waitForTimeout(300);
    const snap = await demoPage.evaluate(() => ({
      htmlLang: document.documentElement.lang,
      heading: document.querySelector('#public-page-explore h1')?.textContent?.trim() || '',
      sortLabel: document.querySelector('label[for="public-explore-sort"]')?.textContent?.trim() || '',
    }));
    const expectedHtmlLang = lang === 'od' ? 'or' : lang;
    assert(snap.htmlLang === expectedHtmlLang, `Expected <html lang="${expectedHtmlLang}">, got "${snap.htmlLang}"`);
    if (lang !== 'en') {
      assert(
        snap.heading && snap.heading !== 'Explore Handmade Crafts',
        `Explore heading did not translate for "${lang}": "${snap.heading}"`
      );
      assert(
        snap.sortLabel && snap.sortLabel !== 'Sort by',
        `Sort label did not translate for "${lang}": "${snap.sortLabel}"`
      );
    }
    langResults.push({ lang, ...snap });
  }
  await demoPage.evaluate(() => localStorage.setItem('artisan_lang', 'en'));

  await demoCtx.close();
  return { axeSummary, langResults };
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  try {
    const { firstDemoId, demoProductsCount } = await runRealModeChecks(browser);
    await runDemoMarketplaceAndEnquiryFlow(browser, firstDemoId, demoProductsCount);
    const viewports = await runResponsiveSweep(browser, firstDemoId);
    const { axeSummary, langResults } = await runAxeAndLanguageAudits(browser, firstDemoId);

    console.log(JSON.stringify({
      ok: true,
      firstDemoId,
      demoProductsCount,
      viewportsTested: viewports.length,
      axeSummary,
      languagesTested: langResults.length,
      sampleHindiExploreHeading: langResults.find((l) => l.lang === 'hi')?.heading,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
