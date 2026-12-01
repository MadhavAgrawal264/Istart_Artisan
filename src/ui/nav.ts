let navInitialized = false;

/**
 * Slides the --sage-100 pill indicator seamlessly behind the active desktop link.
 */
export function syncPublicNavUnderline(): void {
  const nav = document.getElementById("public-desktop-nav");
  const pill = document.getElementById("public-nav-pill");
  if (!nav || !pill) return;

  const activeLink = nav.querySelector<HTMLElement>(".public-nav-link.is-active");
  if (!activeLink) {
    pill.style.opacity = "0";
    return;
  }

  const navRect = nav.getBoundingClientRect();
  const linkRect = activeLink.getBoundingClientRect();
  const offsetLeft = Math.round(linkRect.left - navRect.left);
  pill.style.width = `${Math.round(linkRect.width)}px`;
  pill.style.height = `${Math.round(linkRect.height)}px`;
  pill.style.transform = `translate3d(${offsetLeft}px, 0, 0)`;
  pill.style.opacity = "1";
}

/**
 * Sticky scroll-aware header:
 * - translucent blur + compact height once scrolled past 16px
 */
export function initStickyNavbar(): void {
  if (navInitialized || typeof window === "undefined") return;
  navInitialized = true;

  const header = document.getElementById("public-site-header");
  if (!header) return;

  let rafScheduled = false;

  const applyHeaderState = () => {
    rafScheduled = false;
    header.classList.toggle("is-scrolled", window.scrollY > 16);
    syncPublicNavUnderline();
  };

  window.addEventListener(
    "scroll",
    () => {
      if (!rafScheduled && !document.hidden) {
        rafScheduled = true;
        window.requestAnimationFrame(applyHeaderState);
      }
    },
    { passive: true }
  );

  window.addEventListener("resize", () => syncPublicNavUnderline(), { passive: true });
  window.addEventListener("languagechange", () => {
    window.requestAnimationFrame(() => syncPublicNavUnderline());
  });
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => syncPublicNavUnderline()).catch(() => undefined);
  }
  applyHeaderState();
}

/**
 * Wraps route DOM swaps in View Transitions API (220ms fade/slide in CSS) with fallback.
 */
export async function runRouteTransition(applyFn: () => Promise<void> | void): Promise<void> {
  const reducedMotion =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);
  const startVT = (document as any).startViewTransition;

  if (!reducedMotion && typeof startVT === "function") {
    try {
      const vt = startVT.call(document, () => applyFn());
      await vt.finished;
      return;
    } catch {
      // Fallback safely below if interrupted
    }
  }
  await applyFn();
}
