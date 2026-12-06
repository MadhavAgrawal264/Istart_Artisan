import { describe, it, expect, vi, afterEach } from "vitest";
import commandsConfig from "../src/voice/commands.json";
import {
  VOICE_IDENTITY,
  CHIRP3_CANDIDATE_VOICES,
  getVoiceProfileForLang,
  buildChirp3Ssml,
} from "../src/voice/voice-config.js";
import { ttsService } from "../src/voice/tts-service.js";
import {
  normalizeTranscript,
  matchIntent,
  parseSpokenDigits,
  formatDigitsForReadback,
  parseSpokenEmail,
  matchCategoryOption,
  AUTO_WELCOME_GREETING,
  selectPreferredVoice,
} from "../src/voice/assistant.js";

afterEach(() => {
  ttsService.stop();
  vi.restoreAllMocks();
});

describe("Voice Assistant Commands Config & Rule Matcher", () => {
  it("contains all required navigation, dialogue, and control intents", () => {
    const required = [
      "sign_in",
      "register",
      "dashboard",
      "add_product",
      "marketplace",
      "help",
      "cancel",
      "yes",
      "no",
      "repeat",
      "skip",
    ];
    for (const key of required) {
      expect(Array.isArray(commandsConfig.intents[key])).toBe(true);
      expect(commandsConfig.intents[key].length).toBeGreaterThan(0);
    }
  });

  it("normalizes Devanagari numerals, punctuation, casing, and extra whitespace", () => {
    expect(normalizeTranscript("  Sign In!  ")).toBe("sign in");
    expect(normalizeTranscript("मेरा डैशबोर्ड खोलो।")).toBe("मेरा डैशबोर्ड खोलो");
    expect(normalizeTranscript("९८७६५-४३२१०")).toBe("98765 43210");
  });

  it("matches English, Hinglish, and Hindi intents accurately", () => {
    expect(matchIntent("please sign in to my account")?.intent).toBe("sign_in");
    expect(matchIntent("मुझे रजिस्टर करना है")?.intent).toBe("register");
    expect(matchIntent("mera dashboard kholo")?.intent).toBe("dashboard");
    expect(matchIntent("नया उत्पाद जोड़ें")?.intent).toBe("add_product");
    expect(matchIntent("open marketplace please")?.intent).toBe("marketplace");
    expect(matchIntent("मदद करो")?.intent).toBe("help");
    expect(matchIntent("cancel karo")?.intent).toBe("cancel");
    expect(matchIntent("जी हाँ")?.intent).toBe("yes");
    expect(matchIntent("नहीं गलत है")?.intent).toBe("no");
  });

  it("does not falsely match 'no' inside substring words like 'know' or 'notes'", () => {
    expect(matchIntent("I know what I want", ["yes", "no"])).toBeNull();
    expect(matchIntent("no thanks", ["yes", "no"])?.intent).toBe("no");
  });

  it("extracts digits from spoken numbers, Devanagari digits, and Hindi/English digit words", () => {
    expect(parseSpokenDigits("98765 43210")).toBe("9876543210");
    expect(parseSpokenDigits("नौ आठ सात छः पांच चार तीन दो एक शून्य")).toBe("9876543210");
    expect(parseSpokenDigits("one four five zero")).toBe("1450");
    expect(formatDigitsForReadback("9876543210")).toBe("9 8 7 6 5 4 3 2 1 0");
  });

  it("parses spoken email patterns cleanly without altering normal characters", () => {
    expect(parseSpokenEmail("meera dot devi at gmail dot com")).toBe("meera.devi@gmail.com");
    expect(parseSpokenEmail("Meera.Demo at Artisan dot Example")).toBe("meera.demo@artisan.example");
  });

  it("matches spoken category names against available select options", () => {
    const opts = [
      { value: "Ceramics & Pottery", label: "Ceramics & Pottery" },
      { value: "Handloom & Textiles", label: "Handloom & Textiles" },
      { value: "Bamboo and Cane", label: "Bamboo and Cane" },
    ];
    expect(matchCategoryOption("ब्लू पॉटरी", opts)).toBe("Ceramics & Pottery");
    expect(matchCategoryOption("handloom saree", opts)).toBe("Handloom & Textiles");
    expect(matchCategoryOption("bamboo basket", opts)).toBe("Bamboo and Cane");
    expect(matchCategoryOption("unknown item", opts)).toBeNull();
  });

  it("locks centralized Chirp 3 HD voice identity and builds natural pause SSML", () => {
    expect(Object.isFrozen(VOICE_IDENTITY)).toBe(true);
    expect(CHIRP3_CANDIDATE_VOICES).toEqual([
      "en-IN-Chirp3-HD-Aoede",
      "en-IN-Chirp3-HD-Kore",
      "en-IN-Chirp3-HD-Leda",
      "en-IN-Chirp3-HD-Laomedeia",
    ]);
    expect(VOICE_IDENTITY.defaultVoiceName).toBe("en-IN-Chirp3-HD-Aoede");
    expect(VOICE_IDENTITY.hindiVoiceName).toBe("hi-IN-Chirp3-HD-Aoede");
    expect(AUTO_WELCOME_GREETING).toBe("Namaste, Welcome to Artisan Reimagined.");
    expect(getVoiceProfileForLang("en-IN").voiceName).toBe("en-IN-Chirp3-HD-Aoede");
    expect(getVoiceProfileForLang("hi-IN").voiceName).toBe("hi-IN-Chirp3-HD-Aoede");
    expect(getVoiceProfileForLang("en-US").voiceName).toBe("en-IN-Chirp3-HD-Aoede");
    expect(buildChirp3Ssml(AUTO_WELCOME_GREETING)).toBe(
      '<speak>Namaste,<break time="300ms"/> Welcome to Artisan Reimagined.</speak>'
    );
    expect(buildChirp3Ssml("Craft & <Clay>")).toBe("<speak>Craft &amp; &lt;Clay&gt;</speak>");
  });

  it("handles API unavailability gracefully inside ttsService without falling back to browser foreign accents", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      headers: { get: () => "application/json" },
      json: async () => ({ code: "TTS_NOT_CONFIGURED" }),
    });
    vi.stubGlobal("fetch", mockFetch);

    let receivedError = null;
    const ok = await ttsService.speak("Namaste, Welcome to Artisan Reimagined.", {
      onError: (e) => {
        receivedError = e?.error;
      },
    });
    expect(ok).toBe(false);
    expect(["tts-not-configured", "tts-unavailable"]).toContain(receivedError);
    expect(ttsService.isSpeaking()).toBe(false);
  });

  it("strictly prioritizes natural en-IN female voices without foreign fallback in Indian voice scorer", () => {
    expect(AUTO_WELCOME_GREETING).toBe("Namaste, Welcome to Artisan Reimagined.");

    // Prefer neural en-IN female over standard en-IN female, male en-IN, or US/UK voices
    const fullSet = [
      { name: "Microsoft David - English (United States)", lang: "en-US" },
      { name: "Google UK English Female", lang: "en-GB" },
      { name: "Microsoft Rishi - English (India)", lang: "en-IN" },
      { name: "Microsoft Heera - English (India)", lang: "en-IN" },
      { name: "Microsoft Neerja Online (Natural) - English (India)", lang: "en-IN" },
      { name: "Google हिन्दी", lang: "hi-IN" },
    ];
    expect(selectPreferredVoice(fullSet, "en-IN")?.name).toBe(
      "Microsoft Neerja Online (Natural) - English (India)"
    );

    // Prefer female en-IN over male en-IN when neural is absent
    const maleVsFemale = [
      { name: "Microsoft Rishi - English (India)", lang: "en-IN" },
      { name: "Microsoft Heera - English (India)", lang: "en-IN" },
    ];
    expect(selectPreferredVoice(maleVsFemale, "en-IN")?.name).toBe(
      "Microsoft Heera - English (India)"
    );

    // Refuse American / British voices completely when no Indian voice is installed
    const foreignOnly = [
      { name: "Microsoft David - English (United States)", lang: "en-US" },
      { name: "Microsoft Zira - English (United States)", lang: "en-US" },
      { name: "Daniel", lang: "en-GB" },
      { name: "Samantha", lang: "en-US" },
    ];
    expect(selectPreferredVoice(foreignOnly, "en-IN")).toBeNull();
  });
});
