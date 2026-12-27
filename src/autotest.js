/* Phase 5 Automated Playtest & Self-Verification Suite (?autotest=1)
 * Simulates a player touring Shiokaze, opening all 3 enterable shops, brewing coffee,
 * flipping & buying a 3D postcard, ordering at Minato Chaya, checking collisions,
 * testing camera mode/album/hands restoration, settings, and ground snapping. */
window.ShiokazeAutopilot = (() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function makeReportPanel() {
    let el = document.getElementById('autotestReport');
    if (el) el.remove();
    el = document.createElement('div');
    el.id = 'autotestReport';
    el.innerHTML = '<h3>Phase 5 Autopilot Playtest</h3><div class="at-summary">Running automated checks…</div><div id="atRows"></div>';
    document.body.appendChild(el);
    return el;
  }

  async function run(refs) {
    const panel = makeReportPanel();
    const rowsHost = panel.querySelector('#atRows');
    const summaryEl = panel.querySelector('.at-summary');
    const results = [];
    const runtimeErrors = [];

    const onErr = (e) => runtimeErrors.push(e.message || String(e));
    window.addEventListener('error', onErr);

    function record(name, pass, detail = '') {
      results.push({ name, pass: !!pass, detail: String(detail || '') });
      const row = document.createElement('div');
      row.className = 'at-row';
      row.innerHTML = `<span>${name}${detail ? ` <em style="opacity:.7">(${detail})</em>` : ''}</span><span class="${pass ? 'at-pass' : 'at-fail'}">${pass ? 'PASS' : 'FAIL'}</span>`;
      rowsHost.appendChild(row);
    }

    const { state, player, interiors, railway, npcs, vehicles, ui, minigames, cameraMode, renderer, scene, camera } = refs;
    const WC = window.WorldCollision;
    const WH = window.WorldHeight;

    try {
      // 1. Ground snapping: player, 12 walkers, cat Mikan
      await wait(120);
      const floatingWalkers = npcs.walkers.filter((w) => {
        const p = (w.group && w.group.position) || (w.mesh && w.mesh.position) || w;
        const gy = WH.getGroundHeight(p.x, p.z);
        return Math.abs(p.y - gy) > 0.16;
      }).length;
      const catPos = (npcs.cat && npcs.cat.position) || npcs.cat || { x: 0, y: 0, z: 0 };
      const catGy = WH.getGroundHeight(catPos.x, catPos.z);
      const catDelta = Math.abs(catPos.y - catGy);
      record('NPC ground snapping', npcs.walkers.length === 12 && floatingWalkers === 0, `${npcs.walkers.length} walkers, ${floatingWalkers} floating`);
      record('Cat (Mikan) grounded', catDelta <= 0.12, `Δy=${catDelta.toFixed(3)}m`);

    // 2. Collision checks: solid walls, seawall clamp, lighthouse
    const seawallRes = WC.resolve(10, 35, 0.42, true);
    record('Seawall collision clamp', seawallRes.z <= 25.41, `z=${seawallRes.z.toFixed(2)}`);
    const lhRes = WC.resolve(35.2, 33.4, 0.42, true);
    const lhDist = Math.hypot(lhRes.x - 35.2, lhRes.z - 33.4);
    record('Lighthouse solid collider', lhDist >= 2.7, `d=${lhDist.toFixed(2)}m`);

      // 3. Function label + real Enter -> Drive -> Speedometer -> Exit (no stack overflow!)
      const carInteract = WC.interactables.find((i) => i.id === 'drive_car');
      const resolvedCarLabel = typeof carInteract?.label === 'function' ? carInteract.label() : carInteract?.label;
      record('Vehicle prompt label is text', typeof resolvedCarLabel === 'string' && !resolvedCarLabel.includes('=>'), resolvedCarLabel);

      const cs0 = vehicles.getCarState();
      player.setPose(cs0.x - 1.5, cs0.z, 0, -0.05);
      ui.update();
      ui.triggerInteract(); // Enter car via exact user flow!
      const enteredCar = player.isDriving();
      vehicles.update(0.25, { throttle: 1, steer: 0, brake: false }, true);
      const movingState = vehicles.getCarState();
      ui.update();
      const speedBadgeText = (document.getElementById('speedBadge') || {}).textContent || '0 km/h';
      ui.triggerInteract(); // Exit car via exact user flow!
      const exitedCar = !player.isDriving();
      record('Car enter/drive/exit & speedo', enteredCar && exitedCar && movingState.speed > 0.5 && speedBadgeText !== '0 km/h', speedBadgeText);

    // 4. All 3 enterable spaces & sliding doors
    const cafeClosed = WC.resolve(-4.4, -4.3, 0.42, true);
    interiors.toggleCafeDoor();
    const d1 = interiors.getDoorStates();
    const cafeOpen = WC.resolve(-4.4, -4.3, 0.42, true);
    interiors.toggleShopDoor();
    const d2 = interiors.getDoorStates();
    interiors.toggleChayaDoor();
    const d3 = interiors.getDoorStates();
    record('3 enterable doors toggle', d1.cafeOpen && d2.shopOpen && d3.chayaOpen, 'Cafe+Shop+Chaya');
    record('Cafe door blocks when closed', Math.abs(cafeClosed.x - (-4.4)) > 0.35 && Math.abs(cafeOpen.x - (-4.4)) < 0.05, 'blocker active/clear');

    // 5. Enter Cafe -> Brew Pour-Over Coffee (filter -> grounds -> pour)
    const yenBeforeTest = state.yen;
    const coffeesBefore = state.coffeesBrewed || 0;
    if (state.yen < 900) state.yen = 1500;
    const startYen = state.yen;
    player.setPose(-7.3, -4.3, Math.PI / 2, -0.05);
    ui.update();
    minigames.openCafeMenu();
    await wait(60);
    const menuCoffeeBtn = document.getElementById('menuCoffeeBtn');
    if (menuCoffeeBtn) menuCoffeeBtn.click();
    await wait(60);
    const brewBtn = document.getElementById('brewActionBtn');
    if (brewBtn) {
      brewBtn.click(); // place filter
      await wait(40);
      brewBtn.click(); // add grounds
      await wait(40);
      // simulate touch swirl pour directly across stage until finished
      const stage = document.getElementById('brewStage');
      if (stage) {
        stage.dispatchEvent(new PointerEvent('pointerdown', { clientX: 120, clientY: 80, bubbles: true }));
        for (let i = 0; i < 190; i++) {
          stage.dispatchEvent(new PointerEvent('pointermove', { clientX: 100 + (i % 60), clientY: 80, bubbles: true }));
        }
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      }
    }
    await wait(80);
    const coffeeOk = state.coffeesBrewed >= coffeesBefore + 1 && state.heldDrink === 'coffee' && state.yen === startYen - 450;
    record('Cafe pour-over brew', coffeeOk, `yen=${state.yen}, drink=${state.heldDrink}`);
    minigames.closeModal();

    // 6. Enter Bunbougu Umibe -> 3D Postcard flip & buy + carry bag
    player.setPose(7.4, -4.3, -Math.PI / 2, -0.05);
    ui.update();
    const alreadyOwnedCard = state.ownedPostcards.includes('crossing');
    const yenBeforeShop = state.yen;
    minigames.openPostcardInspector('crossing');
    await wait(50);
    const flipBtn = document.getElementById('pcFlipBtn');
    if (flipBtn) flipBtn.click();
    await wait(30);
    const pcBuyBtn = document.getElementById('pcBuyBtn');
    if (pcBuyBtn && !pcBuyBtn.disabled) pcBuyBtn.click();
    await wait(60);
    const shopYenOk = alreadyOwnedCard ? state.yen === yenBeforeShop : state.yen === yenBeforeShop - 220;
    const shopOk = state.ownedPostcards.includes('crossing') && state.carryingBag && shopYenOk;
    record('Postcard 3D flip & buy', shopOk, `bag=${state.carryingBag}`);
    state.yen = yenBeforeTest;
    if (window.ShiokazeUI && window.ShiokazeUI.syncHud) window.ShiokazeUI.syncHud();
    minigames.closeModal();

    // 7. Enter 3rd Space: Minato Chaya (Harbour Matcha & Bakery) + stamp
    player.setPose(-23.6, 22.0, Math.PI / 2, -0.05);
    ui.update();
    const zoneChaya = WH.getZoneName(player.pos.x, player.pos.z);
    minigames.openHarbourMenu();
    await wait(50);
    const stampBtn = document.getElementById('hbStampBtn');
    if (stampBtn && !stampBtn.disabled) stampBtn.click();
    await wait(50);
    const chayaOk = zoneChaya === 'Minato Chaya' && state.harbourStamp === true;
    record('Minato Chaya (3rd space)', chayaOk, `zone=${zoneChaya}, stamp=${state.harbourStamp}`);
    minigames.closeModal();

    // 8. Railway crossing & Hilltop Viewpoint Town Map
    player.setPose(0, 14.5, Math.PI / 2, -0.04);
    const zoneRail = WH.getZoneName(0, 14.5);
    player.setPose(-3.6, -44.6, Math.PI, -0.08);
    const vpMap = WC.interactables.find((i) => i.id === 'viewpoint-map');
    const zoneVp = WH.getZoneName(-3.6, -44.6);
    record('Crossing & Hilltop Map', zoneRail === 'Railway Crossing' && zoneVp === 'Hilltop Viewpoint' && !!vpMap, `${zoneVp}`);

    // 9. View switch (3P -> 1P) & Camera Mode + Photo Capture + Hands/UI intact
    player.setCameraView('first');
    const viewSwitched = player.getViewMode() === 'first';
    const photosBefore = state.photos.length;
    cameraMode.openCamera();
    cameraMode.setZoom(1.8);
    const zoomFov = camera.fov;
    cameraMode.takePhoto();
    await wait(80);
    const snapSaved = state.photos.length >= photosBefore + 1 || state.photos.length === 24;
    cameraMode.closeCamera();
    const hudRestored = !document.body.classList.contains('camera-open');
    const handsRestored = player.isHeldVisible ? player.isHeldVisible() : true;
    record('1P View + Camera + Photo', viewSwitched && zoomFov < 50 && snapSaved && hudRestored && handsRestored, `fov=${Math.round(zoomFov)}, photos=${state.photos.length}`);

    // 10. Settings: Low / Medium / High + Steady Camera toggle
    refs.applyQuality('low');
    const lowOk = !renderer.shadowMap.enabled && !refs.isPostFX();
    refs.applyQuality('medium');
    const medOk = renderer.shadowMap.enabled && !refs.isPostFX();
    refs.applyQuality('high');
    const highOk = renderer.shadowMap.enabled && refs.isPostFX();
    record('Quality Low/Med/High + DRS', lowOk && medOk && highOk, `DRS=${Math.round((refs.getDynamicScale?.() || 1) * 100)}%`);

    // 11. Settings modal opens with Steady Camera, Music, Voice & Show FPS controls
    ui.openSettings();
    await wait(40);
    const scEl = document.getElementById('steadyCameraToggle');
    const musicEl = document.getElementById('musicToggle');
    const voiceEl = document.getElementById('voiceToggle');
    const fpsEl = document.getElementById('showFpsToggle');
    const qualBtns = document.querySelectorAll('#qualitySeg [data-quality]').length;
    ui.closeSettings();
    record('Settings UI complete', !!scEl && !!musicEl && !!voiceEl && !!fpsEl && qualBtns === 3, `${qualBtns} tiers + Audio/FPS`);

      // 11b. Expanded Map: 24 Blender 5.3.0 Assets & Distant Far-Side Kaze no Sato Village
      const blCount = window.BlenderAssets ? window.BlenderAssets.names().length : 0;
      const villageZone = WH.getZoneName(0, -148);
      const bridgeY = WH.getGroundHeight(-20, -142);
      const farNorth = WC.resolve(0, -172, 0.42, true);
      record('Blender 5.3.0 hero assets', blCount >= 24, `${blCount} models loaded`);
      record('Far-side village behind hill', villageZone === 'Kaze no Sato Plaza' && bridgeY > 0.6 && farNorth.z < -160, `z=${farNorth.z.toFixed(0)}`);

      // 11c. Articulated 2-Coach Island Loop Railway + 2 Stations + Sliding Doors
      const ir = refs.islandRail;
      const irState = ir ? ir.getState() : null;
      const st2Zone = WH.getZoneName(0, -126.5);
      record('Articulated loop train + stn2', !!ir && irState.doorProg >= 0 && st2Zone === 'Kaze no Sato Station', st2Zone);

      // 11d. v5 Realism, Offline Music & NPC Voice Systems + v6 GTA 6 Coastal Realism
      const musicOk = !!window.ShiokazeMusic && typeof window.ShiokazeMusic.setContext === 'function' && typeof window.ShiokazeMusic.setVolume === 'function';
      const voiceOk = !!window.ShiokazeVoice && typeof window.ShiokazeVoice.speak === 'function' && typeof window.ShiokazeVoice.setVolume === 'function';
      const atmoOk = !!refs.atmosphere && !!refs.atmosphere.fireflies && !!refs.atmosphere.root;
      const realOk = !!refs.realism && refs.realism.palmCount >= 16 && refs.realism.puddleCount >= 6 && refs.realism.lampCount >= 8;
      record('v5/v6 Audio, Fireflies & Palms', musicOk && voiceOk && atmoOk && realOk, `palms=${realOk ? refs.realism.palmCount : 0}, puddles=${realOk ? refs.realism.puddleCount : 0}`);

      // 12. Return player cleanly to Shiokaze Station looking right at the rounded Blender 2-coach train!
      player.setCameraView('third');
      player.setPose(-15.5, 11.2, Math.PI * 0.72, -0.04);
      ui.update();
      await wait(160);
      const dc = renderer.info.render.calls;
      const tris = renderer.info.render.triangles;
      record('Mobile render budget', dc > 0 && dc < 450 && tris < 350000, `${dc} calls, ${Math.round(tris / 1000)}k tris`);
      record('Zero runtime errors', runtimeErrors.length === 0, runtimeErrors.length ? runtimeErrors[0] : '0 errors');
    } catch (err) {
      runtimeErrors.push(err && err.message ? err.message : String(err));
      record('Autotest runtime guard', false, runtimeErrors[runtimeErrors.length - 1]);
    } finally {
      window.removeEventListener('error', onErr);
    }

    const passed = results.filter((r) => r.pass).length;
    const allPass = passed === results.length;
    summaryEl.textContent = `${passed}/${results.length} CHECKS PASSED${allPass ? ' — ALL GREEN!' : ' — REVIEW FAILURES'}`;
    summaryEl.classList.toggle('fail', !allPass);

    const btn = document.createElement('button');
    btn.textContent = 'Close Report';
    btn.addEventListener('click', () => panel.remove());
    panel.appendChild(btn);

    return { passed, total: results.length, results, runtimeErrors };
  }

  return { run };
})();
