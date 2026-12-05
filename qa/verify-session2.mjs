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

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function runViewportSweep(browser) {
  const results = [];

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: vp });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const layout = await page.evaluate((vw) => {
      const sw = document.documentElement.scrollWidth;
      const iw = window.innerWidth;
      const mobileBtn = document.getElementById('public-mobile-menu-btn');
      const desktopNav = document.getElementById('public-desktop-nav');
      const h1 = document.getElementById('artisan-hero-title');
      const arch = document.getElementById('artisan-hero-arch');
      const searchInput = document.getElementById('public-home-search-input');
      const searchBtn = document.getElementById('public-home-search-btn');
      const exploreCta = document.getElementById('hero-btn-explore');
      const joinCta = document.querySelector('#hero-cta-group a[data-route="/register?type=artisan"]');
      const catCards = Array.from(document.querySelectorAll('#public-page-home a[data-route^="/explore?craft="]'));
      const featuredText = document.getElementById('home-featured-products')?.innerText || '';
      const footerLinks = Array.from(document.querySelectorAll('footer a, footer button[data-info-modal]'));

      const box = (el) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom };
      };

      const isMobile = vw < 768;
      const mobileBtnBox = box(mobileBtn);
      const desktopLinksBoxes = Array.from(document.querySelectorAll('#public-desktop-nav a, #public-auth-guest a'))
        .map((el) => ({ text: el.textContent?.trim(), ...box(el) }));

      const footerOverflow = footerLinks.some((el) => {
        const b = el.getBoundingClientRect();
        return b.right > vw + 1;
      });

      const minFontPx = Array.from(document.querySelectorAll('#public-page-home p, #public-page-home a, #public-page-home button, footer a, footer button'))
        .filter((el) => el.offsetParent !== null && (el.textContent || '').trim().length > 0)
        .reduce((min, el) => {
          const fsPx = parseFloat(window.getComputedStyle(el).fontSize || '16');
          return Math.min(min, fsPx);
        }, 999);

      const h1Box = box(h1);
      const archBox = box(arch);
      const heroNoOverlap = h1Box && archBox ? h1Box.y >= archBox.bottom - 1 : false;

      const touchTargetsOk = !isMobile || (
        (mobileBtnBox?.w ?? 0) >= 44 &&
        (mobileBtnBox?.h ?? 0) >= 44 &&
        (box(searchInput)?.h ?? 0) >= 44 &&
        (box(searchBtn)?.h ?? 0) >= 44 &&
        (box(exploreCta)?.h ?? 0) >= 44 &&
        (box(joinCta)?.h ?? 0) >= 44
      );

      const desktopFitOk = isMobile || desktopLinksBoxes.every((b) => b.w > 0 && b.right <= vw + 1 && b.h <= 56);

      return {
        viewport: vw,
        overflowPx: Math.max(0, sw - iw),
        hamburgerVisible: mobileBtn?.offsetParent !== null,
        desktopNavVisible: desktopNav?.offsetParent !== null,
        heroNoOverlap,
        h1FontPx: h1 ? parseFloat(window.getComputedStyle(h1).fontSize) : 0,
        categoryCount: catCards.length,
        featuredShowsEmptyHonestState: featuredText.includes('No handmade products have been published yet') && !featuredText.includes('0 Products'),
        footerHasMeetArtisans: (document.querySelector('footer')?.innerText || '').includes('Meet Artisans'),
        footerOverflow,
        minFontPx,
        touchTargetsOk,
        desktopFitOk,
      };
    }, vp.width);

    assert(layout.overflowPx === 0, `${vp.width}px horizontal overflow: ${layout.overflowPx}px`);
    assert(vp.width < 768 ? layout.hamburgerVisible && !layout.desktopNavVisible : !layout.hamburgerVisible && layout.desktopNavVisible,
      `${vp.width}px responsive nav visibility mismatch: ${JSON.stringify(layout)}`);
    assert(layout.heroNoOverlap, `${vp.width}px hero H1 overlaps arch`);
    assert(layout.categoryCount === 6, `${vp.width}px expected 6 category cards, got ${layout.categoryCount}`);
    assert(layout.featuredShowsEmptyHonestState, `${vp.width}px featured empty state mismatch`);
    assert(!layout.footerHasMeetArtisans && !layout.footerOverflow, `${vp.width}px footer check failed`);
    assert(layout.touchTargetsOk, `${vp.width}px touch targets < 44px`);
    assert(layout.desktopFitOk, `${vp.width}px desktop nav item wrapped or clipped`);
    assert(layout.minFontPx >= 11, `${vp.width}px unreadable tiny text ${layout.minFontPx}px`);
    assert(consoleErrors.length === 0 && pageErrors.length === 0, `${vp.width}px console/page errors: ${JSON.stringify({ consoleErrors, pageErrors })}`);

    results.push(layout);
    await context.close();
  }

  return results;
}

async function runFunctionalAndA11yFlows(browser) {
  const summary = {};

  // 1. Mobile drawer interactions (375px): open, focus trap, Escape, outside tap, link click, i18n
  {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    // Open hamburger -> checks aria-expanded, body scroll lock, focus moves into drawer
    await page.click('#public-mobile-menu-btn');
    await page.waitForTimeout(100);
    const expandedOpen = await page.getAttribute('#public-mobile-menu-btn', 'aria-expanded');
    const bodyLocked = await page.evaluate(() => document.body.classList.contains('public-nav-lock'));
    const focusedInside = await page.evaluate(() => Boolean(document.activeElement?.closest('#public-mobile-menu')));
    assert(expandedOpen === 'true' && bodyLocked && focusedInside, 'Mobile drawer open/focus/lock failed');

    // Focus trap test: Shift+Tab from first item wraps inside drawer, Escape closes & restores focus
    await page.keyboard.press('Shift+Tab');
    const stillInMenu = await page.evaluate(() => Boolean(document.activeElement?.closest('#public-mobile-menu')));
    assert(stillInMenu, 'Focus escaped mobile drawer');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    const expandedAfterEsc = await page.getAttribute('#public-mobile-menu-btn', 'aria-expanded');
    const focusRestored = await page.evaluate(() => document.activeElement?.id === 'public-mobile-menu-btn');
    const bodyUnlocked = await page.evaluate(() => !document.body.classList.contains('public-nav-lock'));
    assert(expandedAfterEsc === 'false' && focusRestored && bodyUnlocked, 'Escape did not restore focus/unlock scroll');

    // Reopen and close via real outside tap on backdrop below drawer
    await page.click('#public-mobile-menu-btn');
    await page.waitForTimeout(120);
    assert(await page.locator('#public-mobile-backdrop').isVisible(), 'Mobile backdrop not visible');
    await page.mouse.click(187, 760);
    await page.waitForTimeout(120);
    assert((await page.getAttribute('#public-mobile-menu-btn', 'aria-expanded')) === 'false', 'Outside backdrop tap did not close mobile menu');

    // Reopen, test all 9 languages via select, then click link to /about -> closes drawer cleanly
    await page.click('#public-mobile-menu-btn');
    for (const lang of LANGUAGES) {
      await page.selectOption('#public-mobile-lang-select', lang);
      await page.waitForTimeout(40);
      const docLang = await page.getAttribute('html', 'lang');
      assert(docLang === (lang === 'od' ? 'or' : lang), `Language switch failed for ${lang}, got ${docLang}`);
    }
    await page.selectOption('#public-mobile-lang-select', 'en');
    await page.click('#public-mobile-menu a[data-route="/about"]');
    await page.waitForFunction(() => !document.getElementById('public-page-about')?.classList.contains('hidden'));
    assert((await page.getAttribute('#public-mobile-menu-btn', 'aria-expanded')) === 'false', 'Drawer stayed open after link click');
    assert(consoleErrors.length === 0, `Mobile console errors: ${JSON.stringify(consoleErrors)}`);
    await context.close();
    summary.mobileDrawerAnd9Langs = 'PASS';
  }

  // 2. Desktop Hero Search, Buyer Removal, Legacy Buyer Redirect, Artisan Reg & Demo Sample Listings
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(350);

    // No Buyer Login / Buyer Signup exposed in public navbar
    const navText = await page.textContent('#public-site-header');
    assert(!navText?.includes('Buyer') && navText?.includes('Artisan Login') && navText?.includes('Join as Artisan'), `Navbar buyer check failed: ${navText}`);

    // Hero search -> /explore?q=Pottery
    await page.fill('#public-home-search-input', 'Pottery');
    await page.click('#public-home-search-btn');
    await page.waitForFunction(() => !document.getElementById('public-page-explore')?.classList.contains('hidden'));
    assert(page.url().includes('/Istart_Artisan/explore?q=Pottery'), `Hero search URL mismatch: ${page.url()}`);
    assert((await page.locator('#public-explore-grid .craft-card').count()) >= 1, 'Hero search rendered 0 items');

    // Legacy /buyer/dashboard redirects to /explore with friendly notice
    await page.goto(`${BASE_URL}/buyer/dashboard`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => !document.getElementById('public-page-explore')?.classList.contains('hidden'));
    const bannerVisible = await page.locator('#explore-buyer-notice').isVisible();
    const bannerText = await page.textContent('#explore-buyer-notice');
    assert(bannerVisible && bannerText?.includes('Buyers no longer need an account'), 'Buyer route redirect notice missing');

    // Existing buyer user logs in -> redirects to /explore with notice, no error, no blank page
    await page.evaluate(async () => {
      const salt = '00112233445566778899aabbccddeeff';
      const bytes = new TextEncoder().encode(`${salt}:BuyerPass@2026`);
      const digestBuf = await crypto.subtle.digest('SHA-256', bytes);
      const digest = Array.from(new Uint8Array(digestBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('artisan_local_accounts_v1', JSON.stringify([{
        id: 'legacy-buyer-1',
        fullName: 'Old Buyer',
        email: 'oldbuyer@example.com',
        mobileNumber: '+91 98765 00000',
        accountType: 'buyer',
        salt,
        passwordDigest: digest,
        createdAt: new Date().toISOString(),
      }]));
    });
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await page.click('#login-clear-demo-btn');
    await page.fill('#login-email', 'oldbuyer@example.com');
    await page.fill('#login-password', 'BuyerPass@2026');
    await page.click('#login-submit-btn');
    await page.waitForFunction(() => !document.getElementById('public-page-explore')?.classList.contains('hidden'), { timeout: 6000 });
    assert(await page.locator('#explore-buyer-notice').isVisible(), 'Legacy buyer login did not show redirect notice');

    // Register page exposes only Artisan role and no Buyer option; /register?type=artisan works
    await page.goto(`${BASE_URL}/register?type=artisan`, { waitUntil: 'networkidle' });
    const regOptions = await page.locator('#reg-account-type option').allInnerTexts();
    assert(regOptions.length === 1 && !regOptions.join('').toLowerCase().includes('buyer'), `Unexpected register options: ${JSON.stringify(regOptions)}`);
    assert((await page.inputValue('#reg-account-type')) === 'artisan', 'Register did not preselect artisan');
    await page.fill('#reg-full-name', 'Sita Potter');
    await page.fill('#reg-email', 'sita.artisan.test@example.com');
    await page.fill('#reg-mobile', '+91 98765 43210');
    await page.fill('#reg-password', 'CraftPass@2026');
    await page.click('#register-submit-btn');
    await page.waitForFunction(() => !document.getElementById('artisan-dashboard-shell')?.classList.contains('hidden'), { timeout: 6000 });
    await page.click('#dashboard-btn-logout');
    await page.waitForFunction(() => !document.getElementById('public-page-home')?.classList.contains('hidden'));

    // Demo login works & Demo Mode Homepage shows Sample listing badge
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    const prefillEmail = await page.inputValue('#login-email');
    assert(prefillEmail === 'meera.demo@artisan.example', `Demo prefill mismatch: ${prefillEmail}`);
    await page.click('#login-submit-btn');
    await page.waitForFunction(() => !document.getElementById('artisan-dashboard-shell')?.classList.contains('hidden'), { timeout: 6000 });
    // Visit homepage while in Demo Mode -> must show "Sample listing" badges on featured products
    await page.click('#artisan-sidebar a[data-route="/"]');
    await page.waitForFunction(() => !document.getElementById('public-page-home')?.classList.contains('hidden'));
    await page.waitForTimeout(300);
    const demoFeaturedText = await page.textContent('#home-featured-products');
    assert(demoFeaturedText?.includes('Sample listing') && !demoFeaturedText?.includes('90000 00001'), 'Demo mode homepage featured cards check failed');

    assert(consoleErrors.length === 0, `Desktop console errors: ${JSON.stringify(consoleErrors)}`);
    await context.close();
    summary.desktopFlowsAndAuth = 'PASS';
  }

  // 3. axe-core Accessibility Scan on Home (1280px & 375px), Explore, Login, Register
  {
    const axeReports = [];
    for (const width of [1280, 375]) {
      const context = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await context.newPage();
      for (const route of ['/', '/explore', '/login', '/register']) {
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(350);
        await page.addScriptTag({ content: axeSource });
        const axe = await page.evaluate(async () => {
          return await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        });
        const seriousOrCritical = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
        axeReports.push({
          width,
          route,
          totalViolations: axe.violations.length,
          seriousOrCritical: seriousOrCritical.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, help: v.help })),
        });
      }
      await context.close();
    }
    summary.axe = axeReports;
  }

  return summary;
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });
  try {
    const viewports = await runViewportSweep(browser);
    const flows = await runFunctionalAndA11yFlows(browser);
    console.log(JSON.stringify({ viewports, flows }, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
