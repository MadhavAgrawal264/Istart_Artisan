import { animate } from "motion";

const SESSION_KEY = "artisan_preloader_done_v2";
const MIN_DISPLAY_MS = 850;
const MAX_DISPLAY_MS = 1800;

export interface PreloaderOptions {
  onRevealComplete?: () => void;
}

/**
 * Brand-story SVG potter's-wheel & mandala loader driven by actual page readiness:
 * document.fonts.ready + hero image decode() + DOMContentLoaded,
 * bounded to [900ms, 2500ms], shown once per browser session on any initial route.
 */
export function runHeritagePreloader(options: PreloaderOptions = {}): void {
  const preloader = document.getElementById("artisan-preloader");
  if (!preloader) {
    options.onRevealComplete?.();
    return;
  }

  const reducedMotion =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);

  let alreadyShown = false;
  try {
    alreadyShown = sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    alreadyShown = false;
  }

  if (reducedMotion || alreadyShown) {
    preloader.remove();
    options.onRevealComplete?.();
    return;
  }

  const startedAt = performance.now();
  const vasePath = document.getElementById("preloader-vase-path") as unknown as SVGPathElement | null;
  const mandalaRing = document.getElementById("preloader-mandala-ring") as unknown as SVGCircleElement | null;
  const wordmark = document.getElementById("preloader-wordmark");
  const tagline = document.getElementById("preloader-tagline");

  if (vasePath) {
    const len = typeof vasePath.getTotalLength === "function" ? vasePath.getTotalLength() : 320;
    vasePath.style.strokeDasharray = String(len);
    vasePath.style.strokeDashoffset = String(len);
    animate(
      vasePath,
      { strokeDashoffset: [len, 0] } as any,
      { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
    );
  }

  if (mandalaRing) {
    const rLen = typeof mandalaRing.getTotalLength === "function" ? mandalaRing.getTotalLength() : 280;
    mandalaRing.style.strokeDasharray = `${rLen}`;
    mandalaRing.style.strokeDashoffset = `${rLen}`;
    animate(
      mandalaRing,
      { strokeDashoffset: [rLen, 0] } as any,
      { duration: 1.05, ease: "easeOut" }
    );
  }

  if (wordmark) {
    animate(wordmark, { opacity: [0, 1], y: [8, 0] }, { duration: 0.55, delay: 0.15 });
  }

  // Softly cycle "कला · Craft · विरासत" once without long timers
  if (tagline) {
    const phases = ["कला · Craft · विरासत", "Heritage Crafted"];
    let idx = 0;
    const cycleTimer = window.setInterval(() => {
      idx = (idx + 1) % phases.length;
      animate(tagline, { opacity: [1, 0] }, { duration: 0.2 }).finished.then(() => {
        if (!tagline.isConnected) return;
        tagline.textContent = phases[idx];
        animate(tagline, { opacity: [0, 1] }, { duration: 0.28 });
      });
    }, 650);
    preloader.addEventListener(
      "artisan:cleanup",
      () => window.clearInterval(cycleTimer),
      { once: true }
    );
  }

  const domReady =
    document.readyState === "interactive" || document.readyState === "complete"
      ? Promise.resolve()
      : new Promise<void>((res) => document.addEventListener("DOMContentLoaded", () => res(), { once: true }));

  const fontsReady = Promise.race([
    document.fonts?.ready?.catch(() => undefined) ?? Promise.resolve(),
    new Promise<void>((res) => window.setTimeout(res, 250)),
  ]);

  const heroImg = document.getElementById("hero-craft-img") as HTMLImageElement | null;
  const heroDecoded =
    heroImg && typeof heroImg.decode === "function"
      ? heroImg.decode().catch(() => undefined)
      : Promise.resolve();

  const minFloor = new Promise<void>((res) => window.setTimeout(res, MIN_DISPLAY_MS));
  const maxCeiling = new Promise<void>((res) => window.setTimeout(res, MAX_DISPLAY_MS));

  let exited = false;
  const performArchExit = () => {
    if (exited) return;
    exited = true;

    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Ignore storage failures in private browsing
    }

    preloader.dispatchEvent(new CustomEvent("artisan:cleanup"));

    // Jharokha arch reveal: expand circular/arch clip-path cleanly to reveal page
    const exitAnim = animate(
      preloader,
      {
        opacity: [1, 0],
        clipPath: [
          "ellipse(100% 100% at 50% 50%)",
          "ellipse(140% 0% at 50% -15%)",
        ],
      } as any,
      { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
    );

    options.onRevealComplete?.();
    exitAnim.finished.then(() => {
      preloader.remove();
    }).catch(() => {
      preloader.remove();
    });
  };

  Promise.race([
    Promise.all([domReady, fontsReady, heroDecoded, minFloor]),
    maxCeiling,
  ]).then(performArchExit);
}
