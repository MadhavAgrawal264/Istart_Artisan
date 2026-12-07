/**
 * ARTISAN REIMAGINED — Centralized Voice Identity Configuration
 * Locked to a single permanent Indian English female Chirp 3 HD persona
 * so welcome greetings, assistant replies, and guided speech share one voice.
 */

export const CHIRP3_CANDIDATE_SPEAKERS = Object.freeze(["Aoede", "Kore", "Leda", "Laomedeia"]);

export const CHIRP3_CANDIDATE_VOICES = Object.freeze([
  "en-IN-Chirp3-HD-Aoede",
  "en-IN-Chirp3-HD-Kore",
  "en-IN-Chirp3-HD-Leda",
  "en-IN-Chirp3-HD-Laomedeia",
]);

/**
 * Default selected Chirp 3 HD female speaker for Artisan Reimagined:
 * "Aoede" — Google Cloud's warm, conversational host persona.
 * Pairs with hi-IN-Chirp3-HD-Aoede for Hindi responses so the voice identity stays consistent.
 */
export const SELECTED_CHIRP3_SPEAKER = "Aoede";

export const VOICE_IDENTITY = Object.freeze({
  provider: "google-cloud-tts",
  modelTier: "Chirp3-HD",
  speaker: SELECTED_CHIRP3_SPEAKER,
  defaultVoiceName: `en-IN-Chirp3-HD-${SELECTED_CHIRP3_SPEAKER}`,
  defaultLanguageCode: "en-IN",
  hindiVoiceName: `hi-IN-Chirp3-HD-${SELECTED_CHIRP3_SPEAKER}`,
  hindiLanguageCode: "hi-IN",
  speakingRate: 0.92,
  audioEncoding: "MP3",
  welcomeGreeting: "Namaste, Welcome to Artisan Reimagined.",
  welcomeSsml: '<speak>Namaste,<break time="300ms"/> Welcome to Artisan Reimagined.</speak>',
});

/**
 * Resolves the frozen Chirp 3 HD voice configuration for a requested language.
 * Never falls back to en-US, en-GB, or any non-Indian English accent.
 */
export function getVoiceProfileForLang(langCode = "en-IN") {
  const lower = String(langCode || "en-IN").toLowerCase();
  if (lower.startsWith("hi")) {
    return Object.freeze({
      languageCode: VOICE_IDENTITY.hindiLanguageCode,
      voiceName: VOICE_IDENTITY.hindiVoiceName,
      speakingRate: VOICE_IDENTITY.speakingRate,
      audioEncoding: VOICE_IDENTITY.audioEncoding,
    });
  }
  return Object.freeze({
    languageCode: VOICE_IDENTITY.defaultLanguageCode,
    voiceName: VOICE_IDENTITY.defaultVoiceName,
    speakingRate: VOICE_IDENTITY.speakingRate,
    audioEncoding: VOICE_IDENTITY.audioEncoding,
  });
}

export function escapeSsmlText(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Wraps spoken replies in lightweight Chirp 3 HD SSML with natural pauses around
 * "Namaste" and sentence punctuation.
 */
export function buildChirp3Ssml(text) {
  const raw = String(text || "").trim();
  if (!raw) return "";
  if (raw === VOICE_IDENTITY.welcomeGreeting) {
    return VOICE_IDENTITY.welcomeSsml;
  }
  const escaped = escapeSsmlText(raw)
    .replace(/\bNamaste([,!.]?)\s*/gi, 'Namaste<break time="260ms"/> ')
    .replace(/नमस्ते([।,!.]?)\s*/g, 'नमस्ते<break time="260ms"/> ');
  return `<speak>${escaped}</speak>`;
}

const INDIAN_FEMALE_VOICE_RE =
  /(neerja|kavya|ananya|heera|veena|isha|priya|aditi|lekha|kalpana|swara|kajal|nisha|shreya|divya|google.*hindi|google.*हिन्दी|india.*female|female.*india)/i;
const INDIAN_MALE_VOICE_RE = /(rishi|prabhat|ravi|hemant|madhur|arjun|aarav|\bmale\b)/i;
const FOREIGN_ACCENT_RE =
  /(en-us|en-gb|en-au|en-ca|en-nz|en-ie|en-za|united states|great britain|british|american|david|zira|mark|george|hazel|samantha|daniel|susan|kate|serena)/i;

/**
 * Prioritizes natural Indian English female voices (en-IN) / Indian voices and never falls back to US/UK accents.
 */
export function selectPreferredIndianVoice(voices = [], targetLang = "en-IN") {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const targetLower = String(targetLang || "en-IN").toLowerCase();
  const prefix = targetLower.split("-")[0];

  let bestVoice = null;
  let bestScore = -1;

  for (const voice of voices) {
    if (!voice || !voice.lang) continue;
    const vLang = String(voice.lang).toLowerCase();
    const vName = String(voice.name || "").toLowerCase();
    const combined = `${vLang} ${vName}`;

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
      score += 10;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestScore > 0 ? bestVoice : null;
}
