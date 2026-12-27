/* Offline character-tuned NPC voice system for SHIOKAZE (Web Speech API + cozy vocal-blip fallback). */
window.ShiokazeVoice = (() => {
  'use strict';

  const GLOBAL_DEBOUNCE_MS = 420;
  const SAME_LINE_DEBOUNCE_MS = 2000;
  const PENTATONIC_RATIOS = [1.0, 1.125, 1.25, 1.5, 1.667];

  // Distinct pitch, rate, and soft formant-tone profiles for Shiokaze NPCs
  const CHARACTER_PROFILES = {
    'Kenji-san': { gender: 'm', pitch: 0.86, rate: 0.90, baseFreq: 155, formant: 460, wave: 'triangle' },
    'Hana-san':  { gender: 'f', pitch: 1.14, rate: 0.96, baseFreq: 275, formant: 820, wave: 'sine' },
    'Mina-san':  { gender: 'f', pitch: 1.22, rate: 1.04, baseFreq: 305, formant: 900, wave: 'sine' },
    'Shige-san': { gender: 'm', pitch: 0.78, rate: 0.84, baseFreq: 132, formant: 410, wave: 'triangle' },
    'Kenzo':     { gender: 'm', pitch: 0.88, rate: 0.92, baseFreq: 165, formant: 480, wave: 'triangle' },
    'Haruka':    { gender: 'f', pitch: 1.18, rate: 1.02, baseFreq: 290, formant: 860, wave: 'sine' },
    'Sota':      { gender: 'm', pitch: 0.94, rate: 0.95, baseFreq: 180, formant: 540, wave: 'triangle' },
    'Yume':      { gender: 'f', pitch: 1.16, rate: 0.88, baseFreq: 280, formant: 780, wave: 'sine' },
    'Aoi':       { gender: 'f', pitch: 1.20, rate: 1.05, baseFreq: 298, formant: 880, wave: 'sine' },
    'Haruto':    { gender: 'm', pitch: 0.96, rate: 0.94, baseFreq: 190, formant: 560, wave: 'triangle' },
    'Yuki':      { gender: 'f', pitch: 1.12, rate: 0.95, baseFreq: 268, formant: 790, wave: 'sine' },
    'Sora':      { gender: 'f', pitch: 1.25, rate: 1.12, baseFreq: 315, formant: 940, wave: 'sine' },
    'Mei':       { gender: 'f', pitch: 1.10, rate: 0.91, baseFreq: 262, formant: 760, wave: 'sine' },
    'Daichi':    { gender: 'm', pitch: 0.84, rate: 0.91, baseFreq: 148, formant: 440, wave: 'triangle' },
    'Natsuki':   { gender: 'f', pitch: 1.15, rate: 0.97, baseFreq: 284, formant: 830, wave: 'sine' },
    'Ren':       { gender: 'm', pitch: 0.98, rate: 0.98, baseFreq: 196, formant: 590, wave: 'triangle' },
    'Kana':      { gender: 'f', pitch: 1.24, rate: 0.92, baseFreq: 312, formant: 870, wave: 'sine' },
    'Taro':      { gender: 'm', pitch: 1.04, rate: 1.10, baseFreq: 215, formant: 640, wave: 'triangle' },
    'Fumiko':    { gender: 'f', pitch: 0.95, rate: 0.82, baseFreq: 228, formant: 650, wave: 'sine' },
    'Kaito':     { gender: 'm', pitch: 1.02, rate: 1.06, baseFreq: 206, formant: 620, wave: 'triangle' }
  };

  // Lowercase lookup map for resilient matching
  const PROFILE_BY_LOWER = {};
  Object.keys(CHARACTER_PROFILES).forEach((k) => {
    PROFILE_BY_LOWER[k.toLowerCase()] = CHARACTER_PROFILES[k];
  });

  let enabled = true;
  let volume = 0.8;
  let ctx = null;
  let blipGain = null;
  let lastSpeakAt = 0;
  let lastKey = '';
  let speakToken = 0;
  let blipTimerId = null;
  let watchdogTimerId = null;
  let ttsUnavailable = false;
  let voicesCache = [];

  function getSynth() {
    if (typeof window === 'undefined') return null;
    try {
      if (window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
        return window.speechSynthesis;
      }
    } catch (_) {}
    return null;
  }

  function refreshVoices() {
    const synth = getSynth();
    if (!synth) return;
    try {
      const list = synth.getVoices();
      if (Array.isArray(list) && list.length > 0) {
        voicesCache = list;
        ttsUnavailable = false;
      }
    } catch (_) {}
  }

  try {
    const synth = getSynth();
    if (synth) {
      refreshVoices();
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', refreshVoices);
      }
    }
  } catch (_) {}

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getProfile(characterName) {
    const raw = typeof characterName === 'string' ? characterName.trim() : '';
    if (raw) {
      if (CHARACTER_PROFILES[raw]) return CHARACTER_PROFILES[raw];
      const lower = raw.toLowerCase();
      if (PROFILE_BY_LOWER[lower]) return PROFILE_BY_LOWER[lower];
    }
    // Deterministic cozy fallback for any other NPC
    const h = hashString(raw || 'shiokaze');
    const isFemale = (h & 1) === 1;
    const offset = ((h >> 1) % 7) - 3;
    return {
      gender: isFemale ? 'f' : 'm',
      pitch: (isFemale ? 1.12 : 0.94) + offset * 0.03,
      rate: 0.95 + ((h >> 4) % 5) * 0.03,
      baseFreq: (isFemale ? 265 : 178) + offset * 10,
      formant: (isFemale ? 800 : 520) + offset * 30,
      wave: isFemale ? 'sine' : 'triangle'
    };
  }

  function isValidAudioCtx(candidate) {
    return !!(
      candidate &&
      typeof candidate.createOscillator === 'function' &&
      typeof candidate.createGain === 'function' &&
      candidate.destination
    );
  }

  function ensureAudioCtx() {
    try {
      if (!ctx) {
        const shared =
          (typeof window !== 'undefined' && window.ShiokazeAudio && window.ShiokazeAudio.ctx) ||
          (typeof window !== 'undefined' && window.ShiokazeMusic && window.ShiokazeMusic._ctx) ||
          null;
        if (isValidAudioCtx(shared)) {
          ctx = shared;
        } else if (typeof window !== 'undefined') {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          ctx = new AC();
        }
      }
      if (!ctx) return null;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      if (!blipGain) {
        blipGain = ctx.createGain();
        blipGain.gain.value = enabled ? volume * 0.24 : 0;
        blipGain.connect(ctx.destination);
      }
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function pickVoice(profile, text) {
    refreshVoices();
    if (!voicesCache.length) return null;
    const hasJapanese = /[\u3040-\u30ff\u4e00-\u9faf]/.test(text);
    const langPrefix = hasJapanese ? 'ja' : 'en';
    const matchingLang = voicesCache.filter((v) => v && typeof v.lang === 'string' && v.lang.toLowerCase().startsWith(langPrefix));
    const pool = matchingLang.length ? matchingLang : voicesCache;

    const femaleHints = /female|woman|girl|kyoko|o-ren|samantha|victoria|karen|moira|tessa|fiona|aria|jenny|zira|serena|susan/i;
    const maleHints = /male|man|boy|otoya|daniel|alex|fred|oliver|george|david|mark|guy|ryan|arthur/i;
    const hintRegex = profile.gender === 'f' ? femaleHints : maleHints;

    const genderMatch = pool.find((v) => v && typeof v.name === 'string' && hintRegex.test(v.name));
    return genderMatch || pool[0] || null;
  }

  function countSyllables(text) {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const approx = Math.max(3, Math.min(9, Math.round(words.length * 1.15)));
    return approx;
  }

  function playVocalBlipSequence(profile, text, token) {
    if (!enabled || volume <= 0 || token !== speakToken) return;
    const audioCtx = ensureAudioCtx();
    if (!audioCtx || !blipGain) return;

    const total = countSyllables(text);
    const trimmed = text.trim();
    const isQuestion = trimmed.endsWith('?');
    const isExclaim = trimmed.endsWith('!');
    const rate = Math.max(0.75, Math.min(1.25, profile.rate || 1.0));
    const seed = hashString(trimmed);
    let idx = 0;

    function nextSyllable() {
      blipTimerId = null;
      if (!enabled || volume <= 0 || token !== speakToken) return;
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        try { audioCtx.resume().catch(() => {}); } catch (_) {}
      }

      const isLast = idx === total - 1;
      const ratioIdx = (seed + idx * 3 + (idx % 2)) % PENTATONIC_RATIOS.length;
      let pitchMult = PENTATONIC_RATIOS[ratioIdx];
      if (isLast && isQuestion) pitchMult *= 1.18;
      else if (isLast && !isExclaim) pitchMult *= 0.92;

      const freq = profile.baseFreq * pitchMult;
      const dur = (isLast ? 0.105 : 0.075) / rate;
      const gapMs = Math.round((isLast ? 0 : 95 + ((seed >> (idx % 8)) & 1) * 24) / rate);

      try {
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const formantFilter = audioCtx.createBiquadFilter();
        const env = audioCtx.createGain();

        osc.type = profile.wave || 'sine';
        osc.frequency.setValueAtTime(freq * 0.96, now);
        osc.frequency.linearRampToValueAtTime(freq, now + dur * 0.35);
        if (isLast && isQuestion) {
          osc.frequency.linearRampToValueAtTime(freq * 1.12, now + dur);
        }

        // Soft vocal formant shaping
        formantFilter.type = 'bandpass';
        formantFilter.frequency.setValueAtTime(profile.formant, now);
        formantFilter.frequency.linearRampToValueAtTime(profile.formant * (idx % 2 === 0 ? 1.14 : 0.92), now + dur);
        formantFilter.Q.value = 1.9;

        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.85, now + 0.014);
        env.gain.exponentialRampToValueAtTime(0.001, now + dur);

        osc.connect(formantFilter);
        formantFilter.connect(env);
        env.connect(blipGain);

        osc.onended = () => {
          try {
            osc.disconnect();
            formantFilter.disconnect();
            env.disconnect();
          } catch (_) {}
        };
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch (_) {}

      idx++;
      if (idx < total && token === speakToken) {
        blipTimerId = setTimeout(nextSyllable, Math.max(45, gapMs));
      }
    }

    nextSyllable();
  }

  function clearTimers() {
    if (blipTimerId !== null) {
      clearTimeout(blipTimerId);
      blipTimerId = null;
    }
    if (watchdogTimerId !== null) {
      clearTimeout(watchdogTimerId);
      watchdogTimerId = null;
    }
  }

  function stop() {
    speakToken++;
    clearTimers();
    const synth = getSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch (_) {}
    }
  }

  function speak(characterName, text) {
    if (!enabled || volume <= 0) return;
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!cleanText) return;

    const nowMs = Date.now();
    const lineKey = `${String(characterName || '').trim().toLowerCase()}|${cleanText}`;
    if (nowMs - lastSpeakAt < GLOBAL_DEBOUNCE_MS) return;
    if (lineKey === lastKey && nowMs - lastSpeakAt < SAME_LINE_DEBOUNCE_MS) return;

    lastSpeakAt = nowMs;
    lastKey = lineKey;

    stop();
    const token = speakToken;
    const profile = getProfile(characterName);

    const synth = getSynth();
    if (!synth || ttsUnavailable) {
      playVocalBlipSequence(profile, cleanText, token);
      return;
    }

    try {
      const utt = new window.SpeechSynthesisUtterance(cleanText);
      const voice = pickVoice(profile, cleanText);
      if (voice) utt.voice = voice;
      utt.lang = (voice && voice.lang) || (/[\u3040-\u30ff\u4e00-\u9faf]/.test(cleanText) ? 'ja-JP' : 'en-US');
      utt.pitch = Math.max(0.5, Math.min(2.0, profile.pitch));
      utt.rate = Math.max(0.5, Math.min(1.6, profile.rate));
      utt.volume = Math.max(0, Math.min(1, volume));

      let started = false;
      utt.onstart = () => {
        started = true;
        if (watchdogTimerId !== null) {
          clearTimeout(watchdogTimerId);
          watchdogTimerId = null;
        }
      };
      utt.onerror = () => {
        if (token !== speakToken) return;
        if (!started) {
          ttsUnavailable = true;
          playVocalBlipSequence(profile, cleanText, token);
        }
      };

      // Android WebViews without TTS often expose speechSynthesis with empty voices and never fire onstart
      watchdogTimerId = setTimeout(() => {
        watchdogTimerId = null;
        if (token !== speakToken || started || !enabled) return;
        let isSpeaking = false;
        try {
          isSpeaking = !!(synth.speaking || synth.pending);
        } catch (_) {}
        if (!isSpeaking || voicesCache.length === 0) {
          try {
            synth.cancel();
          } catch (_) {}
          ttsUnavailable = voicesCache.length === 0;
          playVocalBlipSequence(profile, cleanText, token);
        }
      }, voicesCache.length === 0 ? 220 : 480);

      synth.speak(utt);
    } catch (_) {
      ttsUnavailable = true;
      playVocalBlipSequence(profile, cleanText, token);
    }
  }

  function setEnabled(bool) {
    enabled = !!bool;
    if (!enabled) {
      stop();
    }
    if (ctx && blipGain) {
      try {
        blipGain.gain.setTargetAtTime(enabled ? volume * 0.24 : 0, ctx.currentTime, 0.04);
      } catch (_) {}
    }
  }

  function isEnabled() {
    return enabled;
  }

  function setVolume(v) {
    const num = Number(v);
    if (!Number.isFinite(num)) return;
    volume = Math.max(0, Math.min(1, num));
    if (volume <= 0) {
      stop();
    }
    if (ctx && blipGain) {
      try {
        blipGain.gain.setTargetAtTime(enabled ? volume * 0.24 : 0, ctx.currentTime, 0.04);
      } catch (_) {}
    }
  }

  const api = {
    speak,
    stop,
    setEnabled,
    isEnabled,
    setVolume
  };

  try {
    Object.defineProperty(api, '_ctx', {
      get: () => ctx,
      enumerable: false
    });
  } catch (_) {}

  return api;
})();
