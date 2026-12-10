/**
 * ARTISAN AI — Immersive Conversational Voice Assistant
 * Centered volumetric glass orb & dark ambient stage inspired by ChatGPT Voice,
 * tailored to ARTISAN's charcoal, olive, and champagne-gold identity.
 */

import { selectPreferredIndianVoice } from "../i18n/index.ts";
import { VOICE_IDENTITY, getVoiceProfileForLang } from "./voice-config.js";
import { ttsService } from "./tts-service.js";
import { hasExpressApiBackend, resolveApiUrl, isJsonResponse } from "../router.ts";
import {
  normalizeTranscript,
  matchIntent,
  parseSpokenDigits,
  formatDigitsForReadback,
  parseSpokenEmail,
  matchCategoryOption,
  createDialogueContext,
  resolveConversationalTurn,
  detectLanguageFromText,
} from "./nlu-engine.js";
import "./assistant.css";

export const AUTO_WELCOME_GREETING = VOICE_IDENTITY.welcomeGreeting;
export {
  normalizeTranscript,
  matchIntent,
  parseSpokenDigits,
  formatDigitsForReadback,
  parseSpokenEmail,
  matchCategoryOption,
};

export function selectPreferredVoice(voices = [], targetLang = "en-IN") {
  return selectPreferredIndianVoice(voices, targetLang);
}

const VA_VISITED_KEY = "artisan_va_visited";
const VA_LANG_KEY = "artisan_va_lang";
const VA_SESSION_GREETED_KEY = "artisan_va_session_greeted";

const COPY = {
  "en-IN": {
    fabAria: "Open Artisan AI Voice Assistant",
    brandName: "Artisan AI",
    statusLabels: {
      IDLE: "Ready",
      LISTENING: "Listening",
      PROCESSING: "Thinking",
      SPEAKING: "Speaking",
      CONFIRMATION: "Confirm",
      ERROR: "Attention",
      PAUSED: "Paused",
    },
    welcomePrompt: "Choose your preferred voice language to begin.",
    greetText: "Namaste, I am Artisan AI. Ask naturally to explore crafts, filter by budget, calculate fair pricing, or manage your workshop.",
    greetSpoken: "Namaste! I am Artisan AI. Tell me what you are looking for today.",
    transcriptPlaceholder: "Tap the orb or ask anything below...",
    listeningText: "Listening — speak naturally...",
    textPlaceholder: "Ask in English, Hindi, or Hinglish...",
    sendAria: "Send message",
    micSpeak: "Speak",
    micStop: "Stop",
    micInterrupt: "Interrupt",
    moreAria: "Voice controls",
    muteLabel: "Pause Mic",
    unmuteLabel: "Resume Mic",
    endLabel: "End Session",
    minimizeAria: "Minimize assistant",
    restoreAria: "Expand assistant",
    closeAria: "Close assistant",
    approveBtn: "Yes, Proceed",
    rejectBtn: "Cancel",
    endedNotice: "Session ended. Tap Speak anytime to start a new conversation.",
    mutedNotice: "Microphone paused. Type below or tap Resume in controls.",
    unsupported: "Voice recognition isn't supported in this browser — type your request below.",
    micDenied: "Microphone permission was denied. Enable mic access in your browser, or type below.",
    noMicDevice: "No microphone detected. You can still type anything below.",
    micNetworkError: "Speech service network hiccup — please try again or type below.",
    noSpeech: "I didn't hear anything. Tap Speak and try again.",
    unclearSpeech: "I couldn't hear that clearly. Please speak again or type below.",
    noIndianVoice: "Audio fallback unavailable on this device — text response shown.",
    askPasswordNotice: "Please type your password directly in the form for security, then tap Yes, Proceed.",
    actionLabels: {
      navigate: "Navigated",
      switch_tab: "Opened View",
      add_product: "Product Studio",
      start_demo: "Demo Mode",
      open_enquiry: "Enquiry Form",
      go_back: "Previous Page",
      switch_lang: "Language Updated",
      start_form_fill: "Guided Form",
    },
  },
  "hi-IN": {
    fabAria: "आर्टिसन एआई वॉयस असिस्टेंट खोलें",
    brandName: "Artisan AI",
    statusLabels: {
      IDLE: "तैयार",
      LISTENING: "सुन रही हूँ",
      PROCESSING: "सोच रही हूँ",
      SPEAKING: "बोल रही हूँ",
      CONFIRMATION: "पुष्टि करें",
      ERROR: "ध्यान दें",
      PAUSED: "रुका हुआ",
    },
    welcomePrompt: "बातचीत शुरू करने के लिए अपनी पसंदीदा भाषा चुनें।",
    greetText: "नमस्ते, मैं आर्टिसन एआई हूँ। आप हस्तशिल्प खोजने, बजट तय करने, या उचित दाम पूछने के लिए सहज बात कर सकते हैं।",
    greetSpoken: "नमस्ते! मैं आर्टिसन एआई हूँ। बताइए आज आप क्या खोजना या करना चाहते हैं?",
    transcriptPlaceholder: "ऑर्ब दबाएँ या नीचे लिखकर पूछें...",
    listeningText: "सुन रही हूँ — सहज भाषा में बोलें...",
    textPlaceholder: "हिन्दी, अंग्रेज़ी या हिंग्लिश में पूछें...",
    sendAria: "संदेश भेजें",
    micSpeak: "बोलें",
    micStop: "रोकें",
    micInterrupt: "रोकें और बोलें",
    moreAria: "वॉयस विकल्प",
    muteLabel: "माइक रोकें",
    unmuteLabel: "माइक जारी रखें",
    endLabel: "सत्र समाप्त करें",
    minimizeAria: "छोटा करें",
    restoreAria: "बड़ा करें",
    closeAria: "बंद करें",
    approveBtn: "हाँ, आगे बढ़ें",
    rejectBtn: "रद्द करें",
    endedNotice: "सत्र समाप्त हुआ। नई बातचीत शुरू करने के लिए बोलें दबाएँ।",
    mutedNotice: "माइक रुका हुआ है। नीचे लिखें या विकल्प से जारी रखें।",
    unsupported: "इस ब्राउज़र में वॉयस इनपुट उपलब्ध नहीं है — नीचे लिखकर पूछें।",
    micDenied: "माइक्रोफ़ोन अनुमति नहीं मिली। कृपया ब्राउज़र से अनुमति दें या नीचे लिखें।",
    noMicDevice: "माइक्रोफ़ोन उपलब्ध नहीं है। आप नीचे लिखकर पूछ सकते हैं।",
    micNetworkError: "स्पीच नेटवर्क में समस्या आई — कृपया पुनः प्रयास करें या लिखें।",
    noSpeech: "कोई आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें।",
    unclearSpeech: "आवाज़ स्पष्ट नहीं थी। कृपया फिर बोलें या लिखें।",
    noIndianVoice: "इस डिवाइस पर भारतीय आवाज़ उपलब्ध नहीं है — उत्तर नीचे पढ़ें।",
    askPasswordNotice: "सुरक्षा के लिए पासवर्ड फ़ॉर्म में टाइप करें, फिर आगे बढ़ें दबाएँ।",
    actionLabels: {
      navigate: "पेज खोला",
      switch_tab: "टैब खोला",
      add_product: "प्रोडक्ट स्टूडियो",
      start_demo: "डेमो मोड",
      open_enquiry: "पूछताछ फ़ॉर्म",
      go_back: "पिछला पेज",
      switch_lang: "भाषा बदली",
      start_form_fill: "फ़ॉर्म सहायता",
    },
  },
};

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
    // ignore storage errors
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
    // ignore storage errors
  }
}

function setDomInputValue(el, value) {
  if (!el) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function getFormSpecs(lang) {
  const isHi = lang === "hi-IN";
  return {
    login: {
      name: isHi ? "साइन इन" : "Sign In",
      submitSelector: "#login-form",
      fields: [
        { id: "login-email", label: isHi ? "ईमेल" : "Email", type: "email", required: true },
        { id: "login-password", label: isHi ? "पासवर्ड" : "Password", type: "password", required: true },
      ],
    },
    register: {
      name: isHi ? "पंजीकरण" : "Registration",
      submitSelector: "#register-form",
      fields: [
        { id: "reg-name", label: isHi ? "पूरा नाम" : "Full Name", type: "text", required: true },
        { id: "reg-mobile", label: isHi ? "मोबाइल नंबर" : "Mobile Number", type: "digits", required: false },
        { id: "reg-email", label: isHi ? "ईमेल" : "Email", type: "email", required: true },
        { id: "reg-password", label: isHi ? "पासवर्ड" : "Password", type: "password", required: true },
      ],
    },
    add_product: {
      name: isHi ? "नया उत्पाद" : "Add Craft Product",
      submitAction: "add_product",
      fields: [
        { id: "input-review-title", label: isHi ? "उत्पाद का नाम" : "Product Title", type: "text", required: true, step: 2 },
        { id: "input-review-category", label: isHi ? "श्रेणी" : "Craft Category", type: "select", required: true, step: 2 },
        { id: "input-review-materials", label: isHi ? "सामग्री" : "Materials Used", type: "text", required: false, step: 2 },
        { id: "input-final-price", label: isHi ? "कीमत" : "Price in Rupees", type: "digits", required: true, step: 3 },
      ],
    },
  };
}

export function initVoiceAssistant(appDeps = {}) {
  if (typeof document === "undefined") return null;
  if (document.getElementById("artisan-voice-root")) return null;

  const {
    navigateAndRender,
    switchTab,
    goToWizardStep,
    openAddProductModal,
    startDemoSession,
    openEnquiryForContext,
    getCatalogSnapshot,
    syncSiteLanguage,
    getCurrentRouteName,
    isLoggedIn = () => false,
    isDemoMode = () => false,
  } = appDeps;

  const savedLang = safeReadStorage(VA_LANG_KEY);
  const visitedFlag = safeReadStorage(VA_VISITED_KEY) === "1";

  const state = {
    lang: savedLang === "hi-IN" ? "hi-IN" : "en-IN",
    visited: visitedFlag,
    isOpen: false,
    isMinimized: false,
    moreOpen: false,
    uiState: "IDLE", // IDLE | LISTENING | PROCESSING | SPEAKING | CONFIRMATION | ERROR
    isListening: false,
    isMuted: false,
    sessionActive: false,
    recognition: null,
    audioNoticeShown: false,
    messages: [],
    formMode: null,
    formKey: null,
    fieldIdx: 0,
    speechEnergy: 0,
    dialogue: createDialogueContext(savedLang === "hi-IN" ? "hi-IN" : "en-IN"),
  };

  const SpeechRecCtor = getSpeechRecognitionCtor();

  // Root container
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
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
  panel.setAttribute("data-state", "IDLE");
  panel.hidden = true;

  const waveBarsHtml = Array.from({ length: 16 }, (_, idx) => `<span class="va-wave-bar" data-bar="${idx}"></span>`).join("");

  panel.innerHTML = `
    <header class="va-topbar">
      <div class="va-brand">
        <span class="va-brand-dot" aria-hidden="true"></span>
        <h2 id="va-panel-title" class="va-title">Artisan AI</h2>
      </div>
      <div class="va-top-actions">
        <div class="va-lang-group" role="group" aria-label="Voice language">
          <button type="button" id="va-lang-hi" class="va-lang-pill" data-lang="hi-IN">हिन्दी</button>
          <button type="button" id="va-lang-en" class="va-lang-pill" data-lang="en-IN">EN</button>
        </div>
        <div class="va-more-wrap">
          <button type="button" id="va-more-btn" class="va-icon-btn" aria-haspopup="true" aria-expanded="false" aria-label="Controls">⋯</button>
          <div id="va-more-menu" class="va-more-menu" role="menu" hidden>
            <button type="button" id="va-mute-btn" class="va-menu-item" role="menuitem"></button>
            <button type="button" id="va-end-btn" class="va-menu-item is-danger" role="menuitem"></button>
          </div>
        </div>
        <button type="button" id="va-min-btn" class="va-icon-btn" aria-label="Minimize">—</button>
        <button type="button" id="va-close-btn" class="va-icon-btn" aria-label="Close">✕</button>
      </div>
    </header>

    <div class="va-orb-header">
      <div class="va-orb-stage">
        <span class="va-orb-ambient" aria-hidden="true"></span>
        <span class="va-orb-orbit" aria-hidden="true"></span>
        <button type="button" id="va-orb-btn" class="va-orb" aria-label="Tap orb to speak">
          <span class="va-orb-caustic" aria-hidden="true"></span>
          <svg class="va-orb-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="22"/>
          </svg>
        </button>
      </div>
      <div id="va-wave" class="va-wave" aria-hidden="true">${waveBarsHtml}</div>
      <span id="va-status-text" class="va-status-text" aria-live="polite">Ready</span>
    </div>

    <main class="va-center-stage" id="va-scroll-body">
      <p id="va-transcript" class="va-transcript-text is-placeholder" aria-live="polite"></p>
      <div id="va-messages" class="va-messages" role="log" aria-live="polite"></div>

      <div id="va-welcome-card" class="va-inline-prompt" hidden>
        <p id="va-welcome-text" class="va-inline-hint"></p>
        <div class="va-pill-row">
          <button type="button" id="va-welcome-hi" class="va-pill-primary">हिन्दी</button>
          <button type="button" id="va-welcome-en" class="va-pill-secondary">English</button>
        </div>
      </div>

      <div id="va-confirm-card" class="va-inline-prompt" hidden>
        <p id="va-confirm-text" class="va-inline-hint"></p>
        <div class="va-pill-row">
          <button type="button" id="va-confirm-yes" class="va-pill-primary"></button>
          <button type="button" id="va-confirm-no" class="va-pill-secondary"></button>
        </div>
      </div>
    </main>

    <footer class="va-bottom-dock">
      <button type="button" id="va-mic-btn" class="va-mic-btn"></button>
      <form id="va-text-form" class="va-text-form" autocomplete="off">
        <input type="text" id="va-text-input" class="va-text-input" />
        <button type="submit" id="va-send-btn" class="va-send-btn" aria-label="Send">↑</button>
      </form>
    </footer>
  `;

  root.appendChild(panel);
  root.appendChild(fab);
  document.body.appendChild(root);

  const els = {
    statusText: panel.querySelector("#va-status-text"),
    title: panel.querySelector("#va-panel-title"),
    langHi: panel.querySelector("#va-lang-hi"),
    langEn: panel.querySelector("#va-lang-en"),
    moreBtn: panel.querySelector("#va-more-btn"),
    moreMenu: panel.querySelector("#va-more-menu"),
    minBtn: panel.querySelector("#va-min-btn"),
    closeBtn: panel.querySelector("#va-close-btn"),
    orbBtn: panel.querySelector("#va-orb-btn"),
    waveBars: Array.from(panel.querySelectorAll(".va-wave-bar")),
    transcript: panel.querySelector("#va-transcript"),
    scrollBody: panel.querySelector("#va-scroll-body"),
    welcomeCard: panel.querySelector("#va-welcome-card"),
    welcomeText: panel.querySelector("#va-welcome-text"),
    welcomeHi: panel.querySelector("#va-welcome-hi"),
    welcomeEn: panel.querySelector("#va-welcome-en"),
    messages: panel.querySelector("#va-messages"),
    confirmCard: panel.querySelector("#va-confirm-card"),
    confirmText: panel.querySelector("#va-confirm-text"),
    confirmYes: panel.querySelector("#va-confirm-yes"),
    confirmNo: panel.querySelector("#va-confirm-no"),
    muteBtn: panel.querySelector("#va-mute-btn"),
    micBtn: panel.querySelector("#va-mic-btn"),
    endBtn: panel.querySelector("#va-end-btn"),
    textForm: panel.querySelector("#va-text-form"),
    textInput: panel.querySelector("#va-text-input"),
    sendBtn: panel.querySelector("#va-send-btn"),
  };

  function c() {
    return COPY[state.lang] || COPY["en-IN"];
  }

  let waveTick = 0;
  let waveTimer = null;
  let autoListenTimer = null;

  function clearAutoListenTimer() {
    if (autoListenTimer !== null) {
      window.clearTimeout(autoListenTimer);
      autoListenTimer = null;
    }
  }

  function renderOrbAndWaveStep() {
    waveTick += 0.34;
    state.speechEnergy = Math.max(0, state.speechEnergy * 0.84);

    const mode = state.uiState;
    let targetAmp = 0;
    if (mode === "LISTENING") {
      targetAmp = 0.25 + state.speechEnergy * 0.75 + Math.abs(Math.sin(waveTick * 1.1)) * 0.2;
    } else if (mode === "SPEAKING") {
      targetAmp = 0.32 + Math.abs(Math.sin(waveTick * 1.65)) * 0.55;
    } else if (mode === "PROCESSING") {
      targetAmp = 0.14 + Math.abs(Math.cos(waveTick * 1.2)) * 0.12;
    }
    root.style.setProperty("--va-amp", targetAmp.toFixed(3));

    const center = (els.waveBars.length - 1) / 2;
    els.waveBars.forEach((bar, i) => {
      const falloff = 1 - Math.abs(i - center) / (center + 1.5);
      let height = 4;
      if (mode === "LISTENING") {
        height = 5 + (Math.abs(Math.sin(waveTick * 1.45 + i * 0.6)) * 12 + state.speechEnergy * 10) * falloff;
      } else if (mode === "SPEAKING") {
        height = 5 + Math.abs(Math.sin(waveTick * 1.9 + i * 0.52)) * 16 * falloff;
      } else if (mode === "PROCESSING") {
        height = 5 + Math.abs(Math.cos(waveTick * 1.1 + i * 0.7)) * 8 * falloff;
      } else {
        height = 4 + Math.abs(Math.sin(waveTick * 0.35 + i * 0.38)) * 2.5 * falloff;
      }
      bar.style.height = `${Math.round(height)}px`;
    });
  }

  function ensureWaveAnimation() {
    if (waveTimer !== null) return;
    renderOrbAndWaveStep();
    waveTimer = window.setInterval(renderOrbAndWaveStep, 85);
  }

  function stopWaveAnimation() {
    if (waveTimer !== null) {
      window.clearInterval(waveTimer);
      waveTimer = null;
    }
    root.style.setProperty("--va-amp", "0");
  }

  function setUiState(nextState) {
    state.uiState = nextState;
    panel.setAttribute("data-state", nextState);
    renderOrbAndWaveStep();
    updateUI();
  }

  function appendMessage(role, text, { actionLabel = "", isError = false } = {}) {
    if (!text) return;
    state.messages.push({ role, text, actionLabel, isError });
    if (state.messages.length > 24) state.messages = state.messages.slice(-24);
    if (!els.messages) return;

    const item = document.createElement("div");
    item.className = `va-msg ${role === "user" ? "is-user" : "is-assistant"}${isError ? " is-error" : ""}`;
    const bodySpan = document.createElement("div");
    bodySpan.textContent = text;
    item.appendChild(bodySpan);

    if (actionLabel) {
      const badge = document.createElement("div");
      badge.className = "va-action-tag";
      badge.textContent = `✓ ${actionLabel}`;
      item.appendChild(badge);
    }
    els.messages.appendChild(item);
    if (els.scrollBody) {
      els.scrollBody.scrollTop = els.scrollBody.scrollHeight;
    }
  }

  function setTranscript(text, isPlaceholder = false) {
    if (!els.transcript) return;
    els.transcript.textContent = text || c().transcriptPlaceholder;
    els.transcript.classList.toggle("is-placeholder", isPlaceholder || !text);
  }

  function speakResponse(text, { lang = state.lang, ssml = null, interrupt = true, autoListenAfter = false } = {}) {
    if (!text) return Promise.resolve(false);
    const profile = getVoiceProfileForLang(lang);
    clearAutoListenTimer();

    return ttsService.speak(text, {
      lang: profile.languageCode,
      ssml,
      interrupt,
      onStart: () => {
        if (state.isOpen && state.uiState !== "CONFIRMATION") {
          setUiState("SPEAKING");
        }
      },
      onEnd: () => {
        if (state.uiState === "SPEAKING") {
          setUiState(state.dialogue.pendingConfirmation || state.formMode ? "CONFIRMATION" : "IDLE");
        }
        if (
          autoListenAfter &&
          state.sessionActive &&
          state.isOpen &&
          !state.isMinimized &&
          !state.isMuted &&
          state.formMode !== "PASSWORD_TYPING" &&
          SpeechRecCtor
        ) {
          clearAutoListenTimer();
          autoListenTimer = window.setTimeout(() => {
            if (state.sessionActive && state.isOpen && !state.isMuted && !state.isListening) {
              startListening();
            }
          }, 360);
        }
      },
      onError: (ev) => {
        if (state.uiState === "SPEAKING") {
          setUiState(state.dialogue.pendingConfirmation || state.formMode ? "CONFIRMATION" : "IDLE");
        }
        const code = ev?.error || "";
        if (!state.audioNoticeShown && (code === "tts-unavailable" || code === "tts-not-configured")) {
          state.audioNoticeShown = true;
          const lastMsg = els.messages?.lastElementChild;
          if (lastMsg && !lastMsg.textContent.includes(c().noIndianVoice)) {
            const note = document.createElement("div");
            note.style.fontSize = "11px";
            note.style.opacity = "0.55";
            note.style.marginTop = "6px";
            note.textContent = c().noIndianVoice;
            lastMsg.appendChild(note);
          }
        }
      },
    });
  }

  function stopSpeaking() {
    clearAutoListenTimer();
    ttsService.stop();
    if (state.uiState === "SPEAKING") {
      setUiState(state.dialogue.pendingConfirmation || state.formMode ? "CONFIRMATION" : "IDLE");
    }
  }

  function stopListening() {
    clearAutoListenTimer();
    if (state.recognition && state.isListening) {
      try {
        state.recognition.stop();
      } catch {
        // ignore stop failure
      }
    }
    state.isListening = false;
    if (state.uiState === "LISTENING") {
      setUiState(state.dialogue.pendingConfirmation || state.formMode ? "CONFIRMATION" : "IDLE");
    }
  }

  function closeMoreMenu() {
    state.moreOpen = false;
    if (els.moreMenu) els.moreMenu.hidden = true;
    if (els.moreBtn) els.moreBtn.setAttribute("aria-expanded", "false");
  }

  function endConversation() {
    closeMoreMenu();
    state.sessionActive = false;
    state.dialogue.pendingConfirmation = null;
    state.dialogue.awaitingSlot = null;
    state.formMode = null;
    state.formKey = null;
    stopListening();
    stopSpeaking();
    setTranscript("", true);
    setUiState("IDLE");
    appendMessage("assistant", c().endedNotice);
  }

  function toggleMute() {
    closeMoreMenu();
    state.isMuted = !state.isMuted;
    if (state.isMuted) {
      stopListening();
      stopSpeaking();
      appendMessage("assistant", c().mutedNotice);
    } else if (state.sessionActive && state.isOpen && SpeechRecCtor) {
      startListening();
    }
    updateUI();
  }

  function syncDashboardMobileClass() {
    const dashShell = document.getElementById("artisan-dashboard-shell");
    document.body.classList.toggle("va-dashboard-open", Boolean(dashShell && !dashShell.classList.contains("hidden")));
  }

  function updateUI() {
    const strings = c();
    const panelVisible = state.isOpen && !state.isMinimized;
    panel.hidden = !panelVisible;
    panel.setAttribute("aria-modal", "false");

    fab.setAttribute("aria-label", state.isMinimized ? strings.restoreAria : strings.fabAria);
    fab.setAttribute("aria-expanded", String(panelVisible));
    fab.classList.toggle("is-listening", state.isListening);
    fab.classList.toggle("has-saved-session", state.isMinimized && state.messages.length > 0);
    fab.classList.toggle("is-hidden", panelVisible);

    const statusKey = state.isMuted && state.uiState === "IDLE" ? "PAUSED" : state.uiState;
    if (els.statusText) {
      els.statusText.textContent = strings.statusLabels[statusKey] || strings.statusLabels.IDLE;
    }
    if (els.title) els.title.textContent = strings.brandName;
    if (els.langHi) els.langHi.setAttribute("aria-pressed", String(state.lang === "hi-IN"));
    if (els.langEn) els.langEn.setAttribute("aria-pressed", String(state.lang === "en-IN"));
    if (els.moreBtn) els.moreBtn.setAttribute("aria-label", strings.moreAria);
    if (els.minBtn) {
      els.minBtn.setAttribute("aria-label", state.isMinimized ? strings.restoreAria : strings.minimizeAria);
      els.minBtn.textContent = state.isMinimized ? "+" : "—";
    }
    if (els.closeBtn) els.closeBtn.setAttribute("aria-label", strings.closeAria);

    if (els.welcomeCard) els.welcomeCard.hidden = state.visited;
    if (els.welcomeText && !state.visited) els.welcomeText.textContent = strings.welcomePrompt;

    const showConfirm = Boolean(state.dialogue.pendingConfirmation || state.formMode === "PASSWORD_TYPING");
    if (els.confirmCard) {
      els.confirmCard.hidden = !showConfirm;
      if (showConfirm) {
        if (els.confirmText) {
          els.confirmText.textContent =
            state.formMode === "PASSWORD_TYPING"
              ? strings.askPasswordNotice
              : state.lang === "hi-IN"
                ? state.dialogue.pendingConfirmation?.promptHi || "क्या आप आगे बढ़ना चाहते हैं?"
                : state.dialogue.pendingConfirmation?.promptEn || "Confirm before proceeding?";
        }
        if (els.confirmYes) els.confirmYes.textContent = strings.approveBtn;
        if (els.confirmNo) els.confirmNo.textContent = strings.rejectBtn;
      }
    }

    if (els.muteBtn) {
      els.muteBtn.textContent = state.isMuted ? strings.unmuteLabel : strings.muteLabel;
      els.muteBtn.classList.toggle("is-active", state.isMuted);
    }
    if (els.micBtn) {
      els.micBtn.disabled = state.formMode === "PASSWORD_TYPING";
      els.micBtn.classList.toggle("is-listening", state.isListening);
      if (state.uiState === "SPEAKING") els.micBtn.textContent = strings.micInterrupt;
      else if (state.isListening) els.micBtn.textContent = strings.micStop;
      else els.micBtn.textContent = strings.micSpeak;
    }
    if (els.endBtn) els.endBtn.textContent = strings.endLabel;
    if (els.textInput) els.textInput.placeholder = strings.textPlaceholder;
    if (els.sendBtn) els.sendBtn.setAttribute("aria-label", strings.sendAria);

    syncDashboardMobileClass();
  }

  async function executeWebsiteAction(action) {
    if (!action || typeof action !== "object") return "";
    const labels = c().actionLabels;

    if (action.type === "switch_lang" && action.lang) {
      state.lang = action.lang === "hi-IN" ? "hi-IN" : "en-IN";
      state.dialogue.lang = state.lang;
      safeWriteStorage(VA_LANG_KEY, state.lang);
      if (typeof syncSiteLanguage === "function") {
        syncSiteLanguage(state.lang === "hi-IN" ? "hi" : "en");
      }
      updateUI();
      return labels.switch_lang;
    }

    if (action.type === "go_back") {
      if (typeof window !== "undefined" && window.history.length > 1) {
        window.history.back();
        return labels.go_back;
      }
      if (typeof navigateAndRender === "function") await navigateAndRender("/");
      return labels.go_back;
    }

    if (action.type === "navigate" && action.path) {
      if (typeof navigateAndRender === "function") {
        await navigateAndRender(action.path);
        return labels.navigate;
      }
    }

    if (action.type === "switch_tab" && action.tab) {
      const dashShell = document.getElementById("artisan-dashboard-shell");
      const dashOpen = Boolean(dashShell && !dashShell.classList.contains("hidden"));
      if (!dashOpen && typeof navigateAndRender === "function") {
        await navigateAndRender("/artisan/dashboard");
      }
      if (typeof switchTab === "function") switchTab(action.tab);
      return labels.switch_tab;
    }

    if (action.type === "start_demo") {
      if (typeof startDemoSession === "function") {
        await startDemoSession();
        return labels.start_demo;
      }
    }

    if (action.type === "add_product") {
      const dashShell = document.getElementById("artisan-dashboard-shell");
      const dashOpen = Boolean(dashShell && !dashShell.classList.contains("hidden"));
      if (!dashOpen && typeof navigateAndRender === "function") {
        await navigateAndRender("/artisan/dashboard");
      }
      if (typeof switchTab === "function") switchTab("cataloging");
      if (typeof goToWizardStep === "function") goToWizardStep(2);
      if (typeof openAddProductModal === "function" && !document.getElementById("view-cataloging")) {
        openAddProductModal();
      }
      return labels.add_product;
    }

    if (action.type === "open_enquiry") {
      if (typeof openEnquiryForContext === "function") {
        const opened = openEnquiryForContext();
        if (opened) return labels.open_enquiry;
      }
      const btn = document.querySelector("#public-product-detail-container [data-open-enquiry], #public-page-public-artisan [data-open-enquiry]");
      if (btn) {
        btn.click();
        return labels.open_enquiry;
      }
    }

    if (action.type === "confirm_submit_active") {
      const modalForm = document.querySelector("#edit-product-modal:not(.hidden) #btn-save-product-publish, #buyer-inquiry-modal:not(.hidden) #inq-submit-btn, #login-form:not(.hidden) #login-submit-btn, #register-form:not(.hidden) #register-submit-btn");
      if (modalForm) {
        modalForm.click();
        return labels.navigate;
      }
      document.getElementById("btn-confirm-checked-review")?.click();
      document.getElementById("btn-publish-craft")?.click();
      return labels.add_product;
    }

    if (action.type === "confirm_delete") {
      const delBtn = document.getElementById("btn-confirm-delete-product");
      if (delBtn && delBtn.offsetParent !== null) {
        delBtn.click();
        return labels.switch_tab;
      }
      if (isLoggedIn()) {
        if (typeof switchTab === "function") switchTab("catalog");
        return labels.switch_tab;
      }
    }

    if (action.type === "start_form_fill") {
      const formKey = detectVisibleFormKey();
      if (formKey) {
        startGuidedForm(formKey);
        return labels.start_form_fill;
      }
    }

    return "";
  }

  function detectVisibleFormKey() {
    const loginPage = document.getElementById("public-page-login");
    if (loginPage && !loginPage.classList.contains("hidden") && !loginPage.closest(".hidden")) return "login";
    const regPage = document.getElementById("public-page-register");
    if (regPage && !regPage.classList.contains("hidden") && !regPage.closest(".hidden")) return "register";
    const dashShell = document.getElementById("artisan-dashboard-shell");
    const catView = document.getElementById("view-cataloging");
    if (dashShell && !dashShell.classList.contains("hidden") && catView && !catView.classList.contains("hidden")) {
      return "add_product";
    }
    return null;
  }

  function startGuidedForm(formKey) {
    const spec = getFormSpecs(state.lang)[formKey];
    if (!spec) return;
    state.formKey = formKey;
    state.fieldIdx = 0;
    askGuidedField();
  }

  function askGuidedField() {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) return;
    if (state.fieldIdx >= spec.fields.length) {
      state.formMode = "CONFIRMING_SUBMIT";
      state.dialogue.pendingConfirmation = {
        action: { type: "confirm_submit_active" },
        promptEn: "Ready to submit this form?",
        promptHi: "क्या आप यह फ़ॉर्म जमा करने के लिए तैयार हैं?",
      };
      setUiState("CONFIRMATION");
      const msg = state.lang === "hi-IN" ? "सभी विवरण तैयार हैं। क्या मैं फ़ॉर्म जमा कर दूँ?" : "All details are ready. Would you like me to submit this form now?";
      appendMessage("assistant", msg);
      void speakResponse(msg, { autoListenAfter: true });
      return;
    }

    const field = spec.fields[state.fieldIdx];
    if (field.step && typeof goToWizardStep === "function") goToWizardStep(field.step);
    const el = document.getElementById(field.id);
    if (el) el.focus?.();

    if (field.type === "password") {
      stopListening();
      state.formMode = "PASSWORD_TYPING";
      setUiState("CONFIRMATION");
      appendMessage("assistant", c().askPasswordNotice);
      void speakResponse(c().askPasswordNotice, { autoListenAfter: false });
      return;
    }

    state.formMode = "ASKING_FIELD";
    const prompt = state.lang === "hi-IN" ? `कृपया ${field.label} बताएं।` : `Please tell me the ${field.label}.`;
    appendMessage("assistant", prompt);
    void speakResponse(prompt, { autoListenAfter: true });
  }

  function handleGuidedFormTurn(rawText) {
    const spec = getFormSpecs(state.lang)[state.formKey];
    if (!spec) {
      state.formMode = null;
      return false;
    }
    if (matchIntent(rawText, ["cancel"])?.intent === "cancel") {
      state.formMode = null;
      state.formKey = null;
      state.dialogue.pendingConfirmation = null;
      const msg = state.lang === "hi-IN" ? "फ़ॉर्म सहायता रद्द कर दी गई।" : "Cancelled guided form entry.";
      appendMessage("assistant", msg);
      void speakResponse(msg);
      return true;
    }

    if (state.formMode === "PASSWORD_TYPING") {
      const field = spec.fields[state.fieldIdx];
      const inputEl = document.getElementById(field?.id || "");
      if (inputEl?.value) {
        state.fieldIdx += 1;
        state.formMode = null;
        askGuidedField();
      } else {
        appendMessage("assistant", c().askPasswordNotice, { isError: true });
      }
      return true;
    }

    if (state.formMode === "ASKING_FIELD") {
      const field = spec.fields[state.fieldIdx];
      let val = rawText;
      if (field.type === "digits") {
        val = parseSpokenDigits(rawText);
        if (!val) {
          const retry = state.lang === "hi-IN" ? "कृपया स्पष्ट अंक बोलें।" : "Please say clear digits for this field.";
          appendMessage("assistant", retry, { isError: true });
          void speakResponse(retry, { autoListenAfter: true });
          return true;
        }
      } else if (field.type === "email") {
        val = parseSpokenEmail(rawText);
      } else if (field.type === "select") {
        const sel = document.getElementById(field.id);
        const opts = Array.from(sel?.options || []).map((o) => ({ value: o.value, label: o.textContent || o.value }));
        const matched = matchCategoryOption(rawText, opts);
        if (matched) val = matched;
      }

      setDomInputValue(document.getElementById(field.id), val);
      state.fieldIdx += 1;
      askGuidedField();
      return true;
    }
    return false;
  }

  async function tryRemoteGeminiAssistant(userText) {
    if (!hasExpressApiBackend()) return null;
    const token = safeReadStorage("artisan_auth_token_v1");
    if (!token) return null;
    try {
      const controller = new AbortController();
      const tId = window.setTimeout(() => controller.abort(), 5500);
      const res = await fetch(resolveApiUrl("/api/ai/assistant"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: userText,
          lang: state.lang,
          history: state.dialogue.turns.slice(-6),
          context: {
            currentRoute: typeof getCurrentRouteName === "function" ? getCurrentRouteName() : "unknown",
            isLoggedIn: Boolean(isLoggedIn()),
            isDemoMode: Boolean(isDemoMode()),
            lastCraft: state.dialogue.lastCraft,
            lastQuery: state.dialogue.lastQuery,
            lastMaxPrice: state.dialogue.lastMaxPrice,
          },
        }),
        signal: controller.signal,
      });
      window.clearTimeout(tId);
      if (!res.ok || !isJsonResponse(res)) return null;
      const data = await res.json();
      if (!data?.success || !data?.reply) return null;
      return data;
    } catch {
      return null;
    }
  }

  async function processUserUtterance(rawText, { fromVoice = false } = {}) {
    const clean = String(rawText || "").trim();
    if (!clean) return;

    clearAutoListenTimer();
    stopSpeaking();
    state.visited = true;
    safeWriteStorage(VA_VISITED_KEY, "1");

    appendMessage("user", clean);
    setTranscript(clean, false);

    if (state.formMode === "ASKING_FIELD" || state.formMode === "PASSWORD_TYPING") {
      const handled = handleGuidedFormTurn(clean);
      if (handled) return;
    }

    state.dialogue.turns.push({ role: "user", text: clean });
    setUiState("PROCESSING");

    let turn = null;
    const isFollowUpSlot = Boolean(state.dialogue.pendingConfirmation || state.dialogue.awaitingSlot);
    if (!isFollowUpSlot && hasExpressApiBackend()) {
      const remote = await tryRemoteGeminiAssistant(clean);
      if (remote) {
        const langDetected = remote.speechLang || detectLanguageFromText(clean) || state.lang;
        turn = {
          replyEn: remote.reply,
          replyHi: remote.reply,
          speechLang: langDetected,
          action: remote.action || undefined,
          requiresConfirmation: remote.requiresConfirmation,
        };
      }
    }

    if (!turn) {
      const snapshot = typeof getCatalogSnapshot === "function" ? getCatalogSnapshot() : [];
      turn = resolveConversationalTurn(clean, state.dialogue, {
        isLoggedIn: Boolean(isLoggedIn()),
        isDemoMode: Boolean(isDemoMode()),
        currentRoute: typeof getCurrentRouteName === "function" ? getCurrentRouteName() : "home",
        catalogProducts: snapshot,
      });
    }

    if (turn.speechLang && turn.action?.type === "switch_lang") {
      state.lang = turn.speechLang;
      state.dialogue.lang = turn.speechLang;
      safeWriteStorage(VA_LANG_KEY, state.lang);
    }

    const useHindi = (turn.speechLang || state.lang) === "hi-IN";
    const visibleReply = turn.reuseText || (useHindi ? turn.replyHi : turn.replyEn);
    state.dialogue.lastReplyEn = turn.replyEn || state.dialogue.lastReplyEn;
    state.dialogue.lastReplyHi = turn.replyHi || state.dialogue.lastReplyHi;
    state.dialogue.turns.push({ role: "model", text: visibleReply });

    let actionLabel = "";
    if (turn.requiresConfirmation && !state.dialogue.pendingConfirmation) {
      state.dialogue.pendingConfirmation = {
        action: turn.action || null,
        promptEn: visibleReply,
        promptHi: visibleReply,
      };
    }

    state.turnNavigated = false;
    if (turn.action && !turn.requiresConfirmation) {
      actionLabel = await executeWebsiteAction(turn.action);
    }

    if (state.dialogue.pendingConfirmation || state.formMode) {
      setUiState("CONFIRMATION");
    } else if (turn.isError) {
      setUiState("ERROR");
    } else {
      setUiState("IDLE");
    }

    appendMessage("assistant", visibleReply, {
      actionLabel,
      isError: Boolean(turn.isError),
    });

    await speakResponse(visibleReply, {
      lang: turn.speechLang || state.lang,
      autoListenAfter: fromVoice && !state.isMuted && !turn.isError && !state.turnNavigated,
    });
  }

  function startListening() {
    const strings = c();
    state.isMuted = false;
    state.sessionActive = true;
    clearAutoListenTimer();
    stopSpeaking();
    closeMoreMenu();

    if (!SpeechRecCtor) {
      setUiState("ERROR");
      setTranscript(strings.unsupported, false);
      appendMessage("assistant", strings.unsupported, { isError: true });
      return;
    }

    if (state.formMode === "PASSWORD_TYPING") {
      appendMessage("assistant", strings.askPasswordNotice, { isError: true });
      return;
    }

    if (state.isListening) {
      stopListening();
      return;
    }

    if (state.recognition) {
      try {
        state.recognition.abort();
      } catch {
        // ignore abort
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
    let handled = false;
    let hadError = false;

    setTranscript(strings.listeningText, true);

    rec.onstart = () => {
      state.isListening = true;
      setUiState("LISTENING");
    };

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) finalTranscript += chunk;
        else interim += chunk;
      }
      state.speechEnergy = 1;
      latestTranscript = (finalTranscript || interim).trim();
      if (latestTranscript) setTranscript(latestTranscript, false);
      if (finalTranscript.trim() && !handled) {
        handled = true;
        state.isListening = false;
        void processUserUtterance(finalTranscript.trim(), { fromVoice: true });
      }
    };

    rec.onerror = (event) => {
      hadError = true;
      state.isListening = false;
      const errCode = event?.error || "";
      let errMsg = strings.unclearSpeech;
      if (errCode === "not-allowed" || errCode === "service-not-allowed") errMsg = strings.micDenied;
      else if (errCode === "no-speech") errMsg = strings.noSpeech;
      else if (errCode === "audio-capture") errMsg = strings.noMicDevice;
      else if (errCode === "network") errMsg = strings.micNetworkError;
      else if (errCode === "aborted") {
        setUiState("IDLE");
        return;
      }
      setUiState("ERROR");
      setTranscript(errMsg, false);
      appendMessage("assistant", errMsg, { isError: true });
      void speakResponse(errMsg, { autoListenAfter: false });
    };

    rec.onend = () => {
      state.isListening = false;
      if (!hadError && !handled) {
        if (latestTranscript) {
          handled = true;
          void processUserUtterance(latestTranscript, { fromVoice: true });
        } else {
          setUiState("IDLE");
          setTranscript("", true);
        }
      }
    };

    try {
      rec.start();
    } catch {
      state.isListening = false;
      setUiState("ERROR");
      appendMessage("assistant", strings.unclearSpeech, { isError: true });
    }
  }

  function handleLanguageSelection(chosenLang, speakGreeting = true) {
    state.lang = chosenLang === "hi-IN" ? "hi-IN" : "en-IN";
    state.dialogue.lang = state.lang;
    state.visited = true;
    state.sessionActive = true;
    safeWriteStorage(VA_LANG_KEY, state.lang);
    safeWriteStorage(VA_VISITED_KEY, "1");
    setTranscript("", true);
    updateUI();

    const strings = c();
    if (state.messages.length === 0) {
      appendMessage("assistant", strings.greetText);
    }
    if (!SpeechRecCtor && speakGreeting) {
      appendMessage("assistant", strings.unsupported, { isError: true });
    }
    if (speakGreeting) {
      void speakResponse(strings.greetSpoken, {
        lang: state.lang,
        autoListenAfter: Boolean(SpeechRecCtor) && !state.isMuted,
      });
    }
  }

  function minimizeAssistant({ fromNavigation = false } = {}) {
    closeMoreMenu();
    state.sessionActive = false;
    clearAutoListenTimer();
    stopListening();
    if (!fromNavigation) {
      stopSpeaking();
    }
    stopWaveAnimation();
    if (state.isOpen) {
      state.isMinimized = true;
      updateUI();
    }
  }

  function openPanel() {
    state.isOpen = true;
    state.isMinimized = false;
    ensureWaveAnimation();
    updateUI();

    if (!state.visited) {
      setTranscript("", true);
      els.welcomeHi?.focus();
      return;
    }

    if (state.messages.length === 0) {
      appendMessage("assistant", c().greetText);
    }
    if (els.scrollBody) {
      els.scrollBody.scrollTop = els.scrollBody.scrollHeight;
    }
    setTranscript("", true);
    els.textInput?.focus();
  }

  function closePanel() {
    closeMoreMenu();
    state.sessionActive = false;
    clearAutoListenTimer();
    stopListening();
    stopSpeaking();
    stopWaveAnimation();
    state.isOpen = false;
    state.isMinimized = false;
    updateUI();
    fab.focus();
  }

  // Event Wiring
  fab.addEventListener("click", () => {
    if (state.isOpen && !state.isMinimized) closePanel();
    else openPanel();
  });

  els.moreBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.moreOpen = !state.moreOpen;
    if (els.moreMenu) els.moreMenu.hidden = !state.moreOpen;
    els.moreBtn.setAttribute("aria-expanded", String(state.moreOpen));
  });

  document.addEventListener("click", (e) => {
    if (state.moreOpen && !e.target.closest?.(".va-more-wrap")) {
      closeMoreMenu();
    }
  });

  els.minBtn?.addEventListener("click", () => {
    minimizeAssistant({ fromNavigation: false });
    fab.focus();
  });

  els.closeBtn?.addEventListener("click", closePanel);
  els.welcomeHi?.addEventListener("click", () => handleLanguageSelection("hi-IN", true));
  els.welcomeEn?.addEventListener("click", () => handleLanguageSelection("en-IN", true));
  els.langHi?.addEventListener("click", () => handleLanguageSelection("hi-IN", true));
  els.langEn?.addEventListener("click", () => handleLanguageSelection("en-IN", true));

  const triggerOrbOrMic = () => {
    if (!state.visited) {
      handleLanguageSelection(state.lang, false);
    }
    if (state.uiState === "SPEAKING") {
      stopSpeaking();
      startListening();
      return;
    }
    startListening();
  };

  els.orbBtn?.addEventListener("click", triggerOrbOrMic);
  els.micBtn?.addEventListener("click", triggerOrbOrMic);
  els.muteBtn?.addEventListener("click", toggleMute);
  els.endBtn?.addEventListener("click", endConversation);

  els.confirmYes?.addEventListener("click", () => {
    if (state.formMode === "PASSWORD_TYPING") {
      void handleGuidedFormTurn("continue");
    } else {
      void processUserUtterance("yes", { fromVoice: false });
    }
  });
  els.confirmNo?.addEventListener("click", () => {
    void processUserUtterance("cancel", { fromVoice: false });
  });

  els.textForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = (els.textInput?.value || "").trim();
    if (!val) return;
    els.textInput.value = "";
    state.sessionActive = true;
    void processUserUtterance(val, { fromVoice: false });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.isOpen) {
      if (state.moreOpen) {
        closeMoreMenu();
        return;
      }
      e.preventDefault();
      closePanel();
    }
  });

  const handleActualNavigationEvent = () => {
    state.turnNavigated = true;
    if (state.isOpen && !state.isMinimized) {
      minimizeAssistant({ fromNavigation: true });
    } else {
      clearAutoListenTimer();
      stopListening();
    }
  };

  window.addEventListener("artisan:route-navigated", handleActualNavigationEvent);
  window.addEventListener("artisan:view-navigated", handleActualNavigationEvent);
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
          state.uiState !== "IDLE" ||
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
        if (state.isOpen || state.isListening) markSessionGreeted();
        return;
      }

      attemptInFlight = true;
      let started = false;
      const played = await ttsService.speak(VOICE_IDENTITY.welcomeGreeting, {
        lang: VOICE_IDENTITY.defaultLanguageCode,
        ssml: VOICE_IDENTITY.welcomeSsml,
        interrupt: false,
        onStart: () => {
          started = true;
          markSessionGreeted();
        },
        onError: (ev) => {
          if (ev?.error === "not-allowed" && !isUserGesture && safeReadSession(VA_SESSION_GREETED_KEY) !== "1") {
            armInteractionFallback();
            return;
          }
          markSessionGreeted();
        },
      });
      attemptInFlight = false;
      if (played && !started) markSessionGreeted();
    }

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

  updateUI();
  setTranscript("", true);
  setupSessionWelcomeGreeting();

  return {
    openPanel,
    closePanel,
    processUserUtterance,
    getState: () => ({ ...state }),
  };
}
