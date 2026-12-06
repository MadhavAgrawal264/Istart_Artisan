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

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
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
    } else if (errText === 'net::ERR_ABORTED' && /favicon|manifest/i.test(url)) {
      // Chromium cancels in-flight icon fetches when navigating quickly after domcontentloaded
    } else {
      appConsoleErrors.push(`requestfailed: ${url} (${errText})`);
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const locUrl = msg.location()?.url || '';
      const text = msg.text();
      if (locUrl.startsWith('https://fonts.googleapis.com') || locUrl.startsWith('https://fonts.gstatic.com')) return;
      if (text === 'Failed to load resource: net::ERR_NAME_NOT_RESOLVED' && fontNetworkWarnings.length > 0) return;
      appConsoleErrors.push(text);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  return { appConsoleErrors, fontNetworkWarnings, pageErrors };
}

async function signInAsDemoArtisan(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#login-form');
  await page.click('#login-submit-btn');
  await page.waitForFunction(() => window.location.pathname.includes('/artisan/dashboard'), null, { timeout: 10000 });
  await page.waitForTimeout(400);
}

async function waitForServerReady() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) return;
    } catch {
      // Wait for vite preview to bind
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Preview server did not become ready at ${BASE_URL}/`);
}

async function checkStaticDistIntegrity() {
  const staticRoutes = ['explore', 'artisans', 'about', 'contact', 'login', 'register'];
  for (const r of staticRoutes) {
    const filePath = path.resolve('dist', r, 'index.html');
    assert(fs.existsSync(filePath), `Missing static fallback route file: ${filePath}`);
    const html = fs.readFileSync(filePath, 'utf8');
    assert(!/\b(src|href)="\.\/assets\//i.test(html), `Relative ./assets/ left in dist/${r}/index.html`);
    assert(!/(<a\b[^>]*?\bhref)="\/(?!Istart_Artisan\/)/i.test(html), `Root-relative <a> href left in dist/${r}/index.html`);

    const res = await fetch(`${BASE_URL}/${r}/`);
    assert(res.status === 200, `Expected HTTP 200 for ${BASE_URL}/${r}/, got ${res.status}`);
  }
  return staticRoutes;
}

async function runRealModeAudit(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const { appConsoleErrors, pageErrors } = await attachErrorCollectors(page);

  // 1. Homepage real mode: featured artisans strip MUST be hidden when 0 real artisans exist
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(400);
  const homeAudit = await page.evaluate(() => {
    const featArtisansHidden = document.getElementById('home-featured-artisans-section')?.classList.contains('hidden');
    const footerHasMeetArtisans = Boolean(document.querySelector('footer a[data-route="/artisans"]'));
    const bodyText = document.body.innerText || '';
    return {
      featArtisansHidden,
      footerHasMeetArtisans,
      mentions21Languages: /\b21\s+(Indian\s+)?languages\b/i.test(bodyText),
      mentions9Languages: /9 Indian Languages/i.test(bodyText),
    };
  });
  assert(homeAudit.featArtisansHidden, 'Homepage Featured Artisans strip must stay hidden when no real artisans exist');
  assert(homeAudit.footerHasMeetArtisans, 'Footer missing Meet Artisans link (/artisans)');
  assert(!homeAudit.mentions21Languages && homeAudit.mentions9Languages, `Language count claim issue: ${JSON.stringify(homeAudit)}`);

  // 2. /artisans in Real Mode -> honest empty state
  await page.goto(`${BASE_URL}/artisans`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const realDirText = await page.evaluate(() => document.getElementById('public-artisans-grid')?.innerText || '');
  assert(realDirText.includes('No artisan stores have been published yet'), `Unexpected /artisans real state: ${realDirText}`);

  // 3. Unknown store & seeded store IDs -> friendly "Store not found"
  for (const storePath of ['/store/unknown-store-999', '/store/artisan-1']) {
    await page.goto(`${BASE_URL}${storePath}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);
    const storeText = await page.evaluate(() => document.getElementById('public-artisan-profile-container')?.innerText || '');
    assert(storeText.includes('Store not found'), `Expected friendly Store not found on ${storePath}, got: ${storeText}`);
  }

  // 4. Unknown URL -> friendly 404 page
  await page.goto(`${BASE_URL}/this-route-does-not-exist-404`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const notFoundState = await page.evaluate(() => ({
    visible: !document.getElementById('public-page-not-found')?.classList.contains('hidden'),
    text: document.getElementById('public-page-not-found')?.innerText || '',
  }));
  assert(notFoundState.visible && notFoundState.text.includes('Page not found'), `Unknown URL did not show 404 page: ${JSON.stringify(notFoundState)}`);

  // 5. Old /buyer/dashboard redirects to /explore
  await page.goto(`${BASE_URL}/buyer/dashboard`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.location.pathname.includes('/explore'), null, { timeout: 6000 });

  // 6. About page claim accuracy + Roadmap / Prototype box
  await page.goto(`${BASE_URL}/about`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const aboutText = await page.evaluate(() => document.getElementById('public-page-about')?.innerText || '');
  assert(aboutText.includes('Prototype Simulation') && aboutText.includes('ONDC'), `About missing Prototype/Roadmap label: ${aboutText}`);

  // 7. Modals: Privacy & Terms
  await page.click('footer button[data-info-modal="privacy"]');
  await page.waitForSelector('#info-policy-modal:not(.hidden)');
  await page.click('#btn-close-info-modal');
  await page.click('footer button[data-info-modal="terms"]');
  await page.waitForSelector('#info-policy-modal:not(.hidden)');
  await page.click('#btn-close-info-modal');

  await context.close();
  assert(appConsoleErrors.length === 0 && pageErrors.length === 0, `Real Mode errors: console=${appConsoleErrors.join('; ')} page=${pageErrors.join('; ')}`);
}

async function runDemoDirectoryStoreAndCrawlerAudit(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const { appConsoleErrors, pageErrors } = await attachErrorCollectors(page);

  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://127.0.0.1:4179' });
  await signInAsDemoArtisan(page);

  // 1. Homepage in Demo Mode -> Featured Artisans strip visible with Sample badge
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  const demoHomeStrip = await page.evaluate(() => ({
    visible: !document.getElementById('home-featured-artisans-section')?.classList.contains('hidden'),
    text: document.getElementById('home-featured-artisans-grid')?.innerText || '',
    sampleBadges: document.querySelectorAll('#home-featured-artisans-grid .sample-listing-badge').length,
  }));
  assert(demoHomeStrip.visible && demoHomeStrip.text.includes('Meera Devi') && demoHomeStrip.sampleBadges >= 1, `Demo Featured Artisans strip issue: ${JSON.stringify(demoHomeStrip)}`);

  // 2. Meet Artisans (/artisans) search + click through to /store/demo-artisan-meera-devi
  await page.goto(`${BASE_URL}/artisans`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(350);
  await page.fill('#public-artisans-search', 'Jaipur');
  await page.waitForTimeout(150);
  assert((await page.locator('#public-artisans-grid article').count()) === 1, 'Search for Jaipur should match Meera Devi');
  await page.fill('#public-artisans-search', 'zzzz_nomatch');
  await page.waitForTimeout(150);
  assert((await page.locator('#public-artisans-grid').innerText()).includes('No artisans match your search'), 'Missing empty artisan search state');
  await page.click('#public-artisans-reset-btn');
  await page.waitForTimeout(150);
  await page.click('#public-artisans-grid a[data-route="/store/demo-artisan-meera-devi"]');
  await page.waitForFunction(() => window.location.pathname.includes('/store/demo-artisan-meera-devi'));
  await page.waitForTimeout(400);

  // 3. Hard refresh /store/demo-artisan-meera-devi preserves store cleanly
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);

  const storeAudit = await page.evaluate(() => {
    const container = document.getElementById('public-artisan-profile-container');
    const html = container?.innerHTML || '';
    const text = container?.innerText || '';
    const waHref = container?.querySelector('a[href^="https://wa.me/"]')?.getAttribute('href') || '';
    return {
      text,
      cardCount: container?.querySelectorAll('article.craft-card').length || 0,
      hasSampleBadge: Boolean(container?.querySelector('.sample-listing-badge')),
      hasVerificationBadge: container?.querySelector(':scope > div:first-child')?.querySelectorAll('[data-verification-state]').length === 1,
      hasTelOrRawPhone: html.includes('tel:') || /\+91\s*90000\s*00001/.test(text) || /meera\.demo@/.test(text),
      waHref,
      waHasPhone: /wa\.me\/\d+/.test(waHref),
      waHasStoreUrl: decodeURIComponent(waHref).includes('/Istart_Artisan/store/demo-artisan-meera-devi'),
      fabricatedTrustOrRating: /4\.9\s*\/\s*5|Trust Rating|Fair Pay Share/i.test(text),
    };
  });

  assert(storeAudit.text.includes('Meera Devi') && storeAudit.cardCount === 4, `Store product count/name mismatch: ${JSON.stringify(storeAudit)}`);
  assert(storeAudit.hasSampleBadge, 'Store missing Sample badge in Demo Mode');
  assert(storeAudit.hasVerificationBadge, 'Store should have 1 verification badge in header');
  assert(!storeAudit.hasTelOrRawPhone, 'Store leaked artisan phone or email!');
  assert(!storeAudit.waHasPhone && storeAudit.waHasStoreUrl, `WhatsApp share URL invalid: ${storeAudit.waHref}`);
  assert(!storeAudit.fabricatedTrustOrRating, 'Store exposed fabricated trust score or fair-pay %!');

  // Copy Store Link button + Contact Artisan button
  await page.click('#store-copy-link-btn');
  await page.waitForTimeout(150);
  const copiedText = await page.evaluate(async () => await navigator.clipboard.readText());
  assert(copiedText.includes('/Istart_Artisan/store/demo-artisan-meera-devi'), `Clipboard copy mismatch: ${copiedText}`);

  await page.click('#store-contact-artisan-btn');
  await page.waitForSelector('#buyer-inquiry-modal:not(.hidden)');
  await page.click('#btn-close-inquiry-modal');

  // 4. Full Link & Image Crawler across every public route
  const routesToCrawl = [
    '/',
    '/explore',
    '/artisans',
    '/store/demo-artisan-meera-devi',
    '/product/demo-bp-vase-01',
    '/about',
    '/contact',
    '/login',
    '/register',
    '/unknown-404-page',
  ];

  const crawledIssues = [];
  const axeSummary = [];

  for (const route of routesToCrawl) {
    await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(350);

    // Trigger any lazy images cleanly before verifying dimensions
    await page.evaluate(async () => {
      const imgs = Array.from(document.querySelectorAll('#public-site-shell img')).filter((img) => !img.closest('.hidden'));
      for (const img of imgs) {
        img.loading = 'eager';
        img.scrollIntoView({ behavior: 'instant', block: 'center' });
        try { await img.decode(); } catch {}
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(700);

    const crawl = await page.evaluate(() => {
      const brokenLinks = Array.from(document.querySelectorAll('#public-site-shell a[href]'))
        .map((a) => a.getAttribute('href') || '')
        .filter((href) => {
          if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('https://wa.me/')) return false;
          if (/^https?:\/\//i.test(href)) return false;
          return !href.startsWith('/Istart_Artisan/');
        });

      const brokenImages = Array.from(document.querySelectorAll('#public-site-shell img'))
        .filter((img) => {
          if (img.closest('.hidden')) return false;
          return !img.complete || img.naturalWidth === 0;
        })
        .map((img) => img.getAttribute('src') || '');

      return { brokenLinks, brokenImages };
    });

    if (crawl.brokenLinks.length > 0 || crawl.brokenImages.length > 0) {
      crawledIssues.push({ route, ...crawl });
    }

    await page.addScriptTag({ content: axeSource });
    const axe = await page.evaluate(async () => await window.axe.run(document));
    const seriousPlus = axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious' || v.impact === 'moderate');
    axeSummary.push({
      route,
      total: axe.violations.length,
      seriousOrHigher: seriousPlus.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
    });
    assert(seriousPlus.length === 0, `Axe issues on ${route}: ${JSON.stringify(seriousPlus)}`);
  }

  assert(crawledIssues.length === 0, `Broken public links/images detected: ${JSON.stringify(crawledIssues)}`);

  // Back / forward verification
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.click('footer a[data-route="/artisans"]');
  await page.waitForFunction(() => window.location.pathname.includes('/artisans'));
  await page.goBack();
  await page.waitForFunction(() => window.location.pathname === '/Istart_Artisan/');
  await page.goForward();
  await page.waitForFunction(() => window.location.pathname.includes('/artisans'));

  await context.close();
  assert(appConsoleErrors.length === 0 && pageErrors.length === 0, `Demo Crawler errors: console=${appConsoleErrors.join('; ')} page=${pageErrors.join('; ')}`);
  return { routesCrawled: routesToCrawl.length, axeSummary };
}

async function runResponsiveSweep(browser) {
  const targets = ['/', '/explore', '/artisans', '/store/demo-artisan-meera-devi', '/product/demo-bp-vase-01', '/about', '/contact'];
  let checks = 0;

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: vp });
    await context.route((u) => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com', (route) => route.abort());
    const page = await context.newPage();
    await signInAsDemoArtisan(page);

    for (const target of targets) {
      await page.goto(`${BASE_URL}${target}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(250);
      const metrics = await page.evaluate(() => ({
        sw: document.documentElement.scrollWidth,
        iw: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      assert(!metrics.overflow, `Overflow at ${vp.width}px on ${target}: scrollWidth=${metrics.sw} > innerWidth=${metrics.iw}`);
      checks += 1;
    }
    await context.close();
  }
  return { viewports: VIEWPORTS.length, routesPerViewport: targets.length, totalViewportChecks: checks };
}

async function probeLiveDeploymentUrl() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('https://madhavagrawal264.github.io/Istart_Artisan/', { signal: controller.signal });
    return { reachable: true, status: res.status };
  } catch (err) {
    return { reachable: false, error: String(err) };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  await waitForServerReady();
  const staticRoutesVerified = await checkStaticDistIntegrity();
  const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
  try {
    await runRealModeAudit(browser);
    const { routesCrawled, axeSummary } = await runDemoDirectoryStoreAndCrawlerAudit(browser);
    const responsive = await runResponsiveSweep(browser);
    const liveProbe = await probeLiveDeploymentUrl();

    console.log(JSON.stringify({
      ok: true,
      staticRoutesVerified,
      routesCrawled,
      responsive,
      axeSummary,
      liveProbe,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
