/* Lightweight 100% offline Japanese pentatonic procedural music synthesizer for SHIOKAZE. */
window.ShiokazeMusic = (() => {
  'use strict';

  const MAX_VOICES = 3;
  const VOLUME_SCALE = 0.28; // Keep background music gentle beneath SFX & voice

  // Zone/mood acoustic profiles using Japanese pentatonic & warm coastal voicings
  const PROFILES = {
    town: {
      // D Major Pentatonic (Yo scale feel) — breezy coastal town
      scale: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99],
      chords: [
        [146.83, 220.0], // D3 + A3
        [196.0, 293.66], // G3 + D4
        [220.0, 329.63], // A3 + E4
        [164.81, 246.94] // E3 + B3
      ],
      pattern: [0, 2, 4, 5, 4, 2, 3, 1],
      tempoMs: 560,
      pluckWave: 'triangle',
      pluckDecay: 1.05,
      pluckCutoff: 1750,
      padCutoff: 620
    },
    village: {
      // A Hirajoshi / Ritsu — nostalgic mountain village, shrine & waterwheel
      scale: [220.0, 246.94, 261.63, 329.63, 349.23, 440.0, 493.88, 523.25],
      chords: [
        [110.0, 164.81], // A2 + E3
        [174.61, 261.63], // F3 + C4
        [130.81, 196.0], // C3 + G3
        [164.81, 246.94] // E3 + B3
      ],
      pattern: [0, 3, 4, 5, 3, 2, 1, 3],
      tempoMs: 650,
      pluckWave: 'triangle',
      pluckDecay: 1.25,
      pluckCutoff: 1450,
      padCutoff: 540
    },
    harbour: {
      // C Major Pentatonic — open sea breeze, glassy kalimba plucks
      scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
      chords: [
        [130.81, 196.0], // C3 + G3
        [174.61, 261.63], // F3 + C4
        [196.0, 293.66], // G3 + D4
        [164.81, 246.94] // E3 + B3
      ],
      pattern: [0, 2, 3, 5, 6, 5, 3, 2],
      tempoMs: 600,
      pluckWave: 'sine',
      pluckDecay: 1.15,
      pluckCutoff: 2000,
      padCutoff: 660
    },
    cafe: {
      // F Major Pentatonic — warm kissaten acoustic intimacy
      scale: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0],
      chords: [
        [174.61, 261.63], // F3 + C4
        [146.83, 220.0], // D3 + A3
        [196.0, 293.66], // G3 + D4
        [130.81, 220.0] // C3 + A3
      ],
      pattern: [2, 3, 4, 6, 5, 3, 2, 4],
      tempoMs: 690,
      pluckWave: 'sine',
      pluckDecay: 0.95,
      pluckCutoff: 1220,
      padCutoff: 480
    },
    train: {
      // E Major Pentatonic — gentle coastal rail momentum
      scale: [329.63, 369.99, 415.3, 493.88, 554.37, 659.25, 739.99, 830.61],
      chords: [
        [164.81, 246.94], // E3 + B3
        [220.0, 329.63], // A3 + E4
        [246.94, 369.99], // B3 + F#4
        [207.65, 329.63] // G#3 + E4
      ],
      pattern: [0, 3, 4, 5, 3, 4, 6, 4],
      tempoMs: 470,
      pluckWave: 'triangle',
      pluckDecay: 0.8,
      pluckCutoff: 1850,
      padCutoff: 640
    },
    sunset: {
      // G Major Pentatonic — golden amber stillness
      scale: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88],
      chords: [
        [196.0, 293.66], // G3 + D4
        [164.81, 246.94], // E3 + B3
        [130.81, 196.0], // C3 + G3
        [146.83, 220.0] // D3 + A3
      ],
      pattern: [0, 2, 4, 6, 5, 4, 2, 3],
      tempoMs: 720,
      pluckWave: 'sine',
      pluckDecay: 1.4,
      pluckCutoff: 1320,
      padCutoff: 500
    },
    twilight: {
      // D Kumoi / Hirajoshi — lantern-lit blue hour
      scale: [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46],
      chords: [
        [146.83, 220.0], // D3 + A3
        [116.54, 174.61], // Bb2 + F3
        [174.61, 261.63], // F3 + C4
        [164.81, 220.0] // E3 + A3
      ],
      pattern: [0, 2, 3, 5, 4, 3, 2, 1],
      tempoMs: 760,
      pluckWave: 'sine',
      pluckDecay: 1.45,
      pluckCutoff: 1120,
      padCutoff: 440
    }
  };

  let ctx = null;
  let masterGain = null;
  let pluckFilter = null;
  let padFilter = null;
  let enabled = true;
  let volume = 0.7;
  let playing = false;
  let activeProfileKey = 'town';
  let stepIndex = 0;
  let chordIndex = 0;
  let activeVoices = 0;
  let timerId = null;
  let gestureBound = false;

  function isValidAudioCtx(candidate) {
    return !!(
      candidate &&
      typeof candidate.createOscillator === 'function' &&
      typeof candidate.createGain === 'function' &&
      candidate.destination
    );
  }

  function setupGraph() {
    if (!ctx || masterGain) return;
    try {
      const profile = PROFILES[activeProfileKey] || PROFILES.town;
      masterGain = ctx.createGain();
      masterGain.gain.value = enabled && playing ? volume * VOLUME_SCALE : 0;
      masterGain.connect(ctx.destination);

      pluckFilter = ctx.createBiquadFilter();
      pluckFilter.type = 'lowpass';
      pluckFilter.frequency.value = profile.pluckCutoff;
      pluckFilter.Q.value = 0.7;
      pluckFilter.connect(masterGain);

      padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = profile.padCutoff;
      padFilter.Q.value = 0.5;
      padFilter.connect(masterGain);
    } catch (_) {
      masterGain = null;
      pluckFilter = null;
      padFilter = null;
    }
  }

  function unbindGestureUnlock() {
    if (!gestureBound || typeof window === 'undefined') return;
    gestureBound = false;
    try {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    } catch (_) {}
  }

  function resumeContext() {
    if (!ctx || typeof ctx.resume !== 'function') return;
    if (ctx.state === 'suspended') {
      try {
        ctx.resume().then(() => {
          if (ctx && ctx.state === 'running') unbindGestureUnlock();
        }).catch(() => {});
      } catch (_) {}
    } else if (ctx.state === 'running') {
      unbindGestureUnlock();
    }
  }

  function onFirstGesture() {
    if (!ctx) {
      init(null);
    }
    resumeContext();
    if (playing && enabled && !timerId) {
      scheduleNext(60);
    }
  }

  function bindGestureUnlock() {
    if (gestureBound || typeof window === 'undefined') return;
    gestureBound = true;
    const opts = { passive: true };
    try {
      window.addEventListener('pointerdown', onFirstGesture, opts);
      window.addEventListener('touchstart', onFirstGesture, opts);
      window.addEventListener('keydown', onFirstGesture, opts);
    } catch (_) {}
  }

  function init(audioCtxOrNull) {
    bindGestureUnlock();
    try {
      if (isValidAudioCtx(audioCtxOrNull)) {
        if (ctx !== audioCtxOrNull) {
          ctx = audioCtxOrNull;
          masterGain = null;
          pluckFilter = null;
          padFilter = null;
        }
      } else if (!ctx) {
        const shared =
          (typeof window !== 'undefined' && window.ShiokazeAudio && window.ShiokazeAudio.ctx) ||
          (typeof window !== 'undefined' && window.ShiokazeVoice && window.ShiokazeVoice._ctx) ||
          null;
        if (isValidAudioCtx(shared)) {
          ctx = shared;
        } else if (typeof window !== 'undefined') {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          ctx = new AC();
        }
      }
      if (!ctx) return false;
      setupGraph();
      resumeContext();
      return !!masterGain;
    } catch (_) {
      return false;
    }
  }

  function updateMasterGain(rampSec) {
    if (!ctx || !masterGain) return;
    try {
      const target = enabled && playing ? Math.max(0, Math.min(1, volume)) * VOLUME_SCALE : 0;
      masterGain.gain.setTargetAtTime(target, ctx.currentTime, rampSec || 0.08);
    } catch (_) {}
  }

  function spawnVoice(freq, wave, startTime, attack, dur, peakGain, destNode) {
    if (!ctx || !destNode || activeVoices >= MAX_VOICES) return;
    if (!Number.isFinite(freq) || freq <= 20) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

      osc.connect(gain);
      gain.connect(destNode);

      activeVoices++;
      osc.onended = () => {
        activeVoices = Math.max(0, activeVoices - 1);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch (_) {}
      };
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
    } catch (_) {
      activeVoices = Math.max(0, activeVoices - 1);
    }
  }

  function playStep() {
    timerId = null;
    if (!playing || !enabled) return;
    if (!ctx || !masterGain || !pluckFilter || !padFilter) {
      scheduleNext(500);
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      scheduleNext(600);
      return;
    }
    if (ctx.state === 'suspended') {
      scheduleNext(450);
      return;
    }

    const profile = PROFILES[activeProfileKey] || PROFILES.town;
    const now = ctx.currentTime + 0.03;
    const patternIdx = stepIndex % profile.pattern.length;

    // Warm pad root + fifth on bar start (every 8 steps), keeping voice count <= 3
    if (patternIdx === 0) {
      const chord = profile.chords[chordIndex % profile.chords.length];
      const padDur = Math.min(4.8, (profile.tempoMs / 1000) * 7.2);
      spawnVoice(chord[0], 'sine', now, 0.75, padDur, 0.16, padFilter);
      if (activeVoices < MAX_VOICES) {
        spawnVoice(chord[1], 'sine', now + 0.04, 0.85, padDur * 0.92, 0.09, padFilter);
      }
      chordIndex = (chordIndex + 1) % profile.chords.length;
    }

    // Gentle acoustic koto/kalimba pluck with natural slight humanization & occasional rest
    const isSoftPause = stepIndex % 8 === 7 && Math.random() < 0.45;
    if (!isSoftPause && activeVoices < MAX_VOICES) {
      let noteIdx = profile.pattern[patternIdx];
      // Subtle melodic variation on second pass so phrases stay fresh
      if ((stepIndex >> 3) % 2 === 1 && patternIdx === 4) {
        noteIdx = Math.min(profile.scale.length - 1, noteIdx + 1);
      }
      const freq = profile.scale[noteIdx % profile.scale.length];
      const vel = patternIdx === 0 || patternIdx === 4 ? 0.24 : 0.17;
      spawnVoice(freq, profile.pluckWave, now, 0.012, profile.pluckDecay, vel, pluckFilter);
    }

    stepIndex = (stepIndex + 1) % 64;
    const swing = patternIdx % 2 === 1 ? 1.05 : 0.95;
    scheduleNext(Math.round(profile.tempoMs * swing));
  }

  function scheduleNext(delayMs) {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    if (!playing || !enabled) return;
    timerId = setTimeout(playStep, Math.max(120, delayMs));
  }

  function resolveProfileKey(zoneName, mood, isRiding, isInsideCafe) {
    if (isInsideCafe) return 'cafe';
    if (isRiding) return 'train';

    const z = typeof zoneName === 'string' ? zoneName.toLowerCase().trim() : '';
    const m = typeof mood === 'string' ? mood.toLowerCase().trim() : '';

    if (z === 'cafe' || z.includes('kissaten') || z.includes('bunbougu') || z.includes('chaya') || z.includes('cafe')) {
      return 'cafe';
    }
    if (z === 'train' || z.includes('station') || z.includes('crossing') || z.includes('rail') || z.includes('train')) {
      return 'train';
    }
    if (z === 'sunset') return 'sunset';
    if (z === 'twilight') return 'twilight';
    if (z === 'harbour' || z.includes('harbour') || z.includes('harbor') || z.includes('pier') || z.includes('cove') || z.includes('beach') || z.includes('lighthouse')) {
      return m === 'twilight' ? 'twilight' : 'harbour';
    }
    if (z === 'village' || z.includes('village') || z.includes('kaze no sato') || z.includes('waterwheel') || z.includes('shrine') || z.includes('rice') || z.includes('hill') || z.includes('sakura') || z.includes('pass')) {
      return m === 'twilight' ? 'twilight' : 'village';
    }
    if (m === 'sunset') return 'sunset';
    if (m === 'twilight') return 'twilight';
    return 'town';
  }

  function setContext(zoneName, mood, isRiding, isInsideCafe) {
    const nextKey = resolveProfileKey(zoneName, mood, isRiding, isInsideCafe);
    if (nextKey === activeProfileKey) return;
    activeProfileKey = nextKey;
    const profile = PROFILES[activeProfileKey] || PROFILES.town;
    if (ctx && pluckFilter && padFilter) {
      try {
        const t = ctx.currentTime;
        pluckFilter.frequency.setTargetAtTime(profile.pluckCutoff, t, 0.25);
        padFilter.frequency.setTargetAtTime(profile.padCutoff, t, 0.35);
      } catch (_) {}
    }
  }

  function setEnabled(bool) {
    const next = !!bool;
    if (enabled === next) {
      updateMasterGain(0.06);
      return;
    }
    enabled = next;
    updateMasterGain(0.12);
    if (!enabled) {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    } else if (playing) {
      resumeContext();
      if (!timerId) scheduleNext(120);
    }
  }

  function isEnabled() {
    return enabled;
  }

  function setVolume(v) {
    const num = Number(v);
    if (!Number.isFinite(num)) return;
    volume = Math.max(0, Math.min(1, num));
    updateMasterGain(0.08);
  }

  function start() {
    playing = true;
    init(ctx);
    resumeContext();
    updateMasterGain(0.18);
    if (enabled && !timerId) {
      scheduleNext(140);
    }
  }

  function stop() {
    playing = false;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
    updateMasterGain(0.14);
  }

  const api = {
    init,
    setEnabled,
    setVolume,
    setContext,
    start,
    stop,
    isEnabled
  };

  try {
    Object.defineProperty(api, '_ctx', {
      get: () => ctx,
      enumerable: false
    });
  } catch (_) {}

  return api;
})();
