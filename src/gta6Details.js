/* SHIOKAZE (潮風) — GTA 6 Vice-Coastal Realism Dressing Module
 * Ultra-lightweight, zero-dependency, minimal-draw-call Three.js r128 module.
 * Attaches window.ShiokazeRealism = { build(scene) } returning:
 *   { update(t, dt, mood, reduceMotion), root, palmCount, puddleCount, lampGlows, lampCount }
 */
window.ShiokazeRealism = (() => {
  'use strict';

  function groundY(x, z) {
    try {
      const WH = window.WorldHeight;
      if (WH && typeof WH.getGroundHeight === 'function') {
        const y = WH.getGroundHeight(x, z);
        return Number.isFinite(y) ? y : 0;
      }
    } catch (_) {}
    return 0;
  }

  function addColCircle(x, z, r, id, tag) {
    try {
      const WC = window.WorldCollision;
      if (WC && typeof WC.addCircle === 'function') {
        WC.addCircle(x, z, r, { id, tag: tag || 'prop' });
      }
    } catch (_) {}
  }

  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function makeCanvasTex(w, h, drawFn, srgb = true) {
    try {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext && c.getContext('2d');
      if (g) drawFn(g, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 4;
      if (srgb && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      return tex;
    } catch (_) {
      return null;
    }
  }

  // Merge geometries into 1 draw call; normalizes index, normal, uv, and optional vertex color
  function mergeGeos(geos) {
    const valid = [];
    let hasColor = false;
    let hasUV = false;
    for (let i = 0; i < geos.length; i++) {
      const raw = geos[i];
      if (!raw || !raw.attributes || !raw.attributes.position) continue;
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (!g.attributes.normal) g.computeVertexNormals();
      if (g.attributes.color) hasColor = true;
      if (g.attributes.uv) hasUV = true;
      valid.push({ raw, g });
    }
    if (valid.length === 0) return new THREE.BufferGeometry();

    let totalVerts = 0;
    for (let i = 0; i < valid.length; i++) totalVerts += valid[i].g.attributes.position.count;

    const pos = new Float32Array(totalVerts * 3);
    const nrm = new Float32Array(totalVerts * 3);
    const uv = hasUV ? new Float32Array(totalVerts * 2) : null;
    const col = hasColor ? new Float32Array(totalVerts * 3) : null;

    let off = 0;
    for (let i = 0; i < valid.length; i++) {
      const g = valid[i].g;
      const cnt = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      nrm.set(g.attributes.normal.array, off * 3);
      if (uv) {
        if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2);
      }
      if (col) {
        if (g.attributes.color) {
          col.set(g.attributes.color.array, off * 3);
        } else {
          for (let k = 0; k < cnt * 3; k++) col[off * 3 + k] = 1.0;
        }
      }
      off += cnt;
    }

    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.computeBoundingSphere();

    for (let i = 0; i < valid.length; i++) {
      if (valid[i].g !== valid[i].raw) valid[i].g.dispose();
      valid[i].raw.dispose();
    }
    return out;
  }

  function applyVertexColor(geo, r, g, b) {
    const cnt = geo.attributes.position.count;
    const arr = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      arr[i * 3] = r;
      arr[i * 3 + 1] = g;
      arr[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  }

  // ─── Procedural Textures ────────────────────────────────────────────────

  function makePalmBarkTex() {
    const rand = seeded(411);
    const tex = makeCanvasTex(128, 256, (g, w, h) => {
      g.fillStyle = '#5e5046';
      g.fillRect(0, 0, w, h);

      // Subtle vertical palm fiber grain
      for (let i = 0; i < 420; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const len = 14 + rand() * 34;
        g.fillStyle = rand() > 0.5 ? 'rgba(138, 122, 108, 0.14)' : 'rgba(54, 44, 38, 0.16)';
        g.fillRect(x, y, 1.5, len);
      }

      // Signature horizontal annular rings of a Royal Palm trunk
      for (let y = 6; y < h; y += 11 + Math.floor(rand() * 5)) {
        g.fillStyle = 'rgba(42, 34, 28, 0.42)';
        g.fillRect(0, y, w, 2.5);
        g.fillStyle = 'rgba(148, 134, 120, 0.28)';
        g.fillRect(0, y + 2.5, w, 2.2);
      }

      // Gentle sun-bleached weathering variation
      const grad = g.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0.0, 'rgba(35, 28, 24, 0.18)');
      grad.addColorStop(0.35, 'rgba(255, 245, 232, 0.08)');
      grad.addColorStop(0.75, 'rgba(60, 50, 42, 0.1)');
      grad.addColorStop(1.0, 'rgba(35, 28, 24, 0.18)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    });
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 2.0);
    }
    return tex;
  }

  function makePalmFrondTex() {
    const rand = seeded(733);
    return makeCanvasTex(256, 128, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const midY = h * 0.5;

      // Pinnate leaflets fanning smoothly along both sides of the central rachis
      const leafPairs = 28;
      for (let i = 0; i < leafPairs; i++) {
        const t = i / (leafPairs - 1);
        const bx = 10 + t * (w - 22);
        // Taper profile: fuller near mid-base, sleek tapered spear at tip
        const span = (1.0 - Math.pow(Math.abs(t - 0.32) / 0.78, 1.55)) * 52 + 8;
        const clampedSpan = Math.max(6, Math.min(58, span));
        const forward = 14 + t * 22;

        for (let side = -1; side <= 1; side += 2) {
          const jitter = (rand() - 0.5) * 4.5;
          const tipX = Math.min(w - 2, bx + forward + jitter);
          const tipY = midY + side * (clampedSpan + jitter * 0.7);
          const baseW = 4.6 - t * 1.9;

          const grad = g.createLinearGradient(bx, midY, tipX, tipY);
          const shade = rand() * 0.14;
          const r0 = Math.round(45 + shade * 40);
          const g0 = Math.round(94 + shade * 55);
          const b0 = Math.round(52 + shade * 24);
          const r1 = Math.round(74 + t * 24 + shade * 35);
          const g1 = Math.round(125 + t * 26 + shade * 42);
          const b1 = Math.round(63 + shade * 18);
          grad.addColorStop(0.0, `rgb(${r0},${g0},${b0})`);
          grad.addColorStop(0.68, `rgb(${r1},${g1},${b1})`);
          grad.addColorStop(1.0, `rgb(${Math.min(255, r1 + 14)},${Math.min(255, g1 + 18)},${Math.min(255, b1 + 6)})`);

          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(bx - baseW * 0.45, midY);
          g.quadraticCurveTo(bx + forward * 0.46, midY + side * clampedSpan * 0.58, tipX, tipY);
          g.quadraticCurveTo(bx + forward * 0.25 + baseW, midY + side * clampedSpan * 0.44, bx + baseW, midY);
          g.closePath();
          g.fill();
        }
      }

      // Central woody-green rachis spine
      const stemGrad = g.createLinearGradient(0, midY, w, midY);
      stemGrad.addColorStop(0.0, '#4c6d36');
      stemGrad.addColorStop(0.6, '#3f6e34');
      stemGrad.addColorStop(1.0, '#5a8e42');
      g.strokeStyle = stemGrad;
      g.lineCap = 'round';
      for (let s = 0; s < 16; s++) {
        const x0 = (s / 16) * (w - 8);
        const x1 = ((s + 1) / 16) * (w - 8);
        g.lineWidth = Math.max(1.4, 5.8 * (1 - s / 17));
        g.beginPath();
        g.moveTo(x0, midY);
        g.lineTo(x1, midY);
        g.stroke();
      }
    });
  }

  function makePuddleTex() {
    const rand = seeded(919);
    return makeCanvasTex(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);

      // Multi-lobed organic rain puddle silhouette with soft feathered alpha
      const blobs = [
        { x: 128, y: 128, rx: 74, ry: 52, rot: -0.22, a: 0.96 },
        { x: 86,  y: 118, rx: 46, ry: 34, rot: 0.35,  a: 0.88 },
        { x: 168, y: 136, rx: 50, ry: 36, rot: -0.42, a: 0.88 },
        { x: 122, y: 92,  rx: 38, ry: 28, rot: 0.12,  a: 0.72 },
        { x: 136, y: 160, rx: 42, ry: 26, rot: -0.18, a: 0.72 },
        { x: 196, y: 124, rx: 24, ry: 18, rot: 0.2,   a: 0.52 },
        { x: 64,  y: 140, rx: 26, ry: 17, rot: -0.3,  a: 0.50 }
      ];

      blobs.forEach((b) => {
        g.save();
        g.translate(b.x, b.y);
        g.rotate(b.rot);
        g.scale(1.0, b.ry / b.rx);
        const gr = g.createRadialGradient(0, 0, b.rx * 0.22, 0, 0, b.rx);
        gr.addColorStop(0.0, `rgba(255,255,255,${b.a})`);
        gr.addColorStop(0.62, `rgba(242,248,255,${b.a * 0.84})`);
        gr.addColorStop(0.84, `rgba(218,228,240,${b.a * 0.38})`);
        gr.addColorStop(1.0, 'rgba(200,214,230,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, b.rx, 0, Math.PI * 2);
        g.fill();
        g.restore();
      });

      // Tiny wind micro-ripples baked faintly inside the mirror puddle
      g.strokeStyle = 'rgba(255,255,255,0.09)';
      g.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const cx = 92 + rand() * 72;
        const cy = 104 + rand() * 48;
        const rx = 10 + rand() * 18;
        g.beginPath();
        g.ellipse(cx, cy, rx, rx * 0.42, (rand() - 0.5) * 0.5, 0, Math.PI * 2);
        g.stroke();
      }
    });
  }

  function makeLightPoolTex() {
    return makeCanvasTex(256, 256, (g, w, h) => {
      const c = w * 0.5;
      const gr = g.createRadialGradient(c, c, 4, c, c, c);
      gr.addColorStop(0.0, 'rgba(255, 214, 146, 0.92)');
      gr.addColorStop(0.28, 'rgba(255, 184, 96, 0.56)');
      gr.addColorStop(0.58, 'rgba(255, 148, 64, 0.20)');
      gr.addColorStop(0.82, 'rgba(255, 128, 48, 0.05)');
      gr.addColorStop(1.0, 'rgba(255, 118, 38, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  function makeLampHaloTex() {
    return makeCanvasTex(128, 128, (g, w, h) => {
      const c = w * 0.5;
      const gr = g.createRadialGradient(c, c, 2, c, c, c);
      gr.addColorStop(0.0, 'rgba(255, 240, 206, 0.96)');
      gr.addColorStop(0.24, 'rgba(255, 192, 102, 0.58)');
      gr.addColorStop(0.56, 'rgba(255, 152, 62, 0.16)');
      gr.addColorStop(1.0, 'rgba(255, 132, 42, 0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
  }

  // ─── Geometry Builders ──────────────────────────────────────────────────

  // Build one arching V-folded palm frond ribbon (origin at crownshaft base, arches along +X)
  function createFrondGeo(length, width, archAngle, droopAmount, yaw, twist, shadeTint) {
    const segL = 6;
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const vFoldBase = 0.095 * width;

    for (let i = 0; i <= segL; i++) {
      const t = i / segL;
      // Graceful arching profile: rises along initial archAngle then curves downward
      const reach = t * length;
      const localX = reach * Math.cos(archAngle * (1 - 0.35 * t));
      const localY = reach * Math.sin(archAngle) - t * t * droopAmount;

      // Cross-section width taper (fuller mid-blade, slender at tip)
      const wScale = 0.45 + 0.65 * Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.85);
      const halfW = width * 0.5 * wScale;
      const foldDrop = vFoldBase * wScale * (0.6 + 0.6 * t);
      const sideTwist = twist * t;

      // 3 vertices across width: left edge (-1), central rachis (0), right edge (+1)
      const row = [
        { s: -halfW, dy: -foldDrop + sideTwist * halfW },
        { s: 0,      dy: 0.015 },
        { s: halfW,  dy: -foldDrop - sideTwist * halfW }
      ];

      // Subtle gradient: richer shaded core -> brighter sunlit outer frond tips
      const bright = shadeTint * (0.82 + t * 0.28);
      const cr = Math.min(1, bright * 0.94);
      const cg = Math.min(1, bright * 1.02);
      const cb = Math.min(1, bright * 0.88);

      for (let j = 0; j < 3; j++) {
        const px = localX;
        const py = localY + row[j].dy;
        const pz = row[j].s;
        // Rotate around Y by yaw
        const rx = px * cosY + pz * sinY;
        const rz = -px * sinY + pz * cosY;
        positions.push(rx, py, rz);
        uvs.push(t, j === 0 ? 0.02 : (j === 1 ? 0.5 : 0.98));
        colors.push(cr, cg, cb);
      }
    }

    for (let i = 0; i < segL; i++) {
      const a = i * 3;
      const b = a + 3;
      // Left ribbon half
      indices.push(a, a + 1, b, b, a + 1, b + 1);
      // Right ribbon half
      indices.push(a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildPalmCrownGeo(scale, rand) {
    const frondGeos = [];
    const tiers = [
      // Upper ascending spear & crown fronds
      { count: 3, lenMin: 2.35, lenMax: 2.75, wid: 0.92, archMin: 0.82, archMax: 1.08, droopMin: 0.55, droopMax: 0.85, tint: 1.08 },
      // Wide arching main tropical canopy
      { count: 5, lenMin: 3.05, lenMax: 3.55, wid: 1.08, archMin: 0.34, archMax: 0.56, droopMin: 1.25, droopMax: 1.65, tint: 0.96 },
      // Lower sweeping coastal skirt fronds
      { count: 5, lenMin: 2.85, lenMax: 3.35, wid: 1.02, archMin: -0.02, archMax: 0.22, droopMin: 1.75, droopMax: 2.25, tint: 0.80 }
    ];

    let basePhase = rand() * Math.PI * 2;
    for (let ti = 0; ti < tiers.length; ti++) {
      const tr = tiers[ti];
      for (let i = 0; i < tr.count; i++) {
        const yaw = basePhase + (i / tr.count) * Math.PI * 2 + (rand() - 0.5) * 0.26;
        const len = (tr.lenMin + rand() * (tr.lenMax - tr.lenMin)) * scale;
        const wid = tr.wid * scale * (0.9 + rand() * 0.18);
        const arch = tr.archMin + rand() * (tr.archMax - tr.archMin);
        const droop = (tr.droopMin + rand() * (tr.droopMax - tr.droopMin)) * scale;
        const twist = (rand() - 0.5) * 0.22;
        frondGeos.push(createFrondGeo(len, wid, arch, droop, yaw, twist, tr.tint));
      }
      basePhase += 0.52 + rand() * 0.25;
    }

    return mergeGeos(frondGeos);
  }

  // Build bent ringed Royal Palm trunk + smooth green crownshaft geometry segments
  function appendPalmTrunk(sp, rand, trunkGeos, shaftGeos) {
    const baseY = groundY(sp.x, sp.z);
    const height = sp.h;
    const leanX = Math.cos(sp.leanYaw) * sp.lean;
    const leanZ = Math.sin(sp.leanYaw) * sp.lean;
    const segs = 11;
    const up = new THREE.Vector3(0, 1, 0);
    const pt = new THREE.Vector3();
    const nextPt = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const q = new THREE.Quaternion();

    // Subtle organic S-bend midpoint sway
    const sWaveX = -Math.sin(sp.leanYaw) * sp.lean * 0.14;
    const sWaveZ = Math.cos(sp.leanYaw) * sp.lean * 0.14;

    function curveAt(t, out) {
      const bend = Math.pow(t, 1.48);
      const wave = Math.sin(t * Math.PI);
      out.set(
        sp.x + leanX * bend + sWaveX * wave,
        baseY - 0.08 + t * height,
        sp.z + leanZ * bend + sWaveZ * wave
      );
      return out;
    }

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      curveAt(t0, pt);
      curveAt(t1, nextPt);
      dir.subVectors(nextPt, pt);
      const segLen = dir.length();
      dir.normalize();
      q.setFromUnitVectors(up, dir);

      // Characteristic Royal Palm swell: flared root base -> slight mid belly -> slim neck
      const baseFlare = Math.pow(1 - t0, 4.0) * 0.13;
      const belly0 = Math.sin(t0 * Math.PI * 0.88) * 0.035;
      const belly1 = Math.sin(t1 * Math.PI * 0.88) * 0.035;
      const rBot = (0.205 - t0 * 0.052 + baseFlare + belly0) * sp.s;
      const rTop = (0.205 - t1 * 0.052 + Math.pow(1 - t1, 4.0) * 0.13 + belly1) * sp.s;

      const cg = new THREE.CylinderGeometry(rTop, rBot * 1.03, segLen * 1.09, 9, 1);
      // Warm shade darker at base, sun-warmed higher up
      const shade = 0.78 + t0 * 0.24;
      applyVertexColor(cg, shade, shade * 0.98, shade * 0.95);
      cg.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
      cg.translate((pt.x + nextPt.x) * 0.5, (pt.y + nextPt.y) * 0.5, (pt.z + nextPt.z) * 0.5);
      trunkGeos.push(cg);
    }

    // Smooth glossy green Royal Palm crownshaft at top of trunk
    const topStart = new THREE.Vector3();
    const topEnd = new THREE.Vector3();
    curveAt(0.99, topStart);
    curveAt(1.0, pt);
    dir.subVectors(pt, topStart).normalize();
    // Slight upward recovery at crownshaft
    dir.y = Math.max(dir.y, 0.92);
    dir.normalize();
    const shaftLen = 1.08 * sp.s;
    topEnd.copy(pt).addScaledVector(dir, shaftLen);
    q.setFromUnitVectors(up, dir);

    const sg = new THREE.CylinderGeometry(0.155 * sp.s, 0.185 * sp.s, shaftLen, 9, 1);
    applyVertexColor(sg, 0.30, 0.46, 0.22);
    sg.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
    sg.translate((pt.x + topEnd.x) * 0.5, (pt.y + topEnd.y) * 0.5, (pt.z + topEnd.z) * 0.5);
    shaftGeos.push(sg);

    return {
      crownX: topEnd.x,
      crownY: topEnd.y - 0.10 * sp.s,
      crownZ: topEnd.z,
      baseY
    };
  }

  // Append a sleek dark-bronze gooseneck coastal streetlamp into merged buckets
  function appendCoastalLamp(lp, bronzeGeos, amberGeos, cyanGeos) {
    const by = groundY(lp.x, lp.z);
    const cosY = Math.cos(lp.yaw);
    const sinY = Math.sin(lp.yaw);

    const transformAndPush = (geo, targetList, ox, oy, oz) => {
      geo.translate(ox, oy, oz);
      if (lp.yaw !== 0) geo.rotateY(lp.yaw);
      geo.translate(lp.x, by, lp.z);
      targetList.push(geo);
    };

    // Tapered architectural base plinth
    transformAndPush(new THREE.CylinderGeometry(0.10, 0.155, 0.52, 8), bronzeGeos, 0, 0.24, 0);
    // Collar ring at plinth top
    transformAndPush(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 8), bronzeGeos, 0, 0.52, 0);
    // Tall slender coastal mast
    transformAndPush(new THREE.CylinderGeometry(0.056, 0.09, 3.65, 8), bronzeGeos, 0, 2.34, 0);

    // Optional Vice-Coastal thin cyan accent collar ring along Harbour Promenade
    if (lp.cyan) {
      transformAndPush(new THREE.CylinderGeometry(0.082, 0.082, 0.10, 10), cyanGeos, 0, 3.45, 0);
      transformAndPush(new THREE.CylinderGeometry(0.072, 0.072, 0.05, 10), cyanGeos, 0, 3.62, 0);
    }

    // Smooth curved gooseneck arm reaching +Z in local space
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.98, 0),
      new THREE.Vector3(0, 4.46, 0.12),
      new THREE.Vector3(0, 4.74, 0.48),
      new THREE.Vector3(0, 4.70, 0.94),
      new THREE.Vector3(0, 4.54, 1.18)
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 12, 0.04, 6, false);
    if (lp.yaw !== 0) armGeo.rotateY(lp.yaw);
    armGeo.translate(lp.x, by, lp.z);
    bronzeGeos.push(armGeo);

    // Modern flat coastal LED luminaire housing
    const headGeo = new THREE.BoxGeometry(0.28, 0.085, 0.44);
    headGeo.rotateX(0.14);
    transformAndPush(headGeo, bronzeGeos, 0, 4.52, 1.24);

    // Warm amber glowing LED lens plate underneath the housing
    const lensGeo = new THREE.BoxGeometry(0.22, 0.045, 0.34);
    lensGeo.rotateX(0.14);
    transformAndPush(lensGeo, amberGeos, 0, 4.475, 1.245);

    // World coordinates of lamp LED head (for halo sprite & ground pool center)
    const localHeadZ = 1.24;
    const wx = lp.x + localHeadZ * sinY;
    const wz = lp.z + localHeadZ * cosY;
    return { headX: wx, headY: by + 4.42, headZ: wz, baseY: by };
  }

  // Append an organic coastal planter curb & layered tropical shrubs
  function appendShrubCluster(cl, rand, planterGeos, shrubGeos) {
    const by = groundY(cl.x, cl.z);

    if (cl.planter) {
      // Low weathered coastal stone planter ring around palm base
      const ring = new THREE.CylinderGeometry(cl.r * 0.96, cl.r * 1.05, 0.22, 8);
      applyVertexColor(ring, 0.36, 0.35, 0.33);
      ring.translate(cl.x, by + 0.09, cl.z);
      planterGeos.push(ring);

      const soil = new THREE.CylinderGeometry(cl.r * 0.84, cl.r * 0.84, 0.24, 8);
      applyVertexColor(soil, 0.23, 0.19, 0.15);
      soil.translate(cl.x, by + 0.10, cl.z);
      planterGeos.push(soil);
    }

    const mounds = cl.mounds || 3;
    for (let i = 0; i < mounds; i++) {
      const ang = (i / mounds) * Math.PI * 2 + rand() * 0.7;
      const dist = mounds === 1 ? 0 : cl.r * (0.34 + rand() * 0.28);
      const sx = cl.x + Math.cos(ang) * dist;
      const sz = cl.z + Math.sin(ang) * dist;
      const sy = cl.planter ? by + 0.20 : groundY(sx, sz);
      const rad = (0.32 + rand() * 0.24) * (cl.scale || 1.0);

      const g = new THREE.IcosahedronGeometry(rad, 1);
      const pAttr = g.attributes.position;
      const colArr = new Float32Array(pAttr.count * 3);
      const warmTint = rand() * 0.08;
      for (let v = 0; v < pAttr.count; v++) {
        const vx = pAttr.getX(v);
        const vy = pAttr.getY(v);
        const vz = pAttr.getZ(v);
        // Subtle deterministic organic bump & flattened coastal bush profile
        const n = 1.0 + Math.sin(vx * 7.2 + sz) * 0.14 + Math.cos(vz * 6.8 + sx) * 0.12;
        const ny = (vy < 0 ? vy * 0.42 : vy * 0.78) * n;
        pAttr.setXYZ(v, vx * 1.18 * n, ny, vz * 1.12 * n);

        // Ambient occlusion: deep emerald base -> sunlit tropical olive-green crown
        const hF = Math.max(0, Math.min(1, (vy + rad) / (2 * rad)));
        const rCol = 0.12 + hF * (0.19 + warmTint);
        const gCol = 0.27 + hF * (0.28 + warmTint * 0.4);
        const bCol = 0.14 + hF * 0.10;
        colArr[v * 3] = rCol;
        colArr[v * 3 + 1] = gCol;
        colArr[v * 3 + 2] = bCol;
      }
      g.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      g.computeVertexNormals();
      g.translate(sx, sy + rad * 0.30, sz);
      shrubGeos.push(g);

      // Occasional tiny coral hibiscus coastal blossom tuft for Vice-Coastal vibrancy
      if (cl.blooms && i === 0) {
        for (let f = 0; f < 2; f++) {
          const ba = rand() * Math.PI * 2;
          const bRad = 0.075 + rand() * 0.03;
          const bg = new THREE.IcosahedronGeometry(bRad, 0);
          const isCoral = (f + Math.floor(rand() * 2)) % 2 === 0;
          applyVertexColor(bg, isCoral ? 0.92 : 0.96, isCoral ? 0.36 : 0.48, isCoral ? 0.42 : 0.62);
          bg.translate(
            sx + Math.cos(ba) * rad * 0.68,
            sy + rad * (0.58 + rand() * 0.24),
            sz + Math.sin(ba) * rad * 0.68
          );
          shrubGeos.push(bg);
        }
      }
    }
  }

  // ─── Main Builder ───────────────────────────────────────────────────────

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'ShiokazeGTA6Realism';
    if (scene && typeof scene.add === 'function') scene.add(root);

    const rand = seeded(2026);

    // ─── 1. 18 Tall Curved Royal Palm Trees ──────────────────────────────
    // Strictly outside roads (|x|<4.5), rail (z=14.5±2.2), station platforms,
    // Chaya (-26.4..-21.6, 20.1..23.9), piers, beach ramp, and spawn (0, 8.2)
    const palmSpecs = [
      // Harbour Promenade West (z ≈ 24.4..24.5)
      { x: -30.6, z: 24.4, h: 9.2, lean: 1.45, leanYaw: 1.25, s: 1.04 },
      { x: -13.8, z: 24.5, h: 8.6, lean: 1.28, leanYaw: 1.82, s: 0.98 },
      { x: -8.4,  z: 24.4, h: 9.8, lean: 1.52, leanYaw: 2.08, s: 1.08 },
      // Quiet Cove Flanks (exact framing pair at x = ±6.6, z = 25.4)
      { x: -6.6,  z: 25.4, h: 10.4, lean: 1.85, leanYaw: 0.88, s: 1.12 },
      { x: 6.6,   z: 25.4, h: 10.2, lean: 1.82, leanYaw: 2.26, s: 1.10 },
      // Harbour Promenade East (z ≈ 24.2..24.5)
      { x: 12.6,  z: 24.4, h: 9.4, lean: 1.38, leanYaw: 1.18, s: 1.02 },
      { x: 21.8,  z: 24.5, h: 8.9, lean: 1.46, leanYaw: 1.42, s: 1.00 },
      { x: 28.2,  z: 24.4, h: 9.7, lean: 1.60, leanYaw: 1.66, s: 1.06 },
      { x: 35.2,  z: 24.5, h: 8.5, lean: 1.32, leanYaw: 1.12, s: 0.96 },
      { x: 40.6,  z: 24.2, h: 9.6, lean: 1.48, leanYaw: 0.58, s: 1.05 },
      // East Coastal Road West Shoulder (x ≈ 42, z ≈ -20..18 — leaves >5m road clear!)
      { x: 42.1,  z: 10.0, h: 9.3, lean: 1.36, leanYaw: 0.14, s: 1.02 },
      { x: 42.0,  z: 2.6,  h: 10.1, lean: 1.54, leanYaw: -0.22, s: 1.08 },
      { x: 42.2,  z: -4.8, h: 8.7, lean: 1.25, leanYaw: 0.28, s: 0.97 },
      { x: 41.9,  z: -12.2, h: 9.5, lean: 1.44, leanYaw: -0.18, s: 1.03 },
      { x: 42.0,  z: -19.4, h: 8.8, lean: 1.30, leanYaw: 0.20, s: 0.98 },
      // Kaze no Sato Village Entrance (clear of station platform, torii & lanterns)
      { x: -7.6,  z: -130.8, h: 9.2, lean: 1.34, leanYaw: 2.65, s: 1.02 },
      { x: 7.6,   z: -130.8, h: 9.4, lean: 1.40, leanYaw: 0.52, s: 1.04 },
      { x: -17.6, z: -130.6, h: 8.6, lean: 1.26, leanYaw: 2.20, s: 0.96 }
    ];

    const trunkGeos = [];
    const shaftGeos = [];
    const palmCrowns = [];

    const barkTex = makePalmBarkTex();
    const frondTex = makePalmFrondTex();

    const frondMat = new THREE.MeshStandardMaterial({
      map: frondTex || null,
      color: frondTex ? 0xffffff : 0x3b7038,
      vertexColors: true,
      alphaTest: 0.3,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.04
    });

    palmSpecs.forEach((sp, i) => {
      const top = appendPalmTrunk(sp, rand, trunkGeos, shaftGeos);
      const crownGeo = buildPalmCrownGeo(sp.s, rand);
      const crownMesh = new THREE.Mesh(crownGeo, frondMat);
      crownMesh.position.set(top.crownX, top.crownY, top.crownZ);
      crownMesh.castShadow = true;
      crownMesh.receiveShadow = true;
      root.add(crownMesh);

      palmCrowns.push({
        mesh: crownMesh,
        phase: rand() * Math.PI * 2,
        speed: 0.72 + rand() * 0.36,
        amp: 0.032 + rand() * 0.018
      });

      addColCircle(sp.x, sp.z, 0.32 * sp.s, `gta6_palm_${i}`, 'palm');
    });

    // 1 merged draw call for all 18 ringed curved trunks
    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkTex || null,
      color: barkTex ? 0xffffff : 0x5e5046,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    const trunkMesh = new THREE.Mesh(mergeGeos(trunkGeos), trunkMat);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    root.add(trunkMesh);

    // 1 merged draw call for all 18 glossy green crownshafts
    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.06
    });
    const shaftMesh = new THREE.Mesh(mergeGeos(shaftGeos), shaftMat);
    shaftMesh.castShadow = true;
    root.add(shaftMesh);

    // ─── 2. 8 Mirror-Sheen Wet Sunset Puddles ────────────────────────────
    // Avoids existing world.js puddles, parked coupe (2.0,2.2), scooter (-3.2,4.6), and spawn (0,8.2)
    const puddleSpecs = [
      { x: -2.35, z: 11.4,  rx: 2.35, rz: 1.85, rot: 0.24 },   // Crossing approach NW flank
      { x: 2.35,  z: 18.2,  rx: 2.45, rz: 1.95, rot: -0.32 },  // Crossing approach SE flank
      { x: 2.25,  z: -10.4, rx: 2.15, rz: 1.75, rot: 0.16 },   // Central Street E flank (north of shop)
      { x: -2.25, z: -14.2, rx: 2.25, rz: 1.80, rot: -0.28 },  // Central Street W flank
      { x: -15.6, z: 22.4,  rx: 3.10, rz: 2.05, rot: 0.08 },   // Harbour Promenade W near pier
      { x: 13.8,  z: 22.2,  rx: 2.95, rz: 1.95, rot: -0.14 },  // Harbour Promenade E near pier
      { x: 24.8,  z: 22.0,  rx: 3.20, rz: 2.10, rot: 0.20 },   // Harbour Promenade far E
      { x: -6.8,  z: 22.1,  rx: 2.65, rz: 1.85, rot: -0.10 }   // Harbour Promenade W of Quiet Cove
    ];

    const puddleTex = makePuddleTex();
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#1b2836',
      map: puddleTex || null,
      roughness: 0.04,
      metalness: 0.94,
      envMapIntensity: 2.35,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4
    });

    const puddleGeos = [];
    puddleSpecs.forEach((ps) => {
      const pg = new THREE.PlaneGeometry(ps.rx, ps.rz);
      pg.rotateX(-Math.PI / 2);
      pg.rotateY(ps.rot);
      pg.translate(ps.x, groundY(ps.x, ps.z) + 0.024, ps.z);
      puddleGeos.push(pg);
    });
    // Single merged draw call for all 8 reflective sunset puddles!
    const puddlesMesh = new THREE.Mesh(mergeGeos(puddleGeos), puddleMat);
    puddlesMesh.renderOrder = 2;
    root.add(puddlesMesh);

    // ─── 3. 10 Warm Coastal Streetlamps + Cyan Accents + Light Pools ─────
    // Safe curb positions outside roads, tracks, poles, doors, and crossing gates
    const lampSpecs = [
      // Harbour Promenade (z = 24.6, gooseneck faces north -Z over walkway)
      { x: -29.0, z: 24.6, yaw: Math.PI, cyan: true },
      { x: -14.8, z: 24.6, yaw: Math.PI, cyan: true },
      { x: -7.4,  z: 24.6, yaw: Math.PI, cyan: true },
      { x: 7.4,   z: 24.6, yaw: Math.PI, cyan: true },
      { x: 13.8,  z: 24.6, yaw: Math.PI, cyan: true },
      { x: 23.0,  z: 24.6, yaw: Math.PI, cyan: true },
      { x: 31.6,  z: 24.6, yaw: Math.PI, cyan: true },
      // Central Street edges & Crossing approach (faces inward toward street)
      { x: -4.65, z: 22.0, yaw: Math.PI * 0.5, cyan: false },
      { x: 4.65,  z: 22.0, yaw: -Math.PI * 0.5, cyan: false },
      { x: -4.65, z: 10.6, yaw: Math.PI * 0.5, cyan: false }
    ];

    const bronzeGeos = [];
    const amberGeos = [];
    const cyanGeos = [];
    const poolTex = makeLightPoolTex();
    const haloTex = makeLampHaloTex();

    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex || null,
      color: 0xffc070,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6
    });

    const haloMat = new THREE.SpriteMaterial({
      map: haloTex || null,
      color: 0xffcb78,
      transparent: true,
      opacity: 0.04,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const lampGlows = [];
    const poolGeoShared = new THREE.PlaneGeometry(5.6, 5.6);
    poolGeoShared.rotateX(-Math.PI / 2);

    lampSpecs.forEach((lp, i) => {
      const h = appendCoastalLamp(lp, bronzeGeos, amberGeos, cyanGeos);

      // Soft additive ground light pool beneath LED luminaire
      const pool = new THREE.Mesh(poolGeoShared, poolMat);
      pool.position.set(h.headX, h.baseY + 0.032, h.headZ);
      pool.renderOrder = 3;
      root.add(pool);

      // Soft additive glare halo at LED head
      const sprite = new THREE.Sprite(haloMat);
      sprite.position.set(h.headX, h.headY, h.headZ);
      sprite.scale.set(2.4, 2.4, 1);
      root.add(sprite);

      lampGlows.push({
        pool,
        sprite,
        x: h.headX,
        z: h.headZ,
        phase: i * 0.87
      });

      addColCircle(lp.x, lp.z, 0.22, `gta6_lamp_${i}`, 'pole');
    });

    // 1 merged draw call: dark-bronze gooseneck poles
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#322923',
      roughness: 0.36,
      metalness: 0.72
    });
    const bronzeMesh = new THREE.Mesh(mergeGeos(bronzeGeos), bronzeMat);
    bronzeMesh.castShadow = true;
    bronzeMesh.receiveShadow = true;
    root.add(bronzeMesh);

    // 1 merged draw call: glowing warm amber LED heads
    const amberLedMat = new THREE.MeshStandardMaterial({
      color: '#ffe0aa',
      emissive: '#ffbe66',
      emissiveIntensity: 0.22,
      roughness: 0.18,
      metalness: 0.08
    });
    root.add(new THREE.Mesh(mergeGeos(amberGeos), amberLedMat));

    // 1 merged draw call: subtle cyan coastal LED accent rings (Promenade lamps)
    const cyanLedMat = new THREE.MeshStandardMaterial({
      color: '#aef8ff',
      emissive: '#38e6ea',
      emissiveIntensity: 0.16,
      roughness: 0.20,
      metalness: 0.12
    });
    if (cyanGeos.length > 0) {
      root.add(new THREE.Mesh(mergeGeos(cyanGeos), cyanLedMat));
    }

    // ─── 4. Lush Coastal Shrub Clusters (2 Merged Draw Calls) ────────────
    const shrubSpecs = [
      // Grounded stone-rimmed coastal palm planters along Harbour Promenade
      { x: -30.6, z: 24.4, r: 0.88, mounds: 3, scale: 0.92, planter: true, blooms: true },
      { x: -13.8, z: 24.5, r: 0.84, mounds: 3, scale: 0.88, planter: true, blooms: true },
      { x: -8.4,  z: 24.4, r: 0.86, mounds: 3, scale: 0.90, planter: true, blooms: false },
      { x: 12.6,  z: 24.4, r: 0.86, mounds: 3, scale: 0.90, planter: true, blooms: true },
      { x: 21.8,  z: 24.5, r: 0.88, mounds: 3, scale: 0.94, planter: true, blooms: false },
      { x: 28.2,  z: 24.4, r: 0.86, mounds: 3, scale: 0.92, planter: true, blooms: true },
      { x: 35.2,  z: 24.5, r: 0.84, mounds: 3, scale: 0.88, planter: true, blooms: false },
      { x: 40.6,  z: 24.2, r: 0.90, mounds: 3, scale: 0.95, planter: true, blooms: true },
      // Natural seawall-curb shrub clusters framing Quiet Cove & East Road palms
      { x: -6.6,  z: 25.0, r: 0.72, mounds: 2, scale: 0.80, planter: false, blooms: true },
      { x: 6.6,   z: 25.0, r: 0.72, mounds: 2, scale: 0.80, planter: false, blooms: true },
      { x: -33.2, z: 24.6, r: 0.95, mounds: 4, scale: 1.02, planter: false, blooms: true },
      { x: 32.8,  z: 24.8, r: 0.86, mounds: 3, scale: 0.90, planter: false, blooms: false },
      { x: 41.8,  z: 6.4,  r: 0.88, mounds: 3, scale: 0.94, planter: false, blooms: true },
      { x: 41.9,  z: -8.6, r: 0.92, mounds: 3, scale: 0.98, planter: false, blooms: false },
      { x: 41.8,  z: -16.0, r: 0.88, mounds: 3, scale: 0.92, planter: false, blooms: true },
      // Kaze no Sato Village entrance palm bases
      { x: -7.6,  z: -130.8, r: 0.88, mounds: 3, scale: 0.94, planter: true, blooms: false },
      { x: 7.6,   z: -130.8, r: 0.88, mounds: 3, scale: 0.94, planter: true, blooms: false },
      { x: -17.6, z: -130.6, r: 0.84, mounds: 3, scale: 0.90, planter: false, blooms: true }
    ];

    const planterGeos = [];
    const shrubGeos = [];
    shrubSpecs.forEach((cl) => appendShrubCluster(cl, rand, planterGeos, shrubGeos));

    if (planterGeos.length > 0) {
      const planterMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.04
      });
      const planterMesh = new THREE.Mesh(mergeGeos(planterGeos), planterMat);
      planterMesh.receiveShadow = true;
      planterMesh.castShadow = true;
      root.add(planterMesh);
    }

    if (shrubGeos.length > 0) {
      const shrubMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.02
      });
      const shrubMesh = new THREE.Mesh(mergeGeos(shrubGeos), shrubMat);
      shrubMesh.castShadow = true;
      shrubMesh.receiveShadow = true;
      root.add(shrubMesh);
    }

    // ─── Mood Targets & Smooth Animation Loop ────────────────────────────
    let curPoolOp = 0.04;
    let curAmberInt = 0.22;
    let curCyanInt = 0.16;
    let curPuddleOp = 0.62;
    let curPuddleEnv = 2.35;

    function getMoodTargets(mood) {
      switch (mood) {
        case 'twilight':
          return { pool: 0.78, amber: 2.35, cyan: 1.65, puddleOp: 0.72, puddleEnv: 2.75 };
        case 'sunset':
          return { pool: 0.42, amber: 1.45, cyan: 1.05, puddleOp: 0.68, puddleEnv: 2.65 };
        case 'morning':
          return { pool: 0.06, amber: 0.28, cyan: 0.20, puddleOp: 0.58, puddleEnv: 2.20 };
        case 'afternoon':
        default:
          return { pool: 0.03, amber: 0.18, cyan: 0.14, puddleOp: 0.62, puddleEnv: 2.35 };
      }
    }

    function update(t, dt, mood, reduceMotion) {
      const time = Number.isFinite(t) ? t : 0;
      const safeDt = Math.min(0.1, Math.max(0.001, Number.isFinite(dt) ? dt : 0.016));
      const lerp = 1.0 - Math.exp(-safeDt * 2.8);

      // 1. Gently sway Royal Palm crowns in the coastal breeze
      if (!reduceMotion) {
        for (let i = 0; i < palmCrowns.length; i++) {
          const pc = palmCrowns[i];
          const w1 = Math.sin(time * pc.speed + pc.phase);
          const w2 = Math.cos(time * pc.speed * 0.63 + pc.phase * 1.4);
          pc.mesh.rotation.z = w1 * pc.amp;
          pc.mesh.rotation.x = w2 * pc.amp * 0.72;
        }
      } else {
        for (let i = 0; i < palmCrowns.length; i++) {
          palmCrowns[i].mesh.rotation.x = 0;
          palmCrowns[i].mesh.rotation.z = 0;
        }
      }

      // 2. Smoothly ramp coastal streetlamp pools, LED emissives & puddle sheen by mood
      const tgt = getMoodTargets(mood);
      curPoolOp += (tgt.pool - curPoolOp) * lerp;
      curAmberInt += (tgt.amber - curAmberInt) * lerp;
      curCyanInt += (tgt.cyan - curCyanInt) * lerp;
      curPuddleOp += (tgt.puddleOp - curPuddleOp) * lerp;
      curPuddleEnv += (tgt.puddleEnv - curPuddleEnv) * lerp;

      const shimmer = reduceMotion ? 1.0 : (0.96 + Math.sin(time * 2.1) * 0.04);
      poolMat.opacity = curPoolOp * shimmer;
      haloMat.opacity = Math.min(0.88, curPoolOp * 1.08) * shimmer;
      amberLedMat.emissiveIntensity = curAmberInt * shimmer;
      cyanLedMat.emissiveIntensity = curCyanInt * (reduceMotion ? 1.0 : (0.94 + Math.sin(time * 1.6 + 1.2) * 0.06));
      puddleMat.opacity = curPuddleOp;
      puddleMat.envMapIntensity = curPuddleEnv;
    }

    return {
      update,
      root,
      palmCount: palmSpecs.length,
      puddleCount: puddleSpecs.length,
      lampGlows,
      lampCount: lampSpecs.length
    };
  }

  return { build };
})();
