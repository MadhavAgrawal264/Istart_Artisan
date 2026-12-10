/**
 * ARTISAN AI — Conversational NLU & Multi-Turn Action Engine
 * Runs locally (offline/GitHub Pages & fallback) alongside optional Gemini AI
 * to understand natural English, Hindi, and Hinglish requests, multi-turn context,
 * mid-conversation corrections, and direct Artisan website actions.
 */

import commandsConfig from "./commands.json";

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

const CRAFT_SYNONYMS = [
  { craft: "Pottery", terms: ["blue pottery", "jaipur blue pottery", "ब्लू पॉटरी", "pottery", "terracotta", "clay", "ceramic", "vase", "tea set", "planter", "coaster", "pot", "mitti", "मिट्टी", "पॉटरी", "बर्तन", "कुम्हार"] },
  { craft: "Textiles", terms: ["textiles", "textile", "handloom", "saree", "sari", "banarasi", "silk", "bandhani", "embroidery", "weave", "dupatta", "shawl", "fabric", "kapda", "बुनकर", "हैंडलूम", "साड़ी", "वस्त्र", "कपड़ा"] },
  { craft: "Woodwork", terms: ["woodwork", "wooden", "wood", "channapatna", "carving", "lakdi", "लकड़ी", "खिलौना", "काष्ठ"] },
  { craft: "Bamboo & Cane", terms: ["bamboo", "cane", "basket", "baskets", "wicker", "बांस", "बेंत", "टोकरी"] },
  { craft: "Jewellery", terms: ["jewellery", "jewelry", "silver", "filigree", "dhokra", "brass", "bangle", "necklace", "earring", "dokra", "गहने", "आभूषण", "डोकरा", "पीतल"] },
  { craft: "Folk Art", terms: ["folk art", "madhubani", "painting", "paintings", "warli", "pattachitra", "folk", "लोक कला", "मधुबनी", "पेंटिंग", "चित्रकारी"] },
];

const STATE_SYNONYMS = [
  { state: "Rajasthan", terms: ["rajasthan", "jaipur", "jodhpur", "udaipur", "राजस्थान", "जयपुर"] },
  { state: "Bihar", terms: ["bihar", "madhubani", "patna", "बिहार", "मधुबनी"] },
  { state: "Chhattisgarh", terms: ["chhattisgarh", "bastar", "kondagaon", "छत्तीसगढ़", "बस्तर"] },
  { state: "Karnataka", terms: ["karnataka", "channapatna", "mysuru", "mysore", "कर्नाटक", "चन्नपटना"] },
  { state: "Gujarat", terms: ["gujarat", "kutch", "bhuj", "गुजरात", "कच्छ"] },
  { state: "West Bengal", terms: ["west bengal", "bengal", "kolkata", "shantiniketan", "बंगाल"] },
  { state: "Odisha", terms: ["odisha", "orissa", "puri", "raghurajpur", "ओडिशा"] },
  { state: "Tamil Nadu", terms: ["tamil nadu", "chennai", "kanchipuram", "तमिलनाडु"] },
  { state: "Uttar Pradesh", terms: ["uttar pradesh", "varanasi", "banaras", "lucknow", "उत्तर प्रदेश", "वाराणसी", "बनारस"] },
  { state: "Assam", terms: ["assam", "guwahati", "sualkuchi", "असम"] },
  { state: "Maharashtra", terms: ["maharashtra", "paithan", "kolhapur", "महाराष्ट्र"] },
];

const TOPIC_TERMS = [
  "blue pottery",
  "jaipur blue pottery",
  "channapatna",
  "madhubani",
  "dhokra",
  "terracotta",
  "banarasi",
  "tea set",
  "coaster",
  "planter",
  "wall tile",
  "tiles",
  "vase",
  "toy",
  "figurine",
  "painting",
  "basket",
  "saree",
  "pottery",
  "textiles",
  "woodwork",
  "bamboo",
  "jewellery",
  "jewelry",
  "folk art",
];

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function toAsciiDigits(input) {
  return String(input || "").replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

export function normalizeTranscript(raw) {
  return toAsciiDigits(String(raw || ""))
    .toLowerCase()
    .replace(/[।.,!?;:"'()[\]{}<>@#$%^&*_+=~`|\\/—–-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchIntent(rawTranscript, allowedIntents = null, config = commandsConfig) {
  const norm = normalizeTranscript(rawTranscript);
  if (!norm) return null;

  const intentsMap = config?.intents || {};
  const candidateKeys = allowedIntents || Object.keys(intentsMap);
  let bestMatch = null;

  for (const intentKey of candidateKeys) {
    const phrases = intentsMap[intentKey];
    if (!Array.isArray(phrases)) continue;

    for (const phrase of phrases) {
      const pNorm = normalizeTranscript(phrase);
      if (!pNorm) continue;

      if (norm === pNorm) {
        return { intent: intentKey, phrase: pNorm, score: 1000 + pNorm.length };
      }

      const escaped = escapeRegExp(pNorm);
      const boundaryRe = new RegExp(`(^|\\s)${escaped}(\\s|$)`, "u");
      if (boundaryRe.test(norm)) {
        const tokenCount = pNorm.split(" ").length;
        const score = 100 + tokenCount * 20 + pNorm.length;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { intent: intentKey, phrase: pNorm, score };
        }
      }
    }
  }

  return bestMatch;
}

export function parseSpokenDigits(rawTranscript, config = commandsConfig) {
  const cleaned = toAsciiDigits(String(rawTranscript || "").toLowerCase());
  const wordMap = config?.numberWords || config?.digitWords || {};
  const tokens = cleaned
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  let digits = "";
  for (const tok of tokens) {
    if (/^\d+$/.test(tok)) {
      digits += tok;
    } else if (Object.prototype.hasOwnProperty.call(wordMap, tok)) {
      digits += wordMap[tok];
    }
  }

  return digits;
}

export function formatDigitsForReadback(digits) {
  const clean = String(digits || "").replace(/\D/g, "");
  return clean.split("").join(" ");
}

export function parseSpokenEmail(rawTranscript) {
  const raw = String(rawTranscript || "").trim();
  if (!raw) return "";
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
    return raw.toLowerCase();
  }
  return toAsciiDigits(raw)
    .toLowerCase()
    .replace(/\s+(?:at the rate of|at the rate|at)\s+/g, "@")
    .replace(/\s+(?:dot|point)\s+/g, ".")
    .replace(/\s+(?:underscore)\s+/g, "_")
    .replace(/\s+(?:dash|hyphen)\s+/g, "-")
    .replace(/\s+/g, "");
}

export function matchCategoryOption(rawTranscript, optionsList = [], config = commandsConfig) {
  const norm = normalizeTranscript(rawTranscript);
  if (!norm) return null;

  for (const opt of optionsList) {
    const valNorm = normalizeTranscript(opt.value || "");
    const lblNorm = normalizeTranscript(opt.label || "");
    if (
      (valNorm && (norm.includes(valNorm) || valNorm.includes(norm))) ||
      (lblNorm && (norm.includes(lblNorm) || lblNorm.includes(norm)))
    ) {
      return opt.value;
    }
  }

  const aliases = config?.categorySynonyms || config?.categoryAliases || {};
  for (const [aliasKey, targets] of Object.entries(aliases)) {
    const keyNorm = normalizeTranscript(aliasKey);
    const hitAlias = norm.includes(keyNorm);
    const hitTarget =
      Array.isArray(targets) && targets.some((t) => norm.includes(normalizeTranscript(t)));
    if (hitAlias || hitTarget) {
      const candidateTokens = [keyNorm, ...(targets || []).map(normalizeTranscript)];
      for (const opt of optionsList) {
        const hay = `${normalizeTranscript(opt.value)} ${normalizeTranscript(opt.label)}`;
        if (candidateTokens.some((tok) => tok && hay.includes(tok))) {
          return opt.value;
        }
      }
    }
  }

  return null;
}

/**
 * Parses Indian rupee budgets & numeric values (e.g. "2,000", "under 2k", "पंद्रह सौ", "1,500").
 */
export function parsePriceConstraints(rawText) {
  const raw = toAsciiDigits(String(rawText || "").toLowerCase());
  const normalizedNumText = raw
    .replace(/(\d),(\d)/g, "$1$2")
    .replace(/(\d+(?:\.\d+)?)\s*k\b/g, (_, n) => String(Math.round(Number(n) * 1000)))
    .replace(/\b(\d+)\s*(?:hazaar|hazar|thousand|हज़ार|हजार)\b/g, (_, n) => String(Number(n) * 1000))
    .replace(/\b(?:pandrahsau|pandrah sau|पंद्रह सौ)\b/g, "1500")
    .replace(/\b(?:ek hazaar|ek hazar|एक हज़ार|एक हजार)\b/g, "1000")
    .replace(/\b(?:do hazaar|do hazar|दो हज़ार|दो हजार)\b/g, "2000")
    .replace(/\b(?:paanch sau|panch sau|पांच सौ|पाँच सौ)\b/g, "500");

  // Range: between X and Y
  const betweenMatch = normalizedNumText.match(/(?:between|from)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})\s*(?:and|to|-)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})/i);
  if (betweenMatch) {
    const a = Number(betweenMatch[1]);
    const b = Number(betweenMatch[2]);
    return {
      minPrice: String(Math.min(a, b)),
      maxPrice: String(Math.max(a, b)),
    };
  }

  const maxMatch = normalizedNumText.match(
    /(?:under|below|less than|within|upto|up to|max(?:imum)?|around|about|budget(?:\s+(?:of|to|is))?|के\s*अंदर|से\s*कम|तक|बजट)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})/i
  );
  const postfixMaxMatch = normalizedNumText.match(
    /(?:rs\.?|inr|₹)?\s*(\d{2,6})\s*(?:rupees|rs|inr|से\s*कम|के\s*अंदर|के\s*नीचे|तक|tak|ke andar|se kam)/i
  );
  const minMatch = normalizedNumText.match(
    /(?:above|over|more than|at least|min(?:imum)?|से\s*ज्यादा|से\s*अधिक)\s*(?:rs\.?|inr|₹)?\s*(\d{2,6})/i
  );

  const result = { minPrice: null, maxPrice: null };
  if (minMatch) result.minPrice = minMatch[1];
  if (maxMatch) result.maxPrice = maxMatch[1];
  else if (postfixMaxMatch) result.maxPrice = postfixMaxMatch[1];

  // Plain standalone amount when replying to budget prompt or changing budget
  if (!result.minPrice && !result.maxPrice) {
    const budgetChange = normalizedNumText.match(/(?:change|make|set|update|budget).*?(\d{3,6})/i);
    if (budgetChange) result.maxPrice = budgetChange[1];
    else {
      const bareNum = normalizedNumText.match(/^(?:around|about|maybe|rs\.?|₹)?\s*(\d{3,6})\s*(?:rupees|rs|inr)?$/i);
      if (bareNum) result.maxPrice = bareNum[1];
    }
  }

  return result;
}

export function detectLanguageFromText(text) {
  const s = String(text || "");
  if (/[\u0900-\u097F]/.test(s)) return "hi-IN";
  const lower = s.toLowerCase();
  const hinglishMarkers = ["kholo", "dikhao", "chahiye", "kitna", "kaise", "karna", "karo", "banaye", "batao", "mera", "mujhe", "sasta", "rupaye", "rupay"];
  if (hinglishMarkers.some((w) => new RegExp(`(^|\\s)${w}(\\s|$)`).test(lower))) {
    return "hi-IN";
  }
  return null;
}

function hasWord(normText, term) {
  const t = normalizeTranscript(term);
  if (!t) return false;
  return new RegExp(`(^|\\s)${escapeRegExp(t)}(\\s|$)`, "u").test(normText);
}

export function extractMarketplaceEntities(rawText) {
  const norm = normalizeTranscript(rawText);
  let craft = "";
  for (const entry of CRAFT_SYNONYMS) {
    if (entry.terms.some((t) => hasWord(norm, t))) {
      craft = entry.craft;
      break;
    }
  }

  let state = "";
  for (const entry of STATE_SYNONYMS) {
    if (entry.terms.some((t) => hasWord(norm, t))) {
      state = entry.state;
      break;
    }
  }

  let query = "";
  for (const term of TOPIC_TERMS) {
    if (hasWord(norm, term)) {
      query = term;
      break;
    }
  }
  // Prefer specific product terms over broad category if both match (e.g. "blue pottery" -> q="blue pottery", craft="Pottery")
  if (query && craft && query.toLowerCase() === craft.toLowerCase()) {
    query = "";
  }

  const { minPrice, maxPrice } = parsePriceConstraints(rawText);

  let sort = "";
  if (/(cheapest|lowest price|low to high|affordable|budget friendly|sasta|सबसे सस्ता)/i.test(norm)) {
    sort = "price_asc";
  } else if (/(most expensive|high to low|highest price|luxury|premium)/i.test(norm)) {
    sort = "price_desc";
  } else if (/(newest|latest|recent|trending|नया|ट्रेंडिंग)/i.test(norm)) {
    sort = "newest";
  }

  const verified = /(verified|authentic|certified|सत्यापित)/i.test(norm);

  return { craft, state, query, minPrice, maxPrice, sort, verified };
}

export function createDialogueContext(initialLang = "en-IN") {
  return {
    lang: initialLang === "hi-IN" ? "hi-IN" : "en-IN",
    lastTopic: null,
    lastQuery: "",
    lastCraft: "",
    lastState: "",
    lastMinPrice: "",
    lastMaxPrice: "",
    lastSort: "newest",
    lastVerified: false,
    awaitingSlot: null, // "buy_or_explore" | "budget" | "sell_auth_choice" | "publish_or_draft" | null
    pendingConfirmation: null, // { action, params, promptEn, promptHi }
    lastReplyEn: "",
    lastReplyHi: "",
    turns: [],
  };
}

function buildExploreUrl({ query, craft, minPrice, maxPrice, state, verified, sort }) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (craft) params.set("craft", craft);
  if (minPrice) params.set("min", String(minPrice));
  if (maxPrice) params.set("max", String(maxPrice));
  if (state) params.set("state", state);
  if (verified) params.set("verified", "1");
  if (sort && sort !== "newest") params.set("sort", sort);
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

function formatInr(n) {
  try {
    return `₹${Number(n).toLocaleString("en-IN")}`;
  } catch {
    return `₹${n}`;
  }
}

/**
 * Resolves a conversational user turn against multi-turn dialogue memory + live site state.
 * Returns {
 *   replyEn, replyHi, speechLang,
 *   action?: { type, ... },
 *   clarify?: boolean,
 *   requiresConfirmation?: boolean,
 *   pendingConfirmation?: object
 * }
 */
export function resolveConversationalTurn(rawText, ctx, env = {}) {
  const input = String(rawText || "").trim();
  const norm = normalizeTranscript(input);
  const isHindi = ctx.lang === "hi-IN" || detectLanguageFromText(input) === "hi-IN";
  const pick = (en, hi) => (isHindi ? hi : en);

  if (!norm) {
    return {
      replyEn: "I didn't quite catch that. Could you say it again or type what you need?",
      replyHi: "मैं स्पष्ट सुन नहीं पाई। कृपया दोबारा बोलें या लिखकर बताएं।",
      speechLang: ctx.lang,
      isError: true,
    };
  }

  // 1. Handle explicit pending confirmation FIRST
  if (ctx.pendingConfirmation) {
    const confirmMatch = matchIntent(input, ["yes", "no", "cancel"]);
    if (confirmMatch?.intent === "yes" || /\b(proceed|confirm|sure|do it|go ahead|haan|कर दो|हाँ|बिल्कुल)\b/i.test(norm)) {
      const actionToRun = ctx.pendingConfirmation;
      ctx.pendingConfirmation = null;
      ctx.awaitingSlot = null;
      return {
        replyEn: actionToRun.confirmSuccessEn || "Done, proceeding now.",
        replyHi: actionToRun.confirmSuccessHi || "जी ठीक है, अभी आगे बढ़ा रही हूँ।",
        speechLang: ctx.lang,
        action: actionToRun.action,
      };
    }
    if (confirmMatch?.intent === "no" || confirmMatch?.intent === "cancel" || /\b(stop|don't|mat|रोको|नहीं|मत)\b/i.test(norm)) {
      ctx.pendingConfirmation = null;
      ctx.awaitingSlot = null;
      return {
        replyEn: "Okay, I cancelled that action. What would you like to do instead?",
        replyHi: "ठीक है, मैंने वह काम रद्द कर दिया। अब आप क्या करना चाहेंगे?",
        speechLang: ctx.lang,
      };
    }
  }

  // 2. Language switch / "explain again in Hindi / English"
  if (/(explain.*again.*hindi|in hindi|switch.*hindi|hindi me|hindi mein|हिन्दी में|हिंदी में|अंग्रेजी में|in english|switch.*english|speak english)/i.test(norm)) {
    const targetHindi = /(hindi|हिन्दी|हिंदी)/i.test(norm);
    const nextLang = targetHindi ? "hi-IN" : "en-IN";
    ctx.lang = nextLang;
    const prev = targetHindi ? ctx.lastReplyHi : ctx.lastReplyEn;
    return {
      replyEn: targetHindi
        ? ctx.lastReplyHi || "ठीक है, अब मैं आपसे हिन्दी में बात करूँगी। आप क्या खोजना या करना चाहते हैं?"
        : ctx.lastReplyEn || "Sure, I will speak in English now. How can I help you explore or manage crafts?",
      replyHi: ctx.lastReplyHi || "ठीक है, अब मैं आपसे हिन्दी में बात करूँगी। आप क्या खोजना या करना चाहते हैं?",
      speechLang: nextLang,
      action: { type: "switch_lang", lang: nextLang },
      reuseText: prev || undefined,
    };
  }

  // 3. Repeat last response
  if (/^(repeat|say that again|pardon|what did you say|दोहराएं|फिर से बताओ|दोबारा बताओ)$/i.test(norm)) {
    return {
      replyEn: ctx.lastReplyEn || "How can I help you with Artisan crafts today?",
      replyHi: ctx.lastReplyHi || "आज मैं कारीगर और हस्तशिल्प के लिए आपकी कैसे मदद कर सकती हूँ?",
      speechLang: ctx.lang,
    };
  }

  // 4. Navigation history: go back / home
  if (/(go back|previous page|back page|पिछले पेज|वापस जाओ|पीछे जाओ|pichle page)/i.test(norm)) {
    ctx.awaitingSlot = null;
    return {
      replyEn: "Going back to the previous page.",
      replyHi: "पिछले पेज पर वापस जा रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "go_back" },
    };
  }

  if (/^(home|go home|home page|homepage|open home|main page|होम|होम पेज|मुख्य पृष्ठ)$/i.test(norm)) {
    ctx.awaitingSlot = null;
    return {
      replyEn: "Taking you to the Artisan homepage.",
      replyHi: "आपको आर्टिसन होमपेज पर ले जा रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/" },
    };
  }

  // 5. Follow-up slots from earlier turns (e.g., Find blue pottery -> I want to buy -> Around 2,000)
  const entities = extractMarketplaceEntities(input);

  if (ctx.awaitingSlot === "buy_or_explore") {
    if (/(buy|purchase|shop|kharid|खरीद)/i.test(norm) && !entities.maxPrice) {
      ctx.awaitingSlot = "budget";
      const label = ctx.lastQuery || ctx.lastCraft || "crafts";
      return {
        replyEn: `Great! Do you have a budget in mind for ${label}?`,
        replyHi: `बहुत बढ़िया! ${label} के लिए आपका बजट लगभग कितना है?`,
        speechLang: ctx.lang,
        clarify: true,
      };
    }
    if (/(explore|browse|just look|show|see|dekho|दिखा|देख)/i.test(norm) && !entities.maxPrice) {
      ctx.awaitingSlot = null;
      const url = buildExploreUrl({
        query: ctx.lastQuery,
        craft: ctx.lastCraft,
        state: ctx.lastState,
      });
      return {
        replyEn: `Opening ${ctx.lastQuery || ctx.lastCraft || "the marketplace"} for you right now.`,
        replyHi: `आपके लिए मार्केटप्लेस में ${ctx.lastQuery || ctx.lastCraft || "हस्तशिल्प"} खोल रही हूँ।`,
        speechLang: ctx.lang,
        action: { type: "navigate", path: url },
      };
    }
  }

  if (ctx.awaitingSlot === "budget") {
    if (/(no budget|any|all|show all|skip|koi nahi|कोई भी|सब दिखाओ)/i.test(norm)) {
      ctx.awaitingSlot = null;
      ctx.lastMaxPrice = "";
      const url = buildExploreUrl({
        query: ctx.lastQuery,
        craft: ctx.lastCraft,
        state: ctx.lastState,
      });
      return {
        replyEn: `Sure! Showing all available ${ctx.lastQuery || ctx.lastCraft || "handmade products"}.`,
        replyHi: `जी बिल्कुल! सभी उपलब्ध ${ctx.lastQuery || ctx.lastCraft || "हस्तशिल्प उत्पाद"} दिखा रही हूँ।`,
        speechLang: ctx.lang,
        action: { type: "navigate", path: url },
      };
    }
    if (entities.maxPrice || entities.minPrice) {
      ctx.awaitingSlot = null;
      ctx.lastMaxPrice = entities.maxPrice || ctx.lastMaxPrice;
      ctx.lastMinPrice = entities.minPrice || ctx.lastMinPrice;
      const url = buildExploreUrl({
        query: ctx.lastQuery,
        craft: ctx.lastCraft,
        minPrice: ctx.lastMinPrice,
        maxPrice: ctx.lastMaxPrice,
        state: ctx.lastState,
      });
      const budgetTxt = ctx.lastMaxPrice ? `around ${formatInr(ctx.lastMaxPrice)}` : "in your price range";
      const budgetHi = ctx.lastMaxPrice ? `${formatInr(ctx.lastMaxPrice)} के आसपास` : "आपकी कीमत सीमा में";
      return {
        replyEn: `Perfect. I'll show ${ctx.lastQuery || ctx.lastCraft || "crafts"} ${budgetTxt}.`,
        replyHi: `बिल्कुल ठीक। मैं ${budgetHi} ${ctx.lastQuery || ctx.lastCraft || "हस्तशिल्प"} दिखा रही हूँ।`,
        speechLang: ctx.lang,
        action: { type: "navigate", path: url },
      };
    }
  }

  if (ctx.awaitingSlot === "sell_auth_choice") {
    if (/(register|sign up|new|create account|naya|रजिस्टर|नया खाता)/i.test(norm)) {
      ctx.awaitingSlot = null;
      return {
        replyEn: "Opening artisan registration so you can set up your craft profile.",
        replyHi: "कारीगर पंजीकरण पेज खोल रही हूँ ताकि आप अपना प्रोफ़ाइल बना सकें।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/register?type=artisan" },
      };
    }
    if (/(demo|meera|preview|try|डेमो)/i.test(norm)) {
      ctx.awaitingSlot = null;
      return {
        replyEn: "Starting the Demo Artisan Studio so you can explore product uploads right away.",
        replyHi: "डेमो कारीगर स्टूडियो शुरू कर रही हूँ ताकि आप तुरंत उत्पाद अपलोड देख सकें।",
        speechLang: ctx.lang,
        action: { type: "start_demo" },
      };
    }
    if (/(login|sign in|existing|account|लॉगिन|साइन इन)/i.test(norm)) {
      ctx.awaitingSlot = null;
      return {
        replyEn: "Taking you to the Artisan Login page.",
        replyHi: "आपको कारीगर लॉगिन पेज पर ले जा रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/login" },
      };
    }
  }

  // 6. Mid-conversation corrections (e.g., "Actually, change my budget to 1,500", "Reset budget", "Not pottery, woodwork")
  const isCorrection = /(actually|change|update|make it|instead|switch to|not |rather|reset|clear|बदल|नहीं बल्कि|हटाओ)/i.test(norm);
  if (
    isCorrection &&
    (ctx.lastTopic === "marketplace_search" || ctx.lastCraft || ctx.lastQuery || ctx.lastMaxPrice)
  ) {
    if (/(reset|clear).*?(budget|filter|price|search)/i.test(norm)) {
      ctx.lastMaxPrice = "";
      ctx.lastMinPrice = "";
      ctx.lastCraft = "";
      ctx.lastQuery = "";
      ctx.lastState = "";
      return {
        replyEn: "Cleared your marketplace filters. Showing all crafts.",
        replyHi: "सभी फ़िल्टर हटा दिए हैं। अब सभी हस्तशिल्प दिखा रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/explore" },
      };
    }
    if (entities.maxPrice || entities.minPrice || entities.craft || entities.query || entities.state) {
      if (entities.craft) {
        ctx.lastCraft = entities.craft;
        ctx.lastQuery = entities.query || "";
      } else if (entities.query) {
        ctx.lastQuery = entities.query;
      }
      if (entities.maxPrice) ctx.lastMaxPrice = entities.maxPrice;
      if (entities.minPrice) ctx.lastMinPrice = entities.minPrice;
      if (entities.state) ctx.lastState = entities.state;
      ctx.lastTopic = "marketplace_search";
      const url = buildExploreUrl({
        query: ctx.lastQuery,
        craft: ctx.lastCraft,
        minPrice: ctx.lastMinPrice,
        maxPrice: ctx.lastMaxPrice,
        state: ctx.lastState,
        sort: entities.sort || ctx.lastSort,
      });
      const summary = [
        ctx.lastQuery || ctx.lastCraft || "crafts",
        ctx.lastMaxPrice ? `under ${formatInr(ctx.lastMaxPrice)}` : "",
        ctx.lastState ? `from ${ctx.lastState}` : "",
      ]
        .filter(Boolean)
        .join(" ");
      return {
        replyEn: `Updated! Showing ${summary} in the marketplace.`,
        replyHi: `अपडेट हो गया! अब मार्केटप्लेस में ${summary} दिखा रही हूँ।`,
        speechLang: ctx.lang,
        action: { type: "navigate", path: url },
      };
    }
  }

  // 7. Ambiguous exploratory lead-in ("Find me blue pottery" without show/budget/open)
  if (
    /^(?:find|search|i want|looking for|need|looking to get|मुझे चाहिए|खोजो)\s+(?:me\s+)?(.+)$/i.test(norm) &&
    !entities.maxPrice &&
    !entities.minPrice &&
    !/^(show|open|take me|go to|browse)/i.test(norm) &&
    (entities.craft || entities.query)
  ) {
    ctx.lastTopic = "marketplace_search";
    ctx.lastCraft = entities.craft;
    ctx.lastQuery = entities.query || entities.craft;
    ctx.lastState = entities.state;
    ctx.lastMaxPrice = "";
    ctx.awaitingSlot = "buy_or_explore";
    const subject = ctx.lastQuery || ctx.lastCraft;
    return {
      replyEn: `Sure! Are you looking to buy or explore ${subject}?`,
      replyHi: `जी बिल्कुल! क्या आप ${subject} खरीदना चाहते हैं या अभी केवल देखना चाहते हैं?`,
      speechLang: ctx.lang,
      clarify: true,
    };
  }

  // 8. Trending / featured products query (grounded in live catalog snapshot)
  if (/(trending|popular|best selling|featured|top products|kya bik raha|क्या ट्रेंड|लोकप्रिय)/i.test(norm)) {
    const items = Array.isArray(env.catalogProducts) ? env.catalogProducts : [];
    ctx.awaitingSlot = null;
    if (items.length === 0) {
      return {
        replyEn: "No live products are published right now, or you can open Explore or Demo Mode to see sample Jaipur Blue Pottery pieces. Would you like me to open Explore?",
        replyHi: "अभी लाइव मार्केटप्लेस में कोई प्रकाशित उत्पाद नहीं है। आप सैंपल देखने के लिए एक्सप्लोर या डेमो मोड खोल सकते हैं।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/explore" },
      };
    }
    const top = items.slice(0, 3);
    const listEn = top.map((p) => `${p.title} (${formatInr(p.finalPrice || 0)})`).join(", ");
    const demoLabel = env.isDemoMode ? "In Demo Mode, featured sample crafts include: " : "Currently featured handmade crafts include: ";
    return {
      replyEn: `${demoLabel}${listEn}. Opening the marketplace so you can view them.`,
      replyHi: `${env.isDemoMode ? "डेमो मोड में प्रमुख सैंपल हस्तशिल्प हैं: " : "अभी उपलब्ध प्रमुख हस्तशिल्प हैं: "}${listEn}। मैं मार्केटप्लेस खोल रही हूँ।`,
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/explore?sort=newest" },
    };
  }

  // 8B. Artisan Selling / Product Upload / Product Creation Guidance (before generic "products" marketplace search)
  if (/(sell my product|sell crafts|want to sell|upload.*product|add.*product|create.*product|list.*product|new.*craft|bechna|उत्पाद जोड़|उत्पाद बेच|सामान बेच|प्रोडक्ट अपलोड)/i.test(norm)) {
    if (env.isLoggedIn) {
      ctx.awaitingSlot = null;
      return {
        replyEn: "Opening the Product Cataloging Studio now. You can upload a craft photo, add details, or tap guided voice form filling if you want step-by-step help.",
        replyHi: "मैं उत्पाद जोड़ने का स्टूडियो खोल रही हूँ। आप फ़ोटो अपलोड कर सकते हैं या आवाज़ से फ़ॉर्म भरने में मदद ले सकते हैं।",
        speechLang: ctx.lang,
        action: { type: "add_product" },
      };
    }
    ctx.awaitingSlot = "sell_auth_choice";
    return {
      replyEn: "To upload and sell crafts, please join as an artisan or sign in to your studio — or try Demo Mode with Meera Devi's workshop. Would you like to open Registration, Sign In, or Demo Mode?",
      replyHi: "हस्तशिल्प बेचने के लिए कृपया कारीगर के रूप में पंजीकरण करें, लॉगिन करें, या मीरा देवी का डेमो स्टूडियो आज़माएँ। आप क्या खोलना चाहेंगे — रजिस्ट्रेशन, लॉगिन या डेमो?",
      speechLang: ctx.lang,
      clarify: true,
    };
  }

  // 8C. Fair Pricing Guidance & Calculator
  if (/(how much should i charge|fair price|fair pricing|calculate price|pricing|wage|cost|दाम कितना|उचित दाम|कीमत तय|मज़दूरी)/i.test(norm)) {
    const nums = input.match(/\d+(?:\.\d+)?/g) || [];
    const formulaEn =
      "Use Fair Price = Materials + (Crafting Hours × Living Wage) + Packaging/Overhead + Profit Margin (typically 20–30%).";
    const formulaHi =
      "उचित दाम का सूत्र है: कच्चा माल + (कारीगरी के घंटे × उचित मज़दूरी) + पैकेजिंग/खर्च + 20–30% कारीगर लाभ।";

    if (nums.length >= 2) {
      const mat = Number(nums[0]);
      const hrs = Number(nums[1]);
      const hourly = 90;
      const subtotal = mat + hrs * hourly + 120;
      const suggested = Math.round(subtotal * 1.25);
      return {
        replyEn: `Quick estimate for ₹${mat} materials and ${hrs} hours at ₹${hourly}/hr living wage plus ₹120 packing & 25% margin: about ${formatInr(suggested)}. ${env.isLoggedIn ? "Opening Fair Pricing so you can fine-tune every input." : ""}`,
        replyHi: `₹${mat} सामग्री और ${hrs} घंटे की मेहनत (₹${hourly}/घंटा + ₹120 पैकिंग व 25% लाभ) के आधार पर अनुमानित उचित दाम लगभग ${formatInr(suggested)} होगा।`,
        speechLang: ctx.lang,
        action: env.isLoggedIn ? { type: "switch_tab", tab: "pricing-engine" } : undefined,
      };
    }

    if (env.isLoggedIn) {
      return {
        replyEn: `Opening Fair Pricing. ${formulaEn}`,
        replyHi: `उचित दाम कैलकुलेटर खोल रही हूँ। ${formulaHi}`,
        speechLang: ctx.lang,
        action: { type: "switch_tab", tab: "pricing-engine" },
      };
    }
    return {
      replyEn: `${formulaEn} Sign in or start Demo Mode if you'd like to use the interactive Fair Pricing calculator.`,
      replyHi: `${formulaHi} इंटरैक्टिव कैलकुलेटर उपयोग करने के लिए लॉगिन करें या डेमो मोड खोलें।`,
      speechLang: ctx.lang,
    };
  }

  // 8D. Sensitive Action Confirmation examples (Publish listing / Submit form / Delete product)
  if (/(publish.*product|publish.*listing|submit.*form|delete.*product|remove.*product|प्रकाशित कर|सबमिट कर|हटा दो|डिलीट)/i.test(norm)) {
    const isDelete = /(delete|remove|हटा|डिलीट)/i.test(norm);
    const actionLabel = isDelete ? "delete the selected product" : "publish / submit the active listing";
    const actionHi = isDelete ? "चुना हुआ उत्पाद हटाने" : "फ़ॉर्म या उत्पाद प्रकाशित करने";
    ctx.pendingConfirmation = {
      action: isDelete ? { type: "confirm_delete" } : { type: "confirm_submit_active" },
      confirmSuccessEn: isDelete
        ? "Confirmed. Please verify the item inside your Catalog to finish removal safely."
        : "Confirmed. Triggering submission cleanly.",
      confirmSuccessHi: isDelete
        ? "पुष्टि हो गई। सुरक्षित रूप से हटाने के लिए अपने कैटलॉग में आइटम चुनें।"
        : "पुष्टि हो गई। फ़ॉर्म जमा कर रही हूँ।",
    };
    return {
      replyEn: `Just to be sure, would you like me to ${actionLabel}? Say Yes to confirm or Cancel.`,
      replyHi: `पक्का करने के लिए पूछ रही हूँ — क्या आप वाकई ${actionHi} चाहते हैं? हाँ या रद्द करें बोलें।`,
      speechLang: ctx.lang,
      requiresConfirmation: true,
    };
  }

  // 9. Marketplace search / filter execution
  if (
    entities.craft ||
    entities.query ||
    entities.maxPrice ||
    entities.minPrice ||
    entities.state ||
    entities.verified ||
    /(marketplace|explore|browse|catalog|shop|crafts|handmade|products|बाज़ार|मार्केटप्लेस|उत्पाद दिखाओ|शिल्प)/i.test(norm)
  ) {
    ctx.awaitingSlot = null;
    ctx.lastTopic = "marketplace_search";
    ctx.lastCraft = entities.craft || "";
    ctx.lastQuery = entities.query || "";
    ctx.lastMinPrice = entities.minPrice || "";
    ctx.lastMaxPrice = entities.maxPrice || "";
    ctx.lastState = entities.state || "";
    ctx.lastVerified = entities.verified;
    ctx.lastSort = entities.sort || "newest";

    const url = buildExploreUrl({
      query: ctx.lastQuery,
      craft: ctx.lastCraft,
      minPrice: ctx.lastMinPrice,
      maxPrice: ctx.lastMaxPrice,
      state: ctx.lastState,
      verified: ctx.lastVerified,
      sort: ctx.lastSort,
    });

    const subjectEn = ctx.lastQuery || ctx.lastCraft || "handmade products";
    const budgetEn = ctx.lastMaxPrice ? ` within ${formatInr(ctx.lastMaxPrice)}` : ctx.lastMinPrice ? ` above ${formatInr(ctx.lastMinPrice)}` : "";
    const regionEn = ctx.lastState ? ` from ${ctx.lastState}` : "";
    return {
      replyEn: `I'll show you ${subjectEn}${budgetEn}${regionEn} in the marketplace.`,
      replyHi: `मैं मार्केटप्लेस में ${subjectEn}${ctx.lastMaxPrice ? ` (${formatInr(ctx.lastMaxPrice)} तक)` : ""} दिखा रही हूँ।`,
      speechLang: ctx.lang,
      action: { type: "navigate", path: url },
    };
  }

  // 13. Direct platform explanations / Help / About / Contact / Meet Artisans / Enquiries / Auth
  if (/(how.*artisan work|what is artisan|explain.*artisan|about artisan|कैसे काम करता|आर्टिसन क्या है)/i.test(norm)) {
    return {
      replyEn: "Artisan connects authentic Indian handicraft makers directly with buyers. Artisans create digital craft stories with fair-wage pricing transparency, and buyers discover verified makers and send enquiries without middlemen or buyer accounts. Would you like to explore crafts or see how artisans join?",
      replyHi: "आर्टिसन भारतीय हस्तशिल्प कारीगरों को सीधे खरीदारों से जोड़ता है। कारीगर पारदर्शी उचित-दाम के साथ अपने उत्पाद दिखा सकते हैं और खरीदार बिना किसी खाते के सीधे संपर्क कर सकते हैं। क्या आप बाज़ार देखना चाहेंगे?",
      speechLang: ctx.lang,
    };
  }

  if (/(enquir|inquir|buyer messages|contact artisan|संदेश|पूछताछ|कारीगर से संपर्क)/i.test(norm)) {
    if (env.isLoggedIn && /(my |show |open |buyer )/i.test(norm)) {
      return {
        replyEn: "Opening your Buyer Enquiries inbox in the dashboard.",
        replyHi: "डैशबोर्ड में आपका खरीदार पूछताछ इनबॉक्स खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "switch_tab", tab: "inquiries" },
      };
    }
    if (env.currentRoute === "product" || env.currentRoute === "artisan-store") {
      return {
        replyEn: "Opening the Direct Enquiry form so you can message the artisan directly.",
        replyHi: "सीधे कारीगर से संपर्क फ़ॉर्म खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "open_enquiry" },
      };
    }
    return {
      replyEn: "You can send a direct enquiry from any product or artisan store page without creating an account. Shall I open Explore so you can pick a craft?",
      replyHi: "आप बिना खाता बनाए किसी भी उत्पाद या कारीगर स्टोर से सीधे पूछताछ भेज सकते हैं। क्या मैं मार्केटप्लेस खोलूँ?",
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/explore" },
    };
  }

  if (/(meet artisan|artisan profile|artisans directory|makers|कारीगरों से मिलें|कारीगर सूची)/i.test(norm)) {
    return {
      replyEn: "Opening the Meet Artisans directory.",
      replyHi: "कारीगर निर्देशिका पेज खोल रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/artisans" },
    };
  }

  if (/(ai advisor|advisor|ask ai|सलाहकार)/i.test(norm)) {
    if (env.isLoggedIn) {
      return {
        replyEn: "Opening AI Artisan Advisor in your dashboard.",
        replyHi: "आपके डैशबोर्ड में एआई कारीगर सलाहकार खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "switch_tab", tab: "ai-advisor" },
      };
    }
    return {
      replyEn: "You can ask craft, pricing, or platform questions directly right here, or sign in for your full AI Advisor chat.",
      replyHi: "आप हस्तशिल्प और कीमत से जुड़े सवाल यहीं मुझसे पूछ सकते हैं, या डैशबोर्ड के लिए लॉगिन कर सकते हैं।",
      speechLang: ctx.lang,
    };
  }

  if (/(demo|meera devi|डेमो)/i.test(norm)) {
    return {
      replyEn: "Opening Meera Devi's Demo Artisan Dashboard.",
      replyHi: "मीरा देवी का डेमो कारीगर डैशबोर्ड खोल रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "start_demo" },
    };
  }

  // Core navigation intent fallback
  const fallbackIntent = matchIntent(input, [
    "sign_in",
    "register",
    "dashboard",
    "add_product",
    "marketplace",
    "help",
    "fill_form",
    "cancel",
  ]);
  if (fallbackIntent) {
    if (fallbackIntent.intent === "sign_in") {
      return {
        replyEn: "Opening the Artisan Login page.",
        replyHi: "कारीगर लॉगिन पेज खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/login" },
      };
    }
    if (fallbackIntent.intent === "register") {
      return {
        replyEn: "Opening the Artisan Registration page.",
        replyHi: "कारीगर पंजीकरण पेज खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/register?type=artisan" },
      };
    }
    if (fallbackIntent.intent === "dashboard") {
      return {
        replyEn: env.isLoggedIn
          ? "Taking you to your Artisan Dashboard."
          : "Opening the dashboard gate — please sign in or tap Start Demo to explore.",
        replyHi: env.isLoggedIn
          ? "आपको आपके कारीगर डैशबोर्ड पर ले जा रही हूँ।"
          : "डैशबोर्ड खोलने के लिए कृपया लॉगिन करें या डेमो मोड शुरू करें।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: env.isLoggedIn ? "/artisan/dashboard" : "/login" },
      };
    }
    if (fallbackIntent.intent === "marketplace") {
      return {
        replyEn: "Opening the public Craft Marketplace.",
        replyHi: "हस्तशिल्प मार्केटप्लेस खोल रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "navigate", path: "/explore" },
      };
    }
    if (fallbackIntent.intent === "fill_form") {
      return {
        replyEn: "Starting voice-guided form entry on this page.",
        replyHi: "इस पेज के फ़ॉर्म को आवाज़ से भरना शुरू कर रही हूँ।",
        speechLang: ctx.lang,
        action: { type: "start_form_fill" },
      };
    }
    if (fallbackIntent.intent === "help") {
      return {
        replyEn: "You can ask me naturally in English, Hindi, or Hinglish — try finding blue pottery under ₹2,000, opening your dashboard, calculating a fair price, or asking how Artisan works.",
        replyHi: "आप मुझसे हिन्दी, अंग्रेज़ी या हिंग्लिश में सहज बात कर सकते हैं — जैसे ब्लू पॉटरी खोजना, बजट तय करना, उचित दाम पूछना, या डैशबोर्ड खोलना।",
        speechLang: ctx.lang,
      };
    }
  }

  if (/(contact|support|phone|email|संपर्क|सहायता)/i.test(norm)) {
    return {
      replyEn: "Opening the Contact & Support page.",
      replyHi: "संपर्क और सहायता पेज खोल रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/contact" },
    };
  }

  if (/(about|mission|story|हमारे बारे)/i.test(norm)) {
    return {
      replyEn: "Opening About Artisan so you can read our mission.",
      replyHi: "आर्टिसन के बारे में जानने के लिए अबाउट पेज खोल रही हूँ।",
      speechLang: ctx.lang,
      action: { type: "navigate", path: "/about" },
    };
  }

  return {
    replyEn: `I heard "${input}". Try asking to search crafts with a budget (e.g. "pottery under ₹2,000"), open your dashboard, calculate fair pricing, or explain how Artisan works.`,
    replyHi: `मैंने "${input}" सुना। आप किसी बजट में हस्तशिल्प खोजने (जैसे "₹2,000 तक ब्लू पॉटरी"), उचित दाम पूछने, या डैशबोर्ड खोलने के लिए कह सकते हैं।`,
    speechLang: ctx.lang,
  };
}
