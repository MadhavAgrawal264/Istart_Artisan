import { TRANSLATIONS, SUPPORTED_LANGUAGES } from "../translations.js";
import { ttsService } from "../voice/tts-service.js";
import { getVoiceProfileForLang } from "../voice/voice-config.js";

export type LangCode = "hi" | "en" | "bn" | "mr" | "ta" | "te" | "gu" | "kn" | "od";

export interface LangMetaEntry {
  code: LangCode;
  nativeName: string;
  englishName: string;
  speechLang: string;
  locale: string;
  htmlLang: string;
  fontClass: string;
}

export const LANG_STORAGE_KEY = "artisan_lang";

export const LANG_META: Record<LangCode, LangMetaEntry> = {
  en: {
    code: "en",
    nativeName: "English",
    englishName: "English",
    speechLang: "en-IN",
    locale: "en-IN",
    htmlLang: "en",
    fontClass: "lang-en",
  },
  hi: {
    code: "hi",
    nativeName: "हिन्दी",
    englishName: "Hindi",
    speechLang: "hi-IN",
    locale: "hi-IN",
    htmlLang: "hi",
    fontClass: "lang-hi font-indic font-deva",
  },
  bn: {
    code: "bn",
    nativeName: "বাংলা",
    englishName: "Bengali",
    speechLang: "bn-IN",
    locale: "bn-IN",
    htmlLang: "bn",
    fontClass: "lang-bn font-indic font-beng",
  },
  mr: {
    code: "mr",
    nativeName: "मराठी",
    englishName: "Marathi",
    speechLang: "mr-IN",
    locale: "mr-IN",
    htmlLang: "mr",
    fontClass: "lang-mr font-indic font-deva",
  },
  ta: {
    code: "ta",
    nativeName: "தமிழ்",
    englishName: "Tamil",
    speechLang: "ta-IN",
    locale: "ta-IN",
    htmlLang: "ta",
    fontClass: "lang-ta font-indic font-taml",
  },
  te: {
    code: "te",
    nativeName: "తెలుగు",
    englishName: "Telugu",
    speechLang: "te-IN",
    locale: "te-IN",
    htmlLang: "te",
    fontClass: "lang-te font-indic font-telu",
  },
  gu: {
    code: "gu",
    nativeName: "ગુજરાતી",
    englishName: "Gujarati",
    speechLang: "gu-IN",
    locale: "gu-IN",
    htmlLang: "gu",
    fontClass: "lang-gu font-indic font-gujr",
  },
  kn: {
    code: "kn",
    nativeName: "ಕನ್ನಡ",
    englishName: "Kannada",
    speechLang: "kn-IN",
    locale: "kn-IN",
    htmlLang: "kn",
    fontClass: "lang-kn font-indic font-knda",
  },
  od: {
    code: "od",
    nativeName: "ଓଡ଼ିଆ",
    englishName: "Odia",
    speechLang: "or-IN",
    locale: "or-IN",
    htmlLang: "or",
    fontClass: "lang-od font-indic font-orya",
  },
};

export { SUPPORTED_LANGUAGES };

const SUPPORTED_CODES = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));
const ALL_LANG_CLASSES = [
  "font-indic",
  "font-deva",
  "font-beng",
  "font-taml",
  "font-telu",
  "font-gujr",
  "font-knda",
  "font-orya",
  ...Object.keys(LANG_META).map((c) => `lang-${c}`),
];

export function normalizeLangCode(raw: unknown): LangCode | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  const primary = cleaned.split(/[-_]/)[0];
  if (primary === "or" || primary === "ori" || primary === "od") return "od";
  if (SUPPORTED_CODES.has(primary)) return primary as LangCode;
  return null;
}

function detectInitialLanguage(): LangCode {
  try {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem(LANG_STORAGE_KEY) : null;
    const validSaved = normalizeLangCode(saved);
    if (validSaved) return validSaved;
  } catch {
    // Ignore storage read restrictions
  }

  try {
    if (typeof navigator !== "undefined") {
      const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : [];
      for (const candidate of candidates) {
        const matched = normalizeLangCode(candidate);
        if (matched) return matched;
      }
    }
  } catch {
    // Ignore navigator restrictions
  }

  return "en";
}

let activeLanguage: LangCode = detectInitialLanguage();

function syncDocumentLangMetadata(code: LangCode): void {
  if (typeof document === "undefined") return;
  const meta = LANG_META[code];
  const root = document.documentElement;
  root.lang = meta.htmlLang;
  root.dataset.lang = code;
  root.classList.remove(...ALL_LANG_CLASSES);
  meta.fontClass
    .split(/\s+/)
    .filter(Boolean)
    .forEach((cls) => root.classList.add(cls));
}

export function getLanguage(): LangCode {
  // Re-sync in case storage changed in tests or another tab
  try {
    const stored = typeof localStorage !== "undefined" ? normalizeLangCode(localStorage.getItem(LANG_STORAGE_KEY)) : null;
    if (stored && stored !== activeLanguage) {
      activeLanguage = stored;
    }
  } catch {
    // Ignore storage issues
  }
  return activeLanguage;
}

export function getLangMeta(code: LangCode = getLanguage()): LangMetaEntry {
  return LANG_META[code] || LANG_META.en;
}

export function setLanguage(code: string, options: { silent?: boolean } = {}): LangCode {
  const valid = normalizeLangCode(code);
  const next: LangCode = valid || "en";
  activeLanguage = next;

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    }
  } catch {
    // Ignore private browsing quota errors
  }

  syncDocumentLangMetadata(next);
  syncAllLanguageControls(next);
  applyTranslations(typeof document !== "undefined" ? document : undefined);

  if (!options.silent && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("languagechange", {
        detail: { language: next, meta: LANG_META[next] },
      })
    );
  }

  return next;
}

export function initI18n(): LangCode {
  activeLanguage = detectInitialLanguage();
  syncDocumentLangMetadata(activeLanguage);
  return activeLanguage;
}

export function syncAllLanguageControls(code: LangCode = getLanguage()): void {
  if (typeof document === "undefined") return;
  const meta = LANG_META[code];
  const selectIds = [
    "lang-select",
    "public-lang-select",
    "public-mobile-lang-select",
    "settings-lang-select",
    "review-translate-lang",
  ];

  selectIds.forEach((id) => {
    const el = document.getElementById(id) as HTMLSelectElement | null;
    if (el && id !== "review-translate-lang" && el.value !== code) {
      el.value = code;
    }
  });

  const currentLabel = document.getElementById("public-lang-current");
  if (currentLabel) {
    currentLabel.textContent = meta.nativeName;
  }

  const listbox = document.getElementById("public-lang-listbox");
  if (listbox) {
    listbox.querySelectorAll<HTMLElement>('[role="option"]').forEach((opt) => {
      const selected = opt.getAttribute("data-lang-option") === code;
      opt.setAttribute("aria-selected", selected ? "true" : "false");
      opt.classList.toggle("bg-[#E9EFE0]", selected);
      opt.classList.toggle("font-semibold", selected);
    });
  }
}

export function t(key: string, vars?: Record<string, string | number>): string {
  const lang = getLanguage();
  const dict = (TRANSLATIONS as Record<string, Record<string, string>>)[lang] || TRANSLATIONS.en;
  const enDict = TRANSLATIONS.en as Record<string, string>;

  let resolvedKey = key;
  if (vars && vars.count !== undefined && vars.count !== null) {
    const numericCount = Number(vars.count);
    const pluralSuffix = numericCount === 1 ? "_one" : "_other";
    const pluralCandidate = `${key}${pluralSuffix}`;
    if (dict[pluralCandidate] || enDict[pluralCandidate]) {
      resolvedKey = pluralCandidate;
    }
  }

  let template = dict[resolvedKey] || enDict[resolvedKey] || dict[key] || enDict[key] || key;

  if (vars) {
    for (const [varName, rawValue] of Object.entries(vars)) {
      const strValue = String(rawValue ?? "");
      template = template.replace(new RegExp(`\\{${varName}\\}`, "g"), strValue);
    }
  }

  return template;
}

export function applyTranslations(root?: ParentNode | Document | null): void {
  const scope = root ?? (typeof document !== "undefined" ? document : null);
  if (!scope || typeof scope.querySelectorAll !== "function") return;

  const parseVars = (el: Element): Record<string, string | number> | undefined => {
    const raw = el.getAttribute("data-i18n-vars");
    if (!raw) return undefined;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : undefined;
    } catch {
      return undefined;
    }
  };

  scope.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (!key) return;
    el.textContent = t(key, parseVars(el));
  });

  scope.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.getAttribute("data-i18n-html");
    if (!key) return;
    // Trusted dictionary HTML strings only (never user data)
    el.innerHTML = t(key, parseVars(el));
  });

  scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (!key) return;
    el.setAttribute("placeholder", t(key, parseVars(el)));
  });

  scope.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    const key = el.getAttribute("data-i18n-aria-label");
    if (!key) return;
    el.setAttribute("aria-label", t(key, parseVars(el)));
  });

  scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    if (!key) return;
    el.setAttribute("title", t(key, parseVars(el)));
  });

  scope.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    const key = el.getAttribute("data-i18n-alt");
    if (!key) return;
    el.setAttribute("alt", t(key, parseVars(el)));
  });
}

export function formatCurrency(
  amount: number,
  options: Intl.NumberFormatOptions = {},
  lang: LangCode = getLanguage()
): string {
  const num = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const meta = getLangMeta(lang);
  try {
    return new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
      ...options,
    }).format(num);
  } catch {
    return `₹${Math.round(num)}`;
  }
}

export function formatNumber(
  value: number,
  options: Intl.NumberFormatOptions = {},
  lang: LangCode = getLanguage()
): string {
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  const meta = getLangMeta(lang);
  try {
    return new Intl.NumberFormat(meta.locale, options).format(num);
  } catch {
    return String(num);
  }
}

export function formatDate(
  dateInput: string | number | Date,
  options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" },
  lang: LangCode = getLanguage()
): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput || "");
  const meta = getLangMeta(lang);
  try {
    return new Intl.DateTimeFormat(meta.locale, options).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function getSpeechLang(lang: LangCode = getLanguage()): string {
  return getLangMeta(lang).speechLang;
}

export function getLocalizedProductField(
  item: Record<string, any> | null | undefined,
  englishField: string,
  regionalField: string,
  lang: LangCode = getLanguage()
): string {
  if (!item) return "";
  const regionalMap = item[regionalField];
  if (regionalMap && typeof regionalMap === "object" && typeof regionalMap[lang] === "string" && regionalMap[lang].trim()) {
    return regionalMap[lang];
  }
  return String(item[englishField] || "");
}

/**
 * Speaks text using the active language's BCP-47 speechLang via Web Speech Synthesis.
 * If the browser has no voice for the selected language, invokes onFallbackNotice cleanly
 * instead of failing silently.
 */
const INDIAN_FEMALE_VOICE_RE =
  /(neerja|kavya|ananya|heera|veena|isha|priya|aditi|lekha|kalpana|swara|kajal|nisha|shreya|divya|google.*hindi|google.*हिन्दी|india.*female|female.*india)/i;
const INDIAN_MALE_VOICE_RE = /(rishi|prabhat|ravi|hemant|madhur|arjun|aarav|\bmale\b)/i;
const FOREIGN_ACCENT_RE =
  /(en-us|en-gb|en-au|en-ca|en-nz|en-ie|en-za|united states|great britain|british|american|david|zira|mark|george|hazel|samantha|daniel|susan|kate|serena)/i;

/**
 * Prioritizes natural Indian English female voices (en-IN) and never falls back to US/UK voices.
 */
export function selectPreferredIndianVoice(
  voices: SpeechSynthesisVoice[] = [],
  targetLang = "en-IN"
): SpeechSynthesisVoice | null {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const targetLower = String(targetLang || "en-IN").toLowerCase();
  const prefix = targetLower.split("-")[0];

  let bestVoice: SpeechSynthesisVoice | null = null;
  let bestScore = -1;

  for (const voice of voices) {
    if (!voice || !voice.lang) continue;
    const vLang = String(voice.lang).toLowerCase();
    const vName = String(voice.name || "").toLowerCase();
    const combined = `${vLang} ${vName}`;

    // Never select American, British, or other non-Indian English accents for Indian voice playback
    if (FOREIGN_ACCENT_RE.test(combined)) {
      continue;
    }

    const isExact = vLang === targetLower;
    const isIndianLocale = vLang.endsWith("-in") || /\bindia(?:n)?\b/i.test(vName);
    const isSameLangPrefix = vLang.startsWith(`${prefix}-`) || vLang === prefix;
    const isHighQualityHindiFallback =
      targetLower === "en-in" &&
      vLang === "hi-in" &&
      /(google|natural|neural|swara|lekha)/i.test(vName);

    let score = -1;
    if (isExact) {
      score = 220;
    } else if (prefix === "en") {
      if (isIndianLocale && vLang.startsWith("en")) {
        score = 180;
      } else if (isHighQualityHindiFallback) {
        score = 80;
      } else {
        continue;
      }
    } else if (isSameLangPrefix && (isIndianLocale || vLang === prefix)) {
      score = 160;
    } else {
      continue;
    }

    if (/(natural|neural|online)/i.test(vName)) {
      score += 80;
    } else if (/google|apple/i.test(vName)) {
      score += 35;
    } else if (/microsoft/i.test(vName)) {
      score += 20;
    }

    if (INDIAN_FEMALE_VOICE_RE.test(vName)) {
      score += 75;
    } else if (INDIAN_MALE_VOICE_RE.test(vName)) {
      score -= 60;
    } else if (isExact || isIndianLocale) {
      // Slightly favor unspecified gender on en-IN over known male voices
      score += 10;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestScore > 0 ? bestVoice : null;
}

export function speakInCurrentLanguage(
  text: string,
  options: {
    lang?: LangCode;
    rate?: number;
    pitch?: number;
    onNoVoice?: (notice: string) => void;
    onUnsupported?: (notice: string) => void;
  } = {}
): boolean {
  const lang = options.lang || getLanguage();
  const targetSpeechLang = getSpeechLang(lang);

  if (typeof window === "undefined" || !text.trim()) {
    options.onUnsupported?.(t("ttsNotSupportedToast"));
    return false;
  }

  // Route English & Hindi read-back through the centralized Chirp 3 HD TTS service
  if (lang === "en" || lang === "hi") {
    const profile = getVoiceProfileForLang(targetSpeechLang);
    void ttsService.speak(text, {
      lang: profile.languageCode,
      interrupt: true,
      onError: () => options.onNoVoice?.(t("ttsNotSupportedToast")),
    });
    return true;
  }

  if (!("speechSynthesis" in window)) {
    options.onUnsupported?.(t("ttsNotSupportedToast"));
    return false;
  }

  const synth = window.speechSynthesis;
  const voices = typeof synth.getVoices === "function" ? synth.getVoices() : [];
  const matchedVoice = selectPreferredIndianVoice(voices, targetSpeechLang);

  // If browser has populated voices list and none support the chosen Indian language, show clear fallback notice
  if (voices.length > 0 && !matchedVoice) {
    options.onNoVoice?.(t("ttsNotSupportedToast"));
    return false;
  }

  try {
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetSpeechLang;
    utterance.rate = options.rate ?? 0.91;
    utterance.pitch = options.pitch ?? 1.04;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    synth.speak(utterance);
    return true;
  } catch {
    options.onUnsupported?.(t("ttsNotSupportedToast"));
    return false;
  }
}

let switcherBound = false;

/**
 * Populates and binds all language selectors (public globe listbox + mobile select + dashboard + settings).
 */
export function mountLanguageSwitchers(onLanguageChanged?: (next: LangCode, meta: LangMetaEntry) => void): void {
  if (typeof document === "undefined") return;
  const active = getLanguage();
  const optionsHtml = SUPPORTED_LANGUAGES.map(
    (l) => `<option value="${l.code}" ${l.code === active ? "selected" : ""}>${l.name} (${l.label})</option>`
  ).join("");

  const selectIds = ["lang-select", "public-lang-select", "public-mobile-lang-select", "settings-lang-select"];
  selectIds.forEach((id) => {
    const sel = document.getElementById(id) as HTMLSelectElement | null;
    if (!sel) return;
    sel.innerHTML = optionsHtml;
    sel.value = active;
    if (!sel.dataset.i18nBound) {
      sel.dataset.i18nBound = "1";
      sel.addEventListener("change", (e) => {
        const val = (e.target as HTMLSelectElement).value;
        const next = setLanguage(val);
        onLanguageChanged?.(next, getLangMeta(next));
      });
    }
  });

  const listbox = document.getElementById("public-lang-listbox");
  const trigger = document.getElementById("public-lang-trigger");
  if (listbox && trigger) {
    listbox.innerHTML = SUPPORTED_LANGUAGES.map(
      (l) => `
        <li role="option" tabindex="-1" data-lang-option="${l.code}" aria-selected="${l.code === active ? "true" : "false"}"
          class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer text-[#1F2A1F] hover:bg-[#E9EFE0]/70 transition-colors ${
            l.code === active ? "bg-[#E9EFE0] font-semibold" : ""
          }">
          <span>${l.name}</span>
          <span class="text-[11px] text-[#5D6858]">${l.label}</span>
        </li>`
    ).join("");

    const closeListbox = (restoreFocus = false) => {
      listbox.classList.add("hidden");
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus();
    };

    const openListbox = () => {
      listbox.classList.remove("hidden");
      trigger.setAttribute("aria-expanded", "true");
      const activeOpt =
        listbox.querySelector<HTMLElement>('[aria-selected="true"]') ||
        listbox.querySelector<HTMLElement>('[role="option"]');
      activeOpt?.focus();
    };

    const chooseCode = (code: string) => {
      const next = setLanguage(code);
      closeListbox(true);
      onLanguageChanged?.(next, getLangMeta(next));
    };

    if (!switcherBound) {
      switcherBound = true;
      trigger.addEventListener("click", (e) => {
        e.stopPropagation();
        if (listbox.classList.contains("hidden")) openListbox();
        else closeListbox(false);
      });

      trigger.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openListbox();
        }
      });

      listbox.addEventListener("click", (e) => {
        const opt = (e.target as HTMLElement).closest<HTMLElement>("[data-lang-option]");
        const code = opt?.getAttribute("data-lang-option");
        if (code) chooseCode(code);
      });

      listbox.addEventListener("keydown", (e) => {
        const items = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]'));
        if (items.length === 0) return;
        const idx = items.indexOf(document.activeElement as HTMLElement);
        if (e.key === "Escape") {
          e.preventDefault();
          closeListbox(true);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(idx + 1) % items.length]?.focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length]?.focus();
        } else if (e.key === "Home") {
          e.preventDefault();
          items[0]?.focus();
        } else if (e.key === "End") {
          e.preventDefault();
          items[items.length - 1]?.focus();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          const code = (document.activeElement as HTMLElement)?.getAttribute("data-lang-option");
          if (code) chooseCode(code);
        } else if (e.key === "Tab") {
          closeListbox(false);
        }
      });

      document.addEventListener("click", (e) => {
        const wrap = document.getElementById("public-lang-switcher");
        if (wrap && !wrap.contains(e.target as Node) && !listbox.classList.contains("hidden")) {
          closeListbox(false);
        }
      });
    }
  }

  syncAllLanguageControls(active);
}
