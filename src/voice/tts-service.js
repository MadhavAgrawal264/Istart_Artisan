/**
 * ARTISAN REIMAGINED — Centralized Google Cloud Text-to-Speech Playback Service
 * - Single shared audio player & queue used across the entire site.
 * - Uses ONLY the centralized Chirp 3 HD Indian English / Hindi female identity.
 * - Handles backend/API failures gracefully without silently switching accents.
 */

import { hasExpressApiBackend, resolveApiUrl } from "../router.ts";
import {
  VOICE_IDENTITY,
  getVoiceProfileForLang,
  buildChirp3Ssml,
  selectPreferredIndianVoice,
} from "./voice-config.js";

const MAX_CACHE_ITEMS = 32;

function createTtsService() {
  const audioCache = new Map(); // cacheKey -> blobUrl
  let activeAudio = null;
  let activeController = null;
  let playbackId = 0;
  let speakingNow = false;
  let pendingNow = false;
  let serverTtsUnconfigured = false;
  let queue = [];
  let drainingQueue = false;

  function cacheSet(key, blobUrl) {
    if (audioCache.has(key)) {
      audioCache.delete(key);
    } else if (audioCache.size >= MAX_CACHE_ITEMS) {
      const oldestKey = audioCache.keys().next().value;
      const oldestUrl = audioCache.get(oldestKey);
      audioCache.delete(oldestKey);
      if (oldestUrl && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
        try {
          URL.revokeObjectURL(oldestUrl);
        } catch {
          // ignore revoke error
        }
      }
    }
    audioCache.set(key, blobUrl);
  }

  function stopCurrentAudioOnly() {
    if (activeController) {
      try {
        activeController.abort();
      } catch {
        // ignore abort error
      }
      activeController = null;
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio.onplay = null;
      } catch {
        // ignore audio reset errors
      }
      activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore synth cancel error
      }
    }
    speakingNow = false;
    pendingNow = false;
  }

  /**
   * Stops any active playback and clears any queued chunks immediately.
   */
  function stop() {
    playbackId += 1;
    queue = [];
    drainingQueue = false;
    stopCurrentAudioOnly();
  }

  function isSpeaking() {
    return speakingNow;
  }

  function isPending() {
    return pendingNow || queue.length > 0;
  }

  async function fetchSynthesizedBlobUrl(text, langCode, ssmlOverride, signal) {
    if (!hasExpressApiBackend() || serverTtsUnconfigured) {
      const err = new Error("Google Cloud TTS backend endpoint is not configured.");
      err.code = serverTtsUnconfigured ? "tts-not-configured" : "tts-unavailable";
      throw err;
    }

    const profile = getVoiceProfileForLang(langCode);
    const ssml = ssmlOverride || buildChirp3Ssml(text);
    const cacheKey = `${profile.voiceName}:${profile.speakingRate}:${ssml}`;

    if (audioCache.has(cacheKey)) {
      return audioCache.get(cacheKey);
    }

    const res = await fetch(resolveApiUrl("/api/tts"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: String(text || "").slice(0, 600),
        ssml,
        languageCode: profile.languageCode,
        voiceName: profile.voiceName,
        speakingRate: profile.speakingRate,
      }),
      signal,
    });

    if (!res.ok) {
      let errCode = "tts-unavailable";
      try {
        const body = await res.json();
        if (body?.code === "TTS_NOT_CONFIGURED") {
          errCode = "tts-not-configured";
          serverTtsUnconfigured = true;
        }
      } catch {
        // ignore parse failure
      }
      const err = new Error(`TTS HTTP ${res.status}`);
      err.code = errCode;
      throw err;
    }

    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.includes("audio/") && !ct.includes("application/octet-stream")) {
      const err = new Error("Unexpected TTS response format");
      err.code = "tts-unavailable";
      throw err;
    }

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    cacheSet(cacheKey, blobUrl);
    return blobUrl;
  }

  async function playUrl(blobUrl, myPlaybackId, options = {}) {
    if (typeof Audio === "undefined") {
      const err = new Error("Audio playback unavailable in environment");
      err.code = "audio-unsupported";
      throw err;
    }
    if (myPlaybackId !== playbackId) return;

    const audio = new Audio(blobUrl);
    audio.preload = "auto";
    activeAudio = audio;

    await new Promise((resolve, reject) => {
      let started = false;
      audio.onplay = () => {
        if (myPlaybackId !== playbackId) return;
        started = true;
        pendingNow = false;
        speakingNow = true;
        options.onStart?.();
      };
      audio.onended = () => {
        if (myPlaybackId === playbackId) {
          speakingNow = false;
          pendingNow = false;
          if (activeAudio === audio) activeAudio = null;
        }
        options.onEnd?.();
        resolve();
      };
      audio.onerror = () => {
        if (myPlaybackId === playbackId) {
          speakingNow = false;
          pendingNow = false;
          if (activeAudio === audio) activeAudio = null;
        }
        const err = new Error("Audio element playback error");
        err.code = "audio-playback-error";
        reject(err);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(() => {
          if (!started && myPlaybackId === playbackId) {
            started = true;
            pendingNow = false;
            speakingNow = true;
            options.onStart?.();
          }
        }).catch((playErr) => {
          if (myPlaybackId === playbackId) {
            speakingNow = false;
            pendingNow = false;
            if (activeAudio === audio) activeAudio = null;
          }
          const isAutoplayBlock = playErr?.name === "NotAllowedError";
          const wrapped = new Error(playErr?.message || "Playback blocked");
          wrapped.code = isAutoplayBlock ? "not-allowed" : "audio-playback-error";
          reject(wrapped);
        });
      }
    });
  }

  async function tryBrowserIndianVoiceFallback(clean, langCode, myId, options) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const synth = window.speechSynthesis;
    let voices = typeof synth.getVoices === "function" ? synth.getVoices() : [];
    if (voices.length === 0 && typeof synth.addEventListener === "function") {
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        synth.addEventListener("voiceschanged", finish, { once: true });
        window.setTimeout(finish, 300);
      });
      if (myId !== playbackId) return false;
      voices = typeof synth.getVoices === "function" ? synth.getVoices() : [];
    }

    // Strictly allow ONLY verified Indian (en-IN / hi-IN) voices; never US/UK accents
    const indianVoice = selectPreferredIndianVoice(voices, langCode);
    if (!indianVoice) return false;

    return new Promise((resolve) => {
      try {
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = indianVoice.lang || langCode;
        utter.voice = indianVoice;
        utter.rate = 0.91;
        utter.pitch = 1.04;
        utter.volume = 0.96;
        utter.onstart = () => {
          if (myId === playbackId) {
            pendingNow = false;
            speakingNow = true;
            options.onStart?.();
          }
        };
        utter.onend = () => {
          if (myId === playbackId) {
            speakingNow = false;
            pendingNow = false;
          }
          options.onEnd?.();
          resolve(true);
        };
        utter.onerror = (ev) => {
          if (myId === playbackId) {
            speakingNow = false;
            pendingNow = false;
          }
          if (ev?.error === "not-allowed") {
            options.onError?.({ error: "not-allowed", message: "Autoplay blocked" });
          }
          resolve(false);
        };
        synth.speak(utter);
      } catch {
        resolve(false);
      }
    });
  }

  /**
   * Speaks text via Google Cloud Chirp 3 HD when configured, or falls back ONLY
   * to a verified local Indian browser voice (never American/British voices).
   */
  async function speak(text, options = {}) {
    const clean = String(text || "").trim();
    if (!clean) return false;

    const interrupt = options.interrupt !== false;
    if (!interrupt && (speakingNow || pendingNow)) {
      return false;
    }

    if (interrupt) {
      stop();
    }

    const myId = ++playbackId;
    pendingNow = true;
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    activeController = controller;
    const langCode = options.lang || VOICE_IDENTITY.defaultLanguageCode;

    try {
      const blobUrl = await fetchSynthesizedBlobUrl(
        clean,
        langCode,
        options.ssml || null,
        controller?.signal
      );
      if (myId !== playbackId) return false;
      activeController = null;
      await playUrl(blobUrl, myId, options);
      return true;
    } catch (err) {
      if (err?.name === "AbortError" || myId !== playbackId) {
        return false;
      }
      const errCode = err?.code || "tts-unavailable";
      if (errCode !== "not-allowed") {
        const spokeIndian = await tryBrowserIndianVoiceFallback(clean, langCode, myId, options);
        if (spokeIndian) return true;
      }
      if (myId === playbackId) {
        pendingNow = false;
        speakingNow = false;
        activeController = null;
      }
      options.onError?.({ error: errCode, message: err?.message });
      return false;
    }
  }

  /**
   * Queues streamed/sequential assistant response chunks using the exact same voice identity.
   */
  async function enqueue(text, options = {}) {
    const clean = String(text || "").trim();
    if (!clean) return;
    queue.push({ clean, options });
    if (drainingQueue) return;

    drainingQueue = true;
    while (queue.length > 0) {
      const next = queue.shift();
      if (!next) break;
      await speak(next.clean, { ...next.options, interrupt: false });
    }
    drainingQueue = false;
  }

  function getVoiceIdentity() {
    return VOICE_IDENTITY;
  }

  return {
    speak,
    enqueue,
    stop,
    isSpeaking,
    isPending,
    getVoiceIdentity,
  };
}

export const ttsService = createTtsService();
