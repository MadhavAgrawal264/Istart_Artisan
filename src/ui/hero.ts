import { animate, stagger } from "motion";

let heroInitialized = false;
let heroAnimated = false;

/**
 * Triggers the editorial masked line-by-line hero headline + CTA entrance.
 * Uses transform & opacity only; clears will-change after finish.
 */
export function playHeroEntrance(): void {
  if (heroAnimated) return;
  heroAnimated = true;

  const header = document.getElementById("public-site-header");
  const lines = Array.from(document.querySelectorAll<HTMLElement>(".hero-line-inner"));
  const subCopy = document.getElementById("hero-subcopy");
  const ctaGroup = document.getElementById("hero-cta-group");
  const archFrame = document.getElementById("artisan-hero-arch");

  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

  if (reducedMotion) {
    lines.forEach((el) => {
      el.style.transform = "none";
      el.style.opacity = "1";
      el.style.willChange = "auto";
    });
    if (header) header.style.opacity = "1";
    if (subCopy) subCopy.style.opacity = "1";
    if (ctaGroup) ctaGroup.style.opacity = "1";
    if (archFrame) archFrame.style.opacity = "1";
    return;
  }

  if (header) {
    animate(header, { opacity: [0.6, 1], y: [-6, 0] }, { duration: 0.38, ease: [0.22, 1, 0.36, 1] });
  }

  if (archFrame) {
    animate(archFrame, { scale: [0.96, 1] }, { duration: 0.6, ease: [0.22, 1, 0.36, 1] });
  }

  if (lines.length > 0) {
    animate(
      lines,
      { y: ["100%", "0%"], opacity: [0, 1] },
      {
        duration: 0.52,
        delay: stagger(0.06, { startDelay: 0.04 }),
        ease: [0.22, 1, 0.36, 1],
      }
    ).finished.then(() => {
      lines.forEach((el) => {
        el.style.willChange = "auto";
      });
    });
  }

  if (subCopy) {
    animate(subCopy, { y: [12, 0], opacity: [0, 1] }, { duration: 0.45, delay: 0.14, ease: [0.22, 1, 0.36, 1] });
  }
  if (ctaGroup) {
    animate(ctaGroup, { y: [12, 0], opacity: [0, 1] }, { duration: 0.45, delay: 0.22, ease: [0.22, 1, 0.36, 1] });
  }
}

/**
 * Sets up desktop-only magnetic hover (<= 8px) and subtle rAF arch parallax (max 24px).
 */
export function initHeroInteractions(): void {
  if (heroInitialized || typeof window === "undefined") return;
  heroInitialized = true;

  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  if (reducedMotion) return;

  // Desktop-only subtle magnetic hover on primary CTA
  const canHover = window.matchMedia?.("(pointer: fine)")?.matches ?? false;
  const primaryBtn = document.getElementById("hero-btn-explore");
  if (canHover && primaryBtn) {
    primaryBtn.addEventListener("mousemove", (e: MouseEvent) => {
      const rect = primaryBtn.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      const tx = Math.max(-8, Math.min(8, dx * 7));
      const ty = Math.max(-6, Math.min(6, dy * 5));
      primaryBtn.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
    });
    primaryBtn.addEventListener("mouseleave", () => {
      primaryBtn.style.transform = "translate3d(0, 0, 0)";
    });
  }

  // Passive scroll-driven arch parallax capped at 24px, paused off-tab
  const heroStage = document.getElementById("artisan-hero-stage");
  const archWrapper = document.getElementById("artisan-hero-arch");
  if (!heroStage || !archWrapper) return;

  let rafPending = false;
  let lastY = window.scrollY;

  const updateParallax = () => {
    rafPending = false;
    if (document.hidden || heroStage.closest("#public-page-home")?.classList.contains("hidden")) {
      return;
    }
    const progress = Math.min(1, Math.max(0, lastY / 680));
    const translateY = Math.round(progress * 24 * 10) / 10;
    archWrapper.style.transform = `translate3d(0, ${translateY}px, 0)`;
  };

  window.addEventListener(
    "scroll",
    () => {
      lastY = window.scrollY;
      if (!rafPending && !document.hidden) {
        rafPending = true;
        window.requestAnimationFrame(updateParallax);
      }
    },
    { passive: true }
  );
}
