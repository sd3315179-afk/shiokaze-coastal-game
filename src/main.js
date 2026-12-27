/* SHIOKAZE (潮風) — Main Bootstrap & Multi-System Game Loop */
(() => {
  const state = window.ShiokazeStorage.load();
  const save = () => window.ShiokazeStorage.save(state);

  const renderer = new THREE.WebGLRenderer({
    antialias: state.settings.quality === 'high',
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(window.innerWidth, window.innerHeight);
  document.getElementById('canvasHost').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    state.settings.fov || 62,
    window.innerWidth / window.innerHeight,
    0.1,
    900
  );
  scene.add(camera);

  // Build world & all specialized agent modules cleanly
  window.WorldCollision.clear();
  const world = window.WorldBuilder.build(scene);
  const atmosphere = window.ShiokazeAtmosphere ? window.ShiokazeAtmosphere.build(scene) : null;
  const realism = window.ShiokazeRealism ? window.ShiokazeRealism.build(scene) : null;
  const town = window.TownBuilder.build(scene);
  const railway = window.RailwayBuilder.build(scene);
  const islandRail = window.IslandRail ? window.IslandRail.build(scene) : null;
  const interiors = window.InteriorsBuilder.build(scene);
  const village = window.VillageBuilder ? window.VillageBuilder.build(scene) : null;
  const vehicles = window.VehicleBuilder.build(scene);
  const npcs = window.TownNPCs.build(scene);
  const player = window.PlayerController.create(camera, renderer.domElement, state, vehicles);

  const music = window.ShiokazeMusic || null;
  const voice = window.ShiokazeVoice || null;
  const fpsBadge = document.getElementById('fpsBadge');

  const postFX = window.ShiokazePostFX.create(renderer);
  let usePostFX = true;
  let currentQuality = state.settings.quality || 'high';
  let drsScale = 1.0; // Dynamic Resolution Scaling multiplier [0.65 .. 1.0]
  let fpsFrames = 0;
  let fpsElapsed = 0;
  let rollingFps = 60;

  function tierMaxPR(q) {
    if (q === 'low' || q === 'eco') return 0.78;
    if (q === 'medium') return 1.25;
    return 1.75;
  }

  function applyRenderScale() {
    const baseMax = tierMaxPR(currentQuality);
    const pr = Math.max(0.65, Math.min(window.devicePixelRatio || 1, baseMax) * drsScale);
    renderer.setPixelRatio(pr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (postFX && postFX.resize) postFX.resize(window.innerWidth, window.innerHeight, pr);
  }

  function syncAudioServices() {
    const s = state.settings || {};
    const muted = !!s.muted;
    window.ShiokazeAudio.setMuted(muted);
    if (music) {
      music.setEnabled(!muted && s.musicEnabled !== false);
      music.setVolume(typeof s.musicVolume === 'number' ? s.musicVolume : 0.45);
    }
    if (voice) {
      voice.setEnabled(!muted && s.voiceEnabled !== false);
      voice.setVolume(typeof s.voiceVolume === 'number' ? s.voiceVolume : 0.75);
    }
  }

  // Bind mood across world lighting + PostFX grading
  const origSetMood = world.setMood;
  world.setMood = (m) => {
    try { origSetMood(m); } catch (_) {}
    if (postFX && postFX.setMood) postFX.setMood(m);
  };
  world.setMood(state.settings.mood || 'afternoon');
  syncAudioServices();
  if (fpsBadge) fpsBadge.hidden = !state.settings.showFps;

  function applyQuality(q) {
    currentQuality = (q === 'eco' ? 'low' : (['low', 'medium', 'high'].includes(q) ? q : 'high'));
    state.settings.quality = currentQuality;
    drsScale = 1.0;
    const isLow = currentQuality === 'low';
    const isHigh = currentQuality === 'high';
    renderer.shadowMap.enabled = !isLow;
    renderer.shadowMap.type = isHigh ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
    camera.far = isLow ? 420 : (isHigh ? 900 : 600);
    camera.updateProjectionMatrix();
    usePostFX = isHigh;
    if (world.anim && world.anim.sunLight) {
      const sl = world.anim.sunLight;
      sl.castShadow = !isLow;
      const targetSz = isHigh ? 2048 : 1024;
      if (sl.shadow && sl.shadow.mapSize.width !== targetSz) {
        sl.shadow.mapSize.set(targetSz, targetSz);
        if (sl.shadow.map) { sl.shadow.map.dispose(); sl.shadow.map = null; }
      }
    }
    applyRenderScale();
  }
  applyQuality(state.settings.quality || 'high');

  function setFov(v) {
    const fov = Math.max(48, Math.min(84, Number(v) || 62));
    state.settings.fov = fov;
    if (!(window.ShiokazeCamera && window.ShiokazeCamera.isActive && window.ShiokazeCamera.isActive())) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function applySettings(cfg) {
    if (!cfg) return;
    setFov(cfg.fov);
    if (cfg.mood) world.setMood(cfg.mood);
    if (cfg.quality) applyQuality(cfg.quality);
    syncAudioServices();
    if (fpsBadge) fpsBadge.hidden = !cfg.showFps;
    document.body.classList.toggle('reduce-motion', !!cfg.reduceMotion);
    if (player.syncProps) player.syncProps();
  }

  // Initialize GTA-style minimap, UI, mini-games & camera mode
  const minimapCanvas = document.getElementById('minimapCanvas');
  if (minimapCanvas && window.ShiokazeMinimap) {
    window.ShiokazeMinimap.init(minimapCanvas);
  }

  let modalPaused = false;
  function setPaused(val) {
    modalPaused = !!val;
    if (player.setLocked) player.setLocked(modalPaused);
  }

  function returnToSpawn() {
    if (player.isDriving && player.isDriving()) player.setDriving(false);
    player.setPose(0.0, 8.2, 0, -0.10);
    window.ShiokazeUI.update();
  }

  function resetSave() {
    const fresh = window.ShiokazeStorage.reset();
    Object.keys(state).forEach((k) => delete state[k]);
    Object.assign(state, fresh);
    applySettings(state.settings);
    if (player.setCameraView) player.setCameraView(state.settings.cameraView || 'third');
    if (player.syncProps) player.syncProps();
    window.ShiokazeUI.syncHud();
    returnToSpawn();
  }

  const refs = {
    state, save, scene, camera, renderer, postFX,
    world, atmosphere, realism, town, railway, islandRail, interiors, village, vehicles, npcs, player,
    audio: window.ShiokazeAudio,
    music,
    voice,
    ui: window.ShiokazeUI,
    minigames: window.ShiokazeMinigames,
    cameraMode: window.ShiokazeCamera,
    applyQuality,
    applySettings,
    setFov,
    setSensitivity: (v) => { state.settings.sensitivity = Math.max(0.4, Math.min(2.0, Number(v) || 1.0)); },
    setMood: (m) => { state.settings.mood = m; world.setMood(m); },
    setQuality: applyQuality,
    setPaused,
    onModalChange: setPaused,
    onCameraChange: (isOpen) => {
      // Keep player hands/props cleanly restored; avoid trapping movement lock
      if (!isOpen && player.setHeldVisible) player.setHeldVisible(true);
      if (player.syncProps) player.syncProps();
      if (!isOpen) setFov(state.settings.fov || 62);
    },
    onViewToggle: (view) => { if (player.setCameraView) player.setCameraView(view); },
    setCameraView: (view) => { if (player.setCameraView) player.setCameraView(view); },
    getPlayerPos: () => player.pos,
    getDrivingSpeed: () => (vehicles && vehicles.getCarState ? vehicles.getCarState().speed : 0),
    isDriving: () => (player && player.isDriving ? player.isDriving() : false),
    toggleDrive: () => {
      if (!player || !player.setDriving || !player.isDriving) return false;
      const next = !player.isDriving();
      player.setDriving(next);
      return next;
    },
    getInteractable: () => window.WorldCollision.findNearestInteractable(player.pos.x, player.pos.y, player.pos.z, 0.35),
    syncProps: () => { if (player.syncProps) player.syncProps(); },
    syncHud: () => window.ShiokazeUI.syncHud(),
    toast: (m) => window.ShiokazeUI.toast(m),
    spendYen: (amt) => window.ShiokazeUI.spendYen(amt),
    returnToSpawn,
    resetSave,
    isPostFX: () => usePostFX,
    getDynamicScale: () => drsScale,
    getFps: () => rollingFps
  };

  if (player.setCameraView) player.setCameraView(state.settings.cameraView || 'third');

  window.ShiokazeUI.init(refs);
  window.ShiokazeMinigames.init(refs);
  window.ShiokazeCamera.init(refs);

  // Unlock Web Audio, Music & Voice smoothly on first user interaction
  const unlockAudio = () => {
    window.ShiokazeAudio.init();
    if (music) {
      music.init(window.ShiokazeAudio.getContext ? window.ShiokazeAudio.getContext() : null);
      music.setEnabled(!state.settings.muted && state.settings.musicEnabled !== false);
      music.setVolume(typeof state.settings.musicVolume === 'number' ? state.settings.musicVolume : 0.45);
      music.start();
    }
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyRenderScale();
  });

  // Diagnostic & automated playtesting hook
  window.__SHIOKAZE__ = {
    state, player, world, atmosphere, town, railway, islandRail, interiors, village, vehicles, npcs, scene, camera, renderer,
    music, voice,
    ui: window.ShiokazeUI,
    minigames: window.ShiokazeMinigames,
    cameraMode: window.ShiokazeCamera,
    applyQuality,
    setMood: world.setMood,
    teleport(x, z, yaw = 0, pitch = 0) {
      if (player.isDriving && player.isDriving()) player.setDriving(false);
      player.setPose(x, z, yaw, pitch);
      window.ShiokazeUI.update();
    },
    toggleDrive() {
      window.ShiokazeUI.toggleDrive();
    },
    runAutotest() {
      if (window.ShiokazeAutopilot && window.ShiokazeAutopilot.run) {
        return window.ShiokazeAutopilot.run(refs);
      }
      return null;
    },
    getMetrics() {
      const catPos = (npcs.cat && npcs.cat.position) || npcs.cat || { x: 0, y: 0, z: 0 };
      const catGround = window.WorldHeight.getGroundHeight(catPos.x, catPos.z);
      const floatingNPCs = npcs.walkers.filter((w) => {
        const p = (w.group && w.group.position) || (w.mesh && w.mesh.position) || w;
        const gy = window.WorldHeight.getGroundHeight(p.x, p.z);
        return Math.abs(p.y - gy) > 0.16;
      }).length;
      return {
        playerPos: [player.pos.x, player.pos.y, player.pos.z],
        viewMode: player.getViewMode ? player.getViewMode() : 'third',
        driving: player.isDriving ? player.isDriving() : false,
        zone: window.WorldHeight.getZoneName(player.pos.x, player.pos.z),
        yen: state.yen,
        quality: currentQuality,
        drsScale: Number(drsScale.toFixed(2)),
        fps: rollingFps,
        walkerCount: npcs.walkers.length,
        floatingNPCs,
        catGroundDelta: Math.abs(catPos.y - catGround),
        interactables: window.WorldCollision.interactables.length,
        colliders: window.WorldCollision.boxes.length + window.WorldCollision.circles.length,
        trainVisible: railway.train ? railway.train.visible : false,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles
      };
    }
  };

  // Fade out loading screen smoothly once first frames render
  let prev = performance.now();
  let elapsed = 0;
  let frameCount = 0;
  const loader = document.getElementById('loadingOverlay');

  const sunOffset = new THREE.Vector3(32, 38, 30);
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    elapsed += dt;
    frameCount++;

    player.update(dt);
    if (world.skyDome) {
      world.skyDome.position.copy(camera.position);
    }
    if (world.anim && world.anim.sunLight && world.anim.sunLight.castShadow && (frameCount & 3) === 0) {
      const sl = world.anim.sunLight;
      const sx = Math.round(player.pos.x * 2) / 2;
      const sz = Math.round(player.pos.z * 2) / 2;
      sl.target.position.set(sx, player.pos.y, sz);
      sl.position.set(sx + sunOffset.x, player.pos.y + sunOffset.y, sz + sunOffset.z);
    }
    world.update(elapsed, dt, state.settings.reduceMotion);
    if (atmosphere && atmosphere.update) {
      atmosphere.update(elapsed, dt, player.pos, state.settings.mood || 'afternoon', state.settings.reduceMotion);
    }
    if (realism && realism.update) {
      realism.update(elapsed, dt, state.settings.mood || 'afternoon', state.settings.reduceMotion);
    }
    town.update(elapsed, state.settings.reduceMotion);
    interiors.update(dt, player.pos);
    if (village && village.update) village.update(elapsed, dt, player.pos);
    const extRail = islandRail ? islandRail.update(elapsed, dt, player, camera) : null;
    const railState = railway.update(elapsed, dt, player.pos, extRail);
    npcs.update(elapsed, dt, player.pos);

    if (music && (frameCount & 15) === 0) {
      const zName = window.WorldHeight.getZoneName(player.pos.x, player.pos.z);
      const isRiding = !!(extRail && extRail.riding);
      const isInsideCafe = zName === 'Kissaten Nagisa';
      music.setContext(zName, state.settings.mood || 'afternoon', isRiding, isInsideCafe);
    }

    const driving = player.isDriving && player.isDriving();
    const carSpeed = (driving && vehicles.getCarState) ? vehicles.getCarState().speed : null;
    if ((frameCount & 1) === 0) {
      window.ShiokazeAudio.updateAmbience(
        player.pos.z,
        railState ? railState.trainDist : 999,
        railState ? railState.crossingWarning : false,
        elapsed,
        carSpeed
      );
    }

    if (window.ShiokazeMinimap && minimapCanvas && (frameCount % 3 === 0 || frameCount < 4)) {
      window.ShiokazeMinimap.update(
        player.pos,
        player.getYaw ? player.getYaw() : 0,
        islandRail ? islandRail.train : railway.train,
        vehicles.car,
        npcs.cat,
        npcs.walkers
      );
    }
    if ((frameCount & 7) === 0 || frameCount < 4) {
      window.ShiokazeUI.update();
    }
    postFX.render(scene, camera, elapsed, usePostFX);

    if (frameCount === 2 && loader) {
      loader.classList.add('is-hidden', 'fade-out');
      setTimeout(() => { loader.style.display = 'none'; }, 500);
      if (new URLSearchParams(window.location.search).get('autotest') === '1') {
        setTimeout(() => {
          if (window.ShiokazeAutopilot && window.ShiokazeAutopilot.run) {
            window.ShiokazeAutopilot.run(refs);
          }
        }, 650);
      } else {
        window.ShiokazeUI.toast('Welcome to Shiokaze! Head north by train to Kaze no Sato Village.');
      }
    }

    // Dynamic Resolution Scaling (DRS) — keeps mobile GPU frame rates smooth
    fpsFrames++;
    fpsElapsed += dt;
    if (fpsElapsed >= 1.2) {
      rollingFps = Math.round(fpsFrames / fpsElapsed);
      fpsFrames = 0;
      fpsElapsed = 0;
      if (fpsBadge && state.settings.showFps) {
        fpsBadge.hidden = false;
        fpsBadge.textContent = `${rollingFps} FPS · ${Math.round(drsScale * 100)}%`;
      }
      if (rollingFps < 34 && drsScale > 0.65) {
        drsScale = Math.max(0.65, drsScale - 0.1);
        applyRenderScale();
      } else if (rollingFps > 54 && drsScale < 1.0) {
        drsScale = Math.min(1.0, drsScale + 0.05);
        applyRenderScale();
      }
    }
  }

  requestAnimationFrame(animate);
})();
