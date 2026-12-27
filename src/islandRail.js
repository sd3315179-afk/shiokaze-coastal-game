/* Symmetrical Full-Island Railway Loop with:
 *  - Rounded Enoden-style Blender 5.3.0 train coaches (train_coach, train_door, train_pantograph)
 *  - INDEPENDENT ARTICULATION: Coach 1 (u1) & Coach 2 (u2) each track their own spline tangent +
 *    pivoting flexible accordion gangway connector so both coaches snake realistically around curves!
 *  - 2 Mountain Tunnel Portals (East & West sides of the dividing mountain ridge)
 *  - 2 Stations (Shiokaze Town South & Kaze no Sato Village North far behind the mountain!)
 *  - Animated sliding doors + rideable interior view! */
window.IslandRail = (() => {
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;
  const BA = window.BlenderAssets;
  const Audio = window.ShiokazeAudio;

  const RAIL_Y = 0.24;
  const RAIL_HALF = 0.62;
  const COACH_GAP = 10.15; // center-to-center spacing along spline (9.2m coach + 0.95m accordion gangway!)
  const DWELL_TIME = 8.0;

  function buildLoopCurve() {
    const pts = [
      new THREE.Vector3(-42.0, 0, 14.5),
      new THREE.Vector3(-22.0, 0, 14.5),   // Station 1: Shiokaze Station (South Town)
      new THREE.Vector3(0.0,   0, 14.5),   // Central Street Crossing (gates drop!)
      new THREE.Vector3(38.0,  0, 14.5),
      new THREE.Vector3(53.0,  0, 7.0),
      new THREE.Vector3(56.0,  0, -34.0),  // East Mountain Tunnel South Entry
      new THREE.Vector3(56.0,  0, -82.0),  // East Mountain Tunnel North Exit
      new THREE.Vector3(50.0,  0, -114.0),
      new THREE.Vector3(30.0,  0, -122.0),
      new THREE.Vector3(0.0,   0, -122.0), // Station 2: Kaze no Sato Village Station (North Far Side!)
      new THREE.Vector3(-30.0, 0, -122.0),
      new THREE.Vector3(-50.0, 0, -114.0),
      new THREE.Vector3(-56.0, 0, -82.0),  // West Mountain Tunnel North Exit
      new THREE.Vector3(-56.0, 0, -34.0),  // West Mountain Tunnel South Entry
      new THREE.Vector3(-53.0, 0, 7.0),
    ];
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.42);
  }

  function findClosestU(curve, tx, tz, samples = 1000) {
    let bestU = 0, bestD = Infinity;
    for (let i = 0; i < samples; i++) {
      const u = i / samples;
      const p = curve.getPointAt(u);
      const d = Math.hypot(p.x - tx, p.z - tz);
      if (d < bestD) { bestD = d; bestU = u; }
    }
    return bestU;
  }

  function buildTrackMesh(root, curve) {
    const segs = 340;
    const railPtsL = [], railPtsR = [];
    const ballastVerts = [], ballastNorms = [];
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x594435, roughness: 0.92 });
    const sleeperGeo = new THREE.BoxGeometry(0.24, 0.08, 1.98);
    const sleeperMats = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const rx = -t.z, rz = t.x;
      const inMainStraight = Math.abs(p.z - 14.5) < 0.8 && p.x > -42 && p.x < 42;
      railPtsL.push(new THREE.Vector3(p.x - rx * RAIL_HALF, RAIL_Y, p.z - rz * RAIL_HALF));
      railPtsR.push(new THREE.Vector3(p.x + rx * RAIL_HALF, RAIL_Y, p.z + rz * RAIL_HALF));
      if (!inMainStraight) {
        dummy.position.set(p.x, 0.14, p.z);
        dummy.rotation.set(0, Math.atan2(t.x, t.z) + Math.PI / 2, 0);
        dummy.updateMatrix();
        sleeperMats.push(dummy.matrix.clone());
        const p2 = curve.getPointAt((i + 1) / segs);
        const t2 = curve.getTangentAt((i + 1) / segs).normalize();
        const r2x = -t2.z, r2z = t2.x;
        const bw = 1.85;
        const a = [p.x - rx * bw, 0.06, p.z - rz * bw];
        const b = [p.x + rx * bw, 0.06, p.z + rz * bw];
        const c = [p2.x + r2x * bw, 0.06, p2.z + r2z * bw];
        const d = [p2.x - r2x * bw, 0.06, p2.z - r2z * bw];
        ballastVerts.push(...a, ...c, ...b, ...a, ...d, ...c);
        for (let k = 0; k < 6; k++) ballastNorms.push(0, 1, 0);
      }
    }

    const railMat = new THREE.MeshStandardMaterial({ color: 0xc2cdd6, metalness: 0.86, roughness: 0.24 });
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsL, true), 340, 0.048, 5, true), railMat));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsR, true), 340, 0.048, 5, true), railMat));

    if (ballastVerts.length) {
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(ballastVerts, 3));
      bGeo.setAttribute('normal', new THREE.Float32BufferAttribute(ballastNorms, 3));
      const bMesh = new THREE.Mesh(bGeo, new THREE.MeshStandardMaterial({ color: 0x7a766e, roughness: 0.96 }));
      bMesh.receiveShadow = true; root.add(bMesh);
    }
    if (sleeperMats.length) {
      const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperMats.length);
      sleeperMats.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true; root.add(inst);
    }

    // 4 Carved Stone Blender Mountain Tunnel Portals framing the East & West mountain passes!
    if (BA) {
      [[56.0, -34.0, 0], [56.0, -82.0, Math.PI], [-56.0, -34.0, 0], [-56.0, -82.0, Math.PI]].forEach(([tx, tz, yaw]) => {
        const tp = BA.create('tunnel_portal', { castShadow: true });
        if (tp) { tp.position.set(tx, 0, tz); tp.rotation.y = yaw; root.add(tp); }
      });
    }
  }

  function buildVillageStation(root) {
    // Blender curved-roof station pavilion at Kaze no Sato (0, -126.6) facing track at Z=-122!
    if (BA) {
      const st = BA.create('station_shelter', { castShadow: true });
      if (st) { st.position.set(0, 0, -126.6); st.rotation.y = Math.PI; root.add(st); }
    }
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.72),
      new THREE.MeshStandardMaterial({ map: PT.signBoard('風の里駅', 'KAZE NO SATO STA.'), roughness: 0.45 })
    );
    sign.position.set(0, 2.55, -125.25);
    root.add(sign);
    WC.addBoxCenter(-3.8, -127.3, 3.4, 0.65, { tag: 'v_stn_bench' });
  }

  function buildBlenderCoach(withPanto) {
    const grp = new THREE.Group();
    const doors = [];

    if (BA && BA.create('train_coach')) {
      const body = BA.create('train_coach', { castShadow: true });
      grp.add(body);
      if (withPanto) {
        const panto = BA.create('train_pantograph', { castShadow: false });
        if (panto) { panto.position.set(0, 3.32, 0); grp.add(panto); }
      }
      // Attach 4 animated rounded Blender sliding doors (2 per side)
      [-1, 1].forEach((sideZ) => {
        [-1, 1].forEach((dirX) => {
          const d = BA.create('train_door', { castShadow: false });
          if (d) {
            const baseX = dirX * 0.44;
            d.position.set(baseX, 0, sideZ * 1.21);
            grp.add(d);
            doors.push({ mesh: d, baseX, openX: dirX * 1.24 });
          }
        });
      });
    } else {
      // Minimal fallback should BlenderAssets fail to load
      const box = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.5, 2.4), new THREE.MeshStandardMaterial({ color: 0x266452 }));
      box.position.y = 1.9; grp.add(box);
    }

    // Soft subtle headlight glow halos (+X front)
    const hlMat = new THREE.SpriteMaterial({ map: PT.glowTex('255,244,200'), transparent: true, opacity: 0.55, depthWrite: false });
    [-0.62, 0.62].forEach((hz) => {
      const h = new THREE.Sprite(hlMat);
      h.position.set(5.12, 1.34, hz); h.scale.set(0.75, 0.75, 1); grp.add(h);
    });

    return { group: grp, doors };
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'ShiokazeIslandLoop';
    scene.add(root);

    const curve = buildLoopCurve();
    const totalLen = curve.getLength();
    buildTrackMesh(root, curve);
    buildVillageStation(root);

    const uStation1 = findClosestU(curve, -22.0, 14.5);  // Shiokaze Station (South)
    const uStation2 = findClosestU(curve, 0.0, -122.0);   // Kaze no Sato Station (North Far Side)

    // TWO INDEPENDENT ARTICULATED BLENDER COACHES + PIVOTING ACCORDION GANGWAY!
    const coach1 = buildBlenderCoach(false); // Front lead coach
    const coach2 = buildBlenderCoach(true);  // Rear coach w/ diamond pantograph
    root.add(coach1.group, coach2.group);

    // Flexible pivoting gangway bellows linking the rear of Coach 1 to the front of Coach 2!
    const gangway = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 2.18, 1.72),
      new THREE.MeshStandardMaterial({ color: 0x23272c, roughness: 0.88, metalness: 0.1 })
    );
    root.add(gangway);
    const allDoors = [...coach1.doors, ...coach2.doors];

    // Train state: starts STOPPED at Shiokaze Station with sliding doors OPEN!
    let u1 = uStation1;
    let speed = 0;
    let doorProg = 1.0;
    let state = 'dwell';
    let dwellTimer = DWELL_TIME;
    let currentStation = 'shiokaze';
    let lastStopStation = 'shiokaze';
    let riding = false;
    let prevViewBeforeRide = 'third';
    const c1Pos = new THREE.Vector3();
    const c2Pos = new THREE.Vector3();
    const maxSpeed = 16.5;

    function circularDistU(a, b) {
      let d = b - a; if (d < 0) d += 1; return d;
    }

    function setRiding(flag, player) {
      riding = !!flag;
      if (!riding && player) {
        if (player.setCameraView) player.setCameraView(prevViewBeforeRide);
        const d1 = Math.hypot(c1Pos.x - (-22), c1Pos.z - 14.5);
        const d2 = Math.hypot(c1Pos.x - 0, c1Pos.z - (-122));
        if (d2 < d1) player.setPose(0.0, -126.2, Math.PI, -0.05);
        else player.setPose(-22.0, 11.4, Math.PI, -0.05);
        if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast(d2 < d1 ? 'Arrived at Kaze no Sato Village (far side of the island)!' : 'Arrived at Shiokaze Town Station!');
        }
      } else if (riding) {
        if (player && player.getViewMode) prevViewBeforeRide = player.getViewMode();
        if (player && player.setCameraView) player.setCameraView('first');
        if (Audio && Audio.playDoorChime) Audio.playDoorChime();
        if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast('All aboard! Ride through the mountain tunnels to the far-side village!');
        }
      }
    }

    function addStationInteract(id, x, z, stationKey, name) {
      WC.addInteractable({
        id, x, y: 0.36, z, radius: 3.6,
        get label() {
          if (riding) return 'Exit Train';
          if (state === 'dwell' && currentStation === stationKey) return 'Board Coastal Train';
          return `Wait for Train (${name})`;
        },
        action: () => {
          const pl = window.__SHIOKAZE__ && window.__SHIOKAZE__.player;
          if (riding) { setRiding(false, pl); return; }
          if (state === 'dwell' && currentStation === stationKey) {
            if (pl && pl.isDriving && pl.isDriving()) pl.setDriving(false);
            setRiding(true, pl);
          } else {
            const distM = Math.round(circularDistU(u1, stationKey === 'village' ? uStation2 : uStation1) * totalLen);
            const eta = Math.max(2, Math.round(distM / maxSpeed));
            if (window.ShiokazeUI && window.ShiokazeUI.toast) {
              window.ShiokazeUI.toast(`Train arriving at ${name} Station in ~${eta}s!`);
            }
          }
        }
      });
    }
    addStationInteract('board_shiokaze', -22.0, 12.1, 'shiokaze', 'Shiokaze');
    addStationInteract('board_village', 0.0, -125.0, 'village', 'Kaze no Sato');

    WC.addInteractable({
      id: 'exit_train_riding',
      get x() { return c1Pos.x; },
      get y() { return c1Pos.y + 0.8; },
      get z() { return c1Pos.z; },
      radius: 5.0,
      enabled: () => riding,
      get label() { return state === 'dwell' ? 'Exit at Station' : 'Riding to Next Stop…'; },
      action: () => {
        const pl = window.__SHIOKAZE__ && window.__SHIOKAZE__.player;
        if (state === 'dwell') setRiding(false, pl);
        else if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast('Doors open automatically at the next station!');
        }
      }
    });

    function update(t, dt, player, camera) {
      const safeDt = Math.min(0.05, dt || 0.016);

      if (state === 'dwell') {
        speed = 0;
        dwellTimer -= safeDt;
        doorProg = Math.min(1, doorProg + safeDt * 1.45);
        if (dwellTimer <= 0) {
          state = 'running';
          if (Audio && Audio.playDoorChime) Audio.playDoorChime();
          lastStopStation = currentStation;
          currentStation = null;
        }
      } else {
        doorProg = Math.max(0, doorProg - safeDt * 1.85);
        const d1 = circularDistU(u1, uStation1) * totalLen;
        const d2 = circularDistU(u1, uStation2) * totalLen;
        const nextIs1 = d1 < d2;
        const nextDist = nextIs1 ? d1 : d2;
        const nextKey = nextIs1 ? 'shiokaze' : 'village';

        if (nextDist < 1.2 && lastStopStation !== nextKey) {
          u1 = nextIs1 ? uStation1 : uStation2;
          speed = 0; state = 'dwell'; dwellTimer = DWELL_TIME; currentStation = nextKey;
          if (Audio && Audio.playDoorChime) Audio.playDoorChime();
        } else {
          const wantSpd = (nextDist < 26 && lastStopStation !== nextKey)
            ? Math.max(2.6, maxSpeed * (nextDist / 26))
            : maxSpeed;
          speed += (wantSpd - speed) * Math.min(1, safeDt * 2.1);
          u1 = (u1 + (speed * safeDt) / totalLen) % 1;
          if (nextDist > 30) lastStopStation = null;
        }
      }

      // Slide all 8 rounded Blender carriage doors smoothly!
      for (let i = 0; i < allDoors.length; i++) {
        const d = allDoors[i];
        d.mesh.position.x = d.baseX + (d.openX - d.baseX) * doorProg;
      }

      // ARTICULATED MOTION: sample Coach 1 (u1) AND Coach 2 (u2) INDEPENDENTLY on curve!
      const u2 = (u1 - COACH_GAP / totalLen + 1) % 1;
      const p1 = curve.getPointAt(u1), t1 = curve.getTangentAt(u1).normalize();
      const p2 = curve.getPointAt(u2), t2 = curve.getTangentAt(u2).normalize();
      const bob1 = speed > 0.5 ? Math.sin(t * 10.5) * 0.008 : 0;
      const bob2 = speed > 0.5 ? Math.sin(t * 10.5 + 1.1) * 0.008 : 0;

      c1Pos.set(p1.x, RAIL_Y + bob1, p1.z);
      c2Pos.set(p2.x, RAIL_Y + bob2, p2.z);
      coach1.group.position.copy(c1Pos);
      coach1.group.rotation.y = Math.atan2(-t1.z, t1.x);
      coach2.group.position.copy(c2Pos);
      coach2.group.rotation.y = Math.atan2(-t2.z, t2.x);

      // Pivoting accordion gangway sits perfectly at midpoint connecting Coach 1 & Coach 2!
      const mx = (p1.x + p2.x) * 0.5, mz = (p1.z + p2.z) * 0.5;
      gangway.position.set(mx, RAIL_Y + 1.82 + (bob1 + bob2) * 0.5, mz);
      gangway.rotation.y = Math.atan2(-(p1.z - p2.z), (p1.x - p2.x));

      // Sync riding player inside Coach 1 looking out panoramic windows
      if (riding && player && camera) {
        const offX = t1.x * 1.4, offZ = t1.z * 1.4;
        player.setPose(c1Pos.x + offX, c1Pos.z + offZ);
        camera.position.set(c1Pos.x + offX, c1Pos.y + 1.92, c1Pos.z + offZ);
        camera.rotation.set(player.getPitch ? player.getPitch() : -0.04, player.getYaw ? player.getYaw() : coach1.group.rotation.y, 0);
      }

      const crossDist = Math.min(Math.hypot(c1Pos.x, c1Pos.z - 14.5), Math.hypot(c2Pos.x, c2Pos.z - 14.5));
      const trainDist = player ? Math.min(Math.hypot(player.pos.x - c1Pos.x, player.pos.z - c1Pos.z), Math.hypot(player.pos.x - c2Pos.x, player.pos.z - c2Pos.z)) : 999;
      return { crossingWarning: crossDist < 36, gatesDown: crossDist < 26, trainDist, state, currentStation, doorProg, riding, speed, articulated: true };
    }

    return {
      update,
      train: coach1.group,
      coach1: coach1.group,
      coach2: coach2.group,
      curve,
      isRiding: () => riding,
      getState: () => ({
        state, currentStation, doorProg, riding, speed,
        c1Yaw: coach1.group.rotation.y, c2Yaw: coach2.group.rotation.y,
        pos: [c1Pos.x, c1Pos.y, c1Pos.z]
      }),
      setRiding
    };
  }

  return { build };
})();
