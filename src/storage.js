/* Persistent offline localStorage state for Shiokaze. */
window.ShiokazeStorage = (() => {
  const KEY = 'shiokaze_gta_v1';
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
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
      quality: isMobile ? 'medium' : 'high',
      mood: 'afternoon',
      cameraView: 'third'
    }
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const p = JSON.parse(raw);
      const mergedSettings = { ...DEFAULT_STATE.settings, ...(p.settings || {}) };
      if (mergedSettings.quality === 'eco') mergedSettings.quality = 'low';
      if (!['low', 'medium', 'high'].includes(mergedSettings.quality)) mergedSettings.quality = 'high';
      return {
        ...clone(DEFAULT_STATE), ...p,
        settings: mergedSettings,
        photos: Array.isArray(p.photos) ? p.photos : [],
        ownedPostcards: Array.isArray(p.ownedPostcards) ? p.ownedPostcards : [],
        ownedNotebooks: Array.isArray(p.ownedNotebooks) ? p.ownedNotebooks : [],
        ownedHarbourItems: Array.isArray(p.ownedHarbourItems) ? p.ownedHarbourItems : []
      };
    } catch (_) { return clone(DEFAULT_STATE); }
  }
  function save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (_) { return false; }
  }
  function reset() {
    try { localStorage.removeItem(KEY); } catch (_) {}
    return clone(DEFAULT_STATE);
  }
  return { load, save, reset, DEFAULT_STATE };
})();
