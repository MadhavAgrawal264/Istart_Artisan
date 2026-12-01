import { formatNumber } from "../i18n/index.ts";

/**
 * Reusable count-up animation using requestAnimationFrame.
 * Honors decimals, suffixes, localized Indian comma formatting, and prefers-reduced-motion.
 */
export function animateCounterValue(
  el: HTMLElement,
  target: number,
  options: { decimals?: number; prefix?: string; suffix?: string; durationMs?: number; locale?: boolean } = {}
): void {
  const { decimals = 0, prefix = "", suffix = "", durationMs = 1100, locale = true } = options;

  const formatNum = (val: number) => {
    const fixed = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
    if (!locale) return `${prefix}${fixed}${suffix}`;
    const numVal = Number(fixed);
    return `${prefix}${formatNumber(numVal, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })}${suffix}`;
  };

  const reducedMotion =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false);

  if (reducedMotion || durationMs <= 0) {
    el.textContent = formatNum(target);
    return;
  }

  const startTime = performance.now();
  const tick = (now: number) => {
    if (document.hidden) {
      el.textContent = formatNum(target);
      return;
    }
    const raw = Math.min(1, (now - startTime) / durationMs);
    const eased = 1 - Math.pow(1 - raw, 3);
    el.textContent = formatNum(target * eased);
    if (raw < 1) {
      window.requestAnimationFrame(tick);
    } else {
      el.textContent = formatNum(target);
    }
  };
  window.requestAnimationFrame(tick);
}

/**
 * Observes cited deck stats under the hero and counts them up once when visible.
 */
export function initHeroStatCounters(): void {
  if (typeof window === "undefined") return;
  const nodes = Array.from(document.querySelectorAll<HTMLElement>(".heritage-stat-counter[data-target]"));
  if (nodes.length === 0) return;

  const triggerNode = (el: HTMLElement) => {
    if (el.dataset.counted === "1") return;
    el.dataset.counted = "1";
    const target = Number(el.dataset.target || "0");
    const decimals = Number(el.dataset.decimals || "0");
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    animateCounterValue(el, target, { decimals, prefix, suffix, durationMs: 1150, locale: true });
  };

  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  if (reducedMotion || !("IntersectionObserver" in window)) {
    nodes.forEach(triggerNode);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          triggerNode(entry.target as HTMLElement);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.35 }
  );

  nodes.forEach((n) => io.observe(n));
}
