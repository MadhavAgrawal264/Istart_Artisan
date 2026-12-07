/**
 * ARTISAN Rule-Based Voice Assistant (Optional Enhancement)
 * - No external AI, no API keys, no transcript or audio logging/storage.
 * - Never collects passwords by voice.
 * - Supports English (en-IN), Hindi (hi-IN), and Hinglish via commands.json.
 */

import commandsConfig from "./commands.json";
import { selectPreferredIndianVoice } from "../i18n/index.ts";
import { VOICE_IDENTITY, getVoiceProfileForLang } from "./voice-config.js";
import { ttsService } from "./tts-service.js";
import "./assistant.css";

const VA_VISITED_KEY = "artisan_va_visited";
const VA_LANG_KEY = "artisan_va_lang";
const VA_SESSION_GREETED_KEY = "artisan_va_session_greeted";
export const AUTO_WELCOME_GREETING = VOICE_IDENTITY.welcomeGreeting;

const DEVANAGARI_DIGITS = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

const COPY = {
  "en-IN": {
    fabAria: "Open Voice Assistant",
    title: "Voice Helper",
    closeAria: "Close voice assistant",
    welcomePrompt:
      "Namaste! Choose Hindi or English to start voice navigation and optional form help. Keyboard typing always works too.",
    greetSpoken:
      "Namaste! I am your Artisan voice helper. Say Explore, Sign In, Register, Dashboard, Add Product, or Help.",
    greetText:
      "Welcome! Tap Speak and say: Sign In, Register, Marketplace, Dashboard, Add Product, or Help.",
    micStart: "Tap to Speak",
    micStop: "Stop Listening",
    listening: "Listening...",
    heardLabel: "You said",
    heardEmpty: "Tap to Speak and say a command.",
    unsupported:
      "Voice recognition is not supported in this browser. You can still use the buttons below or type with your keyboard.",
    micDenied:
      "Microphone permission was denied. Please allow microphone access in your browser or continue typing with your keyboard.",
    noSpeech:
      "No speech was detected. Please tap the mic and speak clearly.",
    noMicDevice:
      "No microphone was found on this device. You can type directly on the page.",
    noIndianVoice:
      "Voice audio unavailable in this browser; guidance continues in text.",
    micNetworkError:
      "Speech recognition could not reach browser speech service. Please check your connection or use the quick buttons below.",
    unclearSpeech:
      "I could not hear that clearly. Try again or say Help.",
    unrecognizedCommand:
      "Sorry, I did not recognize that command. Say Help to hear what I can do.",
    helpReply:
      "You can say: Marketplace, Sign In, Register, Dashboard, Add Product, Fill Form, or Cancel. You can always type normally.",
    cancelledReply: "Voice flow cancelled. Everything you typed remains intact.",
    navMarketplace: "Opening the craft marketplace.",
    navLogin: "Opening Artisan Sign In. Tap 'Fill This Form' if you want voice guidance.",
    navRegister: "Opening Artisan Registration. Tap 'Fill This Form' if you want voice guidance.",
    navDashboard: "Opening your Artisan Studio dashboard.",
    navDashboardAuthNeeded: "Opening Sign In first. Please sign in to access your dashboard.",
    navAddProduct: "Opening Add Product. Tap 'Fill This Form' to enter craft details step by step.",
    navAddProductAuthNeeded: "Please sign in first before adding a product.",
    fillFormBtn: "Fill This Form by Voice",
    noActiveForm: "Open Sign In, Register, or Add Product to use voice form filling.",
    askField: (label) => `Please say your ${label}. Or say Skip or Cancel.`,
    askPassword:
      "For your security, passwords are never spoken. Please type your password on the keyboard, then tap Continue.",
    passwordMaskedSummary: "Password: entered securely via keyboard",
    passwordMissing:
      "No password is entered yet. Please type your password in the input box, then tap Continue.",
    noDigitsHeard: "I did not hear any numbers. Please say the digits one by one.",
    noCategoryMatch:
      "Please say a craft category like Pottery, Textiles, Woodwork, Bamboo, Metalcraft, or Folk Art.",
    confirmField: (displayVal) => `I heard ${displayVal}. Is this correct?`,
    confirmFieldSpoken: (spokenVal) => `I heard ${spokenVal}. Is this correct?`,
    confirmSubmitTitle: "Please confirm before submitting:",
    confirmSubmitPrompt: "Say Yes to submit, or No or Cancel to edit.",
    submittedReply: "Submitted! Please review the page message.",
    abortedSubmit: "Submission cancelled. Your entries remain in the form for editing.",
    continueBtn: "Continue",
    btnYes: "Yes",
    btnNo: "No",
    btnRepeat: "Repeat",
    btnSkip: "Skip",
    btnCancel: "Cancel",
    btnYesSubmit: "Yes, Submit",
    stepProgress: (curr, total) => `Field ${curr} of ${total}`,
    quickCommands: [
      { intent: "marketplace", label: "Marketplace" },
      { intent: "sign_in", label: "Sign In" },
      { intent: "register", label: "Register" },
      { intent: "dashboard", label: "Dashboard" },
      { intent: "add_product", label: "Add Product" },
      { intent: "help", label: "Help" },
    ],
  },
  "hi-IN": {
    fabAria: "वॉइस सहायक खोलें",
    title: "आवाज़ सहायक",
    closeAria: "वॉइस सहायक बंद करें",
    welcomePrompt:
      "नमस्ते! आवाज़ से नेविगेशन और फॉर्म भरने की मदद के लिए हिन्दी या English चुनें। आप हमेशा कीबोर्ड से भी लिख सकते हैं।",
    greetSpoken:
      "नमस्ते! मैं आपका कारीगर आवाज़ सहायक हूँ। आप बाज़ार, लॉगिन, रजिस्टर, डैशबोर्ड, उत्पाद जोड़ें या मदद बोल सकते हैं।",
    greetText:
      "स्वागत है! बोलने के लिए माइक दबाएं और कहें: बाज़ार, लॉगिन, रजिस्टर, डैशबोर्ड, नया उत्पाद या मदद।",
    micStart: "बोलने के लिए दबाएं",
    micStop: "सुनना बंद करें",
    listening: "सुन रहा हूँ...",
    heardLabel: "आपने कहा",
    heardEmpty: "कमांड बोलने के लिए माइक बटन दबाएं।",
    unsupported:
      "इस ब्राउज़र में वॉइस पहचान उपलब्ध नहीं है। आप नीचे दिए गए बटन या कीबोर्ड का उपयोग कर सकते हैं।",
    micDenied:
      "माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में अनुमति दें या कीबोर्ड से टाइप करें।",
    noSpeech:
      "कोई आवाज़ नहीं सुनाई दी। कृपया माइक दबाकर स्पष्ट बोलें।",
    noMicDevice:
      "डिवाइस पर माइक्रोफ़ोन नहीं मिला। आप कीबोर्ड से टाइप कर सकते हैं।",
    noIndianVoice:
      "इस ब्राउज़र में भारतीय आवाज़ उपलब्ध नहीं है; सहायता टेक्स्ट में जारी है।",
    micNetworkError:
      "बोलने की पहचान नेटवर्क से जुड़ नहीं सकी। कृपया इंटरनेट जांचें या नीचे दिए बटन इस्तेमाल करें।",
    unclearSpeech:
      "आवाज़ साफ सुनाई नहीं दी। कृपया फिर कोशिश करें या मदद कहें।",
    unrecognizedCommand:
      "माफ़ कीजिए, यह कमांड समझ नहीं आया। विकल्प सुनने के लिए मदद बोलें।",
    helpReply:
      "आप बोल सकते हैं: बाज़ार, लॉगिन, रजिस्टर, डैशबोर्ड, नया उत्पाद, फॉर्म भरें, या रद्द करें।",
    cancelledReply: "वॉइस प्रक्रिया रद्द कर दी गई है। फॉर्म में लिखा गया डेटा सुरक्षित है।",
    navMarketplace: "शिल्प बाज़ार खोल रहा हूँ।",
    navLogin: "लॉगिन पेज खोल रहा हूँ। वॉइस से भरने के लिए 'फॉर्म भरें' दबाएं।",
    navRegister: "नया खाता रजिस्ट्रेशन खोल रहा हूँ। वॉइस से भरने के लिए 'फॉर्म भरें' दबाएं।",
    navDashboard: "आपका कारीगर डैशबोर्ड खोल रहा हूँ।",
    navDashboardAuthNeeded: "डैशबोर्ड देखने के लिए पहले लॉगिन करना होगा। लॉगिन पेज खोल रहा हूँ।",
    navAddProduct: "नया उत्पाद पेज खोल रहा हूँ। एक-एक जानकारी भरने के लिए 'फॉर्म भरें' दबाएं।",
    navAddProductAuthNeeded: "नया उत्पाद जोड़ने से पहले कृपया लॉगिन करें।",
    fillFormBtn: "आवाज़ से फॉर्म भरें",
    noActiveForm: "वॉइस से फॉर्म भरने के लिए पहले लॉगिन, रजिस्टर या नया उत्पाद खोलें।",
    askField: (label) => `कृपया अपना ${label} बताएं। या छोड़ें या रद्द बोलें।`,
    askPassword:
      "आपकी सुरक्षा के लिए पासवर्ड बोलकर नहीं लिया जाता। कृपया कीबोर्ड से पासवर्ड टाइप करें, फिर 'आगे बढ़ें' दबाएं।",
    passwordMaskedSummary: "पासवर्ड: कीबोर्ड से सुरक्षित रूप से दर्ज",
    passwordMissing:
      "अभी पासवर्ड खाली है। कृपया पासवर्ड बॉक्स में टाइप करें, फिर 'आगे बढ़ें' दबाएं।",
    noDigitsHeard: "कोई अंक सुनाई नहीं दिया। कृपया एक-एक अंक साफ बोलें।",
    noCategoryMatch:
      "कृपया श्रेणी बोलें जैसे पॉटरी, कपड़ा, लकड़ी, बांस, धातु या लोक कला।",
    confirmField: (displayVal) => `मैंने सुना: ${displayVal}। क्या यह सही है?`,
    confirmFieldSpoken: (spokenVal) => `मैंने सुना: ${spokenVal}। क्या यह सही है?`,
    confirmSubmitTitle: "सबमिट करने से पहले जांचें:",
    confirmSubmitPrompt: "सबमिट करने के लिए हाँ बोलें, या बदलने के लिए नहीं या रद्द बोलें।",
    submittedReply: "सबमिट हो गया! कृपया स्क्रीन पर संदेश देखें।",
    abortedSubmit: "सबमिट नहीं किया गया। आप फॉर्म में बदलाव कर सकते हैं।",
    continueBtn: "आगे बढ़ें",
    btnYes: "हाँ",
    btnNo: "नहीं",
    btnRepeat: "दोहराओ",
    btnSkip: "छोड़ो",
    btnCancel: "रद्द करें",
    btnYesSubmit: "हाँ, सबमिट करें",
    stepProgress: (curr, total) => `जानकारी ${curr} / ${total}`,
    quickCommands: [
      { intent: "marketplace", label: "बाज़ार" },
      { intent: "sign_in", label: "लॉगिन" },
      { intent: "register", label: "रजिस्टर" },
      { intent: "dashboard", label: "डैशबोर्ड" },
      { intent: "add_product", label: "नया उत्पाद" },
      { intent: "help", label: "मदद" },
    ],
  },
};

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toAsciiDigits(input) {
  return String(input || "").replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] || ch);
}

/**
 * Normalizes a spoken transcript (English, Hindi Devanagari, or Hinglish)
 * for rule-based intent matching without logging or persisting user speech.
 */
export function normalizeTranscript(raw) {
  if (!raw) return "";
  let s = toAsciiDigits(String(raw).normalize("NFC")).toLowerCase().trim();
  // Strip sentence/spoken punctuation while keeping email chars only if parsed separately
  s = s.replace(/[.,!?|।;:'"()\[\]{}\-_/\\]+/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

/**
 * Matches a normalized transcript against commands.json phrase lists.
 * Longest matching phrase wins to avoid short token collisions (e.g. "no" vs "know").
 */
export function matchIntent(rawTranscript, allowedIntents = null, config = commandsConfig) {
  const normalized = normalizeTranscript(rawTranscript);
  if (!normalized) return null;

  const intentsMap = config?.intents || {};
  const candidates = [];

  for (const [intentName, phrases] of Object.entries(intentsMap)) {
    if (Array.isArray(allowedIntents) && !allowedIntents.includes(intentName)) continue;
    if (!Array.isArray(phrases)) continue;

    for (const rawPhrase of phrases) {
      const phrase = normalizeTranscript(rawPhrase);
      if (!phrase) continue;

      if (normalized === phrase) {
        candidates.push({ intent: intentName, phrase, score: 1000 + phrase.length });
        continue;
      }

      const escaped = escapeRegExp(phrase);
      const boundaryRegex = new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`, "u");
      if (boundaryRegex.test(normalized)) {
        candidates.push({ intent: intentName, phrase, score: 100 + phrase.length });
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return { intent: candidates[0].intent, matchedPhrase: candidates[0].phrase };
}

/**
 * Extracts spoken digits from numbers, Devanagari numerals, or Hindi/English digit words.
 */
export function parseSpokenDigits(rawTranscript, config = commandsConfig) {
  const ascii = toAsciiDigits(String(rawTranscript || "").normalize("NFC"))
    .toLowerCase()
    .trim();
  if (!ascii) return "";

  const numberWords = config?.numberWords || {};
  const tokens = ascii.replace(/[.,!?|।;:'"()\-]+/g, " ").split(/\s+/).filter(Boolean);
  let result = "";

  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      result += tok;
    } else if (Object.prototype.hasOwnProperty.call(numberWords, tok)) {
      result += numberWords[tok];
    } else if (/^\d/.test(tok)) {
      result += tok.replace(/\D/g, "");
    }
  }

  return result;
}

/**
 * Formats a digit sequence for clear digit-by-digit speech and reading confirmation.
 */
export function formatDigitsForReadback(digits) {
  const cleaned = String(digits || "").replace(/\D/g, "");
  return cleaned.split("").join(" ");
}

/**
 * Converts common spoken email patterns ("at" / "at the rate" / "dot") cleanly.
 */
export function parseSpokenEmail(rawTranscript) {
  if (!rawTranscript) return "";
  let s = toAsciiDigits(String(rawTranscript).normalize("NFC")).toLowerCase().trim();
  s = s
    .replace(/\b(at the rate of|at the rate|attherate)\b/g, "@")
    .replace(/(ऐट द रेट|एट द रेट)/g, "@")
    .replace(/\b(at|ऐट|एट)\b/g, "@")
    .replace(/\b(dot|डॉट|डाट)\b/g, ".")
    .replace(/\b(underscore|अंडरस्कोर)\b/g, "_")
    .replace(/\b(hyphen|dash|डैश)\b/g, "-")
    .replace(/\s*@\s*/g, "@")
    .replace(/\s*\.\s*/g, ".")
    .replace(/\s+/g, "");
  return s;
}

/**
 * Matches a spoken craft category against visible <select> options and configured synonyms.
 */
export function matchCategoryOption(rawTranscript, optionsList = [], config = commandsConfig) {
  const norm = normalizeTranscript(rawTranscript);
  if (!norm) return null;

  for (const opt of optionsList) {
    const valNorm = normalizeTranscript(opt.value);
    const labelNorm = normalizeTranscript(opt.label);
    if (norm === valNorm || norm === labelNorm || (valNorm && norm.includes(valNorm)) || (labelNorm && norm.includes(labelNorm))) {
      return opt.value;
    }
  }

  const synonyms = config?.categorySynonyms || {};
  for (const [canonCat, phrases] of Object.entries(synonyms)) {
    const hasOption = optionsList.find((o) => o.value === canonCat);
    if (!hasOption) continue;
    for (const p of phrases) {
      const pNorm = normalizeTranscript(p);
      if (pNorm && new RegExp(`(?:^|\\s)${escapeRegExp(pNorm)}(?:$|\\s)`, "u").test(norm)) {
        return hasOption.value;
      }
    }
  }

  return null;
}

function getFormSpecs(lang) {
  const hi = lang === "hi-IN";
  return {
    login: {
      name: hi ? "लॉगिन फॉर्म" : "Sign In",
      fields: [
        {
          id: "login-email",
          type: "email",
          required: true,
          label: hi ? "ईमेल पता" : "Email Address",
        },
        {
          id: "login-password",
          type: "password",
          required: true,
          label: hi ? "पासवर्ड" : "Password",
        },
      ],
      submitSelector: "#login-form",
    },
    register: {
      name: hi ? "नया खाता फॉर्म" : "Registration",
      fields: [
        {
          id: "reg-full-name",
          type: "text",
          required: true,
          label: hi ? "पूरा नाम" : "Full Name",
        },
        {
          id: "reg-email",
          type: "email",
          required: true,
          label: hi ? "ईमेल पता" : "Email Address",
        },
        {
          id: "reg-mobile",
          type: "digits",
          required: true,
          label: hi ? "मोबाइल नंबर" : "Mobile Number",
        },
        {
          id: "reg-password",
          type: "password",
          required: true,
          label: hi ? "पासवर्ड" : "Password",
        },
      ],
      submitSelector: "#register-form",
    },
    add_product: {
      name: hi ? "नया उत्पाद फॉर्म" : "Add Product",
      fields: [
        {
          id: "input-review-title",
          step: 2,
          type: "text",
          required: true,
          label: hi ? "उत्पाद का नाम" : "Product Name",
        },
        {
          id: "input-review-category",
          step: 2,
          type: "select",
          required: false,
          label: hi ? "शिल्प श्रेणी" : "Craft Category",
        },
        {
          id: "input-review-materials",
          step: 2,
          type: "text",
          required: false,
          label: hi ? "सामग्री" : "Materials Used",
        },
        {
          id: "input-review-desc",
          step: 2,
          type: "text",
          required: false,
          label: hi ? "उत्पाद विवरण" : "Product Description",
        },
        {
          id: "input-review-dimensions",
          step: 3,
          type: "text",
          required: false,
          label: hi ? "आकार / माप" : "Dimensions",
        },
        {
          id: "input-review-price",
          step: 3,
          type: "digits",
          required: true,
          label: hi ? "बिक्री मूल्य (रुपये)" : "Selling Price (Rupees)",
        },
      ],
      submitAction: "add_product",
    },
  };
}

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function safeReadStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage restriction errors
  }
}

function safeReadSession(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWriteSession(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage restriction errors
  }
}

/**
 * Re-exported helper preserving Indian-only voice scoring utility for unit verification.
 */
export function selectPreferredVoice(voices = [], targetLang = "en-IN") {
  return selectPreferredIndianVoice(voices, targetLang);
}

function setDomInputValue(el, value) {
  if (!el) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

let initialized = false;

export function initVoiceAssistant(appDeps = {}) {
  if (initialized || typeof document === "undefined") return;
  initialized = true;

  const {
    navigateAndRender = null,
    switchTab = null,
    goToWizardStep = null,
    isLoggedIn = () => false,
  } = appDeps;

  const savedLang = safeReadStorage(VA_LANG_KEY);
  const visitedFlag = safeReadStorage(VA_VISITED_KEY) === "1";

  const state = {
    lang: savedLang === "hi-IN" ? "hi-IN" : "en-IN",
    visited: visitedFlag,
    isOpen: false,
    isListening: false,
    recognition: null,
    mode: "IDLE", // IDLE | ASKING_FIELD | PASSWORD_TYPING | CONFIRMING_FIELD | CONFIRMING_SUBMIT
    formKey: null,
    fieldIdx: 0,
    provisionalValue: "",
    provisionalLabel: "",
    summaryData: [],
  };

  const SpeechRecCtor = getSpeechRecognitionCtor();

  // Build Floating Mic + Compact Panel DOM
  const root = document.createElement("div");
  root.className = "va-root";
  root.id = "artisan-voice-root";

  const fab = document.createElement("button");
  fab.type = "button";
  fab.id = "artisan-voice-fab";
  fab.className = "va-fab";
  fab.setAttribute("aria-expanded", "false");
  fab.setAttribute("aria-controls", "artisan-voice-panel");
  fab.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
      <line x1="12" y1="19" x2="12" y2="22"/>
    </svg>
  `;

  const panel = document.createElement("section");
  panel.id = "artisan-voice-panel";
  panel.className = "va-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.setAttribute("aria-labelledby", "va-panel-title");
  panel.hidden = true;

  panel.innerHTML = `
    <header class="va-header">
      <div class="va-title-wrap">
        <span id="va-status-dot" class="va-dot" aria-hidden="true"></span>
        <h2 id="va-panel-title" class="va-title"></h2>
      </div>
      <div class="va-header-controls">
        <div class="va-lang-group" role="group" aria-label="Voice language">
          <button type="button" id="va-lang-hi" class="va-lang-pill" data-lang="hi-IN">हिन्दी</button>
          <button type="button" id="va-lang-en" class="va-lang-pill" data-lang="en-IN">EN</button>
        </div>
        <button type="button" id="va-close-btn" class="va-close-btn" aria-label="Close">✕</button>
      </div>
    </header>
    <div class="va-body">
      <div id="va-welcome-card" class="va-welcome-card" hidden>
        <p id="va-welcome-text" class="va-welcome-text"></p>
        <div class="va-welcome-actions">
          <button type="button" id="va-welcome-hi" class="va-btn-primary">हिन्दी</button>
          <button type="button" id="va-welcome-en" class="va-btn-secondary">English</button>
        </div>
      </div>

      <div id="va-reply" class="va-reply-box" role="status" aria-live="polite"></div>

      <div id="va-transcript-box" class="va-transcript-box">
        <span id="va-transcript-label" class="va-transcript-label"></span>
        <p id="va-transcript" class="va-transcript-text" aria-live="polite"></p>
      </div>

      <div id="va-form-card" class="va-form-card" hidden>
        <div class="va-form-meta">
          <span id="va-form-name"></span>
          <span id="va-form-step"></span>
        </div>
        <div id="va-form-actions" class="va-form-actions"></div>
      </div>

      <div id="va-quick-list" class="va-quick-list"></div>
    </div>
    <footer class="va-footer">
      <button type="button" id="va-fill-context-btn" class="va-fill-context-btn" hidden></button>
      <button type="button" id="va-mic-btn" class="va-mic-btn"></button>
    </footer>
  `;

  root.appendChild(panel);
  root.appendChild(fab);
  document.body.appendChild(root);

  const els = {
    dot: panel.querySelector("#va-status-dot"),
    title: panel.querySelector("#va-panel-title"),
    langHi: panel.querySelector("#va-lang-hi"),
    langEn: panel.querySelector("#va-lang-en"),
    closeBtn: panel.querySelector("#va-close-btn"),
    welcomeCard: panel.querySelector("#va-welcome-card"),
    welcomeText: panel.querySelector("#va-welcome-text"),
    welcomeHi: panel.querySelector("#va-welcome-hi"),
    welcomeEn: panel.querySelector("#va-welcome-en"),
    reply: panel.querySelector("#va-reply"),
    transcriptLabel: panel.querySelector("#va-transcript-label"),
    transcript: panel.querySelector("#va-transcript"),
    formCard: panel.querySelector("#va-form-card"),
    formName: panel.querySelector("#va-form-name"),
    formStep: panel.querySelector("#va-form-step"),
    formActions: panel.querySelector("#va-form-actions"),
    quickList: panel.querySelector("#va-quick-list"),
    fillContextBtn: panel.querySelector("#va-fill-context-btn"),
    micBtn: panel.querySelector("#va-mic-btn"),
  };

  function c() {
    return COPY[state.lang] || COPY["en-IN"];
  }

  function speak(text, options = {}) {
    if (!text) {
      options.onError?.({ error: "empty-text" });
      return Promise.resolve(false);
    }
    const targetLang = options.lang || state.lang;
    const profile = getVoiceProfileForLang(targetLang);
    return ttsService.speak(text, {
      lang: profile.languageCode,
      ssml: options.ssml || null,
      interrupt: options.interrupt !== false,
      onStart: options.onStart,
      onEnd: options.onEnd,
      onError: options.onError,
    });
  }

  function stopSpeaking() {
    ttsService.stop();
  }

  let audioHintShown = false;

  function setReply(visibleText, { isError = false, spokenText = null } = {}) {
    if (els.reply) {
      els.reply.textContent = visibleText || "";
      els.reply.classList.toggle("is-error", Boolean(isError));
    }
    if (spokenText !== false) {
      void speak(spokenText || visibleText, {
        onError: (ev) => {
          const code = ev?.error || "";
          if (
            !audioHintShown &&
            (code === "tts-unavailable" || code === "tts-not-configured" || code === "no-indian-voice") &&
            els.reply
          ) {
            audioHintShown = true;
            if (!els.reply.textContent.includes(c().noIndianVoice)) {
              els.reply.textContent = `${visibleText || ""} (${c().noIndianVoice})`.trim();
            }
          }
        },
      });
    }
  }

  function setEphemeralTranscript(text) {
    if (els.transcript) {
      els.transcript.textContent = text || c().heardEmpty;
    }
  }

  function detectVisibleFormKey() {
    const loginPage = document.getElementById("public-page-login");
    if (loginPage && !loginPage.classList.contains("hidden") && !loginPage.closest(".hidden")) {
      return "login";
    }
    const regPage = document.getElementById("public-page-register");
    if (regPage && !regPage.classList.contains("hidden") && !regPage.closest(".hidden")) {
      return "register";
    }
    const dashShell = document.getElementById("artisan-dashboard-shell");
    const catView = document.getElementById("view-cataloging");
    if (dashShell && !dashShell.classList.contains("hidden") && catView && !catView.classList.contains("hidden")) {
      return "add_product";
    }
    return null;
  }

  function syncDashboardMobileClass() {
    const dashShell = document.getElementById("artisan-dashboard-shell");
    document.body.classList.toggle("va-dashboard-open", Boolean(dashShell && !dashShell.classList.contains("hidden")));
  }

  function updateUI() {
    const strings = c();
    fab.setAttribute("aria-label", strings.fabAria);
    fab.setAttribute("aria-expanded", String(state.isOpen));
    fab.classList.toggle("is-listening", state.isListening);
    els.dot?.classList.toggle("is-listening", state.isListening);

    if (els.title) els.title.textContent = strings.title;
    if (els.closeBtn) els.closeBtn.setAttribute("aria-label", strings.closeAria);
    if (els.transcriptLabel) els.transcriptLabel.textContent = strings.heardLabel;
    if (els.langHi) els.langHi.setAttribute("aria-pressed", String(state.lang === "hi-IN"));
    if (els.langEn) els.langEn.setAttribute("aria-pressed", String(state.lang === "en-IN"));

    if (els.welcomeCard) {
      els.welcomeCard.hidden = state.visited;
    }
    if (els.welcomeText && !state.visited) {
      els.welcomeText.textContent = strings.welcomePrompt;
    }

    if (els.micBtn) {
      const passwordMode = state.mode === "PASSWORD_TYPING";
      els.micBtn.disabled = passwordMode;
      els.micBtn.classList.toggle("is-listening", state.isListening);
      els.micBtn.textContent = state.isListening ? strings.micStop : strings.micStart;
    }

    // Contextual "Fill This Form by Voice" button
    const visibleForm = detectVisibleFormKey();
    if (els.fillContextBtn) {
      const showFill = Boolean(visibleForm) && state.mode === "IDLE" && state.visited;
      els.fillContextBtn.hidden = !showFill;
      els.fillContextBtn.textContent = strings.fillFormBtn;
    }

    // Form card visibility & quick chips
    if (els.formCard) {
      const inForm = state.mode !== "IDLE";
      els.formCard.hidden = !inForm;
      if (inForm && state.formKey) {
        const specs = getFormSpecs(state.lang);
        const spec = specs[state.formKey];
        if (els.formName) els.formName.textContent = spec?.name || "";
        if (els.formStep) {
          els.formStep.textContent =
            state.mode === "CONFIRMING_SUBMIT"
              ? strings.confirmSubmitTitle
              : strings.stepProgress(state.fieldIdx + 1, spec?.fields.length || 1);
        }
      }
    }

    // Quick command pills when idle
    if (els.quickList) {
      els.quickList.hidden = state.mode !== "IDLE" || !state.visited;
      if (state.mode === "IDLE" && state.visited) {
        els.quickList.innerHTML = "";
        for (const item of strings.quickCommands) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "va-chip-btn";
          btn.textContent = item.label;
          btn.addEventListener("click", () => executeIntent(item.intent));
          els.quickList.appendChild(btn);
        }
      }
    }

    syncDashboardMobileClass();
  }

  function renderFormActionButtons() {
    if (!els.formActions) return;
    const strings = c();
    els.formActions.innerHTML = "";

    const addBtn = (text, isPrimary, handler) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `va-chip-btn${isPrimary ? " is-primary" : ""}`;
      b.textContent = text;
      b.addEventListener("click", handler);
      els.formActions.appendChild(b);
    };

    if (state.mode === "PASSWORD_TYPING") {
      addBtn(strings.continueBtn, true, () => advanceAfterPassword());
      addBtn(strings.btnCancel, false, () => cancelFormFlow());
    } else if (state.mode === "ASKING_FIELD") {
      addBtn(strings.btnRepeat, false, () => askCurrentField());
      addBtn(strings.btnSkip, false, () => skipCurrentField());
      addBtn(strings.btnCancel, false, () => cancelFormFlow());
    } else if (state.mode === "CONFIRMING_FIELD") {
      addBtn(strings.btnYes, true, () => confirmCurrentFieldValue());
      addBtn(strings.btnNo, false, () => rejectCurrentFieldValue());
      addBtn(strings.btnRepeat, false, () => askCurrentField());
      addBtn(strings.btnSkip, false, () => skipCurrentField());
      addBtn(strings.btnCancel, false, () => cancelFormFlow());
    } else if (state.mode === "CONFIRMING_SUBMIT") {
      addBtn(strings.btnYesSubmit, true, () => submitGuidedForm());
      addBtn(strings.btnCancel, false, () => cancelFormFlow(true));
    }
  }

  function stopListening() {
    if (state.recognition && state.isListening) {
      try {
        state.recognition.stop();
      } catch {
        // ignore stop errors
      }
    }
    state.isListening = false;
    updateUI();
  }

  function startListening() {
    const strings = c();
    if (!SpeechRecCtor) {
      setReply(strings.unsupported, { isError: true });
      updateUI();
      return;
    }
    if (state.mode === "PASSWORD_TYPING") {
      // Never activate mic to collect password input
      return;
    }

    stopSpeaking();

    if (state.isListening) {
      stopListening();
      return;
    }

    if (state.recognition) {
      try {
        state.recognition.abort();
      } catch {
        // ignore lingering abort error
      }
      state.recognition = null;
    }

    const rec = new SpeechRecCtor();
    state.recognition = rec;
    rec.lang = state.lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalTranscript = "";
    let latestTranscript = "";
    let handledResult = false;
    let receivedError = false;

    // Immediate visual feedback so tapping Mic never looks unresponsive
    setEphemeralTranscript(strings.listening);

    rec.onstart = () => {
      state.isListening = true;
      setEphemeralTranscript(strings.listening);
      updateUI();
    };

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += chunk;
        } else {
          interim += chunk;
        }
      }
      latestTranscript = (finalTranscript || interim).trim();
      setEphemeralTranscript(latestTranscript || strings.listening);
      if (finalTranscript.trim() && !handledResult) {
        handledResult = true;
        state.isListening = false;
        updateUI();
        handleRecognizedTranscript(finalTranscript.trim());
      }
    };

    rec.onerror = (event) => {
      receivedError = true;
      state.isListening = false;
      updateUI();
      const errCode = event?.error || "";
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        setReply(strings.micDenied, { isError: true });
      } else if (errCode === "no-speech") {
        setReply(strings.noSpeech, { isError: true });
      } else if (errCode === "audio-capture") {
        setReply(strings.noMicDevice, { isError: true });
      } else if (errCode === "network") {
        setReply(strings.micNetworkError, { isError: true });
      } else if (errCode !== "aborted") {
        setReply(strings.unclearSpeech, { isError: true });
      }
    };

    rec.onend = () => {
      state.isListening = false;
      updateUI();
      if (!receivedError && !handledResult) {
        if (latestTranscript) {
          handledResult = true;
          handleRecognizedTranscript(latestTranscript);
        } else {
          setEphemeralTranscript("");
          setReply(strings.noSpeech, { isError: true });
        }
      }
    };

    try {
      rec.start();
    } catch {
      state.isListening = false;
      updateUI();
      setReply(strings.unclearSpeech, { isError: true });
    }
  }

  function handleLanguageSelection(chosenLang, speakGreeting = true) {
    state.lang = chosenLang === "hi-IN" ? "hi-IN" : "en-IN";
    state.visited = true;
    safeWriteStorage(VA_LANG_KEY, state.lang);
    safeWriteStorage(VA_VISITED_KEY, "1");
    setEphemeralTranscript("");
    updateUI();
    const strings = c();
    if (!SpeechRecCtor) {
      const msg = `${strings.greetText} ${strings.unsupported}`;
      const spoken = `${strings.greetSpoken} ${strings.unsupported}`;
      setReply(msg, { isError: true, spokenText: speakGreeting ? spoken : false });
      return;
    }
    if (speakGreeting) {
      setReply(strings.greetText, { spokenText: strings.greetSpoken });
    } else {
      setReply(strings.greetText, { spokenText: false });
    }
  }

  function cancelFormFlow(fromSubmit = false) {
    stopListening();
    state.mode = "IDLE";
    state.formKey = null;
    state.fieldIdx = 0;
    state.provisionalValue = "";
    state.provisionalLabel = "";
    state.summaryData = [];
    setEphemeralTranscript("");
    updateUI();
    renderFormActionButtons();
    const strings = c();
    setReply(fromSubmit ? strings.abortedSubmit : strings.cancelledReply);
  }

  function startFormFilling(formKey) {
    const specs = getFormSpecs(state.lang);
    const spec = specs[formKey];
    if (!spec) {
      setReply(c().noActiveForm, { isError: true });
      return;
    }
    state.formKey = formKey;
    state.fieldIdx = 0;
    state.provisionalValue = "";
    state.provisionalLabel = "";
    state.summaryData = [];
    askCurrentField();
  }

  function askCurrentField() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) {
      cancelFormFlow();
      return;
    }

    if (state.fieldIdx >= spec.fields.length) {
      enterSubmitConfirmation(spec);
      return;
    }

    const field = spec.fields[state.fieldIdx];
    if (field.step && typeof goToWizardStep === "function") {
      goToWizardStep(field.step);
    }

    const inputEl = document.getElementById(field.id);
    if (inputEl && typeof inputEl.focus === "function") {
      try {
        inputEl.focus({ preventScroll: false });
      } catch {
        // ignore focus issues
      }
    }

    const strings = c();
    state.provisionalValue = "";
    state.provisionalLabel = "";

    if (field.type === "password") {
      stopListening();
      state.mode = "PASSWORD_TYPING";
      updateUI();
      renderFormActionButtons();
      setReply(strings.askPassword);
      return;
    }

    state.mode = "ASKING_FIELD";
    updateUI();
    renderFormActionButtons();
    setReply(strings.askField(field.label));
  }

  function advanceAfterPassword() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) return;
    const field = spec.fields[state.fieldIdx];
    const inputEl = document.getElementById(field?.id || "");
    if (field?.required && !String(inputEl?.value || "").length) {
      setReply(c().passwordMissing, { isError: true });
      inputEl?.focus();
      return;
    }
    state.fieldIdx += 1;
    askCurrentField();
  }

  function skipCurrentField() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) return;
    state.fieldIdx += 1;
    askCurrentField();
  }

  function confirmCurrentFieldValue() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) return;
    const field = spec.fields[state.fieldIdx];
    const inputEl = document.getElementById(field.id);
    setDomInputValue(inputEl, state.provisionalValue);
    state.fieldIdx += 1;
    askCurrentField();
  }

  function rejectCurrentFieldValue() {
    state.provisionalValue = "";
    state.provisionalLabel = "";
    askCurrentField();
  }

  function enterSubmitConfirmation(spec) {
    stopListening();
    state.mode = "CONFIRMING_SUBMIT";
    const strings = c();
    const lines = [];
    const spokenLines = [];

    for (const f of spec.fields) {
      if (f.type === "password") {
        lines.push(strings.passwordMaskedSummary);
        spokenLines.push(strings.passwordMaskedSummary);
        continue;
      }
      const el = document.getElementById(f.id);
      const val = String(el?.value || "").trim();
      if (!val) continue;
      if (f.type === "digits") {
        const spaced = formatDigitsForReadback(val);
        lines.push(`${f.label}: ${spaced}`);
        spokenLines.push(`${f.label}: ${spaced}`);
      } else {
        lines.push(`${f.label}: ${val}`);
        spokenLines.push(`${f.label}: ${val}`);
      }
    }

    const summaryVisible = `${strings.confirmSubmitTitle} ${lines.join(" · ")}. ${strings.confirmSubmitPrompt}`;
    const summarySpoken = `${strings.confirmSubmitTitle} ${spokenLines.join(". ")}. ${strings.confirmSubmitPrompt}`;

    updateUI();
    renderFormActionButtons();
    setReply(summaryVisible, { spokenText: summarySpoken });
  }

  function submitGuidedForm() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) return;

    if (spec.submitSelector) {
      const formEl = document.querySelector(spec.submitSelector);
      if (formEl) {
        if (typeof formEl.requestSubmit === "function") {
          formEl.requestSubmit();
        } else {
          formEl.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        }
      }
    } else if (spec.submitAction === "add_product") {
      // Explicit yes confirms read-back review before publishing
      document.getElementById("btn-confirm-checked-review")?.click();
      document.getElementById("btn-publish-craft")?.click();
    }

    stopListening();
    state.mode = "IDLE";
    state.formKey = null;
    state.fieldIdx = 0;
    updateUI();
    renderFormActionButtons();
    setReply(c().submittedReply);
  }

  async function executeIntent(intent) {
    const strings = c();

    if (intent === "cancel") {
      if (state.mode !== "IDLE") {
        cancelFormFlow(state.mode === "CONFIRMING_SUBMIT");
      } else {
        stopListening();
        stopSpeaking();
        setEphemeralTranscript("");
        setReply(strings.cancelledReply);
      }
      return;
    }

    if (intent === "help") {
      setReply(strings.helpReply);
      return;
    }

    if (intent === "fill_form") {
      const visibleForm = detectVisibleFormKey();
      if (!visibleForm) {
        setReply(strings.noActiveForm, { isError: true });
      } else {
        startFormFilling(visibleForm);
      }
      return;
    }

    if (intent === "marketplace") {
      if (typeof navigateAndRender === "function") await navigateAndRender("/explore");
      setReply(strings.navMarketplace);
      updateUI();
      return;
    }

    if (intent === "sign_in") {
      if (typeof navigateAndRender === "function") await navigateAndRender("/login");
      setReply(strings.navLogin);
      updateUI();
      return;
    }

    if (intent === "register") {
      if (typeof navigateAndRender === "function") await navigateAndRender("/register");
      setReply(strings.navRegister);
      updateUI();
      return;
    }

    if (intent === "dashboard") {
      const dashShell = document.getElementById("artisan-dashboard-shell");
      const alreadyOnDash = Boolean(dashShell && !dashShell.classList.contains("hidden"));
      if (!alreadyOnDash && typeof navigateAndRender === "function") {
        await navigateAndRender("/artisan/dashboard");
      }
      const ok = Boolean(isLoggedIn());
      if (ok && typeof switchTab === "function") {
        switchTab("home");
      }
      setReply(ok ? strings.navDashboard : strings.navDashboardAuthNeeded);
      updateUI();
      return;
    }

    if (intent === "add_product") {
      if (!isLoggedIn()) {
        if (typeof navigateAndRender === "function") await navigateAndRender("/login");
        setReply(strings.navAddProductAuthNeeded);
        updateUI();
        return;
      }
      const dashShell = document.getElementById("artisan-dashboard-shell");
      const alreadyOnDash = Boolean(dashShell && !dashShell.classList.contains("hidden"));
      if (!alreadyOnDash && typeof navigateAndRender === "function") {
        await navigateAndRender("/artisan/dashboard");
      }
      if (typeof switchTab === "function") switchTab("cataloging");
      if (typeof goToWizardStep === "function") goToWizardStep(2);
      setReply(strings.navAddProduct);
      updateUI();
    }
  }

  function handleRecognizedTranscript(rawTranscript) {
    const strings = c();
    const cleaned = String(rawTranscript || "").trim();
    if (!cleaned) {
      setReply(strings.unclearSpeech, { isError: true });
      return;
    }

    // Form confirmation states first
    if (state.mode === "CONFIRMING_SUBMIT") {
      const matched = matchIntent(cleaned, ["yes", "no", "cancel", "repeat"]);
      if (matched?.intent === "yes") {
        submitGuidedForm();
      } else if (matched?.intent === "no" || matched?.intent === "cancel") {
        cancelFormFlow(true);
      } else if (matched?.intent === "repeat") {
        enterSubmitConfirmation(getFormSpecs(state.lang)[state.formKey]);
      } else {
        setReply(strings.confirmSubmitPrompt, { isError: true });
      }
      return;
    }

    if (state.mode === "CONFIRMING_FIELD") {
      const matched = matchIntent(cleaned, ["yes", "no", "repeat", "skip", "cancel"]);
      if (matched?.intent === "yes") {
        confirmCurrentFieldValue();
      } else if (matched?.intent === "no") {
        rejectCurrentFieldValue();
      } else if (matched?.intent === "repeat") {
        askCurrentField();
      } else if (matched?.intent === "skip") {
        skipCurrentField();
      } else if (matched?.intent === "cancel") {
        cancelFormFlow();
      } else {
        setReply(strings.confirmField(state.provisionalLabel || state.provisionalValue), { isError: true });
      }
      return;
    }

    if (state.mode === "ASKING_FIELD") {
      const ctrl = matchIntent(cleaned, ["repeat", "skip", "cancel"]);
      if (ctrl?.intent === "cancel") {
        cancelFormFlow();
        return;
      }
      if (ctrl?.intent === "repeat") {
        askCurrentField();
        return;
      }
      if (ctrl?.intent === "skip") {
        skipCurrentField();
        return;
      }

      const spec = getFormSpecs(state.lang)[state.formKey];
      const field = spec?.fields[state.fieldIdx];
      if (!field || field.type === "password") {
        return;
      }

      if (field.type === "digits") {
        const digits = parseSpokenDigits(cleaned);
        if (!digits) {
          setReply(strings.noDigitsHeard, { isError: true });
          return;
        }
        const readback = formatDigitsForReadback(digits);
        state.provisionalValue = digits;
        state.provisionalLabel = readback;
        state.mode = "CONFIRMING_FIELD";
        updateUI();
        renderFormActionButtons();
        setReply(strings.confirmField(readback), {
          spokenText: strings.confirmFieldSpoken(readback.split(" ").join(", ")),
        });
        return;
      }

      if (field.type === "select") {
        const selectEl = document.getElementById(field.id);
        const opts = Array.from(selectEl?.options || []).map((o) => ({
          value: o.value,
          label: o.textContent || o.value,
        }));
        const matchedVal = matchCategoryOption(cleaned, opts);
        if (!matchedVal) {
          setReply(strings.noCategoryMatch, { isError: true });
          return;
        }
        const optObj = opts.find((o) => o.value === matchedVal);
        state.provisionalValue = matchedVal;
        state.provisionalLabel = optObj?.label || matchedVal;
        state.mode = "CONFIRMING_FIELD";
        updateUI();
        renderFormActionButtons();
        setReply(strings.confirmField(state.provisionalLabel));
        return;
      }

      const parsedVal = field.type === "email" ? parseSpokenEmail(cleaned) : cleaned;
      state.provisionalValue = parsedVal;
      state.provisionalLabel = parsedVal;
      state.mode = "CONFIRMING_FIELD";
      updateUI();
      renderFormActionButtons();
      setReply(strings.confirmField(parsedVal));
      return;
    }

    // Global command matching when IDLE
    const matched = matchIntent(cleaned, [
      "sign_in",
      "register",
      "dashboard",
      "add_product",
      "marketplace",
      "help",
      "cancel",
      "fill_form",
    ]);
    if (!matched) {
      setReply(strings.unrecognizedCommand, { isError: true });
      return;
    }
    void executeIntent(matched.intent);
  }

  function openPanel() {
    state.isOpen = true;
    panel.hidden = false;
    updateUI();
    if (!state.visited) {
      // Show Hindi & English greeting buttons without autoplaying audio before first tap
      setReply(c().welcomePrompt, { spokenText: false });
      els.welcomeHi?.focus();
    } else {
      if (!els.reply?.textContent) {
        setReply(c().greetText, { spokenText: false });
      }
      setEphemeralTranscript("");
      els.micBtn?.focus();
    }
  }

  function closePanel() {
    stopListening();
    stopSpeaking();
    state.isOpen = false;
    panel.hidden = true;
    updateUI();
    fab.focus();
  }

  // Event Wiring
  fab.addEventListener("click", () => {
    if (state.isOpen) {
      closePanel();
    } else {
      openPanel();
    }
  });

  els.closeBtn?.addEventListener("click", closePanel);
  els.welcomeHi?.addEventListener("click", () => handleLanguageSelection("hi-IN", true));
  els.welcomeEn?.addEventListener("click", () => handleLanguageSelection("en-IN", true));
  els.langHi?.addEventListener("click", () => handleLanguageSelection("hi-IN", true));
  els.langEn?.addEventListener("click", () => handleLanguageSelection("en-IN", true));

  els.micBtn?.addEventListener("click", () => {
    if (!state.visited) {
      handleLanguageSelection(state.lang, true);
    }
    startListening();
  });

  els.fillContextBtn?.addEventListener("click", () => {
    const formKey = detectVisibleFormKey();
    if (formKey) {
      startFormFilling(formKey);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.isOpen) {
      e.preventDefault();
      closePanel();
    }
  });

  // React softly when route / dashboard tabs switch so contextual form button stays accurate
  window.addEventListener("popstate", () => updateUI());
  window.addEventListener("artisan-products-updated", () => updateUI());
  document.addEventListener("click", (e) => {
    if (e.target.closest?.("a[data-route], .nav-tab-btn, #login-submit-btn, #register-submit-btn")) {
      window.setTimeout(() => updateUI(), 120);
    }
  });

  function setupSessionWelcomeGreeting() {
    if (safeReadSession(VA_SESSION_GREETED_KEY) === "1") return;
    if (typeof window === "undefined") return;

    let interactionArmed = false;
    let attemptInFlight = false;
    let settleTimer = null;

    const disarmInteractionFallback = () => {
      if (!interactionArmed) return;
      interactionArmed = false;
      window.removeEventListener("pointerdown", onFirstInteraction, true);
      window.removeEventListener("keydown", onFirstInteraction, true);
      window.removeEventListener("touchstart", onFirstInteraction, true);
      window.removeEventListener("click", onFirstInteraction, true);
    };

    const markSessionGreeted = () => {
      safeWriteSession(VA_SESSION_GREETED_KEY, "1");
      disarmInteractionFallback();
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
    };

    const isAssistantBusyOrInteracting = () => {
      return Boolean(
        state.isOpen ||
          state.isListening ||
          state.mode !== "IDLE" ||
          ttsService.isSpeaking() ||
          ttsService.isPending()
      );
    };

    const armInteractionFallback = () => {
      if (interactionArmed || safeReadSession(VA_SESSION_GREETED_KEY) === "1") return;
      interactionArmed = true;
      window.addEventListener("pointerdown", onFirstInteraction, { capture: true, passive: true });
      window.addEventListener("keydown", onFirstInteraction, { capture: true, passive: true });
      window.addEventListener("touchstart", onFirstInteraction, { capture: true, passive: true });
      window.addEventListener("click", onFirstInteraction, { capture: true, passive: true });
    };

    function onFirstInteraction(event) {
      if (safeReadSession(VA_SESSION_GREETED_KEY) === "1") {
        disarmInteractionFallback();
        return;
      }
      // Do not interrupt if visitor is tapping the voice assistant itself
      if (event?.target?.closest?.("#artisan-voice-root") || isAssistantBusyOrInteracting()) {
        markSessionGreeted();
        return;
      }
      disarmInteractionFallback();
      void tryPlayWelcomeGreeting(true);
    }

    async function tryPlayWelcomeGreeting(isUserGesture) {
      if (attemptInFlight || safeReadSession(VA_SESSION_GREETED_KEY) === "1") return;
      if (isAssistantBusyOrInteracting()) {
        if (state.isOpen || state.isListening || state.mode !== "IDLE") {
          markSessionGreeted();
        }
        return;
      }

      attemptInFlight = true;
      let started = false;

      const played = await speak(VOICE_IDENTITY.welcomeGreeting, {
        lang: VOICE_IDENTITY.defaultLanguageCode,
        ssml: VOICE_IDENTITY.welcomeSsml,
        interrupt: false,
        onStart: () => {
          started = true;
          markSessionGreeted();
        },
        onError: (ev) => {
          const code = ev?.error || "";
          if (code === "not-allowed") {
            if (!isUserGesture && safeReadSession(VA_SESSION_GREETED_KEY) !== "1") {
              armInteractionFallback();
            }
            return;
          }
          // Do not fall back to another accent or pop up intrusive banners
          markSessionGreeted();
        },
      });

      attemptInFlight = false;
      if (played && !started) {
        markSessionGreeted();
      }
    }

    // Arm interaction fallback immediately if visitor interacts before initial settle timer
    armInteractionFallback();

    settleTimer = window.setTimeout(() => {
      settleTimer = null;
      if (safeReadSession(VA_SESSION_GREETED_KEY) === "1") {
        disarmInteractionFallback();
        return;
      }
      if (!isAssistantBusyOrInteracting()) {
        disarmInteractionFallback();
        void tryPlayWelcomeGreeting(false);
      }
    }, 450);
  }

  // Expose minimal read-only state hook ONLY for non-PII testing inspection (never transcripts)
  updateUI();
  setEphemeralTranscript("");
  setupSessionWelcomeGreeting();
}
