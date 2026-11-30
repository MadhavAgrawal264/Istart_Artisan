/**
 * Single IntersectionObserver scroll-reveal controller (once-only).
 * Supports single blocks (`[data-reveal]`) and 70ms staggered child grids (`[data-reveal-stagger]`).
 */
export function initScrollReveals(): void {
  if (typeof window === "undefined") return;

  const revealEls = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  const staggerGroups = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal-stagger]"));
  const reducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-revealed"));
    staggerGroups.forEach((group) => {
      Array.from(group.children).forEach((child) => child.classList.add("is-revealed"));
    });
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const target = entry.target as HTMLElement;

        if (target.hasAttribute("data-reveal-stagger")) {
          const children = Array.from(target.children) as HTMLElement[];
          children.forEach((child, idx) => {
            child.style.transitionDelay = `${idx * 70}ms`;
            child.classList.add("is-revealed");
          });
        } else {
          target.classList.add("is-revealed");
        }
        observer.unobserve(target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -36px 0px" }
  );

  revealEls.forEach((el) => {
    if (!el.classList.contains("is-revealed")) {
      observer.observe(el);
    }
  });

  staggerGroups.forEach((group) => {
    Array.from(group.children).forEach((child) => {
      if (!child.hasAttribute("data-reveal")) {
        child.setAttribute("data-reveal", "");
      }
    });
    observer.observe(group);
  });
}
