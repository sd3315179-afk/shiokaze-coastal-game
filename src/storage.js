/* Persistent offline localStorage state for Shiokaze. */
window.ShiokazeStorage = (() => {
  const KEY = 'shiokaze_gta_v1';
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const isMobile = !!(nav && /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent || ''));
  const isLowRam = !!(isMobile && nav && typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 3);
  const DEFAULT_STATE = {
    yen: 3000,
    carryingBag: false,
    ownedPostcards: [],
    ownedNotebooks: [],
    ownedHarbourItems: [],
    harbourStamp: false,
    coffeesBrewed: 0,
    toastsMade: 0,
    catPets: 0,
    heldDrink: null,
    photos: [],
    settings: {
      fov: 62,
      sensitivity: 1.0,
      reduceMotion: false,
      steadyCamera: false,
      muted: false,
      musicEnabled: true,
      musicVolume: 0.45,
      voiceEnabled: true,
      voiceVolume: 0.75,
      showFps: false,
      quality: isLowRam ? 'low' : (isMobile ? 'medium' : 'high'),
      mood: 'afternoon',
      cameraView: 'third'
    }
  };

  let lastSavedJson = '';

  function cloneDefault() {
    return {
      ...DEFAULT_STATE,
      ownedPostcards: [],
      ownedNotebooks: [],
      ownedHarbourItems: [],
      photos: [],
      settings: { ...DEFAULT_STATE.settings }
    };
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  }

  function sanitizeSettings(raw) {
    const def = DEFAULT_STATE.settings;
    const s = { ...def, ...(raw && typeof raw === 'object' ? raw : {}) };
    if (s.quality === 'eco') s.quality = 'low';
    if (s.quality !== 'low' && s.quality !== 'medium' && s.quality !== 'high') s.quality = def.quality;
    s.fov = clampNum(s.fov, 48, 84, def.fov);
    s.sensitivity = clampNum(s.sensitivity, 0.4, 2.0, def.sensitivity);
    s.reduceMotion = !!s.reduceMotion;
    s.steadyCamera = !!s.steadyCamera;
    s.muted = !!s.muted;
    s.musicEnabled = typeof s.musicEnabled === 'boolean' ? s.musicEnabled : def.musicEnabled;
    s.musicVolume = clampNum(s.musicVolume, 0, 1, def.musicVolume);
    s.voiceEnabled = typeof s.voiceEnabled === 'boolean' ? s.voiceEnabled : def.voiceEnabled;
    s.voiceVolume = clampNum(s.voiceVolume, 0, 1, def.voiceVolume);
    s.showFps = !!s.showFps;
    return s;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return cloneDefault();
      lastSavedJson = raw;
      const p = JSON.parse(raw);
      if (!p || typeof p !== 'object') return cloneDefault();
      return {
        ...cloneDefault(),
        ...p,
        settings: sanitizeSettings(p.settings),
        photos: Array.isArray(p.photos) ? p.photos : [],
        ownedPostcards: Array.isArray(p.ownedPostcards) ? p.ownedPostcards : [],
        ownedNotebooks: Array.isArray(p.ownedNotebooks) ? p.ownedNotebooks : [],
        ownedHarbourItems: Array.isArray(p.ownedHarbourItems) ? p.ownedHarbourItems : []
      };
    } catch (_) {
      return cloneDefault();
    }
  }

  function save(state) {
    if (!state || typeof state !== 'object') return false;
    try {
      const raw = JSON.stringify(state);
      if (raw === lastSavedJson) return true;
      localStorage.setItem(KEY, raw);
      lastSavedJson = raw;
      return true;
    } catch (_) {
      return false;
    }
  }

  function reset() {
    lastSavedJson = '';
    try { localStorage.removeItem(KEY); } catch (_) {}
    return cloneDefault();
  }

  return { load, save, reset, DEFAULT_STATE };
})();
