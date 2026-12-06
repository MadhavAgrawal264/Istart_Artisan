import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { setLanguage } from "../src/i18n/index.ts";
import { parseCurrentLocation, buildFullPath } from "../src/router.ts";
import { isRealPublishedArtisan } from "../src/public/store.ts";

describe("Session 4 Artisan Store, Directory, and Routing", () => {
  const originalWindow = (globalThis as any).window;

  beforeEach(() => {
    setLanguage("en");
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = originalWindow;
    }
  });

  it("excludes seeded/demo artisans from real published artisan lists", () => {
    expect(isRealPublishedArtisan({ id: "artisan-1", fullName: "Sita Devi", isPublic: true })).toBe(false);
    expect(isRealPublishedArtisan({ id: "demo-artisan-meera-devi", fullName: "Meera Devi", isPublic: true })).toBe(false);
    expect(isRealPublishedArtisan({ id: "real-uuid-123", fullName: "Lakshmi Devi", isPublic: false })).toBe(false);
    expect(isRealPublishedArtisan({ id: "real-uuid-123", fullName: "Lakshmi Devi", isPublic: true })).toBe(true);
  });

  it("parses /store/:id, /artisans, and unknown 404 routes accurately", () => {
    const setMockUrl = (appPath: string) => {
      (globalThis as any).window = {
        location: {
          pathname: buildFullPath(appPath),
          search: "",
        },
      };
    };

    setMockUrl("/store/demo-artisan-meera-devi");
    expect(parseCurrentLocation()).toMatchObject({
      name: "artisan-store",
      params: { id: "demo-artisan-meera-devi" },
    });

    setMockUrl("/artisans");
    expect(parseCurrentLocation().name).toBe("artisans-directory");

    setMockUrl("/unknown/nested/route-xyz");
    expect(parseCurrentLocation().name).toBe("not-found");
  });
});
