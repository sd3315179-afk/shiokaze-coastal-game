/* Procedural Web Audio synthesizer: ocean waves, crossing bell, train rumble, smooth car engine hum, footsteps, coffee pour, shutter & cat meow. */
window.ShiokazeAudio = (() => {
  let ctx = null, master = null, oceanGain = null, trainGain = null, engOsc = null, engGain = null;
  let muted = false, initialized = false, lastChime = 0, lastStep = 0;

  function init() {
    if (initialized) { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);

      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.015) * 0.45;
      }
      const os = ctx.createBufferSource(); os.buffer = buf; os.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
      oceanGain = ctx.createGain(); oceanGain.gain.value = 0.14;
      os.connect(lp); lp.connect(oceanGain); oceanGain.connect(master); os.start();
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
      const lg = ctx.createGain(); lg.gain.value = 0.06; lfo.connect(lg); lg.connect(oceanGain.gain); lfo.start();

      const ts = ctx.createBufferSource(); ts.buffer = buf; ts.loop = true;
      const tlp = ctx.createBiquadFilter(); tlp.type = 'lowpass'; tlp.frequency.value = 140;
      trainGain = ctx.createGain(); trainGain.gain.value = 0;
      ts.connect(tlp); tlp.connect(trainGain); trainGain.connect(master); ts.start();

      // Gentle purring coastal car engine oscillator
      engOsc = ctx.createOscillator(); engOsc.type = 'triangle'; engOsc.frequency.value = 64;
      const elp = ctx.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 190;
      engGain = ctx.createGain(); engGain.gain.value = 0;
      engOsc.connect(elp); elp.connect(engGain); engGain.connect(master); engOsc.start();

      initialized = true;
    } catch (_) {}
  }

  function setMuted(m) { muted = !!m; if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.05); }

  function updateAmbience(playerZ, trainDist, crossingWarning, timeNow, drivingSpeed = null) {
    if (!initialized || muted || !ctx) return;
    if (oceanGain) oceanGain.gain.setTargetAtTime(Math.max(0.05, Math.min(0.28, 0.07 + (playerZ + 18) * 0.0042)), ctx.currentTime, 0.2);
    if (trainGain) trainGain.gain.setTargetAtTime(Math.max(0, 1 - trainDist / 34) * 0.36, ctx.currentTime, 0.15);
    if (engGain && engOsc) {
      if (drivingSpeed !== null) {
        const sp = Math.min(1, Math.abs(drivingSpeed) / 14);
        engOsc.frequency.setTargetAtTime(58 + sp * 92, ctx.currentTime, 0.1);
        engGain.gain.setTargetAtTime(0.045 + sp * 0.055, ctx.currentTime, 0.12);
      } else {
        engGain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      }
    }
    if (crossingWarning && trainDist < 52 && timeNow - lastChime > 0.52) {
      lastChime = timeNow;
      const vol = Math.max(0.08, 1 - trainDist / 52) * 0.22;
      const now = ctx.currentTime;
      [760, 1520].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = i ? 'sine' : 'triangle'; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(vol * (i ? 0.45 : 1), now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.36);
      });
    }
  }

  function playTone(f, dur, type = 'sine', vol = 0.12, endF = null) {
    if (!ctx || muted) return;
    const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now);
    if (endF) o.frequency.exponentialRampToValueAtTime(endF, now + dur);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(master); o.start(now); o.stop(now + dur + 0.02);
  }

  return {
    init, setMuted, updateAmbience,
    getContext: () => ctx,
    playFootstep(s = 'pavement') {
      if (!ctx || muted) return;
      const now = ctx.currentTime; if (now - lastStep < 0.22) return; lastStep = now;
      const map = { pavement: 135, stone: 170, wood: 112, gravel: 240, sand: 90 };
      playTone((map[s] || 135) + (Math.random() - 0.5) * 18, 0.07, s === 'gravel' ? 'sawtooth' : 'sine', s === 'sand' ? 0.025 : 0.04, 50);
    },
    playDoorChime() { [523.25, 659.25, 783.99].forEach((f, i) => setTimeout(() => playTone(f, 0.46, 'sine', 0.11), i * 80)); },
    playCoin() { [1318, 1760].forEach((f, i) => setTimeout(() => playTone(f, 0.24, 'sine', 0.12), i * 60)); },
    playCarDoor() { playTone(180, 0.12, 'triangle', 0.16, 75); setTimeout(() => playTone(140, 0.14, 'sine', 0.14, 60), 90); },
    playHorn() { playTone(440, 0.26, 'sawtooth', 0.06); playTone(554, 0.26, 'sawtooth', 0.05); },
    playShutter() {
      if (!ctx || muted) return;
      const now = ctx.currentTime, buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.22));
      const s = ctx.createBufferSource(); s.buffer = buf;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1200;
      const g = ctx.createGain(); g.gain.value = 0.28; s.connect(hp); hp.connect(g); g.connect(master); s.start(now);
    },
    playCatMeow() {
      if (!ctx || muted) return;
      const now = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(620, now); o.frequency.linearRampToValueAtTime(840, now + 0.12); o.frequency.exponentialRampToValueAtTime(480, now + 0.34);
      g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.12, now + 0.06); g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.38);
    },
    playPour() { playTone(420 + Math.random() * 80, 0.12, 'sine', 0.05, 280); },
    playDing() { playTone(1480, 0.85, 'sine', 0.14); },
    playBell() {
      if (!ctx || muted) return;
      const now = ctx.currentTime;
      [[196, 0.24, 3.2], [392, 0.12, 2.4], [588, 0.06, 1.8]].forEach(([f, v, dur]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(v, now); g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
        o.connect(g); g.connect(master); o.start(now); o.stop(now + dur + 0.05);
      });
    }
  };
})();
