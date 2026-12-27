/* Closed-Loop Island Railway with 2 Stations, Animated Sliding Doors & Rideable Interior Train!
 * Route: Shiokaze Station (-22, 14.5) -> Central Crossing (0, 14.5) -> East Curve ->
 *        Kaze no Sato Village Station (84, -26.5) -> Scenic North Hillside Loop -> back to Shiokaze! */
window.IslandRail = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;
  const Audio = window.ShiokazeAudio;

  const RAIL_Y = 0.24;
  const RAIL_HALF = 0.62;
  const CAR_LEN = 9.0;
  const CAR_W = 2.42;
  const DWELL_TIME = 8.0; // seconds stopped with doors open at each station!

  function buildLoopCurve() {
    const pts = [
      new THREE.Vector3(-42, 0, 14.5),
      new THREE.Vector3(-22, 0, 14.5),  // Station 1: Shiokaze Station
      new THREE.Vector3(0, 0, 14.5),    // Central Street Crossing
      new THREE.Vector3(38, 0, 14.5),
      new THREE.Vector3(46.5, 0, 10.5),
      new THREE.Vector3(47.0, 0, -18.5),
      new THREE.Vector3(53.5, 0, -26.5),
      new THREE.Vector3(84.0, 0, -26.5), // Station 2: Kaze no Sato Village Station
      new THREE.Vector3(114.0, 0, -26.5),
      new THREE.Vector3(124.5, 0, -34.0),
      new THREE.Vector3(124.5, 0, -52.0),
      new THREE.Vector3(110.0, 0, -59.0),
      new THREE.Vector3(36.0, 0, -59.0),
      new THREE.Vector3(-36.0, 0, -59.0),
      new THREE.Vector3(-50.0, 0, -51.0),
      new THREE.Vector3(-51.5, 0, 7.5),
    ];
    return new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
  }

  function findClosestU(curve, tx, tz, samples = 800) {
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
    // Build twin steel rails + ballast bed + instanced sleepers along the curving island loop (skip straight X=-42..+42, Z=14.5 already built by railway.js!)
    const segs = 260;
    const railPtsL = [], railPtsR = [];
    const ballastVerts = [], ballastNorms = [];
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c4738, roughness: 0.9 });
    const sleeperGeo = new THREE.BoxGeometry(0.24, 0.08, 1.95);
    const sleeperMats = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < segs; i++) {
      const u = i / segs;
      const p = curve.getPointAt(u);
      const t = curve.getTangentAt(u).normalize();
      const rightX = -t.z, rightZ = t.x;
      const inMainStraight = Math.abs(p.z - 14.5) < 0.8 && p.x > -42 && p.x < 42;
      railPtsL.push(new THREE.Vector3(p.x - rightX * RAIL_HALF, RAIL_Y, p.z - rightZ * RAIL_HALF));
      railPtsR.push(new THREE.Vector3(p.x + rightX * RAIL_HALF, RAIL_Y, p.z + rightZ * RAIL_HALF));
      if (!inMainStraight) {
        dummy.position.set(p.x, 0.14, p.z);
        dummy.rotation.set(0, Math.atan2(t.x, t.z) + Math.PI / 2, 0);
        dummy.updateMatrix();
        sleeperMats.push(dummy.matrix.clone());
      }
      const p2 = curve.getPointAt((i + 1) / segs);
      if (!inMainStraight) {
        const t2 = curve.getTangentAt((i + 1) / segs).normalize();
        const r2x = -t2.z, r2z = t2.x;
        const bw = 1.65;
        const a = [p.x - rightX * bw, 0.06, p.z - rightZ * bw];
        const b = [p.x + rightX * bw, 0.06, p.z + rightZ * bw];
        const c = [p2.x + r2x * bw, 0.06, p2.z + r2z * bw];
        const d = [p2.x - r2x * bw, 0.06, p2.z - r2z * bw];
        ballastVerts.push(...a, ...c, ...b, ...a, ...d, ...c);
        for (let k = 0; k < 6; k++) ballastNorms.push(0, 1, 0);
      }
    }

    const railMat = new THREE.MeshStandardMaterial({ color: 0xbec9d2, metalness: 0.85, roughness: 0.25 });
    const railL = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsL, true), 260, 0.045, 5, true), railMat);
    const railR = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPtsR, true), 260, 0.045, 5, true), railMat);
    root.add(railL, railR);

    if (ballastVerts.length > 0) {
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(ballastVerts, 3));
      bGeo.setAttribute('normal', new THREE.Float32BufferAttribute(ballastNorms, 3));
      const bMesh = new THREE.Mesh(bGeo, new THREE.MeshStandardMaterial({ color: 0x7a766e, roughness: 0.96 }));
      bMesh.receiveShadow = true;
      root.add(bMesh);
    }

    if (sleeperMats.length > 0) {
      const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperMats.length);
      sleeperMats.forEach((m, idx) => inst.setMatrixAt(idx, m));
      inst.instanceMatrix.needsUpdate = true;
      root.add(inst);
    }
  }

  function buildVillageStation(root) {
    // Kaze no Sato Station (風の里駅) platform on south side of track at (84.0, -23.1)
    const sx = 84.0, sz = -23.1, sw = 17.0, sd = 3.0, sh = 0.36;
    const plat = new THREE.Mesh(
      new THREE.BoxGeometry(sw, sh, sd),
      new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.88 })
    );
    plat.position.set(sx, sh / 2, sz);
    plat.receiveShadow = true;
    root.add(plat);

    // Yellow safety tactile edge strip along track (-Z side)
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(sw - 0.3, 0.02, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xe6b922, roughness: 0.72 })
    );
    strip.position.set(sx, sh + 0.01, sz - sd / 2 + 0.25);
    root.add(strip);

    // Cozy timber shelter roof + 4 pillars
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3f2a, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b584d, roughness: 0.68 });
    [-5.8, -1.8, 1.8, 5.8].forEach((ox) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 2.7, 8), woodMat);
      p.position.set(sx + ox, sh + 1.35, sz + 0.7);
      p.castShadow = true;
      root.add(p);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.22, 3.2), roofMat);
    roof.position.set(sx, sh + 2.75, sz + 0.15);
    roof.castShadow = true;
    root.add(roof);

    // Station signboard ("風の里駅 / KAZE NO SATO")
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.78, 0.12),
      new THREE.MeshStandardMaterial({ map: PT.signBoard('風の里駅', 'KAZE NO SATO STA.'), roughness: 0.45 })
    );
    signBoard.position.set(sx, sh + 2.2, sz + 0.82);
    root.add(signBoard);

    // Wooden waiting bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.46, 0.62), new THREE.MeshStandardMaterial({ color: 0x8f623c, roughness: 0.72 }));
    bench.position.set(sx - 3.6, sh + 0.23, sz + 0.65);
    root.add(bench);
    WC.addBoxCenter(sx - 3.6, sz + 0.65, 3.2, 0.65, { tag: 'v_bench' });
  }

  function buildRideableCar(isFront) {
    // Open walk-in coastal train car with panoramic windows, wood floor, seats, straps & ANIMATED SLIDING DOORS!
    const g = new THREE.Group();
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.36, metalness: 0.1 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x2d6b58, roughness: 0.34, metalness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xdba942, roughness: 0.4, metalness: 0.4 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x8c6848, roughness: 0.72 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x3b7a5e, roughness: 0.84 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x8bc0d4, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.35, side: THREE.DoubleSide });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.36 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x282d32, roughness: 0.65 });

    // Underframe + wooden interior floor (Y = 0.68 above rail)
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(CAR_LEN, 0.38, CAR_W), darkMat);
    chassis.position.y = 0.52; chassis.castShadow = true; g.add(chassis);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(CAR_LEN - 0.12, 0.06, CAR_W - 0.12), floorMat);
    floor.position.y = 0.73; g.add(floor);

    // Interior plush green bench seats along both walls
    [-0.92, 0.92].forEach((sz) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.38, 0.46), seatMat);
      seat.position.set(0, 0.94, sz); g.add(seat);
    });

    // Side lower skirt walls leaving wide door gap (X = -0.8 .. +0.8)
    const doors = [];
    [-1, 1].forEach((sideZ) => {
      const z = sideZ * (CAR_W / 2 - 0.05);
      // Left & right solid body panels flanking sliding door
      [-2.75, 2.75].forEach((ox) => {
        const lower = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.05, 0.10), greenMat);
        lower.position.set(ox, 1.25, z); g.add(lower);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.14, 0.12), goldMat);
        stripe.position.set(ox, 1.72, z); g.add(stripe);
        const win = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.05), glassMat);
        win.position.set(ox, 2.24, z); g.add(win);
        const top = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.34, 0.10), creamMat);
        top.position.set(ox, 2.86, z); g.add(top);
      });
      // Header bar above door gap
      const dHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.34, 0.10), creamMat);
      dHead.position.set(0, 2.86, z); g.add(dHead);

      // Pair of ANIMATED SLIDING DOORS (slide open left & right!)
      [-1, 1].forEach((dirX) => {
        const dg = new THREE.Group();
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.98, 0.08), doorMat);
        panel.position.y = 1.72; dg.add(panel);
        const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.84, 0.10), glassMat);
        dGlass.position.y = 2.15; dg.add(dGlass);
        const baseX = dirX * 0.42;
        dg.position.set(baseX, 0, z + sideZ * 0.02);
        g.add(dg);
        doors.push({ mesh: dg, baseX, openX: dirX * 1.18 });
      });
    });

    // End bulkheads + curved cream roof + headlights
    const endX = isFront ? CAR_LEN / 2 - 0.06 : -(CAR_LEN / 2 - 0.06);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, CAR_W), greenMat);
    frontWall.position.set(endX, 1.32, 0); g.add(frontWall);
    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, CAR_W - 0.4), glassMat);
    frontWin.position.set(endX, 2.28, 0); g.add(frontWin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(CAR_LEN + 0.16, 0.24, CAR_W + 0.14), creamMat);
    roof.position.y = 3.12; roof.castShadow = true; g.add(roof);

    const hlMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffeaa8, emissiveIntensity: 1.5 });
    [-0.7, 0.7].forEach((hz) => {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), hlMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(endX + (isFront ? 0.08 : -0.08), 1.32, hz);
      g.add(lamp);
    });

    return { group: g, doors };
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'ShiokazeIslandLoop';
    scene.add(root);

    const curve = buildLoopCurve();
    const totalLen = curve.getLength();
    buildTrackMesh(root, curve);
    buildVillageStation(root);

    // Find exact curve parameters u for both stations & Central Street Crossing!
    const uStation1 = findClosestU(curve, -22.0, 14.5); // Shiokaze Station
    const uCrossing = findClosestU(curve, 0.0, 14.5);   // Central Street Crossing
    const uStation2 = findClosestU(curve, 84.0, -26.5); // Kaze no Sato Village Station

    // Build 2-car rideable train with animated sliding doors
    const trainGrp = new THREE.Group();
    const car1 = buildRideableCar(true);
    const car2 = buildRideableCar(false);
    car1.group.position.x = 4.9;
    car2.group.position.x = -4.9;
    trainGrp.add(car1.group, car2.group);
    root.add(trainGrp);
    const allDoors = [...car1.doors, ...car2.doors];

    // Train state machine: start STOPPED at Shiokaze Station with doors open so player can try immediately!
    let u = uStation1;
    let speed = 0; // meters/sec
    let doorProg = 1.0; // 0=closed, 1=open
    let state = 'dwell'; // 'running' | 'dwell'
    let dwellTimer = DWELL_TIME;
    let currentStation = 'shiokaze'; // 'shiokaze' | 'village' | null
    let lastStopStation = 'shiokaze';
    let riding = false;
    let trainYaw = 0;
    const trainPos = new THREE.Vector3();

    const maxSpeed = 14.5;

    function circularDistU(a, b) {
      let d = b - a;
      if (d < 0) d += 1;
      return d; // forward distance [0..1)
    }

    let prevViewBeforeRide = 'third';
    function setRiding(flag, player) {
      riding = !!flag;
      if (!riding && player) {
        if (player.setCameraView) player.setCameraView(prevViewBeforeRide);
        const d1 = Math.hypot(trainPos.x - (-22), trainPos.z - 14.5);
        const d2 = Math.hypot(trainPos.x - 84, trainPos.z - (-26.5));
        if (d2 < d1) player.setPose(84.0, -23.0, Math.PI, -0.05);
        else player.setPose(-22.0, 11.4, Math.PI, -0.05);
        if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast(d2 < d1 ? 'Arrived at Kaze no Sato Village Station!' : 'Arrived at Shiokaze Town Station!');
        }
      } else if (riding) {
        if (player && player.getViewMode) prevViewBeforeRide = player.getViewMode();
        if (player && player.setCameraView) player.setCameraView('first');
        if (Audio && Audio.playDoorChime) Audio.playDoorChime();
        if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast('All aboard! Look around from inside the carriage — tap Exit at the station.');
        }
      }
    }

    // Interactables on BOTH station platforms!
    function addStationBoardInteract(id, x, z, stationKey) {
      WC.addInteractable({
        id,
        x, y: 0.36, z, radius: 3.4,
        get label() {
          if (riding) return 'Exit Train';
          if (state === 'dwell' && currentStation === stationKey) return 'Board Coastal Train';
          return 'Wait for Train';
        },
        action: () => {
          const pl = window.__SHIOKAZE__ && window.__SHIOKAZE__.player;
          if (riding) { setRiding(false, pl); return; }
          if (state === 'dwell' && currentStation === stationKey) {
            if (pl && pl.isDriving && pl.isDriving()) pl.setDriving(false);
            setRiding(true, pl);
          } else {
            const name = stationKey === 'village' ? 'Kaze no Sato' : 'Shiokaze';
            if (window.ShiokazeUI && window.ShiokazeUI.toast) {
              window.ShiokazeUI.toast(`Train is circling the island — arriving at ${name} Station soon!`);
            }
          }
        }
      });
    }
    addStationBoardInteract('board_shiokaze', -22.0, 12.1, 'shiokaze');
    addStationBoardInteract('board_village', 84.0, -24.1, 'village');

    // Global ride-exit interactable while player is riding!
    WC.addInteractable({
      id: 'exit_train_riding',
      get x() { return trainPos.x; },
      get y() { return trainPos.y + 0.8; },
      get z() { return trainPos.z; },
      radius: 4.5,
      enabled: () => riding,
      get label() { return state === 'dwell' ? 'Exit at Station' : 'Exit Train (Next Stop)'; },
      action: () => {
        const pl = window.__SHIOKAZE__ && window.__SHIOKAZE__.player;
        if (state === 'dwell') setRiding(false, pl);
        else if (window.ShiokazeUI && window.ShiokazeUI.toast) {
          window.ShiokazeUI.toast('Hold on! Doors open automatically at the next station stop.');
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
          doorProg = Math.max(0, doorProg - safeDt * 2);
          if (Audio && Audio.playDoorChime) Audio.playDoorChime();
          lastStopStation = currentStation;
          currentStation = null;
        }
      } else {
        doorProg = Math.max(0, doorProg - safeDt * 1.85);
        // Check approach to either station
        const d1 = circularDistU(u, uStation1) * totalLen;
        const d2 = circularDistU(u, uStation2) * totalLen;
        const nextIs1 = d1 < d2;
        const nextDist = nextIs1 ? d1 : d2;
        const nextKey = nextIs1 ? 'shiokaze' : 'village';

        if (nextDist < 1.1 && lastStopStation !== nextKey) {
          u = nextIs1 ? uStation1 : uStation2;
          speed = 0;
          state = 'dwell';
          dwellTimer = DWELL_TIME;
          currentStation = nextKey;
          if (Audio && Audio.playDoorChime) Audio.playDoorChime();
        } else {
          const wantSpd = (nextDist < 24 && lastStopStation !== nextKey)
            ? Math.max(2.6, maxSpeed * (nextDist / 24))
            : maxSpeed;
          speed += (wantSpd - speed) * Math.min(1, safeDt * 2.2);
          u = (u + (speed * safeDt) / totalLen) % 1;
          if (nextDist > 26) lastStopStation = null;
        }
      }

      // Apply animated sliding door offsets!
      for (let i = 0; i < allDoors.length; i++) {
        const d = allDoors[i];
        d.mesh.position.x = d.baseX + (d.openX - d.baseX) * doorProg;
      }

      // Pose train cleanly along curve tangent
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      trainPos.set(p.x, Math.sin(t * 10) * (speed > 0.5 ? 0.006 : 0), p.z);
      trainYaw = Math.atan2(-tan.z, tan.x);
      trainGrp.position.copy(trainPos);
      trainGrp.rotation.y = trainYaw;

      // Sync riding player inside the panoramic carriage!
      if (riding && player && camera) {
        const offX = tan.x * 2.2;
        const offZ = tan.z * 2.2;
        player.setPose(trainPos.x + offX, trainPos.z + offZ);
        camera.position.set(trainPos.x + offX, trainPos.y + 1.98, trainPos.z + offZ);
        camera.rotation.set(player.getPitch ? player.getPitch() : -0.04, player.getYaw ? player.getYaw() : trainYaw, 0);
      }

      // Crossing warning & barriers when near Central Street Crossing (0, 14.5)
      const crossDist = Math.hypot(trainPos.x - 0, trainPos.z - 14.5);
      const crossingWarning = crossDist < 36;
      const gatesDown = crossDist < 26;
      const trainDist = player ? Math.hypot(player.pos.x - trainPos.x, player.pos.z - trainPos.z) : 999;
      return { crossingWarning, gatesDown, trainDist, state, currentStation, doorProg, riding, speed, trainGrp };
    }

    return {
      update,
      train: trainGrp,
      curve,
      isRiding: () => riding,
      getState: () => ({ state, currentStation, doorProg, riding, speed, pos: [trainPos.x, trainPos.y, trainPos.z] }),
      setRiding
    };
  }

  return { build };
})();
