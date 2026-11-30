let navInitialized = false;

/**
 * Slides the terracotta active underline beneath the active desktop navigation link.
 */
export function syncPublicNavUnderline(): void {
  const nav = document.getElementById("public-desktop-nav");
  const underline = document.getElementById("public-nav-underline");
  if (!nav || !underline) return;

  const activeLink = nav.querySelector<HTMLElement>(".public-nav-link.is-active");
  if (!activeLink) {
    underline.style.opacity = "0";
    return;
  }

  const navRect = nav.getBoundingClientRect();
  const linkRect = activeLink.getBoundingClientRect();
  const offsetLeft = Math.round(linkRect.left - navRect.left);
  underline.style.width = `${Math.round(linkRect.width)}px`;
  underline.style.transform = `translate3d(${offsetLeft}px, 0, 0)`;
  underline.style.opacity = "1";
}

/**
 * Sticky scroll-aware header behavior:
 * - transparent at top -> blurred warm cream once scrolled past 24px
 * - hides when scrolling down past 96px, reveals immediately on scroll up
 */
export function initStickyNavbar(): void {
  if (navInitialized || typeof window === "undefined") return;
  navInitialized = true;

  const header = document.getElementById("public-site-header");
  if (!header) return;

  let lastScrollY = window.scrollY;
  let rafScheduled = false;

  const applyHeaderState = () => {
    rafScheduled = false;
    const y = window.scrollY;
    header.classList.toggle("is-scrolled", y > 24);

    if (y > 96 && y > lastScrollY + 4) {
      header.classList.add("is-nav-hidden");
    } else if (y < lastScrollY - 2 || y <= 48) {
      header.classList.remove("is-nav-hidden");
    }
    lastScrollY = y;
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
  applyHeaderState();
  syncPublicNavUnderline();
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
