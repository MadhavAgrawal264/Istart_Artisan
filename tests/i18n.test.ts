import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { TRANSLATIONS, SUPPORTED_LANGUAGES } from "../src/translations.js";
import {
  LANG_META,
  LANG_STORAGE_KEY,
  getLanguage,
  setLanguage,
  initI18n,
  t,
  applyTranslations,
  formatCurrency,
  formatNumber,
  getSpeechLang,
  getLocalizedProductField,
} from "../src/i18n/index.ts";

function installDomMocks() {
  const storage = new Map<string, string>();
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const dispatched: Array<{ type: string; detail?: any }> = [];

  const mockClassList = {
    add: (...items: string[]) => items.forEach((c) => classes.add(c)),
    remove: (...items: string[]) => items.forEach((c) => classes.delete(c)),
    toggle: (c: string, force?: boolean) => {
      if (force === undefined) {
        if (classes.has(c)) classes.delete(c);
        else classes.add(c);
      } else if (force) {
        classes.add(c);
      } else {
        classes.delete(c);
      }
    },
    contains: (c: string) => classes.has(c),
  };

  const elements: Array<{
    attrs: Map<string, string>;
    textContent: string;
    value?: string;
  }> = [];

  const makeEl = (initAttrs: Record<string, string>, text = "") => {
    const map = new Map<string, string>(Object.entries(initAttrs));
    const el = {
      attrs: map,
      textContent: text,
      value: "",
      getAttribute: (k: string) => map.get(k) ?? null,
      setAttribute: (k: string, v: string) => map.set(k, String(v)),
    };
    elements.push(el);
    return el;
  };

  const listeners = new Map<string, Array<(ev: any) => void>>();

  (globalThis as any).localStorage = {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, String(v)),
    removeItem: (k: string) => storage.delete(k),
    clear: () => storage.clear(),
  };

  (globalThis as any).document = {
    title: "",
    documentElement: {
      lang: "en",
      dataset: {} as Record<string, string>,
      classList: mockClassList,
      setAttribute: (k: string, v: string) => attrs.set(k, String(v)),
      getAttribute: (k: string) => attrs.get(k) ?? null,
    },
    getElementById: () => null,
    querySelectorAll: (selector: string) => {
      const m = selector.match(/^\[([^\]]+)\]$/);
      if (!m) return [];
      const attrName = m[1];
      return elements.filter((e) => e.attrs.has(attrName));
    },
  };

  (globalThis as any).CustomEvent = class MockCustomEvent {
    type: string;
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };

  (globalThis as any).window = {
    location: { search: "" },
    dispatchEvent: (ev: any) => {
      dispatched.push({ type: ev.type, detail: ev.detail });
      const handlers = listeners.get(ev.type) || [];
      handlers.forEach((h) => h(ev));
      return true;
    },
    addEventListener: (type: string, fn: (ev: any) => void) => {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
  };

  return { storage, attrs, classes, dispatched, makeEl };
}

describe("ARTISAN i18n runtime & dictionary completeness", () => {
  let origWindow: any;
  let origDocument: any;
  let origLocalStorage: any;
  let origCustomEvent: any;

  beforeEach(() => {
    origWindow = (globalThis as any).window;
    origDocument = (globalThis as any).document;
    origLocalStorage = (globalThis as any).localStorage;
    origCustomEvent = (globalThis as any).CustomEvent;
  });

  afterEach(() => {
    (globalThis as any).window = origWindow;
    (globalThis as any).document = origDocument;
    (globalThis as any).localStorage = origLocalStorage;
    (globalThis as any).CustomEvent = origCustomEvent;
  });

  it("ships identical complete key sets across all 9 supported languages", () => {
    const codes = SUPPORTED_LANGUAGES.map((l) => l.code);
    expect(codes).toEqual(["hi", "en", "bn", "mr", "ta", "te", "gu", "kn", "od"]);
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(enKeys.length).toBeGreaterThanOrEqual(800);

    for (const code of codes) {
      const langKeys = Object.keys(TRANSLATIONS[code]).sort();
      expect(langKeys).toEqual(enKeys);
      for (const k of enKeys) {
        expect(String(TRANSLATIONS[code][k]).trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("falls back lang -> en -> key and interpolates {name} variables + plurals", () => {
    installDomMocks();
    setLanguage("hi", { silent: true });

    expect(t("welcomeBackToast", { name: "Meera" })).toContain("Meera");
    expect(t("welcomeBackToast", { name: "Meera" })).not.toContain("{name}");

    expect(t("countProducts", { count: 1 })).toContain("1");
    expect(t("countProducts", { count: 5 })).toContain("5");
    expect(t("non_existent_sample_key_xyz")).toBe("non_existent_sample_key_xyz");

    setLanguage("en", { silent: true });
    expect(t("countProducts", { count: 1 })).toBe("1 Product");
    expect(t("countProducts", { count: 5 })).toBe("5 Products");
  });

  it("persists choice in localStorage, updates <html lang> + .font-indic, and survives reload", () => {
    const mocks = installDomMocks();

    const chosen = setLanguage("ta");
    expect(chosen).toBe("ta");
    expect(mocks.storage.get(LANG_STORAGE_KEY)).toBe("ta");
    expect((globalThis as any).document.documentElement.lang).toBe("ta");
    expect((globalThis as any).document.documentElement.dataset.lang).toBe("ta");
    expect(mocks.classes.has("font-indic")).toBe(true);
    for (const cls of LANG_META.ta.fontClass.split(/\s+/).filter(Boolean)) {
      expect(mocks.classes.has(cls)).toBe(true);
    }
    const lcEvent = mocks.dispatched.find((e) => e.type === "languagechange");
    expect(lcEvent).toBeTruthy();
    expect(JSON.stringify(lcEvent?.detail || {})).toContain("ta");

    // Simulate reload: re-init reads persisted "ta"
    const restored = initI18n();
    expect(restored).toBe("ta");
    expect(getLanguage()).toBe("ta");
    expect(getSpeechLang("od")).toBe("or-IN");
    expect(LANG_META.od.htmlLang).toBe("or");
  });

  it("auto-updates [data-i18n*], currency/number formatting, and regional product fields", () => {
    const mocks = installDomMocks();
    const btnEl = mocks.makeEl({ "data-i18n": "heroBtnExplore", "data-i18n-aria-label": "heroBtnExplore" }, "Old");
    const inputEl = mocks.makeEl({ "data-i18n-placeholder": "exploreSearchPlaceholder" });

    let rerenders = 0;
    (globalThis as any).window.addEventListener("languagechange", () => {
      applyTranslations();
      rerenders += 1;
    });

    setLanguage("bn");
    expect(rerenders).toBe(1);
    expect(btnEl.textContent).toBe(TRANSLATIONS.bn.heroBtnExplore);
    expect(btnEl.getAttribute("aria-label")).toBe(TRANSLATIONS.bn.heroBtnExplore);
    expect(inputEl.getAttribute("placeholder")).toBe(TRANSLATIONS.bn.exploreSearchPlaceholder);

    const formatted = formatCurrency(1450, {}, "en");
    expect(formatted).toContain("1,450");
    expect(formatNumber(42, {}, "en")).toBe("42");

    const sampleItem = {
      title: "Jaipur Vase",
      titleRegional: {
        hi: "जयपुर फूलदान",
        ta: "ஜெய்ப்பூர் பூச்சாடி",
      },
    };
    expect(getLocalizedProductField(sampleItem, "title", "titleRegional", "ta")).toBe("ஜெய்ப்பூர் பூச்சாடி");
    expect(getLocalizedProductField(sampleItem, "title", "titleRegional", "en")).toBe("Jaipur Vase");
  });
});
