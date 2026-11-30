/**
 * ARTISAN SCROLLYTELLING CHOREOGRAPHY ENGINE
 * File: src/services/scrollytelling.ts
 *
 * Drives the sticky Rajasthan craft story scrubbing (#artisan-scrolly-section)
 * and top terracotta reading progress indicator using requestAnimationFrame.
 */

import { assetUrl } from "../router.ts";

export class ArtisanScrollChoreographer {
  private rafId: number | null = null;
  private initialized = false;
  private reducedMotion = false;
  private scrollPending = false;

  public init(): void {
    if (this.initialized || typeof window === "undefined") return;
    this.initialized = true;
    this.reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    this.updateScrollTimeline();

    window.addEventListener(
      "scroll",
      () => {
        if (document.hidden || this.scrollPending) return;
        this.scrollPending = true;
        this.rafId = window.requestAnimationFrame(() => {
          this.scrollPending = false;
          this.updateScrollTimeline();
        });
      },
      { passive: true }
    );

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.scrollPending = false;
      }
    });
  }

  private updateScrollTimeline(): void {
    const homePage = document.getElementById("public-page-home");
    if (!homePage || homePage.classList.contains("hidden")) return;

    const scrollY = window.scrollY;
    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const globalProgress = Math.min(1, Math.max(0, scrollY / maxScroll));

    const progressBar = document.getElementById("artisan-scroll-progress");
    if (progressBar) {
      progressBar.style.transform = `scaleX(${globalProgress})`;
    }

    // Scrollytelling Sticky Craft Cycle Chapter Scrubbing
    const scrollySection = document.getElementById("artisan-scrolly-section");
    if (!scrollySection) return;

    const rect = scrollySection.getBoundingClientRect();
    const totalDist = Math.max(
      1,
      scrollySection.offsetHeight - window.innerHeight
    );
    const localProgress = Math.min(1, Math.max(0, -rect.top / totalDist));

    const stageOrb = document.getElementById("scrolly-stage-orb");
    const stageRing = document.getElementById("scrolly-stage-ring");
    const stageImg = document.getElementById(
      "scrolly-stage-img"
    ) as HTMLImageElement | null;
    const stageBadge = document.getElementById("scrolly-stage-badge");
    const stageCaption = document.getElementById("scrolly-stage-caption");

    const chapters = [
      {
        badge: "01 • Earth & Raw Material",
        caption:
          "Quartz stone, handspun yarn, seasoned wood, and natural dyes gathered with respect for nature.",
        bg: "#E9EFE0",
        img: assetUrl("./assets/craft_pottery.webp"),
      },
      {
        badge: "02 • Master Hands",
        caption:
          "Days of patient craftsmanship shaped by techniques passed through generations across India.",
        bg: "#F4F5EE",
        img: assetUrl("./assets/craft_madhubani.webp"),
      },
      {
        badge: "03 • Fair Living Wage",
        caption:
          "Every material cost and skilled hour is calculated deterministically in paise—zero hidden cuts.",
        bg: "#CEDBB3",
        img: assetUrl("./assets/craft_channapatna.webp"),
      },
      {
        badge: "04 • Direct Market",
        caption:
          "Artisans connect directly with conscious patrons and SHG collective buyers everywhere.",
        bg: "#E9EFE0",
        img: assetUrl("./assets/craft_textiles.webp"),
      },
    ];

    const chapterIndex = Math.min(
      chapters.length - 1,
      Math.floor(localProgress * chapters.length)
    );
    const activeChapter = chapters[chapterIndex];

    if (!this.reducedMotion) {
      if (stageRing) {
        stageRing.style.transform = `rotate(${Math.round(localProgress * 220)}deg)`;
      }
      if (stageOrb) {
        stageOrb.style.backgroundColor = activeChapter.bg;
        stageOrb.style.transform = `scale(${0.97 + Math.sin(localProgress * Math.PI * 2) * 0.03})`;
      }
    } else if (stageOrb) {
      stageOrb.style.backgroundColor = activeChapter.bg;
    }

    if (stageImg && stageImg.dataset.chapterIdx !== String(chapterIndex)) {
      stageImg.dataset.chapterIdx = String(chapterIndex);
      if (!this.reducedMotion) {
        stageImg.style.opacity = "0.25";
        stageImg.src = activeChapter.img;
        window.requestAnimationFrame(() => {
          stageImg.style.opacity = "1";
        });
      } else {
        stageImg.src = activeChapter.img;
      }
    }

    if (stageBadge) stageBadge.textContent = activeChapter.badge;
    if (stageCaption) stageCaption.textContent = activeChapter.caption;

    document
      .querySelectorAll<HTMLElement>(".scrolly-step-card")
      .forEach((card, idx) => {
        card.classList.toggle("is-active-chapter", idx === chapterIndex);
      });
  }
}

export const scrollChoreographer = new ArtisanScrollChoreographer();
