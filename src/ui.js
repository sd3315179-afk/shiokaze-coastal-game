/* GTA 5-inspired coastal mobile HUD controller, contextual action button & Settings modal. */
window.ShiokazeUI = (() => {
  let refs = {};
  let els = {};
  let toastTimer = null;
  let lastZone = '';
  let lastInteractLabel = '';
  let lastDriving = null;
  let lastSpeedText = '';
  let activeInteract = null;
  let settingsCleanup = [];

  function state() {
    return refs.state || (window.ShiokazeStorage ? window.ShiokazeStorage.load() : { yen: 0, settings: {} });
  }
  function save() { if (refs.save) refs.save(); }
  function audio() { return refs.audio || window.ShiokazeAudio || null; }

  function getPlayerPos() {
    if (refs.getPlayerPos) return refs.getPlayerPos();
    if (refs.player && refs.player.position) return refs.player.position;
    if (refs.player && refs.player.pos) return refs.player.pos;
    if (refs.player && typeof refs.player.getPosition === 'function') return refs.player.getPosition();
    return { x: 0, y: 0, z: 0 };
  }

  function isDriving() {
    if (typeof refs.isDriving === 'function') return !!refs.isDriving();
    if (refs.player && typeof refs.player.isDriving === 'function') return !!refs.player.isDriving();
    if (refs.player && refs.player.driving) return true;
    if (refs.vehicles && refs.vehicles.driving) return true;
    return false;
  }

  function getDrivingSpeedKmh() {
    let raw = 0;
    if (typeof refs.getDrivingSpeed === 'function') raw = refs.getDrivingSpeed();
    else if (refs.vehicles && typeof refs.vehicles.getCarState === 'function') raw = refs.vehicles.getCarState().speed;
    else if (refs.player && typeof refs.player.getSpeed === 'function') raw = refs.player.getSpeed();
    else if (refs.vehicles && typeof refs.vehicles.getSpeed === 'function') raw = refs.vehicles.getSpeed();
    else if (refs.car && typeof refs.car.speed === 'number') raw = refs.car.speed;
    return Math.round(Math.abs(raw || 0) * 3.6);
  }

  function toast(text) {
    if (!text) return;
    let host = els.toast || document.getElementById('toastContainer');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toastContainer';
      document.body.appendChild(host);
    }
    els.toast = host;
    host.textContent = text;
    host.classList.add('show');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      host.classList.remove('show');
    }, 2800);

    // Offline NPC voice hook for spoken character dialogue (e.g. 'Kenji-san: "Welcome back!"')
    const cfg = (state() && state().settings) || {};
    const voiceApi = refs.voice || window.ShiokazeVoice;
    if (voiceApi && !cfg.muted && cfg.voiceEnabled !== false) {
      const m = String(text).match(/^([A-Za-z][A-Za-z\s\-]{1,18}):\s*["“]([^"”]+)["”]$/);
      if (m) {
        try { voiceApi.speak(m[1].trim(), m[2].trim()); } catch (_) {}
      }
    }
  }

  function syncHud() {
    const s = state();
    if (els.yenDisplay) {
      els.yenDisplay.textContent = `¥${Math.max(0, Math.round(s.yen || 0)).toLocaleString()}`;
    }
    if (els.bagBadge) {
      els.bagBadge.classList.toggle('visible', !!s.carryingBag);
      els.bagBadge.hidden = !s.carryingBag;
    }
    if (els.cupBadge) {
      const hasDrink = !!s.heldDrink;
      els.cupBadge.classList.toggle('visible', hasDrink);
      els.cupBadge.hidden = !hasDrink;
      if (hasDrink) {
        els.cupBadge.textContent = s.heldDrink === 'toast' ? '🍞 Toast' : (s.heldDrink === 'tea' ? '🍵 Tea' : '☕ Coffee');
      }
    }
    if (els.albumBtn) {
      const count = Array.isArray(s.photos) ? s.photos.length : 0;
      const badge = els.albumBtn.querySelector('.btn-count');
      if (badge) {
        badge.textContent = count > 0 ? String(count) : '';
        badge.hidden = count === 0;
      }
    }
    if (els.viewBtn) {
      const view = (s.settings && s.settings.cameraView) || 'third';
      const isFirst = view === 'first';
      els.viewBtn.dataset.view = view;
      els.viewBtn.setAttribute('aria-label', isFirst ? 'Switch to 3rd person view' : 'Switch to 1st person view');
      els.viewBtn.title = isFirst ? '1st Person (Tap for 3rd)' : '3rd Person (Tap for 1st)';
      const lbl = els.viewBtn.querySelector('.view-label');
      if (lbl) lbl.textContent = isFirst ? '1P' : '3P';
    }
    document.body.classList.toggle('reduce-motion', !!(s.settings && s.settings.reduceMotion));
  }

  function spendYen(amount) {
    const s = state();
    if ((s.yen || 0) < amount) {
      toast(`Need ¥${amount.toLocaleString()}.`);
      return false;
    }
    s.yen -= amount;
    const a = audio();
    if (a && a.playCoin) a.playCoin();
    save();
    syncHud();
    return true;
  }

  function buySnack(name, price, msg) {
    if (!spendYen(price)) return false;
    const s = state();
    if (/tea|matcha/i.test(name)) s.heldDrink = 'tea';
    else if (/coffee|latte/i.test(name)) s.heldDrink = 'coffee';
    else if (/toast|bread|bun/i.test(name)) s.heldDrink = 'toast';
    else s.heldDrink = 'tea';
    if (refs.syncProps) refs.syncProps();
    save();
    syncHud();
    toast(msg || `Bought ${name}!`);
    return true;
  }

  function onPetCat() {
    const s = state();
    s.catPets = (s.catPets || 0) + 1;
    const a = audio();
    if (a && a.playCatMeow) a.playCatMeow();
    save();
    syncHud();
    const lines = [
      'Mikan blinks slowly and purrs.',
      'Mikan nudges your ankle for more scritches!',
      'Mikan curls up happily in the sea breeze.',
      'Mrrp! Mikan loves the warm coastal sun.'
    ];
    toast(lines[(s.catPets - 1) % lines.length]);
  }

  function toggleDrive() {
    const a = audio();
    if (refs.player && typeof refs.player.setDriving === 'function' && typeof refs.player.isDriving === 'function') {
      const next = !refs.player.isDriving();
      refs.player.setDriving(next);
      if (a && a.playCarDoor) a.playCarDoor();
      lastInteractLabel = '';
      toast(next ? 'Driving Coastal Coupe · Shift/Sprint = Brake' : 'Exited Coastal Coupe');
      update();
      return next;
    }
    if (refs.player && typeof refs.player.toggleDrive === 'function') {
      refs.player.toggleDrive();
      if (a && a.playCarDoor) a.playCarDoor();
      lastInteractLabel = '';
      update();
      return;
    }
    if (typeof refs.toggleDrive === 'function') {
      refs.toggleDrive();
      if (a && a.playCarDoor) a.playCarDoor();
      lastInteractLabel = '';
      update();
    }
  }

  function triggerInteract() {
    const a = audio();
    if (a && a.init) a.init();

    if (isDriving()) {
      toggleDrive();
      return;
    }
    if (activeInteract) {
      if (typeof activeInteract.action === 'function') {
        const res = activeInteract.action();
        if (typeof res === 'string' && res) toast(res);
        update();
        return;
      }
      if (typeof activeInteract.onInteract === 'function') {
        const res = activeInteract.onInteract();
        if (typeof res === 'string' && res) toast(res);
        update();
        return;
      }
      if (activeInteract.text || activeInteract.message) {
        const msg = activeInteract.text || activeInteract.message;
        toast(activeInteract.title ? `${activeInteract.title} — ${msg}` : msg);
        update();
      }
    }
  }

  function toggleCameraView() {
    const s = state();
    if (!s.settings) s.settings = {};
    const next = s.settings.cameraView === 'first' ? 'third' : 'first';
    s.settings.cameraView = next;
    if (refs.onViewToggle) refs.onViewToggle(next);
    if (refs.player && typeof refs.player.setCameraView === 'function') refs.player.setCameraView(next);
    if (refs.setCameraView) refs.setCameraView(next);
    save();
    syncHud();
    toast(next === 'first' ? '1st-Person View' : '3rd-Person GTA View');
  }

  function triggerHorn() {
    if (!isDriving()) return;
    const a = audio();
    if (a && a.init) a.init();
    if (a && a.playHorn) a.playHorn();
    if (refs.onHorn) refs.onHorn();
    toast('Beep-beep!');
  }

  function clearSettingsCleanup() {
    while (settingsCleanup.length) {
      const fn = settingsCleanup.pop();
      try { fn(); } catch (_) {}
    }
  }

  function closeSettings() {
    clearSettingsCleanup();
    const host = document.getElementById('modalHost');
    if (host) {
      host.innerHTML = '';
      host.classList.remove('open');
    }
    if (refs.setPaused) refs.setPaused(false);
    if (refs.onModalChange) refs.onModalChange(false);
  }

  function bindSet(target, type, fn) {
    target.addEventListener(type, fn);
    settingsCleanup.push(() => target.removeEventListener(type, fn));
  }

  function openSettings() {
    if (window.ShiokazeCamera && window.ShiokazeCamera.isActive && window.ShiokazeCamera.isActive()) {
      window.ShiokazeCamera.closeCamera();
    }
    clearSettingsCleanup();
    let host = document.getElementById('modalHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'modalHost';
      document.body.appendChild(host);
    }

    const s = state();
    const cfg = s.settings || {};
    const mood = cfg.mood || 'afternoon';
    const quality = cfg.quality || 'high';
    let confirmReset = false;

    const moods = [
      { id: 'morning', label: 'Morning', icon: '🌤' },
      { id: 'afternoon', label: 'Afternoon', icon: '☀️' },
      { id: 'sunset', label: 'Sunset', icon: '🌅' },
      { id: 'twilight', label: 'Blue Hour', icon: '🌆' }
    ];

    host.innerHTML = `
      <div class="sk-modal-backdrop" id="settingsBackdrop">
        <div class="sk-modal-card sk-washi sk-settings-modal" role="dialog" aria-modal="true">
          <div class="sk-modal-head">
            <div>
              <div class="sk-kicker">潮風 · SYSTEM</div>
              <h2>Settings</h2>
            </div>
            <button class="sk-icon-close" id="setCloseBtn" aria-label="Close">×</button>
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-label">Time of Day Mood</div>
            <div class="sk-seg-grid" id="moodSeg">
              ${moods.map((m) => `
                <button type="button" class="sk-seg-btn ${mood === m.id ? 'active' : ''}" data-mood="${m.id}">
                  <span>${m.icon}</span> ${m.label}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-row">
              <span class="sk-setting-label" style="margin:0">Graphics Quality (DRS)</span>
              <strong id="drsReadout">${Math.round((refs.getDynamicScale ? refs.getDynamicScale() : 1) * 100)}% · ${refs.getFps ? refs.getFps() : '--'} FPS</strong>
            </div>
            <div class="sk-seg-tri" id="qualitySeg">
              <button type="button" class="sk-seg-btn ${quality === 'low' || quality === 'eco' ? 'active' : ''}" data-quality="low">Low</button>
              <button type="button" class="sk-seg-btn ${quality === 'medium' ? 'active' : ''}" data-quality="medium">Medium</button>
              <button type="button" class="sk-seg-btn ${quality === 'high' ? 'active' : ''}" data-quality="high">High</button>
            </div>
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-row">
              <label for="fovRange">Field of View</label>
              <strong id="fovVal">${Math.round(cfg.fov || 62)}°</strong>
            </div>
            <input type="range" id="fovRange" min="48" max="84" step="1" value="${cfg.fov || 62}">
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-row">
              <label for="sensRange">Touch Sensitivity</label>
              <strong id="sensVal">${Number(cfg.sensitivity || 1).toFixed(1)}×</strong>
            </div>
            <input type="range" id="sensRange" min="0.4" max="2.0" step="0.1" value="${cfg.sensitivity || 1}">
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-row">
              <label for="musicVolRange">Music Volume</label>
              <strong id="musicVolVal">${Math.round((typeof cfg.musicVolume === 'number' ? cfg.musicVolume : 0.45) * 100)}%</strong>
            </div>
            <input type="range" id="musicVolRange" min="0" max="1" step="0.05" value="${typeof cfg.musicVolume === 'number' ? cfg.musicVolume : 0.45}">
          </div>

          <div class="sk-setting-group">
            <div class="sk-setting-row">
              <label for="voiceVolRange">NPC Voice Volume</label>
              <strong id="voiceVolVal">${Math.round((typeof cfg.voiceVolume === 'number' ? cfg.voiceVolume : 0.75) * 100)}%</strong>
            </div>
            <input type="range" id="voiceVolRange" min="0" max="1" step="0.05" value="${typeof cfg.voiceVolume === 'number' ? cfg.voiceVolume : 0.75}">
          </div>

          <div class="sk-toggle-list">
            <label class="sk-toggle-row">
              <span>Background Music</span>
              <input type="checkbox" id="musicToggle" ${cfg.musicEnabled !== false ? 'checked' : ''}>
            </label>
            <label class="sk-toggle-row">
              <span>NPC Voices</span>
              <input type="checkbox" id="voiceToggle" ${cfg.voiceEnabled !== false ? 'checked' : ''}>
            </label>
            <label class="sk-toggle-row">
              <span>Show FPS</span>
              <input type="checkbox" id="showFpsToggle" ${cfg.showFps ? 'checked' : ''}>
            </label>
            <label class="sk-toggle-row">
              <span>Steady Camera / Hands</span>
              <input type="checkbox" id="steadyCameraToggle" ${cfg.steadyCamera ? 'checked' : ''}>
            </label>
            <label class="sk-toggle-row">
              <span>Reduce Motion</span>
              <input type="checkbox" id="reduceMotionToggle" ${cfg.reduceMotion ? 'checked' : ''}>
            </label>
            <label class="sk-toggle-row">
              <span>Mute All Audio</span>
              <input type="checkbox" id="muteToggle" ${cfg.muted ? 'checked' : ''}>
            </label>
          </div>

          <div class="sk-action-row sk-settings-actions">
            <button type="button" class="sk-ghost-btn" id="spawnBtn">Return to Spawn</button>
            <button type="button" class="sk-danger-btn" id="resetSaveBtn">Reset Save</button>
          </div>
        </div>
      </div>
    `;
    host.classList.add('open');
    if (refs.setPaused) refs.setPaused(true);
    if (refs.onModalChange) refs.onModalChange(true);

    bindSet(host.querySelector('#setCloseBtn'), 'click', closeSettings);
    bindSet(host.querySelector('#settingsBackdrop'), 'click', (e) => {
      if (e.target.id === 'settingsBackdrop') closeSettings();
    });
    bindSet(window, 'keydown', (e) => {
      if (e.key === 'Escape') closeSettings();
    });

    host.querySelectorAll('[data-mood]').forEach((btn) => {
      bindSet(btn, 'click', () => {
        const m = btn.dataset.mood;
        cfg.mood = m;
        host.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('active', b === btn));
        if (refs.setMood) refs.setMood(m);
        if (refs.applySettings) refs.applySettings(cfg);
        save();
      });
    });

    host.querySelectorAll('[data-quality]').forEach((btn) => {
      bindSet(btn, 'click', () => {
        const q = btn.dataset.quality;
        cfg.quality = q;
        host.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('active', b === btn));
        if (refs.setQuality) refs.setQuality(q);
        if (refs.applySettings) refs.applySettings(cfg);
        save();
      });
    });

    const fovRange = host.querySelector('#fovRange');
    const fovVal = host.querySelector('#fovVal');
    bindSet(fovRange, 'input', () => {
      const v = Number(fovRange.value);
      cfg.fov = v;
      fovVal.textContent = `${v}°`;
      if (refs.setFov) refs.setFov(v);
      else if (refs.applySettings) refs.applySettings(cfg);
    });
    bindSet(fovRange, 'change', () => {
      save();
    });

    const sensRange = host.querySelector('#sensRange');
    const sensVal = host.querySelector('#sensVal');
    bindSet(sensRange, 'input', () => {
      const v = Number(sensRange.value);
      cfg.sensitivity = v;
      sensVal.textContent = `${v.toFixed(1)}×`;
      if (refs.setSensitivity) refs.setSensitivity(v);
    });
    bindSet(sensRange, 'change', () => {
      save();
    });

    const musicVolRange = host.querySelector('#musicVolRange');
    const musicVolVal = host.querySelector('#musicVolVal');
    if (musicVolRange) {
      bindSet(musicVolRange, 'input', () => {
        const v = Number(musicVolRange.value);
        cfg.musicVolume = v;
        if (musicVolVal) musicVolVal.textContent = `${Math.round(v * 100)}%`;
        const mApi = refs.music || window.ShiokazeMusic;
        if (mApi && mApi.setVolume) mApi.setVolume(v);
      });
      bindSet(musicVolRange, 'change', () => { save(); });
    }

    const voiceVolRange = host.querySelector('#voiceVolRange');
    const voiceVolVal = host.querySelector('#voiceVolVal');
    if (voiceVolRange) {
      bindSet(voiceVolRange, 'input', () => {
        const v = Number(voiceVolRange.value);
        cfg.voiceVolume = v;
        if (voiceVolVal) voiceVolVal.textContent = `${Math.round(v * 100)}%`;
        const vApi = refs.voice || window.ShiokazeVoice;
        if (vApi && vApi.setVolume) vApi.setVolume(v);
      });
      bindSet(voiceVolRange, 'change', () => { save(); });
    }

    const musicToggle = host.querySelector('#musicToggle');
    if (musicToggle) {
      bindSet(musicToggle, 'change', () => {
        cfg.musicEnabled = musicToggle.checked;
        const mApi = refs.music || window.ShiokazeMusic;
        if (mApi && mApi.setEnabled) mApi.setEnabled(!cfg.muted && cfg.musicEnabled);
        save();
      });
    }

    const voiceToggle = host.querySelector('#voiceToggle');
    if (voiceToggle) {
      bindSet(voiceToggle, 'change', () => {
        cfg.voiceEnabled = voiceToggle.checked;
        const vApi = refs.voice || window.ShiokazeVoice;
        if (vApi && vApi.setEnabled) vApi.setEnabled(!cfg.muted && cfg.voiceEnabled);
        save();
      });
    }

    const showFpsToggle = host.querySelector('#showFpsToggle');
    if (showFpsToggle) {
      bindSet(showFpsToggle, 'change', () => {
        cfg.showFps = showFpsToggle.checked;
        const fb = document.getElementById('fpsBadge');
        if (fb) fb.hidden = !cfg.showFps;
        if (refs.applySettings) refs.applySettings(cfg);
        save();
      });
    }

    const scToggle = host.querySelector('#steadyCameraToggle');
    if (scToggle) {
      bindSet(scToggle, 'change', () => {
        cfg.steadyCamera = scToggle.checked;
        if (refs.applySettings) refs.applySettings(cfg);
        save();
      });
    }

    const rmToggle = host.querySelector('#reduceMotionToggle');
    bindSet(rmToggle, 'change', () => {
      cfg.reduceMotion = rmToggle.checked;
      document.body.classList.toggle('reduce-motion', cfg.reduceMotion);
      if (refs.applySettings) refs.applySettings(cfg);
      save();
    });

    const muteToggle = host.querySelector('#muteToggle');
    bindSet(muteToggle, 'change', () => {
      cfg.muted = muteToggle.checked;
      const a = audio();
      if (a && a.setMuted) a.setMuted(cfg.muted);
      if (refs.applySettings) refs.applySettings(cfg);
      save();
    });

    bindSet(host.querySelector('#spawnBtn'), 'click', () => {
      if (refs.returnToSpawn) refs.returnToSpawn();
      else if (refs.player && typeof refs.player.resetPosition === 'function') refs.player.resetPosition();
      closeSettings();
      toast('Returned to Central Street.');
    });

    const resetBtn = host.querySelector('#resetSaveBtn');
    bindSet(resetBtn, 'click', () => {
      if (!confirmReset) {
        confirmReset = true;
        resetBtn.textContent = 'Tap again to confirm';
        resetBtn.classList.add('armed');
        return;
      }
      if (refs.resetSave) {
        refs.resetSave();
      } else if (window.ShiokazeStorage) {
        const fresh = window.ShiokazeStorage.reset();
        if (refs.state) Object.assign(refs.state, fresh);
        syncHud();
        if (refs.returnToSpawn) refs.returnToSpawn();
        if (refs.syncProps) refs.syncProps();
      }
      closeSettings();
      toast('Save reset — welcome back to Shiokaze!');
    });
  }

  function update() {
    const pos = getPlayerPos();
    const px = pos.x || 0;
    const py = pos.y || 0;
    const pz = pos.z || 0;

    if (els.zoneDisplay && window.WorldHeight && window.WorldHeight.getZoneName) {
      const z = window.WorldHeight.getZoneName(px, pz);
      if (z !== lastZone) {
        lastZone = z;
        els.zoneDisplay.textContent = z;
      }
    }

    const driving = isDriving();
    if (driving !== lastDriving) {
      lastDriving = driving;
      document.body.classList.toggle('is-driving', driving);
      if (els.hornBtn) {
        els.hornBtn.hidden = !driving;
        els.hornBtn.classList.toggle('visible', driving);
      }
      if (els.speedBadge) {
        els.speedBadge.hidden = !driving;
        els.speedBadge.classList.toggle('visible', driving);
      }
      const sprintBtn = document.getElementById('sprintBtn');
      if (sprintBtn) sprintBtn.textContent = driving ? 'Brake' : 'Sprint';
    }

    if (driving && els.speedBadge) {
      const spd = `${getDrivingSpeedKmh()} km/h`;
      if (spd !== lastSpeedText) {
        lastSpeedText = spd;
        els.speedBadge.textContent = spd;
      }
    }

    if (driving) {
      activeInteract = null;
      if (els.interactBtn && lastInteractLabel !== 'Exit Car') {
        lastInteractLabel = 'Exit Car';
        els.interactBtn.classList.add('ready', 'driving');
        els.interactBtn.disabled = false;
        if (els.interactLabel) els.interactLabel.textContent = 'Exit Car';
      }
      return;
    }

    let nearest = null;
    if (refs.getInteractable) {
      nearest = refs.getInteractable();
    } else if (window.WorldCollision && window.WorldCollision.findNearestInteractable) {
      nearest = window.WorldCollision.findNearestInteractable(px, py, pz, 0.35);
    }

    activeInteract = nearest;
    const rawLabel = nearest ? nearest.label : '';
    const label = typeof rawLabel === 'function' ? rawLabel() : (rawLabel || (nearest ? 'Interact' : ''));
    if (els.interactBtn && label !== lastInteractLabel) {
      lastInteractLabel = label;
      els.interactBtn.classList.remove('driving');
      els.interactBtn.classList.toggle('ready', !!nearest);
      els.interactBtn.disabled = !nearest;
      if (els.interactLabel) els.interactLabel.textContent = label || 'Interact';
    }
  }

  function init(config = {}) {
    refs = config || {};
    els = {
      yenDisplay: document.getElementById('yenDisplay'),
      zoneDisplay: document.getElementById('zoneDisplay'),
      bagBadge: document.getElementById('bagBadge'),
      cupBadge: document.getElementById('cupBadge'),
      speedBadge: document.getElementById('speedBadge'),
      interactBtn: document.getElementById('interactBtn'),
      interactLabel: document.getElementById('interactLabel'),
      viewBtn: document.getElementById('viewBtn') || document.getElementById('camViewBtn'),
      hornBtn: document.getElementById('hornBtn'),
      camBtn: document.getElementById('camBtn'),
      albumBtn: document.getElementById('albumBtn'),
      settingsBtn: document.getElementById('settingsBtn'),
      toast: document.getElementById('toastContainer')
    };

    if (els.interactBtn) els.interactBtn.addEventListener('click', triggerInteract);
    if (els.viewBtn) els.viewBtn.addEventListener('click', toggleCameraView);
    if (els.hornBtn) els.hornBtn.addEventListener('click', triggerHorn);
    if (els.camBtn) els.camBtn.addEventListener('click', () => {
      if (window.ShiokazeCamera && window.ShiokazeCamera.openCamera) window.ShiokazeCamera.openCamera();
    });
    if (els.albumBtn) els.albumBtn.addEventListener('click', () => {
      if (window.ShiokazeCamera && window.ShiokazeCamera.openAlbum) window.ShiokazeCamera.openAlbum();
    });
    if (els.settingsBtn) els.settingsBtn.addEventListener('click', openSettings);

    syncHud();
    update();
  }

  return {
    init,
    syncHud,
    spendYen,
    buySnack,
    onPetCat,
    toast,
    showToast: (title, msg) => toast(msg ? `${title}: ${msg}` : title),
    notify: (msg) => toast(msg),
    triggerInteract,
    toggleDrive,
    openSettings,
    closeSettings,
    update
  };
})();
