/* Kaze no Sato (風の里) — FAR-SIDE ISLAND VILLAGE behind the Shrine Mountain (Z = -122 .. -188)!
 * Truly distant from Shiokaze Town (>130m across the mountain!), reached by the articulated Blender
 * coastal train through the stone mountain tunnels OR via the scenic East Mountain Coastal Road. */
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
    const legR = legL.clone(); legR.position.x = 0.09;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.56, 10), topMat);
    torso.position.y = 1.02; torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), skinMat);
    head.position.y = 1.48; head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hair.position.set(0, 1.51, 0.02);
    g.add(legL, legR, torso, head, hair); g.scale.setScalar(scale);
    return {
      name, quote, route, group: g, legL, legR,
      x: route[0][0], z: route[0][1], y: WH.getGroundHeight(route[0][0], route[0][1]),
      wp: 1 % route.length, facing: 0, phase: Math.random() * 6,
      lastGreet: -10, speed: 1.1 + Math.random() * 0.3
    };
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'KazeNoSatoFarVillage';
    scene.add(root);

    // 1. Big lush green North-Side Island Ground (Z = -190 .. -108, X = -72 .. +72)
    const groundMat = new THREE.MeshStandardMaterial({ color: '#5c7f4f', roughness: 0.94, metalness: 0.02 });
    const vGround = new THREE.Mesh(new THREE.PlaneGeometry(148, 86), groundMat);
    vGround.rotation.x = -Math.PI / 2;
    vGround.position.set(0, -0.04, -150);
    vGround.receiveShadow = true;
    root.add(vGround);

    // Tall dividing Mountain Range between Shiokaze Town (Z=-20..-50) and Kaze no Sato Village (Z=-122..-188)!
    const mtnMat1 = new THREE.MeshStandardMaterial({ color: '#456844', roughness: 0.96 });
    const mtnMat2 = new THREE.MeshStandardMaterial({ color: '#56784e', roughness: 0.95 });
    [
      [-30, -82, 26, 22, 22, mtnMat1],
      [0,   -84, 34, 27, 25, mtnMat2],
      [30,  -82, 26, 21, 22, mtnMat1],
      [-56, -59, 14, 15, 22, mtnMat2], // Mountain ridge directly over West Tunnel!
      [56,  -59, 14, 15, 22, mtnMat2], // Mountain ridge directly over East Tunnel!
    ].forEach(([mx, mz, sx, sy, sz, mat]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 9), mat);
      m.scale.set(sx, sy, sz);
      m.position.set(mx, sy * 0.25 - 1.5, mz);
      root.add(m);
    });

    // Flat Scenic East & West Rail Corridors (keeps railway flush above ground!)
    const shelfMat = new THREE.MeshStandardMaterial({ color: '#5d7c50', roughness: 0.94 });
    [-56, 56].forEach((sx) => {
      const shelf = new THREE.Mesh(new THREE.PlaneGeometry(24, 146), shelfMat);
      shelf.rotation.x = -Math.PI / 2;
      shelf.position.set(sx, -0.05, -52);
      shelf.receiveShadow = true;
      root.add(shelf);
    });

    // Far-North Ocean Shoreline overlooking sparkling blue sea behind the village!
    const northOcean = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 140),
      new THREE.MeshStandardMaterial({ color: '#1f7096', roughness: 0.24, metalness: 0.16 })
    );
    northOcean.rotation.x = -Math.PI / 2;
    northOcean.position.set(0, -1.62, -258);
    root.add(northOcean);

    // Side oceans wrapping East & West around the full island!
    [-168, 168].forEach((ox) => {
      const so = new THREE.Mesh(
        new THREE.PlaneGeometry(200, 380),
        new THREE.MeshStandardMaterial({ color: '#21739a', roughness: 0.25, metalness: 0.14 })
      );
      so.rotation.x = -Math.PI / 2;
      so.position.set(ox, -1.64, -76);
      root.add(so);
    });

    // North Seawall + White Coastal Railing behind Bell Shrine (Z=-188)
    const nWall = new THREE.Mesh(new THREE.BoxGeometry(132, 2.7, 1.1), new THREE.MeshStandardMaterial({ color: '#8f8c83', roughness: 0.9 }));
    nWall.position.set(0, -1.25, -188.5);
    root.add(nWall);

    // Scenic paved East Mountain Road connecting Shiokaze Harbour -> Village Plaza!
    const roadMat = new THREE.MeshStandardMaterial({ color: '#6b7278', roughness: 0.88 });
    const eastRoad = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 162), roadMat);
    eastRoad.rotation.x = -Math.PI / 2;
    eastRoad.position.set(44.5, 0.02, -57);
    eastRoad.receiveShadow = true;
    root.add(eastRoad);
    // North village connector lane from station (0, -126) -> plaza (0, -148) -> shrine (0, -172)
    const vLane = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 52), roadMat);
    vLane.rotation.x = -Math.PI / 2;
    vLane.position.set(0, 0.022, -150);
    vLane.receiveShadow = true;
    root.add(vLane);
    const vCross = new THREE.Mesh(new THREE.PlaneGeometry(92, 6.2), roadMat);
    vCross.rotation.x = -Math.PI / 2;
    vCross.position.set(0, 0.02, -148);
    vCross.receiveShadow = true;
    root.add(vCross);

    // Stone-paved Village Central Plaza (0, -148)
    const plaza = new THREE.Mesh(
      new THREE.PlaneGeometry(18.5, 18.5),
      new THREE.MeshStandardMaterial({ color: '#ccc5b6', roughness: 0.86 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(0, 0.028, -148);
    plaza.receiveShadow = true;
    root.add(plaza);

    // Mountain Stream flowing North to the sea under the arched bridge at (-20, -142)
    const stream = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 52),
      new THREE.MeshStandardMaterial({ color: '#3b9eb8', roughness: 0.16, metalness: 0.25 })
    );
    stream.rotation.x = -Math.PI / 2;
    stream.position.set(-20, -0.06, -154);
    root.add(stream);

    // Stepped Golden-Green Rice Terraces (East side of village)
    ['#84a84c', '#a3b349', '#729848'].forEach((col, r) => {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(16, 0.22, 3.6),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 })
      );
      pad.position.set(27, 0.11 + r * 0.12, -133 - r * 4.2);
      pad.receiveShadow = true;
      root.add(pad);
    });
    WC.addBoxCenter(27, -137, 16.5, 12.5, { id: 'v_rice_e', tag: 'prop' });

    function placeBL(name, x, y, z, yaw = 0, scale = 1.0) {
      if (!BA) return null;
      const obj = BA.create(name, { scale, castShadow: true });
      if (!obj) return null;
      obj.position.set(x, y, z); obj.rotation.y = yaw; root.add(obj); return obj;
    }

    // Grand Village Entrance Torii welcoming passengers stepping off Kaze no Sato Station!
    placeBL('torii_gate', 0, 0, -133.5, 0, 1.08);
    WC.addCircle(-2.6, -133.5, 0.42, { tag: 'v_torii' });
    WC.addCircle(2.6, -133.5, 0.42, { tag: 'v_torii' });

    // 6 Blender Traditional Village Houses (Minka + 2-Story Kura)
    const houses = [
      { model: 'village_house_a', x: -12.5, z: -158.0, yaw: 0,           w: 6.2, d: 5.0 },
      { model: 'village_house_b', x: 12.5,  z: -158.0, yaw: 0,           w: 5.9, d: 4.8 },
      { model: 'village_house_a', x: -12.5, z: -136.5, yaw: Math.PI,     w: 6.2, d: 5.0 },
      { model: 'village_house_b', x: 12.5,  z: -136.5, yaw: Math.PI,     w: 5.9, d: 4.8 },
      { model: 'village_house_a', x: -30.5, z: -154.0, yaw: Math.PI / 2, w: 5.0, d: 6.2 },
      { model: 'village_house_a', x: 28.0,  z: -156.5, yaw: -Math.PI/2,  w: 5.0, d: 6.2 },
    ];
    houses.forEach((h, i) => { placeBL(h.model, h.x, 0, h.z, h.yaw, 1.0); WC.addBoxCenter(h.x, h.z, h.w, h.d, { id: `v_house_${i}`, tag: 'building' }); });

    // Village Central Well + Notice Plaque
    placeBL('village_well', 0, 0, -148.0, 0, 1.08);
    WC.addCircle(0, -148.0, 1.35, { id: 'village_well', tag: 'prop' });
    WC.addInteractable({
      id: 'village_well_info', x: 0, y: 0, z: -146.3, radius: 2.3,
      label: 'Read Village Well Plaque', title: 'Kaze no Sato (Far-Side Village)',
      text: 'You crossed the mountain tunnels to the far side of the island! Ring the bronze bell north of the plaza or board the train back to Shiokaze.'
    });

    // Bell Shrine (Shōrō) — Interactive Ring Bell!
    placeBL('village_shrine', 0, 0, -174.0, 0, 1.08);
    WC.addBoxCenter(0, -174.0, 5.0, 5.0, { id: 'village_shrine_col', tag: 'building' });
    WC.addInteractable({
      id: 'village_bell_ring', x: 0, y: 0, z: -170.5, radius: 2.6, label: 'Ring Village Bell',
      action: () => {
        if (Audio && Audio.playBell) Audio.playBell();
        if (window.ShiokazeUI && window.ShiokazeUI.toast) window.ShiokazeUI.toast('Bonshō bell rings softly across the northern sea & mountains…');
      }
    });

    // Arched Bridge & Spinning Mill Waterwheel
    placeBL('village_bridge', -20, 0, -142, 0, 1.0);
    const wheelObj = placeBL('waterwheel', -23.4, 1.55, -142, Math.PI / 2, 0.92);
    const shed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 3.0), new THREE.MeshStandardMaterial({ color: '#6b4a34', roughness: 0.82 }));
    shed.position.set(-25.0, 1.25, -142); shed.castShadow = true; root.add(shed);
    WC.addBoxCenter(-25.0, -142, 2.8, 3.2, { id: 'village_mill', tag: 'building' });

    // Stone Lanterns lining Station Walk, Plaza & Shrine
    [[-6.8, -141.2], [6.8, -141.2], [-6.8, -154.8], [6.8, -154.8], [-3.8, -131.5], [3.8, -131.5], [-4.2, -168.5], [4.2, -168.5], [40.5, -120], [40.5, -145]]
      .forEach(([lx, lz]) => { placeBL('stone_lantern', lx, 0, lz, 0, 0.95); WC.addCircle(lx, lz, 0.52, { tag: 'v_lantern' }); });

    // 16 Blender Sakura & Pine Trees across Far-Side Village!
    [
      ['sakura_tree', -7.2, -144.0, 1.08], ['sakura_tree', 7.2, -144.0, 1.04],
      ['sakura_tree', -8.0, -173.0, 1.16], ['sakura_tree', 8.0, -173.0, 1.12],
      ['sakura_tree', -26.0, -164.0, 1.14], ['sakura_tree', 22.0, -167.0, 1.18],
      ['pine_tree', -36.0, -136.0, 1.22], ['pine_tree', 36.0, -136.0, 1.20],
      ['pine_tree', -38.0, -168.0, 1.25], ['pine_tree', 38.0, -168.0, 1.24],
      ['pine_tree', -14.0, -182.0, 1.18], ['pine_tree', 14.0, -182.0, 1.16],
      ['sakura_tree', -40.0, -148.0, 1.12], ['sakura_tree', 38.0, -148.0, 1.10],
      ['pine_tree', 49.0, -60.0, 1.2], ['pine_tree', -49.0, -60.0, 1.2]
    ].forEach(([m, tx, tz, sc]) => { placeBL(m, tx, WH.getGroundHeight(tx, tz), tz, (tx * 0.7) % 6.28, sc); WC.addCircle(tx, tz, 0.45, { tag: 'v_tree' }); });

    // 4 Grounded Village NPCs
    const villagers = [
      makeNPC('Kenzo', 0x4f6470, 0x3b3833, 0xd4d0c8, [[-4.5, -145], [4.5, -145], [4.5, -151], [-4.5, -151]], 'Welcome to Kaze no Sato, on the far side of the mountain!', 1.0),
      makeNPC('Haruka', 0xc97b74, 0xebe4d8, 0x2c221d, [[-2, -168], [-2, -156], [2, -156], [2, -168]], 'The train goes right through both mountain tunnels back to Shiokaze.', 0.96),
      makeNPC('Sota', 0x5c8462, 0x38424d, 0x2e241e, [[-23.5, -142], [-16.5, -142]], 'Clear mountain water runs right past our old mill wheel!', 1.02),
      makeNPC('Yume', 0xdfbf62, 0x3e4c5e, 0x28201e, [[-4.2, -129.5], [4.2, -129.5]], 'Step off the train and enjoy the quiet northern bay!', 0.95)
    ];
    villagers.forEach((v) => { v.group.position.set(v.x, v.y, v.z); root.add(v.group); });

    let lastGreetGlobal = -10;
    function update(t, dt, playerPos) {
      const safeDt = Math.min(0.05, dt || 0.016);
      const px = playerPos ? playerPos.x : 0, pz = playerPos ? playerPos.z : 0;
      if (pz > -100) return; // Zero CPU cost while exploring Shiokaze South Town!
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
