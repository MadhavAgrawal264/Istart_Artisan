/**
 * ARTISAN PUBLIC WEBSITE: RESPONSIVE SINGLE-SYSTEM NAVIGATION
 * File: src/public/nav.ts
 *
 * Manages the single public header bar (desktop md+ links and < md accessible drawer):
 * - At least 44x44px touch targets on mobile triggers and links
 * - Focus moves into menu on open and returns cleanly to hamburger button on close
 * - Focus trapping inside open mobile drawer + Escape / backdrop / outside-tap / link-click dismiss
 * - Background scroll lock while mobile menu is open
 */

import { initStickyNavbar, syncPublicNavUnderline } from "../ui/nav.ts";

let publicNavBound = false;

export { syncPublicNavUnderline };

function getMobileMenuElements() {
  return {
    header: document.getElementById("public-site-header"),
    btn: document.getElementById("public-mobile-menu-btn") as HTMLButtonElement | null,
    menu: document.getElementById("public-mobile-menu"),
    backdrop: document.getElementById("public-mobile-backdrop"),
  };
}

function getDrawerFocusableElements(menu: HTMLElement): HTMLElement[] {
  return Array.from(
    menu.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => {
    if (el.closest(".hidden")) return false;
    const style = window.getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && el.getClientRects().length > 0;
  });
}

export function isMobileMenuOpen(): boolean {
  const { menu } = getMobileMenuElements();
  return Boolean(menu && !menu.classList.contains("hidden"));
}

export function openMobileMenu(): void {
  const { btn, menu, backdrop } = getMobileMenuElements();
  if (!menu || !btn) return;
  menu.classList.remove("hidden");
  backdrop?.classList.remove("hidden");
  btn.setAttribute("aria-expanded", "true");
  document.body.classList.add("public-nav-lock");

  window.requestAnimationFrame(() => {
    const firstLink = menu.querySelector<HTMLElement>("a[href], button:not([disabled]), select:not([disabled])");
    firstLink?.focus();
  });
}

export function closeMobileMenu(restoreFocus = true): void {
  const { btn, menu, backdrop } = getMobileMenuElements();
  if (!menu) return;
  const wasOpen = !menu.classList.contains("hidden");
  menu.classList.add("hidden");
  backdrop?.classList.add("hidden");
  btn?.setAttribute("aria-expanded", "false");
  document.body.classList.remove("public-nav-lock");

  if (wasOpen && restoreFocus && btn && btn.offsetParent !== null) {
    btn.focus();
  }
}

export function initPublicNavigation(): void {
  initStickyNavbar();

  if (publicNavBound || typeof document === "undefined") return;
  publicNavBound = true;

  const { header, btn, menu, backdrop } = getMobileMenuElements();

  btn?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isMobileMenuOpen()) {
      closeMobileMenu(true);
    } else {
      openMobileMenu();
    }
  });

  document.getElementById("public-mobile-close-btn")?.addEventListener("click", () => {
    closeMobileMenu(true);
  });

  backdrop?.addEventListener("click", () => {
    closeMobileMenu(true);
  });

  // Close drawer cleanly on any navigation link or action button click inside the drawer
  menu?.addEventListener("click", (e) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (target.closest("a[data-route], #public-mobile-btn-logout")) {
      closeMobileMenu(false);
    }
  });

  // Close on outside tap / click (including areas outside header/drawer)
  document.addEventListener("pointerdown", (e) => {
    if (!isMobileMenuOpen()) return;
    const target = e.target as Node | null;
    if (target && header && !header.contains(target)) {
      closeMobileMenu(true);
    }
  });

  // Keyboard accessibility: Escape to close & focus trap while open
  document.addEventListener("keydown", (e) => {
    if (!isMobileMenuOpen() || !menu) return;

    if (e.key === "Escape") {
      e.preventDefault();
      closeMobileMenu(true);
      return;
    }

    if (e.key === "Tab") {
      const focusable = getDrawerFocusableElements(menu);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !focusable.includes(active)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!active || active === last || !focusable.includes(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });

  // Auto-close mobile drawer if viewport resizes into desktop (md >= 768px)
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    const mq = window.matchMedia("(min-width: 768px)");
    const handleViewportChange = () => {
      if (mq.matches && isMobileMenuOpen()) {
        closeMobileMenu(false);
      }
      syncPublicNavUnderline();
    };
    mq.addEventListener?.("change", handleViewportChange);
  }
}
