/* Kaze no Sato (風の里) — Expanded East Coastal Causeway & Traditional Japanese Village
 * Built with 100% offline Blender 5.3.0 hero assets (src/blenderAssets.js) + strict mobile LOD. */
window.VillageBuilder = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const BA = window.BlenderAssets;
  const Audio = window.ShiokazeAudio;

  function makeNPC(name, shirtCol, pantsCol, hairCol, route, quote, scale = 1.0) {
    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c7a6, roughness: 0.62 });
    const topMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.78 });
    const botMat = new THREE.MeshStandardMaterial({ color: pantsCol, roughness: 0.84 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairCol, roughness: 0.72 });
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.74, 8), botMat);
    legL.position.set(-0.09, 0.37, 0);
    const legR = legL.clone();
    legR.position.x = 0.09;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 10), topMat);
    torso.position.y = 1.02; torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), skinMat);
    head.position.y = 1.48; head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.set(0, 1.51, 0.02);
    g.add(legL, legR, torso, head, hair);
    g.scale.setScalar(scale);
    return {
      name, quote, route, group: g, legL, legR,
      x: route[0][0], z: route[0][1], y: WH.getGroundHeight(route[0][0], route[0][1]),
      wp: 1 % route.length, facing: 0, phase: Math.random() * 6,
      lastGreet: -10, speed: 1.1 + Math.random() * 0.35
    };
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'KazeNoSatoVillage';
    scene.add(root);

    const groundMat = new THREE.MeshStandardMaterial({ color: '#5f7e52', roughness: 0.94, metalness: 0.02 });
    const vGround = new THREE.Mesh(new THREE.PlaneGeometry(94, 80, 24, 18), groundMat);
    vGround.rotation.x = -Math.PI / 2;
    vGround.position.set(89, -0.04, -13.5);
    const vgPos = vGround.geometry.attributes.position;
    for (let i = 0; i < vgPos.count; i++) {
      const wx = vgPos.getX(i) + 89, wz = vgPos.getZ(i) - 13.5;
      let wy = WH.getGroundHeight(wx, wz);
      if (wz >= -28.0 && wz <= 25.8) wy -= 0.04;
      vgPos.setY(i, wy);
    }
    vGround.geometry.computeVertexNormals();
    vGround.receiveShadow = true;
    root.add(vGround);

    const hillMat = new THREE.MeshStandardMaterial({ color: '#4d6f49', roughness: 0.96 });
    [[64, -39, 18, 9, 14], [92, -42, 24, 11, 15], [122, -36, 20, 10, 16]].forEach(([hx, hz, sx, sy, sz]) => {
      const h = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), hillMat);
      h.scale.set(sx, sy, sz); h.position.set(hx, sy * 0.12 - 1.0, hz); root.add(h);
    });

    const eastOcean = new THREE.Mesh(new THREE.PlaneGeometry(240, 140), new THREE.MeshStandardMaterial({ color: '#277ba0', roughness: 0.25, metalness: 0.15 }));
    eastOcean.rotation.x = -Math.PI / 2; eastOcean.position.set(140, -1.62, 96); root.add(eastOcean);

    const ew = new THREE.Mesh(new THREE.BoxGeometry(88, 2.7, 1.1), new THREE.MeshStandardMaterial({ color: '#8f8c83', roughness: 0.9 }));
    ew.position.set(86.5, -1.25, 25.95); ew.receiveShadow = true; root.add(ew);
    const railMat = new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.4 });
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(86, 0.09, 0.12), railMat); railTop.position.set(86, 1.06, 25.65);
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(86, 0.07, 0.09), railMat); railMid.position.set(86, 0.56, 25.65);
    root.add(railTop, railMid);
    const postGeo = new THREE.BoxGeometry(0.11, 1.08, 0.11);
    for (let px = 44; px <= 128; px += 4) { const p = new THREE.Mesh(postGeo, railMat); p.position.set(px, 0.54, 25.65); root.add(p); }

    const roadMat = new THREE.MeshStandardMaterial({ color: '#6b7278', roughness: 0.88 });
    const causeway = new THREE.Mesh(new THREE.PlaneGeometry(54, 6.2), roadMat);
    causeway.rotation.x = -Math.PI / 2; causeway.position.set(66, 0.018, 21.6); causeway.receiveShadow = true; root.add(causeway);
    const mainLane = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 38), roadMat);
    mainLane.rotation.x = -Math.PI / 2; mainLane.position.set(84, 0.02, 4.5); mainLane.receiveShadow = true; root.add(mainLane);
    const lineMat = new THREE.MeshBasicMaterial({ color: '#eee8d6' });
    for (let lx = 43; lx <= 86; lx += 5.2) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), lineMat);
      dash.rotation.x = -Math.PI / 2; dash.position.set(lx, 0.028, 21.6); root.add(dash);
    }

    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 16.5), new THREE.MeshStandardMaterial({ color: '#c8c2b4', roughness: 0.86 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(84, 0.024, 4.0); plaza.receiveShadow = true; root.add(plaza);

    const stream = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 35), new THREE.MeshStandardMaterial({ color: '#3b9eb8', roughness: 0.18, metalness: 0.25 }));
    stream.rotation.x = -Math.PI / 2; stream.position.set(66, -0.06, 7.5); root.add(stream);

    ['#84a84c', '#a3b349', '#729848'].forEach((col, r) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.22, 3.0), new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 }));
      pad.position.set(113, 0.11 + r * 0.12, -11 - r * 3.5); pad.receiveShadow = true; root.add(pad);
    });
    const westPlot = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 17), new THREE.MeshStandardMaterial({ color: '#9ab04c', roughness: 0.92 }));
    westPlot.position.set(55.5, 0.08, -4.5); westPlot.receiveShadow = true; root.add(westPlot);
    WC.addBoxCenter(55.5, -4.5, 8.6, 17.2, { id: 'village_west_rice', tag: 'prop' });
    WC.addBoxCenter(113, -14.5, 17.6, 10.2, { id: 'village_east_rice', tag: 'prop' });

    function placeBL(name, x, y, z, yaw = 0, scale = 1.0) {
      if (!BA) return null;
      const obj = BA.create(name, { scale, castShadow: true });
      if (!obj) return null;
      obj.position.set(x, y, z); obj.rotation.y = yaw; root.add(obj); return obj;
    }

    placeBL('torii_gate', 49.5, 0, 21.6, Math.PI / 2, 1.08);
    WC.addCircle(49.5, 19.0, 0.42, { tag: 'v_torii' });
    WC.addCircle(49.5, 24.2, 0.42, { tag: 'v_torii' });

    const houses = [
      { model: 'village_house_a', x: 73.5, z: 13.5, yaw: 0, w: 6.2, d: 5.0 },
      { model: 'village_house_b', x: 73.5, z: -13.5, yaw: Math.PI, w: 5.9, d: 4.8 },
      { model: 'village_house_a', x: 96.5, z: 13.5, yaw: 0, w: 6.2, d: 5.0 },
      { model: 'village_house_b', x: 96.5, z: -13.5, yaw: Math.PI, w: 5.9, d: 4.8 },
      { model: 'village_house_a', x: 112.0, z: 13.5, yaw: -Math.PI / 2, w: 5.0, d: 6.2 },
      { model: 'village_house_a', x: 112.0, z: -1.5, yaw: -Math.PI / 2, w: 5.0, d: 6.2 },
    ];
    houses.forEach((h, i) => { placeBL(h.model, h.x, 0, h.z, h.yaw, 1.0); WC.addBoxCenter(h.x, h.z, h.w, h.d, { id: `v_house_${i}`, tag: 'building' }); });

    placeBL('village_well', 84.0, 0, 4.0, 0, 1.05);
    WC.addCircle(84.0, 4.0, 1.35, { id: 'village_well', tag: 'prop' });
    WC.addInteractable({
      id: 'village_well_info', x: 84.0, y: 0, z: 5.5, radius: 2.3,
      label: 'Read Village Well Plaque', title: 'Kaze no Sato (Wind Village)',
      text: 'Welcome to the eastern farming village! Ring the bronze bell north of the plaza or cross the arched waterwheel bridge.'
    });

    placeBL('village_shrine', 84.0, 0, -18.5, 0, 1.05);
    WC.addBoxCenter(84.0, -18.5, 4.9, 4.9, { id: 'village_shrine_col', tag: 'building' });
    WC.addInteractable({
      id: 'village_bell_ring', x: 84.0, y: 0, z: -15.3, radius: 2.6, label: 'Ring Village Bell',
      action: () => {
        if (Audio && Audio.playBell) Audio.playBell();
        if (window.ShiokazeUI && window.ShiokazeUI.toast) window.ShiokazeUI.toast('Bonshō bell rings softly across Kaze no Sato & the sea…');
      }
    });

    placeBL('village_bridge', 66.0, 0, -3.0, 0, 1.0);
    const wheelObj = placeBL('waterwheel', 62.6, 1.55, -3.0, Math.PI / 2, 0.92);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 3.0), new THREE.MeshStandardMaterial({ color: '#6b4a34', roughness: 0.82 }));
    shed.position.set(61.0, 1.25, -3.0); shed.castShadow = true; root.add(shed);
    WC.addBoxCenter(61.0, -3.0, 2.8, 3.2, { id: 'village_mill', tag: 'building' });

    [[46, 18.4], [46, 24.4], [56, 18.4], [74, 18.4], [77.5, 10.5], [90.5, 10.5], [77.5, -2.5], [90.5, -2.5], [80.2, -14.0], [87.8, -14.0]]
      .forEach(([lx, lz]) => { placeBL('stone_lantern', lx, 0, lz, 0, 0.95); WC.addCircle(lx, lz, 0.52, { tag: 'v_lantern' }); });

    [
      ['sakura_tree', 78.8, 8.8, 1.05], ['sakura_tree', 89.2, 8.8, 0.98], ['sakura_tree', 76.2, -19.2, 1.15],
      ['sakura_tree', 91.8, -19.2, 1.12], ['sakura_tree', 105.0, 4.5, 1.08], ['sakura_tree', 118.0, 6.2, 1.16],
      ['pine_tree', 52.0, 15.8, 1.12], ['pine_tree', 60.0, 15.8, 1.04], ['pine_tree', 99.5, 22.8, 1.18],
      ['pine_tree', 114.0, 22.6, 1.10], ['pine_tree', 123.5, 15.5, 1.22], ['pine_tree', 123.5, -8.5, 1.18],
      ['pine_tree', 54.0, -21.5, 1.25], ['pine_tree', 102.0, -23.0, 1.22]
    ].forEach(([m, tx, tz, sc]) => { placeBL(m, tx, WH.getGroundHeight(tx, tz), tz, (tx * 0.7) % 6.28, sc); WC.addCircle(tx, tz, 0.45, { tag: 'v_tree' }); });

    const villagers = [
      makeNPC('Kenzo', 0x4f6470, 0x3b3833, 0xd4d0c8, [[80.0, 1.5], [88.0, 1.5], [88.0, 7.2], [80.0, 7.2]], 'Welcome to Kaze no Sato! Drive right in from the harbour causeway.', 1.0),
      makeNPC('Haruka', 0xc97b74, 0xebe4d8, 0x2c221d, [[82.5, -13.5], [82.5, -3.5], [85.5, -3.5], [85.5, -13.5]], 'Ring the bronze bell at the shrine for calm seas and good winds!', 0.96),
      makeNPC('Sota', 0x5c8462, 0x38424d, 0x2e241e, [[62.5, -3.0], [69.5, -3.0]], 'That old waterwheel has been turning with the mountain stream for sixty years.', 1.02),
      makeNPC('Yume', 0xdfbf62, 0x3e4c5e, 0x28201e, [[51.2, 18.8], [55.0, 19.2], [51.2, 23.6]], 'Just beyond the vermilion gate lies the peaceful Wind Village!', 0.95)
    ];
    villagers.forEach((v) => { v.group.position.set(v.x, v.y, v.z); root.add(v.group); });

    let lastGreetGlobal = -10;
    function update(t, dt, playerPos) {
      const safeDt = Math.min(0.05, dt || 0.016);
      const px = playerPos ? playerPos.x : 0, pz = playerPos ? playerPos.z : 0;
      if (px <= 28) return; // LOD sleep when player is in west/central town
      if (wheelObj) wheelObj.rotation.x += safeDt * 1.15;
      for (let i = 0; i < villagers.length; i++) {
        const v = villagers[i];
        const distP = Math.hypot(px - v.x, pz - v.z);
        if (distP < 1.8) {
          v.facing = Math.atan2(px - v.x, pz - v.z); v.legL.rotation.x = 0; v.legR.rotation.x = 0;
          if (t - v.lastGreet > 9.0 && t - lastGreetGlobal > 3.0) {
            v.lastGreet = t; lastGreetGlobal = t;
            if (window.ShiokazeUI && window.ShiokazeUI.toast) window.ShiokazeUI.toast(`${v.name}: "${v.quote}"`);
          }
        } else {
          const tgt = v.route[v.wp], tx = tgt[0] - v.x, tz = tgt[1] - v.z, d = Math.hypot(tx, tz);
          if (d < 0.25) v.wp = (v.wp + 1) % v.route.length;
          else { const mv = Math.min(d, v.speed * safeDt); v.x += (tx / d) * mv; v.z += (tz / d) * mv; v.facing = Math.atan2(tx, tz); }
          v.phase += safeDt * 6.5; v.legL.rotation.x = Math.sin(v.phase) * 0.42; v.legR.rotation.x = -Math.sin(v.phase) * 0.42;
        }
        v.y = WH.getGroundHeight(v.x, v.z); v.group.position.set(v.x, v.y, v.z); v.group.rotation.y = v.facing;
      }
    }
    return { root, update, villagers, houses, wheelObj };
  }
  return { build };
})();
