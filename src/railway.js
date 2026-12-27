/* Realistic non-blocky coastal railway: ballast, sleepers, high-metalness Vignoles rails,
 * curved-arch Shiokaze station shelter, animated crossing barriers w/ dynamic collision,
 * and a smoothly rounded 2-car Enoden-inspired coastal train with glowing headlights & interior. */
window.RailwayBuilder = (() => {
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;

  const TRACK_Z = 14.5;
  const TRACK_X_MIN = -86;
  const TRACK_X_MAX = 86;
  const RAIL_HALF = 0.62;
  const BALLAST_TOP_Y = 0.11;
  const SLEEPER_TOP_Y = 0.16;
  const RAIL_TOP_Y = 0.24;
  const CATENARY_Y = 4.65;

  const CROSSING_HALF_W = 4.2;
  const CYCLE_DURATION = 28.0;
  const TRAIN_RUN_START = 10.4;
  const TRAIN_RUN_END = 22.8;
  const TRAIN_START_X = -85;
  const TRAIN_END_X = 85;
  const WARN_START = 8.4;
  const WARN_END = 19.8;
  const GATE_DOWN_START = 9.0;
  const GATE_UP_START = 17.9;

  const CAR_LEN = 9.6;
  const CAR_GAP = 0.72;
  const CAR_OFFSET = (CAR_LEN + CAR_GAP) * 0.5;
  const TRAIN_HALF_LEN = CAR_LEN + CAR_GAP * 0.5 + 0.55;
  const CAR_W = 2.34;
  const WHEEL_R = 0.34;

  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function makeTex(canvas, rx = 1, ry = 1, wrap = true, srgb = true) {
    const t = new THREE.CanvasTexture(canvas);
    if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    t.anisotropy = 4;
    if (srgb && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function gravelTex(rx = 26, ry = 2.2) {
    const c = makeCanvas(512, 256), g = c.getContext('2d'), r = seeded(3141);
    g.fillStyle = '#6f6c66';
    g.fillRect(0, 0, 512, 256);
    const cols = ['#8a857c', '#5b5955', '#9e978b', '#4d4a46', '#7b746a', '#b1a99c', '#635f5a'];
    for (let i = 0; i < 4200; i++) {
      const x = r() * 512, y = r() * 256;
      const rw = 2 + r() * 5.2, rh = 1.6 + r() * 4.2;
      g.save();
      g.translate(x, y);
      g.rotate(r() * Math.PI);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.beginPath();
      g.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(20,18,16,0.22)';
      g.fillRect(-rw * 0.5, rh * 0.25, rw, rh * 0.45);
      g.restore();
    }
    // Slight warm iron-oxide rust streaks near rail corridor
    const rg1 = g.createLinearGradient(0, 62, 0, 108);
    rg1.addColorStop(0, 'rgba(92,62,42,0)');
    rg1.addColorStop(0.5, 'rgba(92,62,42,0.22)');
    rg1.addColorStop(1, 'rgba(92,62,42,0)');
    g.fillStyle = rg1; g.fillRect(0, 62, 512, 46);
    const rg2 = g.createLinearGradient(0, 148, 0, 194);
    rg2.addColorStop(0, 'rgba(92,62,42,0)');
    rg2.addColorStop(0.5, 'rgba(92,62,42,0.22)');
    rg2.addColorStop(1, 'rgba(92,62,42,0)');
    g.fillStyle = rg2; g.fillRect(0, 148, 512, 46);
    return makeTex(c, rx, ry, true, true);
  }

  function gravelBumpTex(rx = 26, ry = 2.2) {
    const c = makeCanvas(256, 128), g = c.getContext('2d'), r = seeded(3142);
    g.fillStyle = '#606060';
    g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 2400; i++) {
      const v = 90 + Math.floor(r() * 155);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.beginPath();
      g.ellipse(r() * 256, r() * 128, 1.5 + r() * 3, 1.2 + r() * 2.5, r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return makeTex(c, rx, ry, true, false);
  }

  function tactileYellowTex(rx = 24, ry = 1) {
    const c = makeCanvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#e8b91f';
    g.fillRect(0, 0, 128, 128);
    // Subtle tile seam
    g.strokeStyle = 'rgba(110,78,0,0.42)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 124, 124);
    // Raised dot pattern (Japanese tenji blocks)
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = 19 + col * 30, cy = 19 + row * 30;
        g.fillStyle = 'rgba(120,86,4,0.48)';
        g.beginPath(); g.arc(cx + 1.5, cy + 2, 8.2, 0, Math.PI * 2); g.fill();
        const gr = g.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 8);
        gr.addColorStop(0, '#ffe46a');
        gr.addColorStop(0.65, '#f2c124');
        gr.addColorStop(1, '#c9970e');
        g.fillStyle = gr;
        g.beginPath(); g.arc(cx, cy, 7.6, 0, Math.PI * 2); g.fill();
      }
    }
    return makeTex(c, rx, ry, true, true);
  }

  function concreteSlabTex(rx = 4, ry = 2) {
    const c = makeCanvas(256, 256), g = c.getContext('2d'), r = seeded(4099);
    g.fillStyle = '#b9b8b2';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4800; i++) {
      const v = 148 + Math.floor(r() * 58);
      g.fillStyle = `rgba(${v},${v - 1},${v - 4},0.28)`;
      g.fillRect(r() * 256, r() * 256, 2, 2);
    }
    g.strokeStyle = 'rgba(72,72,68,0.45)';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 253, 253);
    g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.stroke();
    return makeTex(c, rx, ry, true, true);
  }

  function timetableTex() {
    const c = makeCanvas(512, 384), g = c.getContext('2d');
    g.fillStyle = '#f6f1e4';
    g.fillRect(0, 0, 512, 384);
    g.fillStyle = '#2d5a46';
    g.fillRect(0, 0, 512, 68);
    g.fillStyle = '#d8ae48';
    g.fillRect(0, 68, 512, 7);
    g.fillStyle = '#fff9eb';
    g.font = 'bold 30px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('しおかぜ駅  時刻表', 256, 36);
    g.font = '600 15px system-ui, sans-serif';
    g.fillStyle = '#dcece3';
    g.fillText('SHIOKAZE STA. — COASTAL LINE TIMETABLE', 256, 58);

    const rows = [
      ['06', '12  28  44  58'],
      ['07', '08  22  36  50'],
      ['08', '05  18  32  46  59'],
      ['10', '14  30  46'],
      ['12', '04  20  36  52'],
      ['15', '08  24  40  55'],
      ['17', '06  18  30  44  56'],
      ['18', '10  24  38  52'],
      ['20', '08  28  48'],
      ['22', '10  34']
    ];
    rows.forEach(([hr, mins], idx) => {
      const y = 92 + idx * 27;
      g.fillStyle = idx % 2 === 0 ? 'rgba(53,100,79,0.08)' : 'rgba(255,255,255,0.45)';
      g.fillRect(18, y, 476, 24);
      g.fillStyle = idx === 6 || idx === 7 ? '#b94432' : '#2d5a46';
      g.fillRect(18, y, 56, 24);
      g.fillStyle = '#fff';
      g.font = 'bold 16px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(hr, 46, y + 17);
      g.fillStyle = '#24302a';
      g.font = '600 16px monospace';
      g.textAlign = 'left';
      g.fillText(mins, 92, y + 17);
    });
    g.fillStyle = '#c8553d';
    g.font = '600 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText('● 江ノ島・鎌倉方面 / Enoshima–Kamakura  •  Every ~28s', 256, 371);
    return makeTex(c, 1, 1, false, true);
  }

  function headmarkTex() {
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 12, 128, 128, 124);
    gr.addColorStop(0, '#fff7e0');
    gr.addColorStop(0.75, '#f0e2c2');
    gr.addColorStop(1, '#c89b3c');
    g.fillStyle = gr;
    g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#35644f';
    g.lineWidth = 14;
    g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.fillStyle = '#fdf8ec'; g.fill(); g.stroke();
    // Stylized coastal wave arc
    g.fillStyle = '#3b7fa1';
    g.beginPath();
    g.moveTo(34, 166);
    g.quadraticCurveTo(96, 134, 128, 160);
    g.quadraticCurveTo(166, 186, 222, 152);
    g.lineTo(222, 200);
    g.arc(128, 128, 96, 0.36 * Math.PI, 0.64 * Math.PI, false);
    g.closePath();
    g.fill();
    g.fillStyle = '#2d5a46';
    g.font = 'bold 54px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('潮風', 128, 104);
    g.fillStyle = '#c8553d';
    g.font = 'bold 20px system-ui, sans-serif';
    g.fillText('SHIOKAZE', 128, 152);
    return makeTex(c, 1, 1, false, true);
  }

  function rollsignTex(textJp, textEn) {
    const c = makeCanvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#18221e';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#ffe5a8';
    g.font = 'bold 28px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(textJp, 128, 32);
    g.fillStyle = '#ffd06b';
    g.font = '600 13px system-ui, sans-serif';
    g.fillText(textEn, 128, 52);
    return makeTex(c, 1, 1, false, true);
  }

  function nextStationBarTex() {
    const c = makeCanvas(512, 64), g = c.getContext('2d');
    g.fillStyle = '#2f5a46';
    g.fillRect(0, 0, 512, 64);
    g.fillStyle = '#d8ae48';
    g.fillRect(0, 0, 512, 6);
    g.fillStyle = '#f8f2e4';
    g.font = 'bold 24px Georgia, serif';
    g.textAlign = 'left';
    g.fillText('← 稲村海岸', 22, 41);
    g.textAlign = 'right';
    g.fillText('海辺町 →', 490, 41);
    g.textAlign = 'center';
    g.fillStyle = '#f4c85b';
    g.font = 'bold 18px system-ui, sans-serif';
    g.fillText('•  海岸線  •', 256, 40);
    return makeTex(c, 1, 1, false, true);
  }

  function clockFaceTex() {
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#fcf8ee';
    g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2d4b3f';
    g.lineWidth = 10;
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const inner = i % 3 === 0 ? 84 : 96;
      g.strokeStyle = '#222826';
      g.lineWidth = i % 3 === 0 ? 7 : 3.5;
      g.beginPath();
      g.moveTo(128 + Math.sin(a) * inner, 128 - Math.cos(a) * inner);
      g.lineTo(128 + Math.sin(a) * 108, 128 - Math.cos(a) * 108);
      g.stroke();
    }
    return makeTex(c, 1, 1, false, true);
  }

  function crossbuckTex() {
    const c = makeCanvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#f7f5ef';
    g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#232629';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 248, 56);
    g.fillStyle = '#c83e2e';
    g.fillRect(10, 10, 22, 44);
    g.fillRect(224, 10, 22, 44);
    g.fillStyle = '#232629';
    g.font = 'bold 28px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('踏 切', 128, 33);
    return makeTex(c, 1, 1, false, true);
  }

  function buildTrack(group) {
    const totalLen = TRACK_X_MAX - TRACK_X_MIN;

    // 1. Sculpted trapezoidal gravel ballast bed via ExtrudeGeometry
    const bShape = new THREE.Shape();
    bShape.moveTo(-2.12, -0.02);
    bShape.lineTo(-1.18, BALLAST_TOP_Y);
    bShape.quadraticCurveTo(0, BALLAST_TOP_Y + 0.015, 1.18, BALLAST_TOP_Y);
    bShape.lineTo(2.12, -0.02);
    bShape.closePath();

    const ballastGeo = new THREE.ExtrudeGeometry(bShape, {
      depth: totalLen,
      bevelEnabled: false,
      curveSegments: 8
    });
    // Map extrusion Z -> world X
    ballastGeo.translate(0, 0, -totalLen * 0.5);
    ballastGeo.rotateY(Math.PI * 0.5);

    const ballastMat = new THREE.MeshStandardMaterial({
      map: gravelTex(28, 1.6),
      bumpMap: gravelBumpTex(28, 1.6),
      bumpScale: 0.055,
      roughness: 0.96,
      metalness: 0.02
    });
    const ballast = new THREE.Mesh(ballastGeo, ballastMat);
    ballast.position.set(0, 0, TRACK_Z);
    ballast.receiveShadow = true;
    group.add(ballast);

    // 2. Beveled wooden sleepers via InstancedMesh (skip concrete crossing deck)
    const sShape = new THREE.Shape();
    sShape.moveTo(-1.12, 0);
    sShape.lineTo(1.12, 0);
    sShape.lineTo(1.09, 0.068);
    sShape.lineTo(-1.09, 0.068);
    sShape.closePath();
    const sleeperGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 0.19,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    sleeperGeo.translate(0, 0, -0.095);
    const sleeperMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#68503c', 2, 1),
      color: 0x8a7058,
      roughness: 0.91,
      metalness: 0.04
    });

    const positions = [];
    for (let x = TRACK_X_MIN + 0.6; x <= TRACK_X_MAX - 0.6; x += 0.62) {
      if (Math.abs(x) < CROSSING_HALF_W - 0.15) continue;
      positions.push(x);
    }
    const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, positions.length);
    sleepers.receiveShadow = true;
    sleepers.castShadow = false;

    const plateGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.024, 6);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x3b3d40, metalness: 0.72, roughness: 0.62 });
    const plates = new THREE.InstancedMesh(plateGeo, plateMat, positions.length * 2);

    const dummy = new THREE.Object3D();
    const rand = seeded(9001);
    const tmpCol = new THREE.Color();
    positions.forEach((x, idx) => {
      dummy.position.set(x, BALLAST_TOP_Y - 0.015, TRACK_Z);
      dummy.rotation.set(0, (rand() - 0.5) * 0.018, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleepers.setMatrixAt(idx, dummy.matrix);
      const shade = 0.84 + rand() * 0.28;
      tmpCol.setRGB(shade, shade * 0.95, shade * 0.88);
      sleepers.setColorAt(idx, tmpCol);

      // Tie plates under each rail
      [-RAIL_HALF, RAIL_HALF].forEach((rz, side) => {
        dummy.position.set(x, SLEEPER_TOP_Y - 0.002, TRACK_Z + rz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        plates.setMatrixAt(idx * 2 + side, dummy.matrix);
      });
    });
    sleepers.instanceMatrix.needsUpdate = true;
    if (sleepers.instanceColor) sleepers.instanceColor.needsUpdate = true;
    plates.instanceMatrix.needsUpdate = true;
    group.add(sleepers);
    group.add(plates);

    // 3. Twin non-blocky Vignoles steel rails (weathered foot/web + sky-reflecting steel head!)
    const webShape = new THREE.Shape();
    webShape.moveTo(-0.072, 0);
    webShape.lineTo(0.072, 0);
    webShape.lineTo(0.064, 0.014);
    webShape.quadraticCurveTo(0.018, 0.022, 0.016, 0.062);
    webShape.lineTo(-0.016, 0.062);
    webShape.quadraticCurveTo(-0.018, 0.022, -0.064, 0.014);
    webShape.closePath();

    const webGeo = new THREE.ExtrudeGeometry(webShape, { depth: totalLen, bevelEnabled: false });
    webGeo.translate(0, 0, -totalLen * 0.5);
    webGeo.rotateY(Math.PI * 0.5);
    const webMat = new THREE.MeshStandardMaterial({
      color: 0x5c5b58,
      metalness: 0.72,
      roughness: 0.54
    });

    const headShape = new THREE.Shape();
    headShape.moveTo(-0.036, 0.060);
    headShape.lineTo(0.036, 0.060);
    headShape.quadraticCurveTo(0.044, 0.088, 0.026, 0.095);
    headShape.lineTo(-0.026, 0.095);
    headShape.quadraticCurveTo(-0.044, 0.088, -0.036, 0.060);
    headShape.closePath();

    const headGeo = new THREE.ExtrudeGeometry(headShape, { depth: totalLen, bevelEnabled: false, curveSegments: 8 });
    headGeo.translate(0, 0, -totalLen * 0.5);
    headGeo.rotateY(Math.PI * 0.5);
    // Required high-metalness sky-reflecting steel rail spec
    const railHeadMat = new THREE.MeshStandardMaterial({
      color: 0xe2eaf2,
      metalness: 0.92,
      roughness: 0.22
    });

    [-RAIL_HALF, RAIL_HALF].forEach((offset) => {
      const baseY = SLEEPER_TOP_Y - 0.014;
      const web = new THREE.Mesh(webGeo, webMat);
      web.position.set(0, baseY, TRACK_Z + offset);
      web.receiveShadow = true;
      group.add(web);

      const head = new THREE.Mesh(headGeo, railHeadMat);
      head.position.set(0, baseY, TRACK_Z + offset);
      head.castShadow = true;
      head.receiveShadow = true;
      group.add(head);
    });

    // 4. Concrete pedestrian crossing deck (X = -4.2..4.2) with beveled ramps & flangeway grooves
    const deckMat = new THREE.MeshStandardMaterial({
      map: concreteSlabTex(4, 2),
      bumpMap: PT.asphaltBump(3, 2),
      bumpScale: 0.02,
      roughness: 0.84,
      metalness: 0.05
    });
    const grooveMat = new THREE.MeshStandardMaterial({ color: 0x26282a, roughness: 0.9, metalness: 0.2 });

    // Center slab between rails
    const cWidth = CROSSING_HALF_W * 2;
    const centerDeckShape = new THREE.Shape();
    centerDeckShape.moveTo(-(RAIL_HALF - 0.095), 0);
    centerDeckShape.lineTo((RAIL_HALF - 0.095), 0);
    centerDeckShape.lineTo((RAIL_HALF - 0.095), RAIL_TOP_Y - 0.008);
    centerDeckShape.lineTo(-(RAIL_HALF - 0.095), RAIL_TOP_Y - 0.008);
    centerDeckShape.closePath();
    const centerGeo = new THREE.ExtrudeGeometry(centerDeckShape, { depth: cWidth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    centerGeo.translate(0, 0, -cWidth * 0.5);
    centerGeo.rotateY(Math.PI * 0.5);
    const centerDeck = new THREE.Mesh(centerGeo, deckMat);
    centerDeck.position.set(0, 0, TRACK_Z);
    centerDeck.receiveShadow = true;
    group.add(centerDeck);

    // Outer sloped concrete aprons (North & South)
    [-1, 1].forEach((dir) => {
      const aShape = new THREE.Shape();
      const inner = RAIL_HALF + 0.068;
      const mid = 1.48;
      const outer = 2.18;
      aShape.moveTo(inner * dir, 0);
      aShape.lineTo(outer * dir, 0);
      aShape.lineTo(outer * dir, 0.025);
      aShape.lineTo(mid * dir, RAIL_TOP_Y - 0.02);
      aShape.lineTo(inner * dir, RAIL_TOP_Y - 0.008);
      aShape.closePath();
      const apronGeo = new THREE.ExtrudeGeometry(aShape, { depth: cWidth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
      apronGeo.translate(0, 0, -cWidth * 0.5);
      apronGeo.rotateY(Math.PI * 0.5);
      const apron = new THREE.Mesh(apronGeo, deckMat);
      apron.position.set(0, 0, TRACK_Z);
      apron.receiveShadow = true;
      group.add(apron);

      // Dark recessed flangeway slot line
      const slot = new THREE.Mesh(new THREE.BoxGeometry(cWidth, 0.06, 0.075), grooveMat);
      slot.position.set(0, RAIL_TOP_Y - 0.042, TRACK_Z + dir * (RAIL_HALF - 0.068));
      group.add(slot);

      // Crisp yellow safety stop bars on outer concrete edge
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(cWidth - 0.4, 0.012, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xf2c12e, roughness: 0.72, metalness: 0.04 })
      );
      stripe.position.set(0, 0.048, TRACK_Z + dir * 2.02);
      stripe.receiveShadow = true;
      group.add(stripe);

      // Tactile crossing guide strips on both pedestrian sides
      const tact = new THREE.Mesh(
        new THREE.BoxGeometry(cWidth - 1.2, 0.01, 0.24),
        new THREE.MeshStandardMaterial({ map: tactileYellowTex(10, 1), roughness: 0.72 })
      );
      tact.position.set(0, 0.028, TRACK_Z + dir * 2.38);
      tact.receiveShadow = true;
      group.add(tact);
    });

    // White crosswalk zebra bars inside crossing
    const zebraMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.78 });
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 0.92), zebraMat);
      bar.position.set(i * 1.02, RAIL_TOP_Y + 0.003, TRACK_Z);
      bar.receiveShadow = true;
      group.add(bar);
    }

    // 5. Overhead coastal catenary poles & curved sagging wires
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c686e, metalness: 0.58, roughness: 0.45 });
    const insMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e6, metalness: 0.22, roughness: 0.25 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x2c3236, metalness: 0.65, roughness: 0.45 });

    const poleXs = [-72, -54, -36, -18, 12, 30, 48, 66];
    const insProfile = [
      new THREE.Vector2(0.055, 0), new THREE.Vector2(0.085, 0.03),
      new THREE.Vector2(0.045, 0.06), new THREE.Vector2(0.085, 0.10),
      new THREE.Vector2(0.045, 0.14), new THREE.Vector2(0.075, 0.18),
      new THREE.Vector2(0.035, 0.22)
    ];
    const insGeo = new THREE.LatheGeometry(insProfile, 10);

    poleXs.forEach((px) => {
      const pz = TRACK_Z + 2.38;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 10), deckMat);
      base.position.set(px, 0.18, pz);
      group.add(base);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.125, 5.7, 10), poleMat);
      mast.position.set(px, 3.05, pz);
      mast.castShadow = true;
      group.add(mast);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), poleMat);
      cap.position.set(px, 5.9, pz);
      group.add(cap);

      // Curved steel cantilever bracket over track
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, 4.95, pz),
        new THREE.Vector3(px, 4.82, TRACK_Z + 0.9),
        new THREE.Vector3(px, CATENARY_Y + 0.05, TRACK_Z - 0.12)
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.032, 8, false), poleMat);
      group.add(arm);

      const braceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, 4.18, pz),
        new THREE.Vector3(px, 4.55, TRACK_Z + 1.0),
        new THREE.Vector3(px, CATENARY_Y + 0.62, TRACK_Z)
      ]);
      const brace = new THREE.Mesh(new THREE.TubeGeometry(braceCurve, 10, 0.024, 6, false), poleMat);
      group.add(brace);

      // Ribbed ceramic insulator
      const ins = new THREE.Mesh(insGeo, insMat);
      ins.rotation.x = Math.PI * 0.5;
      ins.position.set(px, CATENARY_Y + 0.62, TRACK_Z + 0.6);
      group.add(ins);

      if (Math.abs(px) <= 41) {
        WC.addCircle(px, pz, 0.28, { tag: 'catenary_pole' });
      }
    });

    // Contact wire (straight along pantograph height) + sagging messenger wire
    const contactWire = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, totalLen, 6), wireMat);
    contactWire.rotation.z = Math.PI * 0.5;
    contactWire.position.set(0, CATENARY_Y, TRACK_Z);
    group.add(contactWire);

    for (let i = 0; i < poleXs.length - 1; i++) {
      const x0 = poleXs[i], x1 = poleXs[i + 1], xm = (x0 + x1) * 0.5;
      const sag = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, CATENARY_Y + 0.62, TRACK_Z),
        new THREE.Vector3(xm, CATENARY_Y + 0.28, TRACK_Z),
        new THREE.Vector3(x1, CATENARY_Y + 0.62, TRACK_Z)
      ]);
      const mw = new THREE.Mesh(new THREE.TubeGeometry(sag, 14, 0.01, 6, false), wireMat);
      group.add(mw);

      // Vertical dropper wires
      for (let d = 1; d <= 3; d++) {
        const dx = lerp(x0, x1, d / 4);
        const topY = sag.getPoint(d / 4).y;
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, topY - CATENARY_Y, 4), wireMat);
        drop.position.set(dx, (topY + CATENARY_Y) * 0.5, TRACK_Z);
        group.add(drop);
      }
    }
  }

  function buildStation(group, cycleRef) {
    // Platform exact bounds: X = -30.5..-13.5, Z = 9.6..12.6, top Y = 0.36
    const X_MIN = -30.5, X_MAX = -13.5;
    const Z_MIN = 9.6, Z_MAX = 12.6;
    const W = X_MAX - X_MIN; // 17.0
    const D = Z_MAX - Z_MIN; // 3.0
    const CX = (X_MIN + X_MAX) * 0.5; // -22.0
    const CZ = (Z_MIN + Z_MAX) * 0.5; // 11.1
    const TOP_Y = 0.36;

    const concreteMat = new THREE.MeshStandardMaterial({
      map: concreteSlabTex(7, 2),
      bumpMap: PT.asphaltBump(5, 2),
      bumpScale: 0.018,
      roughness: 0.85,
      metalness: 0.04
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(5, 1),
      bumpMap: PT.stoneBump(5, 1),
      bumpScale: 0.025,
      roughness: 0.9
    });
    const sageSteel = new THREE.MeshStandardMaterial({ color: 0x35644f, metalness: 0.42, roughness: 0.42 });
    const darkSteel = new THREE.MeshStandardMaterial({ color: 0x333a3d, metalness: 0.62, roughness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#9e744e', 2, 1),
      roughness: 0.72,
      metalness: 0.04
    });

    // Recessed masonry base wall
    const baseWall = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, TOP_Y - 0.07, D - 0.16), wallMat);
    baseWall.position.set(CX, (TOP_Y - 0.07) * 0.5, CZ - 0.04);
    baseWall.receiveShadow = true;
    baseWall.castShadow = true;
    group.add(baseWall);

    // Beveled overhanging concrete coping deck
    const deckShape = new THREE.Shape();
    deckShape.moveTo(-D * 0.5, 0);
    deckShape.lineTo(D * 0.5, 0);
    deckShape.lineTo(D * 0.5, 0.085);
    deckShape.lineTo(-D * 0.5, 0.085);
    deckShape.closePath();
    const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
      depth: W,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2
    });
    deckGeo.translate(0, 0, -W * 0.5);
    deckGeo.rotateY(Math.PI * 0.5);
    const deck = new THREE.Mesh(deckGeo, concreteMat);
    deck.position.set(CX, TOP_Y - 0.105, CZ);
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);

    // East access ramp sloping down smoothly to ground Y=0
    const rampShape = new THREE.Shape();
    rampShape.moveTo(0, 0);
    rampShape.lineTo(1.7, 0);
    rampShape.lineTo(0, TOP_Y);
    rampShape.closePath();
    const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 2.1, bevelEnabled: false });
    rampGeo.translate(0, 0, -1.05);
    const ramp = new THREE.Mesh(rampGeo, concreteMat);
    ramp.position.set(X_MAX, 0, CZ - 0.18);
    ramp.receiveShadow = true;
    group.add(ramp);

    // Subtle platform-front warning painted strip + Yellow tactile paving edge (tenji blocks)
    const tactMat = new THREE.MeshStandardMaterial({
      map: tactileYellowTex(22, 1),
      roughness: 0.68,
      metalness: 0.05
    });
    const tactGeo = new THREE.BoxGeometry(W - 0.35, 0.018, 0.36);
    const tact = new THREE.Mesh(tactGeo, tactMat);
    tact.position.set(CX, TOP_Y + 0.004, Z_MAX - 0.28);
    tact.receiveShadow = true;
    group.add(tact);

    // Safety tubular steel handrail along back edge (leaving central entrance open at X=-24..-18)
    function addRailSegment(x0, x1, z) {
      const len = x1 - x0;
      const mid = (x0 + x1) * 0.5;
      const numPosts = Math.max(2, Math.round(len / 1.8) + 1);
      for (let i = 0; i < numPosts; i++) {
        const px = lerp(x0, x1, i / (numPosts - 1));
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.92, 8), sageSteel);
        post.position.set(px, TOP_Y + 0.46, z);
        post.castShadow = true;
        group.add(post);
      }
      const topCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, TOP_Y + 0.88, z),
        new THREE.Vector3(x0 + 0.06, TOP_Y + 0.94, z),
        new THREE.Vector3(x1 - 0.06, TOP_Y + 0.94, z),
        new THREE.Vector3(x1, TOP_Y + 0.88, z)
      ]);
      const topBar = new THREE.Mesh(new THREE.TubeGeometry(topCurve, 12, 0.028, 8, false), sageSteel);
      group.add(topBar);
      const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, len, 6), sageSteel);
      midBar.rotation.z = Math.PI * 0.5;
      midBar.position.set(mid, TOP_Y + 0.48, z);
      group.add(midBar);
      WC.addBoxCenter(mid, z, len, 0.2, { tag: 'station_rail' });
    }
    addRailSegment(-30.1, -26.8, Z_MIN + 0.16);
    addRailSegment(-17.2, -13.9, Z_MIN + 0.16);

    // --- Curved-arch waiting shelter roof ---
    const shX0 = -26.8, shX1 = -17.2;
    const shLen = shX1 - shX0; // 9.6
    const shCX = (shX0 + shX1) * 0.5; // -22.0
    const shBackZ = 9.96;
    const shFrontZ = 11.96;
    const shMidZ = (shBackZ + shFrontZ) * 0.5; // 10.96
    const roofEaveY = TOP_Y + 2.52;

    // Curved steel support columns with base flanges & curved ribs
    const colXs = [-26.2, -23.4, -20.6, -17.8];
    colXs.forEach((cx) => {
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.08, 12), darkSteel);
      flange.position.set(cx, TOP_Y + 0.04, shBackZ + 0.18);
      group.add(flange);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.52, 12), sageSteel);
      post.position.set(cx, TOP_Y + 1.26, shBackZ + 0.18);
      post.castShadow = true;
      group.add(post);

      // Curved gusset cantilever arch supporting the vaulted roof
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, TOP_Y + 1.85, shBackZ + 0.18),
        new THREE.Vector3(cx, roofEaveY + 0.14, shBackZ + 0.55),
        new THREE.Vector3(cx, roofEaveY + 0.36, shMidZ),
        new THREE.Vector3(cx, roofEaveY + 0.08, shFrontZ + 0.14)
      ]);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(ribCurve, 18, 0.036, 8, false), sageSteel);
      rib.castShadow = true;
      group.add(rib);

      WC.addCircle(cx, shBackZ + 0.18, 0.18, { tag: 'shelter_col' });
    });

    // Smooth curved-arch roof extruded longitudinally
    const roofShape = new THREE.Shape();
    const rLeft = -1.28; // rear overhang relative to shMidZ
    const rRight = 1.38; // front overhang
    const rThick = 0.095;
    roofShape.moveTo(rLeft, -0.02);
    roofShape.quadraticCurveTo(0.02, 0.62, rRight, -0.08);
    roofShape.quadraticCurveTo(rRight + 0.08, -0.04, rRight + 0.04, rThick - 0.06);
    roofShape.quadraticCurveTo(0.02, 0.62 + rThick, rLeft - 0.04, rThick - 0.01);
    roofShape.quadraticCurveTo(rLeft - 0.08, -0.02, rLeft, -0.02);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: shLen + 0.8,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.025,
      bevelSegments: 3,
      curveSegments: 24
    });
    roofGeo.translate(0, 0, -(shLen + 0.8) * 0.5);
    roofGeo.rotateY(Math.PI * 0.5);

    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x3b6c57,
      roughness: 0.36,
      metalness: 0.42
    });
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.set(shCX, roofEaveY, shMidZ);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    group.add(roofMesh);

    // Warm wooden soffit arch liner inside roof
    const soffitShape = new THREE.Shape();
    soffitShape.moveTo(rLeft + 0.14, 0.01);
    soffitShape.quadraticCurveTo(0.02, 0.58, rRight - 0.14, -0.04);
    soffitShape.lineTo(rRight - 0.14, -0.01);
    soffitShape.quadraticCurveTo(0.02, 0.61, rLeft + 0.14, 0.04);
    soffitShape.closePath();
    const soffitGeo = new THREE.ExtrudeGeometry(soffitShape, { depth: shLen + 0.35, bevelEnabled: false, curveSegments: 22 });
    soffitGeo.translate(0, 0, -(shLen + 0.35) * 0.5);
    soffitGeo.rotateY(Math.PI * 0.5);
    const soffit = new THREE.Mesh(soffitGeo, woodMat);
    soffit.position.set(shCX, roofEaveY - 0.015, shMidZ);
    group.add(soffit);

    // Rear curved-frame windbreak glass panels
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xaad0de,
      metalness: 0.65,
      roughness: 0.14,
      transparent: true,
      opacity: 0.38
    });
    const panelSpans = [[-26.2, -23.4], [-20.6, -17.8]];
    panelSpans.forEach(([x0, x1]) => {
      const pw = x1 - x0 - 0.12;
      const pm = (x0 + x1) * 0.5;
      const gPane = new THREE.Mesh(new THREE.BoxGeometry(pw, 1.55, 0.03), glassMat);
      gPane.position.set(pm, TOP_Y + 1.24, shBackZ + 0.18);
      group.add(gPane);

      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.08, 0.06, 0.07), sageSteel);
      frameTop.position.set(pm, TOP_Y + 2.02, shBackZ + 0.18);
      group.add(frameTop);
      const frameBot = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.08, 0.06, 0.07), sageSteel);
      frameBot.position.set(pm, TOP_Y + 0.46, shBackZ + 0.18);
      group.add(frameBot);
    });

    // Overhead warm LED light tube + soft glow halo beneath shelter arch
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0xfff5de,
      emissive: 0xffd28c,
      emissiveIntensity: 1.65,
      roughness: 0.2
    });
    const ledTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 5.4, 10), ledMat);
    ledTube.rotation.z = Math.PI * 0.5;
    ledTube.position.set(shCX, roofEaveY + 0.16, shMidZ);
    group.add(ledTube);

    [-23.6, -22.0, -20.4].forEach((lx) => {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: PT.glowTex('255,214,148'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      }));
      halo.position.set(lx, roofEaveY + 0.05, shMidZ);
      halo.scale.set(2.4, 1.5, 1);
      group.add(halo);
    });

    // --- Wooden slatted bench under shelter ---
    const benchGroup = new THREE.Group();
    benchGroup.position.set(-22.0, TOP_Y, 10.62);
    const benchLen = 3.2;
    // Scrolled cast-iron leg frames
    const legShape = new THREE.Shape();
    legShape.moveTo(-0.24, 0);
    legShape.lineTo(-0.18, 0);
    legShape.quadraticCurveTo(-0.15, 0.34, -0.22, 0.42);
    legShape.lineTo(0.22, 0.42);
    legShape.quadraticCurveTo(0.16, 0.3, 0.22, 0);
    legShape.lineTo(0.28, 0);
    legShape.quadraticCurveTo(0.22, 0.34, 0.24, 0.48);
    legShape.lineTo(-0.20, 0.48);
    legShape.lineTo(-0.28, 0.84);
    legShape.lineTo(-0.34, 0.82);
    legShape.lineTo(-0.26, 0.44);
    legShape.closePath();
    const legGeo = new THREE.ExtrudeGeometry(legShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 });
    legGeo.translate(0, 0, -0.03);
    legGeo.rotateY(Math.PI * 0.5);
    [-1.32, 0, 1.32].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, darkSteel);
      leg.position.set(lx, 0, 0);
      leg.castShadow = true;
      benchGroup.add(leg);
    });
    // Seat slats
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(benchLen, 0.04, 0.095), woodMat);
      slat.position.set(0, 0.46, -0.14 + i * 0.11);
      slat.castShadow = true;
      benchGroup.add(slat);
    }
    // Backrest slats
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(benchLen, 0.095, 0.04), woodMat);
      slat.position.set(0, 0.58 + i * 0.11, -0.24 - i * 0.025);
      slat.rotation.x = -0.22;
      slat.castShadow = true;
      benchGroup.add(slat);
    }
    group.add(benchGroup);
    WC.addBoxCenter(-22.0, 10.62, benchLen, 0.65, { tag: 'bench' });

    // --- Station vending machine with warm emissive glow ---
    const vmGroup = new THREE.Group();
    vmGroup.position.set(-28.4, TOP_Y, 10.35);
    const vmBodyShape = new THREE.Shape();
    vmBodyShape.moveTo(-0.46, 0);
    vmBodyShape.lineTo(0.46, 0);
    vmBodyShape.lineTo(0.46, 1.82);
    vmBodyShape.quadraticCurveTo(0.46, 1.9, 0.38, 1.9);
    vmBodyShape.lineTo(-0.38, 1.9);
    vmBodyShape.quadraticCurveTo(-0.46, 1.9, -0.46, 1.82);
    vmBodyShape.closePath();
    const vmBodyGeo = new THREE.ExtrudeGeometry(vmBodyShape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3 });
    vmBodyGeo.translate(0, 0, -0.31);
    const vmBody = new THREE.Mesh(vmBodyGeo, new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: 0.38, metalness: 0.18 }));
    vmBody.castShadow = true;
    vmBody.receiveShadow = true;
    vmGroup.add(vmBody);

    const vmTex = PT.vendingMachine();
    const vmFront = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 1.72),
      new THREE.MeshStandardMaterial({
        map: vmTex,
        emissiveMap: vmTex,
        emissive: 0xffeccf,
        emissiveIntensity: 0.68,
        roughness: 0.28
      })
    );
    vmFront.position.set(0, 0.96, 0.34);
    vmGroup.add(vmFront);

    const vmGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: PT.glowTex('255,226,184'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    }));
    vmGlow.position.set(0, 1.12, 0.68);
    vmGlow.scale.set(2.2, 2.4, 1);
    vmGroup.add(vmGlow);
    group.add(vmGroup);
    WC.addBoxCenter(-28.4, 10.35, 1.0, 0.72, { tag: 'vending_machine' });

    // --- Station signboard: PT.signBoard('しおかぜ','SHIOKAZE STA.') ---
    const signGroup = new THREE.Group();
    signGroup.position.set(-22.0, roofEaveY - 0.14, shFrontZ - 0.02);
    [-1.08, 1.08].forEach((sx) => {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), darkSteel);
      sp.position.set(sx, 0.38, 0);
      signGroup.add(sp);
    });
    const signFrameGeo = new THREE.BoxGeometry(2.68, 0.96, 0.14);
    const signFrame = new THREE.Mesh(signFrameGeo, sageSteel);
    signFrame.position.set(0, -0.02, 0);
    signFrame.castShadow = true;
    signGroup.add(signFrame);

    const sbTex = PT.signBoard('しおかぜ', 'SHIOKAZE STA.', '#f7f2e5', '#233830', '#35644f');
    const sbMat = new THREE.MeshStandardMaterial({
      map: sbTex,
      emissiveMap: sbTex,
      emissive: 0xfff8e6,
      emissiveIntensity: 0.32,
      roughness: 0.34
    });
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 0.84), sbMat);
    frontSign.position.set(0, -0.02, 0.075);
    signGroup.add(frontSign);
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(2.52, 0.84), sbMat);
    backSign.rotation.y = Math.PI;
    backSign.position.set(0, -0.02, -0.075);
    signGroup.add(backSign);

    const nsTex = nextStationBarTex();
    const nsMat = new THREE.MeshStandardMaterial({ map: nsTex, emissiveMap: nsTex, emissive: 0xe6f2e8, emissiveIntensity: 0.22, roughness: 0.38 });
    const nsBack = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.30, 0.12), sageSteel);
    nsBack.position.set(0, -0.60, 0);
    signGroup.add(nsBack);
    const nsF = new THREE.Mesh(new THREE.PlaneGeometry(2.50, 0.26), nsMat);
    nsF.position.set(0, -0.60, 0.066);
    signGroup.add(nsF);
    const nsB = new THREE.Mesh(new THREE.PlaneGeometry(2.50, 0.26), nsMat);
    nsB.rotation.y = Math.PI;
    nsB.position.set(0, -0.60, -0.066);
    signGroup.add(nsB);
    group.add(signGroup);

    // --- Double-sided round station clock with animated hands ---
    const clockGroup = new THREE.Group();
    clockGroup.position.set(-17.8, roofEaveY - 0.12, shFrontZ - 0.08);
    const clockBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 24), sageSteel);
    clockBody.rotation.x = Math.PI * 0.5;
    clockGroup.add(clockBody);

    const cfTex = clockFaceTex();
    const cfMat = new THREE.MeshStandardMaterial({ map: cfTex, emissiveMap: cfTex, emissive: 0xfff0cc, emissiveIntensity: 0.36, roughness: 0.25 });
    const cfF = new THREE.Mesh(new THREE.CircleGeometry(0.245, 24), cfMat);
    cfF.position.z = 0.064;
    clockGroup.add(cfF);
    const cfB = new THREE.Mesh(new THREE.CircleGeometry(0.245, 24), cfMat);
    cfB.rotation.y = Math.PI;
    cfB.position.z = -0.064;
    clockGroup.add(cfB);

    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.01), darkSteel);
    minHand.position.set(0, 0.06, 0.074);
    const minPivot = new THREE.Group();
    minPivot.add(minHand);
    clockGroup.add(minPivot);

    const hrHand = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.12, 0.01), darkSteel);
    hrHand.position.set(0, 0.04, 0.078);
    const hrPivot = new THREE.Group();
    hrPivot.add(hrHand);
    clockGroup.add(hrPivot);
    group.add(clockGroup);

    // --- Timetable pedestal interactable ---
    const ttX = -15.9, ttZ = 11.42;
    const ttGroup = new THREE.Group();
    ttGroup.position.set(ttX, TOP_Y, ttZ);
    const ttPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.38, 10), sageSteel);
    ttPost.position.y = 0.69;
    ttPost.castShadow = true;
    ttGroup.add(ttPost);
    const ttBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 12), darkSteel);
    ttBase.position.y = 0.03;
    ttGroup.add(ttBase);

    const ttHousing = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.78, 0.11), sageSteel);
    ttHousing.position.y = 1.48;
    ttHousing.castShadow = true;
    ttGroup.add(ttHousing);

    const ttTex = timetableTex();
    const ttFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.68),
      new THREE.MeshStandardMaterial({
        map: ttTex,
        emissiveMap: ttTex,
        emissive: 0xfff8e6,
        emissiveIntensity: 0.22,
        roughness: 0.32
      })
    );
    ttFace.position.set(0, 1.48, 0.06);
    ttGroup.add(ttFace);
    const ttFaceB = ttFace.clone();
    ttFaceB.rotation.y = Math.PI;
    ttFaceB.position.z = -0.06;
    ttGroup.add(ttFaceB);

    // Curved rain hood over timetable
    const hoodGeo = new THREE.CylinderGeometry(0.14, 0.14, 1.12, 12, 1, false, 0, Math.PI);
    hoodGeo.rotateZ(Math.PI * 0.5);
    const hood = new THREE.Mesh(hoodGeo, sageSteel);
    hood.position.set(0, 1.88, 0);
    ttGroup.add(hood);
    group.add(ttGroup);
    WC.addCircle(ttX, ttZ, 0.42, { tag: 'timetable' });

    const getScheduleMsg = () => {
      const ct = cycleRef.time;
      let eta = 0;
      if (ct < 14.9) eta = Math.max(1, Math.round(14.9 - ct));
      else if (ct <= 16.2) return 'The coastal Enoden train is arriving at Shiokaze Station right now!';
      else eta = Math.round((CYCLE_DURATION - ct) + 14.9);
      return `Next coastal train arrives at Shiokaze Station in ~${eta}s.`;
    };

    WC.addInteractable({
      id: 'station_timetable',
      type: 'info',
      x: ttX,
      y: TOP_Y,
      z: ttZ,
      radius: 2.35,
      label: 'Read Timetable',
      title: 'Shiokaze Station Timetable',
      subtitle: 'Enoden-style Coastal Line',
      icon: '🕒',
      prompt: 'Check train schedule',
      get message() { return getScheduleMsg(); },
      get text() { return getScheduleMsg(); },
      onInteract: () => getScheduleMsg()
    });

    // Small rounded cylindrical waste bin by west entrance
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.68, 12), new THREE.MeshStandardMaterial({ color: 0x3b5968, roughness: 0.45, metalness: 0.35 }));
    bin.position.set(-29.65, TOP_Y + 0.34, 10.35);
    bin.castShadow = true;
    group.add(bin);
    const binCap = new THREE.Mesh(new THREE.SphereGeometry(0.205, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkSteel);
    binCap.position.set(-29.65, TOP_Y + 0.66, 10.35);
    group.add(binCap);
    WC.addCircle(-29.65, 10.35, 0.25, { tag: 'station_bin' });

    return { minPivot, hrPivot };
  }

  function buildCrossingPoles(group) {
    const stripeTex = PT.crossingStripes();
    const poleMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.48, metalness: 0.25 });
    const darkMetal = new THREE.MeshStandardMaterial({ color: 0x262a2d, metalness: 0.62, roughness: 0.42 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xaaa9a2, roughness: 0.88 });
    const cbTex = crossbuckTex();
    const cbMat = new THREE.MeshStandardMaterial({ map: cbTex, roughness: 0.42 });
    const redGlowTex = PT.glowTex('255,48,38');

    const poles = [
      { x: -4.3, z: TRACK_Z - 2.2, dir: 1, faceZ: -1, id: 'north' },
      { x: 4.3, z: TRACK_Z + 2.2, dir: -1, faceZ: 1, id: 'south' }
    ];

    const refs = [];

    poles.forEach((p) => {
      const pg = new THREE.Group();
      pg.position.set(p.x, 0, p.z);

      // Octagonal concrete plinth base
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.32, 8), concreteMat);
      plinth.position.y = 0.16;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      pg.add(plinth);

      // Striped cylindrical pole
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.11, 3.65, 16), poleMat);
      pole.position.y = 2.02;
      pole.castShadow = true;
      pg.add(pole);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), darkMetal);
      cap.position.y = 3.85;
      pg.add(cap);

      // Crossbuck X sign
      const cbGroup = new THREE.Group();
      cbGroup.position.set(0, 3.22, p.faceZ * 0.12);
      if (p.faceZ > 0) cbGroup.rotation.y = Math.PI;
      [-0.68, 0.68].forEach((ang, i) => {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.21, 0.045), cbMat);
        blade.rotation.z = ang;
        blade.position.z = i * 0.025;
        blade.castShadow = true;
        cbGroup.add(blade);
      });
      // Also mirror rear side subtly
      const cbBack = cbGroup.clone();
      cbBack.rotation.y = p.faceZ > 0 ? 0 : Math.PI;
      cbBack.position.z = -p.faceZ * 0.12;
      pg.add(cbGroup);
      pg.add(cbBack);

      // Twin alternating blinking red round lamps + sun visors + glow halos
      const lamps = [];
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.92, 8), darkMetal);
      bar.rotation.z = Math.PI * 0.5;
      bar.position.set(0, 2.38, p.faceZ * 0.14);
      pg.add(bar);

      [-0.42, 0.42].forEach((lx) => {
        const lh = new THREE.Group();
        lh.position.set(lx, 2.38, p.faceZ * 0.20);

        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.12, 20), darkMetal);
        body.rotation.x = Math.PI * 0.5;
        lh.add(body);

        // Curved top visor sun-hood
        const visor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.19, 0.19, 0.22, 16, 1, true, -Math.PI * 0.5, Math.PI),
          darkMetal
        );
        visor.rotation.x = -Math.PI * 0.5;
        visor.position.z = p.faceZ * 0.12;
        lh.add(visor);

        const lensMat = new THREE.MeshStandardMaterial({
          color: 0x521210,
          emissive: 0xff2218,
          emissiveIntensity: 0.0,
          roughness: 0.18,
          metalness: 0.15
        });
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12), lensMat);
        lens.scale.set(1, 1, 0.42);
        lens.position.z = p.faceZ * 0.055;
        lh.add(lens);

        const lensBack = lens.clone();
        lensBack.position.z = -p.faceZ * 0.055;
        lh.add(lensBack);

        const haloMat = new THREE.SpriteMaterial({
          map: redGlowTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.0,
          depthWrite: false
        });
        const halo = new THREE.Sprite(haloMat);
        halo.position.z = p.faceZ * 0.22;
        halo.scale.set(1.25, 1.25, 1);
        lh.add(halo);

        const haloBack = new THREE.Sprite(haloMat);
        haloBack.position.z = -p.faceZ * 0.22;
        haloBack.scale.set(0.95, 0.95, 1);
        lh.add(haloBack);

        pg.add(lh);
        lamps.push({ lensMat, haloMat });
      });

      // Crossing bell chime dome mounted near top
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0xb7bcc0, metalness: 0.78, roughness: 0.28 }));
      bell.position.set(p.dir * 0.18, 2.95, 0);
      bell.rotation.z = -p.dir * 0.4;
      pg.add(bell);

      // Motorized barrier gearbox housing
      const boxGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.34, 14);
      boxGeo.rotateX(Math.PI * 0.5);
      const gearBox = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: 0x7b8285, metalness: 0.48, roughness: 0.45 }));
      gearBox.position.set(0, 1.05, 0);
      gearBox.castShadow = true;
      pg.add(gearBox);

      // Smoothly lowering striped barrier arm pivot
      const pivot = new THREE.Group();
      pivot.position.set(0, 1.05, p.faceZ * 0.21);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.18, 12), darkMetal);
      hub.rotation.x = Math.PI * 0.5;
      pivot.add(hub);

      const armLen = 8.45;
      const armGeo = new THREE.CylinderGeometry(0.036, 0.056, armLen, 12);
      armGeo.rotateZ(-p.dir * Math.PI * 0.5);
      armGeo.translate(p.dir * (armLen * 0.5 - 0.12), 0, 0);
      const arm = new THREE.Mesh(armGeo, new THREE.MeshStandardMaterial({
        map: PT.crossingStripes(),
        roughness: 0.44,
        metalness: 0.12
      }));
      arm.castShadow = true;
      pivot.add(arm);

      // Rounded tip bumper
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.38 }));
      tip.position.set(p.dir * (armLen - 0.12), 0, 0);
      pivot.add(tip);

      // Counterweight arm on opposite side
      const cwRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 8), darkMetal);
      cwRod.rotation.z = Math.PI * 0.5;
      cwRod.position.set(-p.dir * 0.46, 0, 0);
      pivot.add(cwRod);
      const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.36, 12), darkMetal);
      cw.rotation.z = Math.PI * 0.5;
      cw.position.set(-p.dir * 0.88, 0, 0);
      pivot.add(cw);

      // 3 glowing barrier LEDs along the arm
      const armLeds = [];
      [2.1, 4.4, 6.8].forEach((dist) => {
        const lm = new THREE.MeshStandardMaterial({ color: 0x4b1210, emissive: 0xff2c1f, emissiveIntensity: 0 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), lm);
        led.position.set(p.dir * dist, 0.068, 0);
        pivot.add(led);
        armLeds.push(lm);
      });

      // Start slightly raised
      pivot.rotation.z = p.dir * 1.46;
      pg.add(pivot);
      group.add(pg);

      WC.addCircle(p.x, p.z, 0.34, { tag: 'crossing_pole' });

      // Dynamic collision gate — ACTIVE ONLY while lowered!
      const blocker = WC.addBoxCenter(0, p.z, CROSSING_HALF_W * 2.02, 0.52, {
        id: `crossing_gate_${p.id}`,
        tag: 'crossing_gate',
        active: false
      });

      refs.push({ pivot, dir: p.dir, lamps, armLeds, blocker });
    });

    return refs;
  }

  function buildBogie(xOffset, wheelsOut) {
    const bogie = new THREE.Group();
    bogie.position.set(xOffset, RAIL_TOP_Y, 0);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.65, roughness: 0.48 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xc8d2da, metalness: 0.88, roughness: 0.25 });
    const springMat = new THREE.MeshStandardMaterial({ color: 0x3b4146, metalness: 0.58, roughness: 0.42 });

    // Sculpted flanged railway wheel via LatheGeometry
    const wProf = [
      new THREE.Vector2(0.02, -0.065),
      new THREE.Vector2(WHEEL_R + 0.032, -0.065), // inner flange
      new THREE.Vector2(WHEEL_R + 0.032, -0.042),
      new THREE.Vector2(WHEEL_R, -0.032),
      new THREE.Vector2(WHEEL_R, 0.055),          // tread
      new THREE.Vector2(0.02, 0.055)
    ];
    const wheelGeo = new THREE.LatheGeometry(wProf, 22);
    wheelGeo.rotateX(Math.PI * 0.5);

    [-0.96, 0.96].forEach((ax) => {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(ax, WHEEL_R, 0);

      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, RAIL_HALF * 2 + 0.28, 12), frameMat);
      axle.rotation.x = Math.PI * 0.5;
      axleGroup.add(axle);

      [-RAIL_HALF, RAIL_HALF].forEach((rz) => {
        const w = new THREE.Mesh(wheelGeo, steelMat);
        w.position.z = rz;
        if (rz < 0) w.rotation.y = Math.PI;
        w.castShadow = true;
        axleGroup.add(w);
      });

      bogie.add(axleGroup);
      wheelsOut.push(axleGroup);
    });

    // Side H-frames & coil springs
    [-RAIL_HALF - 0.16, RAIL_HALF + 0.16].forEach((sz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.16, 0.095), frameMat);
      beam.position.set(0, WHEEL_R + 0.06, sz);
      beam.castShadow = true;
      bogie.add(beam);

      // Coil suspension springs (stacked torus rings)
      [-0.22, 0.22].forEach((sx) => {
        for (let r = 0; r < 4; r++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.019, 6, 12), springMat);
          coil.rotation.x = Math.PI * 0.5;
          coil.position.set(sx, WHEEL_R + 0.14 + r * 0.042, sz);
          bogie.add(coil);
        }
      });

      // Axle bearing housings
      [-0.96, 0.96].forEach((ax) => {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.13, 12), frameMat);
        cap.rotation.x = Math.PI * 0.5;
        cap.position.set(ax, WHEEL_R, sz);
        bogie.add(cap);
      });
    });

    return bogie;
  }

  function buildTrainCar(isLeadEast, wheelsOut) {
    // Enoden palette: sage green #35644f, cream #f4eddc, gold stripe #d8ae48
    const car = new THREE.Group();
    const noseDir = isLeadEast ? 1 : -1;

    const sageMat = new THREE.MeshStandardMaterial({ color: 0x35644f, metalness: 0.22, roughness: 0.34 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4eddc, metalness: 0.12, roughness: 0.36 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd8ae48, metalness: 0.68, roughness: 0.26 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7b8589, metalness: 0.38, roughness: 0.44 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4dce0, metalness: 0.82, roughness: 0.22 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x262d30, metalness: 0.52, roughness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x16242c,
      metalness: 0.88,
      roughness: 0.10,
      transparent: true,
      opacity: 0.72
    });
    const innerGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe0a8,
      emissive: 0xffc670,
      emissiveIntensity: 0.92,
      roughness: 0.4
    });

    const bodyHalfW = CAR_W * 0.5; // 1.17
    const innerLen = CAR_LEN - 0.36; // slight bevel allowance

    // 1. Rounded lower sage-green body profile (ExtrudeGeometry along length -> smooth tumblehome!)
    const lowerShape = new THREE.Shape();
    lowerShape.moveTo(-bodyHalfW + 0.11, 0.78);
    lowerShape.lineTo(bodyHalfW - 0.11, 0.78);
    lowerShape.quadraticCurveTo(bodyHalfW + 0.02, 1.05, bodyHalfW, 1.88);
    lowerShape.lineTo(-bodyHalfW, 1.88);
    lowerShape.quadraticCurveTo(-bodyHalfW - 0.02, 1.05, -bodyHalfW + 0.11, 0.78);
    lowerShape.closePath();

    const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
      depth: innerLen,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.055,
      bevelSegments: 5,
      curveSegments: 16
    });
    lowerGeo.translate(0, 0, -innerLen * 0.5);
    lowerGeo.rotateY(Math.PI * 0.5);
    const lowerBody = new THREE.Mesh(lowerGeo, sageMat);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    car.add(lowerBody);

    // 2. Warm cream upper band with gentle inward slope toward eaves
    const upperShape = new THREE.Shape();
    upperShape.moveTo(-bodyHalfW, 1.86);
    upperShape.lineTo(bodyHalfW, 1.86);
    upperShape.quadraticCurveTo(bodyHalfW - 0.01, 2.55, bodyHalfW - 0.09, 3.06);
    upperShape.lineTo(-bodyHalfW + 0.09, 3.06);
    upperShape.quadraticCurveTo(-bodyHalfW + 0.01, 2.55, -bodyHalfW, 1.86);
    upperShape.closePath();

    const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
      depth: innerLen,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.048,
      bevelSegments: 5,
      curveSegments: 16
    });
    upperGeo.translate(0, 0, -innerLen * 0.5);
    upperGeo.rotateY(Math.PI * 0.5);
    const upperBody = new THREE.Mesh(upperGeo, creamMat);
    upperBody.castShadow = true;
    upperBody.receiveShadow = true;
    car.add(upperBody);

    // 3. Gleaming gold belt stripe wrapping completely around car waist
    const stripeShape = new THREE.Shape();
    stripeShape.moveTo(-bodyHalfW - 0.025, 1.82);
    stripeShape.lineTo(bodyHalfW + 0.025, 1.82);
    stripeShape.lineTo(bodyHalfW + 0.025, 1.91);
    stripeShape.lineTo(-bodyHalfW - 0.025, 1.91);
    stripeShape.closePath();
    const stripeGeo = new THREE.ExtrudeGeometry(stripeShape, {
      depth: innerLen + 0.04,
      bevelEnabled: true,
      bevelThickness: 0.165,
      bevelSize: 0.032,
      bevelSegments: 4
    });
    stripeGeo.translate(0, 0, -(innerLen + 0.04) * 0.5);
    stripeGeo.rotateY(Math.PI * 0.5);
    const stripeMesh = new THREE.Mesh(stripeGeo, goldMat);
    car.add(stripeMesh);

    // Lower thin gold trim pinstripe along skirt edge
    const lowTrim = new THREE.Mesh(new THREE.BoxGeometry(innerLen + 0.2, 0.04, CAR_W + 0.02), goldMat);
    lowTrim.position.set(0, 0.96, 0);
    car.add(lowTrim);

    // 4. Smooth rounded arched roof shell (curved barrel crown + rounded ends)
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-bodyHalfW + 0.03, 3.04);
    roofShape.quadraticCurveTo(-bodyHalfW + 0.12, 3.52, -0.35, 3.63);
    roofShape.quadraticCurveTo(0, 3.68, 0.35, 3.63);
    roofShape.quadraticCurveTo(bodyHalfW - 0.12, 3.52, bodyHalfW - 0.03, 3.04);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: innerLen - 0.06,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.035,
      bevelSegments: 6,
      curveSegments: 24
    });
    roofGeo.translate(0, 0, -(innerLen - 0.06) * 0.5);
    roofGeo.rotateY(Math.PI * 0.5);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.castShadow = true;
    roof.receiveShadow = true;
    car.add(roof);

    // Brushed aluminum drip rain gutters along eaves
    [-1, 1].forEach((side) => {
      const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, innerLen + 0.1, 8), trimMat);
      gutter.rotation.z = Math.PI * 0.5;
      gutter.position.set(0, 3.07, side * (bodyHalfW - 0.035));
      car.add(gutter);
    });

    // 5. Recessed dark reflective tinted side windows with warm golden interior glow
    const layoutWinXs = [-3.72, -1.02, 0.0, 1.02, 3.72];
    const layoutDoorXs = [-2.42, 2.42];

    [-1, 1].forEach((side) => {
      const faceZ = side * (bodyHalfW + 0.056);

      // Passenger windows with warm interior glow behind tinted glass
      layoutWinXs.forEach((wx) => {
        const wW = Math.abs(wx) > 3.2 ? 0.96 : 0.86;
        const wH = 0.82;

        // Warm lit interior backing plane slightly recessed inside outer bezel
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(wW - 0.06, wH - 0.06), innerGlowMat);
        glow.position.set(wx, 2.46, faceZ - side * 0.012);
        if (side < 0) glow.rotation.y = Math.PI;
        car.add(glow);

        // Seat silhouette bar inside window
        const seatBar = new THREE.Mesh(new THREE.BoxGeometry(wW - 0.1, 0.16, 0.018), new THREE.MeshStandardMaterial({ color: 0x5c3628, roughness: 0.8 }));
        seatBar.position.set(wx, 2.15, faceZ - side * 0.004);
        car.add(seatBar);

        // Dark reflective tinted glass flush-recessed in front of interior glow
        const glass = new THREE.Mesh(new THREE.PlaneGeometry(wW - 0.04, wH - 0.04), glassMat);
        glass.position.set(wx, 2.46, faceZ + side * 0.012);
        if (side < 0) glass.rotation.y = Math.PI;
        car.add(glass);

        // Brushed aluminum window frame bezel
        const fTop = new THREE.Mesh(new THREE.BoxGeometry(wW + 0.05, 0.048, 0.08), trimMat);
        fTop.position.set(wx, 2.46 + wH * 0.5, faceZ + side * 0.008);
        car.add(fTop);
        const fBot = fTop.clone();
        fBot.position.y = 2.46 - wH * 0.5;
        car.add(fBot);
        [-1, 1].forEach((es) => {
          const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.048, wH + 0.04, 0.08), trimMat);
          fSide.position.set(wx + es * wW * 0.5, 2.46, faceZ + side * 0.008);
          car.add(fSide);
        });
      });

      // Twin-leaf sliding passenger doors
      layoutDoorXs.forEach((dx) => {
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.98, 0.04), sageMat);
        doorFrame.position.set(dx, 1.88, faceZ - side * 0.006);
        car.add(doorFrame);
        const doorCream = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.08, 0.046), creamMat);
        doorCream.position.set(dx, 2.38, faceZ - side * 0.002);
        car.add(doorCream);
        // Center seam line
        const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.96, 0.056), darkMat);
        seam.position.set(dx, 1.88, faceZ + side * 0.004);
        car.add(seam);
        // Door windows
        [-0.27, 0.27].forEach((dw) => {
          const dGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.72), innerGlowMat);
          dGlow.position.set(dx + dw, 2.46, faceZ + side * 0.024);
          if (side < 0) dGlow.rotation.y = Math.PI;
          car.add(dGlow);
          const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.72), glassMat);
          dGlass.position.set(dx + dw, 2.46, faceZ + side * 0.032);
          if (side < 0) dGlass.rotation.y = Math.PI;
          car.add(dGlass);
        });
      });
    });

    // 6. Beveled / Rounded Cab Front Nose (facing noseDir along X)
    const cabX = noseDir * (CAR_LEN * 0.5 + 0.02);
    const noseFacing = noseDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    // Dual panoramic recessed cab windshields
    [-0.48, 0.48].forEach((wz) => {
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), innerGlowMat);
      wg.rotation.y = noseFacing;
      wg.position.set(cabX - noseDir * 0.03, 2.48, wz);
      car.add(wg);

      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), glassMat);
      gl.rotation.y = noseFacing;
      gl.position.set(cabX + noseDir * 0.01, 2.48, wz);
      car.add(gl);

      // Chrome bezel ring around windshield
      const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.045, 0.84), trimMat);
      bTop.position.set(cabX + noseDir * 0.016, 2.87, wz);
      car.add(bTop);
      const bBot = bTop.clone();
      bBot.position.y = 2.09;
      car.add(bBot);

      // Wiper blade
      const wiper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.48, 6), darkMat);
      wiper.position.set(cabX + noseDir * 0.03, 2.24, wz + noseDir * 0.14);
      wiper.rotation.x = 0.52 * (wz > 0 ? -1 : 1);
      car.add(wiper);
    });

    // Illuminated destination rollsign above windshields
    const rsTex = rollsignTex('江ノ島 ⇔ 鎌倉', 'SHIOKAZE COASTAL');
    const rs = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.22),
      new THREE.MeshStandardMaterial({ map: rsTex, emissiveMap: rsTex, emissive: 0xffe4a8, emissiveIntensity: 0.75 })
    );
    rs.rotation.y = noseFacing;
    rs.position.set(cabX + noseDir * 0.025, 3.04, 0);
    car.add(rs);

    // Sculpted circular headmark crest on front nose
    const hm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.27, 0.06, 24),
      goldMat
    );
    hm.rotation.z = Math.PI * 0.5;
    hm.position.set(cabX + noseDir * 0.055, 1.48, 0);
    car.add(hm);
    const hmFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.245, 24),
      new THREE.MeshStandardMaterial({ map: headmarkTex(), roughness: 0.28, metalness: 0.12 })
    );
    hmFace.rotation.y = noseFacing;
    hmFace.position.set(cabX + noseDir * 0.088, 1.48, 0);
    car.add(hmFace);

    // Sculpted cowcatcher bumper skirt + knuckle coupler
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, CAR_W - 0.18, 12), darkMat);
    skirt.rotation.x = Math.PI * 0.5;
    skirt.scale.set(0.65, 1, 0.85);
    skirt.position.set(cabX + noseDir * 0.04, 0.68, 0);
    car.add(skirt);

    const coupler = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.28), darkMat);
    coupler.position.set(cabX + noseDir * 0.24, 0.68, 0);
    car.add(coupler);

    // Lights: warm glowing headlights + additive glow halo sprites on front car; ruby tail lights on rear
    const halos = [];
    if (isLeadEast) {
      const hlGlowTex = PT.glowTex('255,232,175');
      [-0.68, 0.68].forEach((lz) => {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.12, 18), trimMat);
        bezel.rotation.z = Math.PI * 0.5;
        bezel.position.set(cabX + noseDir * 0.055, 1.56, lz);
        car.add(bezel);

        const lens = new THREE.Mesh(
          new THREE.SphereGeometry(0.12, 16, 12),
          new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffe09c, emissiveIntensity: 2.3, roughness: 0.12 })
        );
        lens.scale.set(0.48, 1, 1);
        lens.position.set(cabX + noseDir * 0.105, 1.56, lz);
        car.add(lens);

        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: hlGlowTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.78,
          depthWrite: false
        }));
        halo.position.set(cabX + noseDir * 0.36, 1.56, lz);
        halo.scale.set(1.9, 1.9, 1);
        car.add(halo);
        halos.push(halo);
      });

      // Soft volumetric headlight beam cone projecting ahead along the track
      const beamGeo = new THREE.ConeGeometry(1.75, 12.5, 20, 1, true);
      beamGeo.rotateZ(Math.PI * 0.5);
      beamGeo.translate(6.25, 0, 0);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xffe8b0,
        transparent: true,
        opacity: 0.068,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(cabX + 0.14, 1.54, 0);
      car.add(beam);

      // Center roof-mounted accent brow headlight
      const brow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.135, 0.18, 16), trimMat);
      brow.rotation.z = Math.PI * 0.5;
      brow.position.set(cabX - 0.14, 3.38, 0);
      car.add(brow);
      const browLens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffe09c, emissiveIntensity: 2.0 }));
      browLens.scale.set(0.45, 1, 1);
      browLens.position.set(cabX - 0.05, 3.38, 0);
      car.add(browLens);
    } else {
      const redTex = PT.glowTex('255,60,48');
      [-0.68, 0.68].forEach((lz) => {
        const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.1, 14), trimMat);
        bezel.rotation.z = Math.PI * 0.5;
        bezel.position.set(cabX + noseDir * 0.055, 1.56, lz);
        car.add(bezel);
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff4c3b, emissive: 0xff2218, emissiveIntensity: 1.8 }));
        lens.scale.set(0.45, 1, 1);
        lens.position.set(cabX + noseDir * 0.10, 1.56, lz);
        car.add(lens);
        const halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map: redTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.58,
          depthWrite: false
        }));
        halo.position.set(cabX + noseDir * 0.25, 1.56, lz);
        halo.scale.set(1.15, 1.15, 1);
        car.add(halo);
        halos.push(halo);
      });
    }

    // 7. Rooftop rounded HVAC units
    [-2.4, 2.4].forEach((hx) => {
      if (!isLeadEast && hx < 0) return; // keep space for pantograph on rear car
      const hvacShape = new THREE.Shape();
      hvacShape.moveTo(-0.62, 0);
      hvacShape.lineTo(0.62, 0);
      hvacShape.quadraticCurveTo(0.64, 0.22, 0.44, 0.27);
      hvacShape.lineTo(-0.44, 0.27);
      hvacShape.quadraticCurveTo(-0.64, 0.22, -0.62, 0);
      hvacShape.closePath();
      const hvacGeo = new THREE.ExtrudeGeometry(hvacShape, { depth: 1.85, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 });
      hvacGeo.translate(0, 0, -0.925);
      hvacGeo.rotateY(Math.PI * 0.5);
      const hvac = new THREE.Mesh(hvacGeo, new THREE.MeshStandardMaterial({ color: 0xbac2c6, metalness: 0.32, roughness: 0.48 }));
      hvac.position.set(hx, 3.55, 0);
      hvac.castShadow = true;
      car.add(hvac);
    });

    // 8. Detailed articulated diamond pantograph on rear car reaching overhead catenary wire!
    let pantographShoe = null;
    if (!isLeadEast) {
      const panto = new THREE.Group();
      panto.position.set(-2.25, 3.60, 0);

      const insMat = new THREE.MeshStandardMaterial({ color: 0xd9e1e6, roughness: 0.28, metalness: 0.2 });
      const barMat = new THREE.MeshStandardMaterial({ color: 0x3b4246, metalness: 0.72, roughness: 0.34 });

      // 4 ceramic base insulators
      [-0.42, 0.42].forEach((ix) => {
        [-0.46, 0.46].forEach((iz) => {
          const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.058, 0.14, 10), insMat);
          ins.position.set(ix, 0.07, iz);
          panto.add(ins);
        });
      });

      const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 1.02), barMat);
      baseFrame.position.y = 0.15;
      panto.add(baseFrame);

      // Helper tubular strut
      function addStrut(a, b, r = 0.02) {
        const vec = new THREE.Vector3().subVectors(b, a);
        const len = vec.length();
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), barMat);
        cyl.position.copy(a).addScaledVector(vec, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec.normalize());
        panto.add(cyl);
      }

      const topH = CATENARY_Y - 3.60; // ~1.05m above roof!
      const midH = topH * 0.49;
      [-0.36, 0.36].forEach((sz) => {
        // Lower diamond arms
        addStrut(new THREE.Vector3(-0.22, 0.16, sz), new THREE.Vector3(-0.62, midH, sz), 0.022);
        addStrut(new THREE.Vector3(0.22, 0.16, sz), new THREE.Vector3(0.62, midH, sz), 0.022);
        // Upper diamond arms
        addStrut(new THREE.Vector3(-0.62, midH, sz), new THREE.Vector3(0, topH - 0.04, sz), 0.017);
        addStrut(new THREE.Vector3(0.62, midH, sz), new THREE.Vector3(0, topH - 0.04, sz), 0.017);
      });
      // Cross braces & collector bow
      addStrut(new THREE.Vector3(-0.62, midH, -0.36), new THREE.Vector3(-0.62, midH, 0.36), 0.018);
      addStrut(new THREE.Vector3(0.62, midH, -0.36), new THREE.Vector3(0.62, midH, 0.36), 0.018);

      pantographShoe = new THREE.Group();
      pantographShoe.position.y = topH - 0.02;
      [-0.08, 0.08].forEach((sx) => {
        const bowCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx, -0.05, -0.68),
          new THREE.Vector3(sx, 0.02, -0.42),
          new THREE.Vector3(sx, 0.02, 0.42),
          new THREE.Vector3(sx, -0.05, 0.68)
        ]);
        const bow = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 12, 0.022, 8, false), new THREE.MeshStandardMaterial({ color: 0x5c534c, metalness: 0.78, roughness: 0.3 }));
        pantographShoe.add(bow);
      });
      panto.add(pantographShoe);
      car.add(panto);
    }

    // 9. Underframe equipment boxes & dual wheel bogies
    const equip = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.55, 12), darkMat);
    equip.rotation.z = Math.PI * 0.5;
    equip.position.set(0, 0.64, 0.46);
    car.add(equip);
    const batt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.75), darkMat);
    batt.position.set(0, 0.64, -0.42);
    car.add(batt);

    car.add(buildBogie(-2.9, wheelsOut));
    car.add(buildBogie(2.9, wheelsOut));

    // Soft grounded contact shadow underneath car
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(CAR_LEN + 1.8, CAR_W + 1.8),
      new THREE.MeshBasicMaterial({
        map: PT.contactShadowTex(),
        transparent: true,
        opacity: 0.52,
        depthWrite: false
      })
    );
    shadowPlane.rotation.x = -Math.PI * 0.5;
    shadowPlane.position.y = RAIL_TOP_Y + 0.015;
    car.add(shadowPlane);

    return { car, halos, pantographShoe };
  }

  function buildTrain(group) {
    const train = new THREE.Group();
    train.position.set(TRAIN_START_X, 0, TRACK_Z);
    const wheels = [];

    const eastCar = buildTrainCar(true, wheels);
    eastCar.car.position.x = CAR_OFFSET;
    train.add(eastCar.car);

    const westCar = buildTrainCar(false, wheels);
    westCar.car.position.x = -CAR_OFFSET;
    train.add(westCar.car);

    // Flexible pleated accordion gangway bellows connecting both cars
    const bellowsMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.85, metalness: 0.12 });
    const bellowsGroup = new THREE.Group();
    for (let i = -3; i <= 3; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.085, 2.04, 1.56), bellowsMat);
      rib.position.set(i * 0.11, 2.0, 0);
      bellowsGroup.add(rib);
    }
    train.add(bellowsGroup);

    group.add(train);
    return {
      train,
      wheels,
      eastHalos: eastCar.halos,
      westHalos: westCar.halos,
      pantographShoe: westCar.pantographShoe
    };
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'ShiokazeRailway';
    scene.add(root);

    const cycleRef = { time: 11.0 }; // Start at cycleTime=11 so player sees it arrive quickly!

    buildTrack(root);
    const clockHands = buildStation(root, cycleRef);
    const crossingRefs = buildCrossingPoles(root);
    const trainRefs = buildTrain(root);

    let gateProgress = 0.72; // partially lowered right away at cycleTime=11
    let prevTrainX = TRAIN_START_X;

    function update(t, dt, playerPos, extState = null) {
      const safeDt = dt > 0 && dt < 0.1 ? dt : 0.016;
      cycleRef.time = (cycleRef.time + safeDt) % CYCLE_DURATION;
      const ct = cycleRef.time;

      // Support closed-loop island train controller (IslandRail) driving gates & hiding built-in shuttle
      let trainX = TRAIN_START_X - 18;
      let trainVisible = false;
      let crossingWarning = ct >= WARN_START && ct <= WARN_END;
      let wantGatesDown = ct >= GATE_DOWN_START && ct <= GATE_UP_START;
      let trainDist = Infinity;

      if (extState) {
        trainVisible = false;
        crossingWarning = !!extState.crossingWarning;
        wantGatesDown = !!extState.gatesDown;
        trainDist = typeof extState.trainDist === 'number' ? extState.trainDist : Infinity;
      } else if (ct >= TRAIN_RUN_START && ct <= TRAIN_RUN_END) {
        const p = (ct - TRAIN_RUN_START) / (TRAIN_RUN_END - TRAIN_RUN_START);
        trainX = lerp(TRAIN_START_X, TRAIN_END_X, p);
        trainVisible = true;
      }

      const targetGate = wantGatesDown ? 1.0 : 0.0;
      const rate = wantGatesDown ? 0.58 : 0.48;
      gateProgress = clamp(gateProgress + (targetGate > gateProgress ? rate : -rate) * safeDt, 0, 1);
      const easedGate = smoothstep(gateProgress);
      const gateAngle = lerp(1.46, 0.0, easedGate);

      // Animate crossing poles, blinking alternating red lamps & dynamic collision blockers
      const blinkPhase = Math.floor(t * 2.8) % 2;
      crossingRefs.forEach((cr) => {
        cr.pivot.rotation.z = cr.dir * gateAngle;
        // Activate WC.addBoxCenter blockers ONLY while lowered!
        cr.blocker.active = easedGate > 0.62;

        cr.lamps.forEach((lm, idx) => {
          const on = crossingWarning && idx === blinkPhase;
          lm.lensMat.emissiveIntensity = on ? 2.6 : 0.0;
          lm.haloMat.opacity = on ? 0.85 : 0.0;
        });
        cr.armLeds.forEach((alm) => {
          const ledOn = crossingWarning && (Math.floor(t * 4.5) % 2 === 0);
          alm.emissiveIntensity = ledOn ? 2.1 : 0.0;
        });
      });

      // Animate train, spinning wheels, gentle coastal bogie sway & headlight halos
      trainRefs.train.visible = trainVisible;
      if (trainVisible) {
        trainRefs.train.position.x = trainX;
        trainRefs.train.position.y = Math.sin(t * 11.0) * 0.006;
        trainRefs.train.rotation.x = Math.sin(t * 5.2) * 0.004;

        const dx = trainX - prevTrainX;
        if (Math.abs(dx) < 8) {
          const dRot = -dx / WHEEL_R;
          for (let i = 0; i < trainRefs.wheels.length; i++) {
            trainRefs.wheels[i].rotation.z += dRot;
          }
        }
        prevTrainX = trainX;

        const shimmer = 0.72 + Math.sin(t * 9.0) * 0.08;
        trainRefs.eastHalos.forEach((h) => { h.material.opacity = shimmer; });
        if (trainRefs.pantographShoe) {
          trainRefs.pantographShoe.position.y = (CATENARY_Y - 3.60) - 0.02 + Math.sin(t * 17.0) * 0.007;
        }
      } else {
        prevTrainX = TRAIN_START_X;
      }

      // Station clock gently advances
      clockHands.minPivot.rotation.z = -(t * 0.045);
      clockHands.hrPivot.rotation.z = -(t * 0.0038 + 2.1);

      // Train distance + gentle nudge clear if player is caught right on tracks
      if (!extState) {
        trainDist = Infinity;
        if (playerPos && typeof playerPos.x === 'number' && typeof playerPos.z === 'number') {
          const dz = Math.abs(playerPos.z - TRACK_Z);
          if (trainVisible) {
            const dxSpan = Math.max(0, Math.abs(playerPos.x - trainX) - TRAIN_HALF_LEN);
            trainDist = Math.hypot(dxSpan, dz);
            if (dz < 1.98 && dxSpan < 2.25) {
              const pushDir = playerPos.z >= TRACK_Z ? 1 : -1;
              const targetZ = TRACK_Z + pushDir * 2.15;
              playerPos.z = lerp(playerPos.z, targetZ, Math.min(1, safeDt * 10));
            }
          }
        }
      }

      return { trainDist, crossingWarning };
    }

    return { update, train: trainRefs.train, TRACK_Z };
  }

  return { build, TRACK_Z };
})();
