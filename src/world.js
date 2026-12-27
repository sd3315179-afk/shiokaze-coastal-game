/* Smooth coastal environment builder: sky dome, clouds, headlands, terrain, road, puddles, harbour, GLSL ocean, piers, lighthouse, curved boats, stairs, torii gates, viewpoint, organic trees, seagulls, petals & god-rays. */
window.WorldBuilder = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;

  function seeded(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function mergeGeos(geos) {
    let posCount = 0;
    const list = geos.map((g) => (g.index ? g.toNonIndexed() : g));
    for (let i = 0; i < list.length; i++) posCount += list[i].attributes.position.count;
    const pos = new Float32Array(posCount * 3);
    const nrm = new Float32Array(posCount * 3);
    const uv = new Float32Array(posCount * 2);
    let hasCol = false;
    for (let i = 0; i < list.length; i++) if (list[i].attributes.color) { hasCol = true; break; }
    const col = hasCol ? new Float32Array(posCount * 3) : null;
    let off = 0;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      const u = g.attributes.uv ? g.attributes.uv.array : null;
      const c = g.attributes.color ? g.attributes.color.array : null;
      const cnt = g.attributes.position.count;
      pos.set(p, off * 3);
      nrm.set(n, off * 3);
      if (u) uv.set(u, off * 2);
      if (col) {
        if (c) col.set(c, off * 3);
        else for (let k = 0; k < cnt * 3; k++) col[off * 3 + k] = 1;
      }
      off += cnt;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    for (let i = 0; i < geos.length; i++) {
      if (list[i] !== geos[i]) list[i].dispose();
      geos[i].dispose();
    }
    return out;
  }

  function makeEnvTex(zenithHex, horizonHex, groundHex, sunHex, sunX, midHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    const mid = midHex || horizonHex;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, zenithHex);
    gr.addColorStop(0.24, zenithHex);
    gr.addColorStop(0.41, mid);
    gr.addColorStop(0.495, horizonHex);
    gr.addColorStop(0.515, horizonHex);
    gr.addColorStop(0.57, groundHex);
    gr.addColorStop(1.0, '#101218');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 128);

    // Subtle dark-grounded bounce tint over lower hemisphere while preserving crisp horizon contrast
    const bg = g.createLinearGradient(0, 66, 0, 128);
    bg.addColorStop(0.0, 'rgba(0,0,0,0.0)');
    bg.addColorStop(0.35, 'rgba(0,0,0,0.22)');
    bg.addColorStop(1.0, 'rgba(0,0,0,0.52)');
    g.fillStyle = bg;
    g.fillRect(0, 66, 256, 62);

    // Subtle bright horizon reflection sheen band for cars, train windows, wet puddles & steel rails
    const hb = g.createLinearGradient(0, 56, 0, 69);
    hb.addColorStop(0.0, 'rgba(255,255,255,0)');
    hb.addColorStop(0.52, 'rgba(255,246,232,0.28)');
    hb.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = hb;
    g.fillRect(0, 56, 256, 13);

    // Crisp horizontal coastal cloud-glint ribbons in upper hemisphere
    g.save();
    g.globalAlpha = 0.2;
    g.fillStyle = sunHex;
    for (let i = 0; i < 6; i++) {
      const cy = 28 + (i % 3) * 9;
      const cx = (i * 47 + 22) % 256;
      const cw = 36 + (i % 2) * 26;
      g.beginPath();
      g.ellipse(cx, cy, cw * 0.5, 2.2 + (i % 2) * 1.1, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    // Sharper radial sun glare + tight specular hot core (tiled across seam if near edge)
    const sx = (((0.5 + sunX * 0.35) % 1) + 1) % 1 * 256;
    const sy = 56;
    [sx - 256, sx, sx + 256].forEach((px) => {
      const sg = g.createRadialGradient(px, sy, 1, px, sy, 48);
      sg.addColorStop(0.0, '#ffffff');
      sg.addColorStop(0.08, sunHex);
      sg.addColorStop(0.28, 'rgba(255,214,168,0.52)');
      sg.addColorStop(0.6, 'rgba(255,180,120,0.14)');
      sg.addColorStop(1.0, 'rgba(255,180,120,0)');
      g.fillStyle = sg;
      g.fillRect(0, 0, 256, 128);
    });

    const t = new THREE.CanvasTexture(c);
    t.mapping = THREE.EquirectangularReflectionMapping;
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeLighthouseTex() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#f2ede4';
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#c44536';
    g.fillRect(0, 122, 256, 98);
    g.fillRect(0, 318, 256, 92);
    const r = seeded(314);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(40,36,34,0.05)';
      g.fillRect(r() * 256, r() * 512, 2, 4 + r() * 6);
    }
    const wg = g.createLinearGradient(0, 410, 0, 512);
    wg.addColorStop(0, 'rgba(38,44,40,0)');
    wg.addColorStop(1, 'rgba(38,44,40,0.34)');
    g.fillStyle = wg;
    g.fillRect(0, 410, 256, 102);
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makePetalPointTex() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    g.translate(32, 32);
    g.rotate(-0.4);
    g.fillStyle = '#ffdce8';
    g.beginPath();
    g.moveTo(0, -22);
    g.bezierCurveTo(18, -14, 18, 12, 0, 22);
    g.bezierCurveTo(-18, 12, -18, -14, 0, -22);
    g.fill();
    g.fillStyle = 'rgba(240,160,188,0.45)';
    g.beginPath();
    g.ellipse(0, 5, 8, 10, 0, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeFadedStripeTex() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(246,244,236,0.88)';
    g.fillRect(8, 8, 112, 240);
    const r = seeded(909);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) {
      g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.25})`;
      g.fillRect(r() * 128, r() * 256, 3 + r() * 12, 3 + r() * 14);
    }
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeToriiPlaqueTex() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1d1f';
    g.fillRect(0, 0, 128, 192);
    g.strokeStyle = '#d4a64a';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 112, 176);
    g.fillStyle = '#e5be6a';
    g.font = 'bold 54px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('潮', 64, 68);
    g.fillText('風', 64, 130);
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeContactShadow(w, d, opacity = 0.72) {
    const mat = new THREE.MeshBasicMaterial({
      map: PT.contactShadowTex(),
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  function buildBoatHullGeometry(len, maxHalfW, depth, keelDepth) {
    const slicesZ = 18;
    const segU = 12;
    const verts = [];
    const uvs = [];
    const idx = [];
    const zMin = -len * 0.5;
    const zMax = len * 0.5;

    function hullPoint(tz, tu) {
      // tz: 0 = stern (-z), 1 = bow (+z)
      const z = zMin + tz * len;
      let widthProfile;
      if (tz > 0.45) {
        const b = (tz - 0.45) / 0.55;
        widthProfile = Math.cos(b * Math.PI * 0.5) * (1.0 - 0.08 * b);
        widthProfile = Math.pow(Math.max(0, widthProfile), 0.78);
      } else {
        const s = (0.45 - tz) / 0.45;
        widthProfile = 0.68 + 0.32 * Math.cos(s * Math.PI * 0.5);
      }
      const hw = maxHalfW * Math.max(0.03, widthProfile);
      const sheer = Math.pow(Math.max(0, tz - 0.35), 1.6) * 0.48 + Math.pow(Math.max(0, 0.25 - tz), 1.8) * 0.22;
      const topY = depth + sheer;
      const botY = -keelDepth * (1.0 - 0.62 * Math.pow(Math.max(0, tz - 0.55) / 0.45, 1.5)) - 0.04 * (1 - tz);
      // tu: -1 = port gunwale, 0 = keel, +1 = starboard gunwale
      const a = Math.abs(tu);
      const flare = 0.76 + 0.24 * Math.pow(a, 0.6);
      const x = Math.sign(tu) * hw * Math.sin(a * Math.PI * 0.5) * flare;
      const y = botY + (topY - botY) * Math.pow(a, 1.85);
      return [x, y, z];
    }

    for (let iz = 0; iz <= slicesZ; iz++) {
      const tz = iz / slicesZ;
      for (let iu = 0; iu <= segU; iu++) {
        const tu = (iu / segU) * 2 - 1;
        const p = hullPoint(tz, tu);
        verts.push(p[0], p[1], p[2]);
        uvs.push(tz, iu / segU);
      }
    }
    const stride = segU + 1;
    for (let iz = 0; iz < slicesZ; iz++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iz * stride + iu;
        const b = a + stride;
        const c = b + 1;
        const d = a + 1;
        idx.push(a, d, b, b, d, c);
      }
    }

    // Flat curved deck cap slightly inset from gunwale (normal +Y)
    const deckStart = verts.length / 3;
    for (let iz = 0; iz <= slicesZ; iz++) {
      const tz = iz / slicesZ;
      const pL = hullPoint(tz, -1);
      const pR = hullPoint(tz, 1);
      const dy = pL[1] - 0.08;
      verts.push(pL[0] * 0.94, dy, pL[2]);
      uvs.push(tz, 0.0);
      verts.push(pR[0] * 0.94, dy, pR[2]);
      uvs.push(tz, 1.0);
    }
    for (let iz = 0; iz < slicesZ; iz++) {
      const a = deckStart + iz * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }

    // Transom stern cap (normal -Z)
    const stStart = verts.length / 3;
    for (let iu = 0; iu <= segU; iu++) {
      const tu = (iu / segU) * 2 - 1;
      const p = hullPoint(0, tu);
      verts.push(p[0], p[1], p[2]);
      uvs.push(iu / segU, 0);
    }
    const pMidTop = hullPoint(0, -1);
    verts.push(0, pMidTop[1] - 0.06, zMin);
    uvs.push(0.5, 1);
    const centerIdx = verts.length / 3 - 1;
    for (let iu = 0; iu < segU; iu++) {
      idx.push(centerIdx, stStart + iu, stStart + iu + 1);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function makeBoat(opts) {
    const grp = new THREE.Group();
    const len = opts.len || 6.6;
    const hw = opts.hw || 1.28;

    const hullGeo = buildBoatHullGeometry(len, hw, 0.68, 0.42);
    const hullMat = new THREE.MeshStandardMaterial({
      color: opts.hullColor || '#f2efe6',
      roughness: 0.48,
      metalness: 0.08
    });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    grp.add(hull);

    // Painted accent waterline band (curved hull copy scaled slightly outward/lower)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: opts.stripeColor || '#265c78',
      roughness: 0.56,
      metalness: 0.06
    });
    const stripeGeo = buildBoatHullGeometry(len * 0.992, hw * 1.015, 0.22, 0.46);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.y = -0.02;
    grp.add(stripe);

    // Wooden inner deck strip
    const dShape = new THREE.Shape();
    dShape.moveTo(-hw * 0.72, len * 0.46);
    dShape.lineTo(hw * 0.72, len * 0.46);
    dShape.quadraticCurveTo(hw * 0.88, -len * 0.02, 0, -len * 0.46);
    dShape.quadraticCurveTo(-hw * 0.88, -len * 0.02, -hw * 0.72, len * 0.46);
    const dGeo = new THREE.ShapeGeometry(dShape, 12);
    dGeo.rotateX(-Math.PI / 2);
    const deckMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#9b7a58', 1.2, 2.2),
      roughness: 0.82
    });
    const deck = new THREE.Mesh(dGeo, deckMat);
    deck.position.y = 0.64;
    deck.receiveShadow = true;
    grp.add(deck);

    // Smooth curved gunwale rail around bow & sides
    const railPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const tz = t;
      const z = -len * 0.5 + tz * len;
      let wp = tz > 0.45 ? Math.pow(Math.max(0, Math.cos(((tz - 0.45) / 0.55) * Math.PI * 0.5)), 0.78) : 0.68 + 0.32 * Math.cos(((0.45 - tz) / 0.45) * Math.PI * 0.5);
      const sheer = Math.pow(Math.max(0, tz - 0.35), 1.6) * 0.48 + Math.pow(Math.max(0, 0.25 - tz), 1.8) * 0.22;
      railPts.push(new THREE.Vector3(hw * Math.max(0.03, wp), 0.71 + sheer, z));
    }
    const trimMat = new THREE.MeshStandardMaterial({ color: opts.trimColor || '#c84b3b', roughness: 0.52 });
    const rCurve = new THREE.CatmullRomCurve3(railPts);
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 22, 0.055, 6, false), trimMat));
    const lPts = railPts.map((p) => new THREE.Vector3(-p.x, p.y, p.z));
    grp.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lPts), 22, 0.055, 6, false), trimMat));

    // Rounded wheelhouse cabin (ExtrudeGeometry w/ bevels)
    const cShape = new THREE.Shape();
    const cw = hw * 0.96, cd = 1.65;
    cShape.moveTo(-cw * 0.5 + 0.16, 0);
    cShape.lineTo(cw * 0.5 - 0.16, 0);
    cShape.quadraticCurveTo(cw * 0.5, 0, cw * 0.5, 0.18);
    cShape.lineTo(cw * 0.44, 1.38);
    cShape.quadraticCurveTo(cw * 0.42, 1.56, cw * 0.22, 1.58);
    cShape.lineTo(-cw * 0.22, 1.58);
    cShape.quadraticCurveTo(-cw * 0.42, 1.56, -cw * 0.44, 1.38);
    cShape.lineTo(-cw * 0.5, 0.18);
    cShape.quadraticCurveTo(-cw * 0.5, 0, -cw * 0.5 + 0.16, 0);
    const cabGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: cd,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.1,
      bevelSegments: 3
    });
    cabGeo.translate(0, 0, -cd * 0.5);
    const cabin = new THREE.Mesh(cabGeo, new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.44, metalness: 0.06 }));
    cabin.position.set(0, 0.62, -0.35);
    cabin.castShadow = true;
    cabin.receiveShadow = true;
    grp.add(cabin);

    // Curved overhanging cabin roof visor
    const roofGeo = new THREE.CylinderGeometry(cw * 0.6, cw * 0.64, cd + 0.62, 12, 1, false, -0.52, 1.04);
    roofGeo.rotateZ(Math.PI / 2);
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.scale(1.0, 0.22, 1.0);
    const roof = new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: opts.stripeColor || '#265c78', roughness: 0.42 }));
    roof.position.set(0, 2.28, -0.26);
    roof.castShadow = true;
    grp.add(roof);

    // Reflective dark cabin glass wrap
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#1b2c38',
      roughness: 0.08,
      metalness: 0.92
    });
    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.78, 0.48, 0.08), glassMat);
    frontWin.position.set(0, 1.72, 0.58);
    frontWin.rotation.x = -0.09;
    grp.add(frontWin);
    const sideWinGeo = new THREE.BoxGeometry(0.08, 0.46, cd * 0.74);
    const winL = new THREE.Mesh(sideWinGeo, glassMat);
    winL.position.set(-cw * 0.48, 1.72, -0.35);
    const winR = winL.clone();
    winR.position.x = cw * 0.48;
    grp.add(winL, winR);

    // Mast, radar crossarm & tiny navigation halos
    const mastMat = new THREE.MeshStandardMaterial({ color: '#d8d5cc', roughness: 0.45, metalness: 0.35 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.052, 2.15, 8), mastMat);
    mast.position.set(0, 3.22, -0.38);
    mast.castShadow = true;
    grp.add(mast);
    const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.15, 6), mastMat);
    cross.rotation.z = Math.PI / 2;
    cross.position.set(0, 3.75, -0.38);
    grp.add(cross);

    const mastGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: PT.glowTex('255,224,160'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.55
    }));
    mastGlow.scale.set(0.75, 0.75, 1);
    mastGlow.position.set(0, 4.32, -0.38);
    grp.add(mastGlow);

    // Lifebuoy ring on cabin side
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.068, 8, 18), new THREE.MeshStandardMaterial({ color: '#e85d3c', roughness: 0.5 }));
    buoy.position.set(cw * 0.58, 1.38, -0.58);
    buoy.rotation.y = Math.PI / 2;
    grp.add(buoy);

    // Hanging dark rubber fenders on side
    const fenderMat = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.72 });
    [-1.4, 0.25].forEach((fz) => {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 8), fenderMat);
      f.position.set(hw * 0.96, 0.36, fz);
      grp.add(f);
    });

    // Small coiled rope on foredeck
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 14), new THREE.MeshStandardMaterial({ color: '#b59a6f', roughness: 0.92 }));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(0.26, 0.72, 1.48);
    grp.add(rope);

    grp.userData.glassMat = glassMat;
    grp.userData.mastGlow = mastGlow;
    grp.userData.bx = opts.x;
    grp.userData.bz = opts.z;
    grp.userData.baseYaw = opts.yaw || 0;
    grp.userData.phase = opts.phase || 0;
    grp.position.set(opts.x, WH.getWaterHeight(opts.x, opts.z, 0), opts.z);
    grp.rotation.y = opts.yaw || 0;
    return grp;
  }

  function makeTaperedCurveGeo(curve, segs, radSegs, rStart, rEnd) {
    const frames = curve.computeFrenetFrames(segs, false);
    const verts = [];
    const uvs = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = curve.getPointAt(t);
      const r = rStart + (rEnd - rStart) * Math.pow(t, 0.85);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      for (let j = 0; j <= radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const cs = Math.cos(a), sn = Math.sin(a);
        verts.push(
          p.x + r * (cs * N.x + sn * B.x),
          p.y + r * (cs * N.y + sn * B.y),
          p.z + r * (cs * N.z + sn * B.z)
        );
        uvs.push(j / radSegs, t);
      }
    }
    const stride = radSegs + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * stride + j;
        const b = a + stride;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function makeToriiGate(x, y, z, span, height, plaqueTex) {
    const grp = new THREE.Group();
    const vermilion = new THREE.MeshStandardMaterial({ color: '#c43e2d', roughness: 0.42, metalness: 0.06 });
    const darkStone = new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: 0.86 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.62, metalness: 0.14 });
    const halfSpan = span * 0.5;
    const baseR = 0.34, topR = 0.25;
    const lean = 0.22;

    [-1, 1].forEach((side) => {
      const sx = side * halfSpan;
      // Stone nemaki base
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.18, baseR * 1.38, 0.72, 12), darkStone);
      plinth.position.set(sx, 0.22, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      grp.add(plinth);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(baseR * 1.06, baseR * 1.16, 0.22, 12), capMat);
      collar.position.set(sx, 0.62, 0);
      grp.add(collar);
      // Tapered inward-battered hashira pillar
      const pCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.4, 0),
        new THREE.Vector3(sx - side * lean * 0.5, height * 0.5, 0),
        new THREE.Vector3(sx - side * lean, height, 0)
      ]);
      const pillar = new THREE.Mesh(makeTaperedCurveGeo(pCurve, 8, 12, baseR, topR), vermilion);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      grp.add(pillar);
    });

    // Lower tie beam (nuki) with subtle upward arch & wedges (kusabi)
    const nukiY = height * 0.76;
    const nukiPts = [];
    for (let i = 0; i <= 12; i++) {
      const u = (i / 12) * 2 - 1;
      nukiPts.push(new THREE.Vector3(u * (halfSpan + 1.15), nukiY + u * u * 0.14, 0));
    }
    const nukiGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(nukiPts), 16, 0.16, 8, false);
    nukiGeo.scale(1, 1.35, 0.68);
    const nuki = new THREE.Mesh(nukiGeo, vermilion);
    nuki.position.y = -nukiY * 0.35;
    nuki.castShadow = true;
    grp.add(nuki);

    [-1, 1].forEach((side) => {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.36), capMat);
      w.position.set(side * (halfSpan - lean * 0.76), nukiY + 0.08, 0);
      grp.add(w);
    });

    // Central plaque (gakuzuka)
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.24, 0.18), capMat);
    plaqueFrame.position.set(0, nukiY + (height - nukiY) * 0.52, 0);
    plaqueFrame.castShadow = true;
    grp.add(plaqueFrame);
    const plaqueFaceMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.46, metalness: 0.25 });
    const plaqueFront = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.06), plaqueFaceMat);
    plaqueFront.position.set(0, plaqueFrame.position.y, 0.095);
    const plaqueBack = plaqueFront.clone();
    plaqueBack.rotation.y = Math.PI;
    plaqueBack.position.z = -0.095;
    grp.add(plaqueFront, plaqueBack);

    // Arched vermilion shimaki lintel
    const archHalf = halfSpan + 1.55;
    const archPts = [];
    for (let i = 0; i <= 20; i++) {
      const u = (i / 20) * 2 - 1;
      archPts.push(new THREE.Vector3(u * archHalf, height + Math.pow(Math.abs(u), 2.15) * 0.72, 0));
    }
    const archCurve = new THREE.CatmullRomCurve3(archPts);
    const shimakiGeo = new THREE.TubeGeometry(archCurve, 26, 0.24, 8, false);
    shimakiGeo.scale(1, 0.92, 1.55);
    const shimaki = new THREE.Mesh(shimakiGeo, vermilion);
    shimaki.position.y = height * (1 - 0.92) + 0.05;
    shimaki.castShadow = true;
    grp.add(shimaki);

    // Dark curved kasagi roof cap sweeping gracefully beyond shimaki
    const kasagiPts = [];
    for (let i = 0; i <= 22; i++) {
      const u = (i / 22) * 2 - 1;
      kasagiPts.push(new THREE.Vector3(u * (archHalf + 0.42), height + 0.34 + Math.pow(Math.abs(u), 2.1) * 0.88, 0));
    }
    const kasagiGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kasagiPts), 28, 0.22, 8, false);
    kasagiGeo.scale(1, 0.65, 2.35);
    const kasagi = new THREE.Mesh(kasagiGeo, capMat);
    kasagi.position.y = (height + 0.34) * (1 - 0.65);
    kasagi.castShadow = true;
    grp.add(kasagi);

    grp.position.set(x, y, z);
    return grp;
  }

  function makeStoneLantern(x, y, z) {
    const grp = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#a8a59b',
      map: PT.stoneWall(1, 1),
      bumpMap: PT.stoneBump(1, 1),
      bumpScale: 0.025,
      roughness: 0.9
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.28, 6), stoneMat);
    base.position.y = 0.14;
    base.castShadow = true;
    base.receiveShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.88, 8), stoneMat);
    shaft.position.y = 0.72;
    shaft.castShadow = true;
    const chudai = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.22, 0.22, 6), stoneMat);
    chudai.position.y = 1.24;
    chudai.castShadow = true;

    const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd98a' });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.36, 6), glowMat);
    core.position.y = 1.53;
    grp.add(base, shaft, chudai, core);

    // 4 thin stone corner mullions around glowing firebox
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.42, 5), stoneMat);
      m.position.set(Math.cos(a) * 0.24, 1.53, Math.sin(a) * 0.24);
      grp.add(m);
    }

    // Curved pagoda-like roof (kasa)
    const kasaPts = [
      new THREE.Vector2(0.01, 0.38),
      new THREE.Vector2(0.16, 0.26),
      new THREE.Vector2(0.42, 0.1),
      new THREE.Vector2(0.62, 0.02),
      new THREE.Vector2(0.56, -0.05),
      new THREE.Vector2(0.01, -0.02)
    ];
    const kasa = new THREE.Mesh(new THREE.LatheGeometry(kasaPts, 6), stoneMat);
    kasa.position.y = 1.74;
    kasa.castShadow = true;
    const hoju = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), stoneMat);
    hoju.scale.set(0.9, 1.3, 0.9);
    hoju.position.y = 2.18;
    grp.add(kasa, hoju);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: PT.glowTex('255,212,130'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.42
    }));
    halo.scale.set(2.2, 2.2, 1);
    halo.position.y = 1.55;
    grp.add(halo);

    const cs = makeContactShadow(1.6, 1.6, 0.58);
    cs.position.y = 0.02;
    grp.add(cs);

    grp.position.set(x, y, z);
    grp.userData.halo = halo;
    grp.userData.glowMat = glowMat;
    return grp;
  }

  function makeBench(x, y, z, rotY = 0) {
    const grp = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#9b734e', 1.6, 0.6),
      roughness: 0.78
    });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#2b3238', roughness: 0.52, metalness: 0.62 });

    // Curved cast-iron leg frames
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.25),
      new THREE.Vector3(0, 0.42, 0.2),
      new THREE.Vector3(0, 0.42, -0.22),
      new THREE.Vector3(0, 0.0, -0.28)
    ]);
    const backCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.42, -0.22),
      new THREE.Vector3(0, 0.88, -0.34)
    ]);
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, 0.2),
      new THREE.Vector3(0, 0.62, 0.14),
      new THREE.Vector3(0, 0.64, -0.26)
    ]);
    [-0.86, 0.86].forEach((lx) => {
      const l = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 12, 0.032, 6, false), ironMat);
      l.position.x = lx;
      l.castShadow = true;
      const b = new THREE.Mesh(new THREE.TubeGeometry(backCurve, 6, 0.03, 6, false), ironMat);
      b.position.x = lx;
      const a = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.026, 6, false), ironMat);
      a.position.x = lx;
      grp.add(l, b, a);
    });

    // Smooth rounded wood slats for seat & backrest
    const slatGeo = new THREE.BoxGeometry(2.02, 0.048, 0.105);
    [0.18, 0.04, -0.1, -0.22].forEach((sz, i) => {
      const s = new THREE.Mesh(slatGeo, woodMat);
      s.position.set(0, 0.45 + (i === 0 ? -0.01 : 0), sz);
      s.rotation.x = i === 0 ? 0.14 : 0;
      s.castShadow = true;
      s.receiveShadow = true;
      grp.add(s);
    });
    [0.58, 0.72, 0.85].forEach((by, i) => {
      const s = new THREE.Mesh(slatGeo, woodMat);
      s.position.set(0, by, -0.26 - i * 0.042);
      s.rotation.x = 1.28;
      s.castShadow = true;
      grp.add(s);
    });

    const cs = makeContactShadow(2.55, 1.15, 0.6);
    cs.position.y = 0.02;
    grp.add(cs);
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;
    return grp;
  }

  function makeOrganicTreeGeos(spec, rand, barkGeos, folBuckets) {
    const { x, z, type, scale } = spec;
    const baseY = WH.getGroundHeight(x, z);
    const h = (type === 'pine' ? 6.8 : (type === 'sakura' ? 5.2 : 5.6)) * scale;
    const leanX = (rand() - 0.5) * 0.9 * scale;
    const leanZ = (rand() - 0.5) * 0.9 * scale;
    const trunkTop = new THREE.Vector3(x + leanX, baseY + h * 0.62, z + leanZ);
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, baseY - 0.25, z),
      new THREE.Vector3(x + leanX * 0.35 + (rand() - 0.5) * 0.25, baseY + h * 0.28, z + leanZ * 0.35 + (rand() - 0.5) * 0.25),
      trunkTop
    ]);
    barkGeos.push(makeTaperedCurveGeo(trunkCurve, 7, 7, 0.3 * scale, 0.13 * scale));

    const branchCount = type === 'pine' ? 4 : 5;
    const tipPts = [new THREE.Vector3(x + leanX * 1.12, baseY + h * (type === 'pine' ? 0.92 : 0.8), z + leanZ * 1.12)];
    for (let i = 0; i < branchCount; i++) {
      const a = (i / branchCount) * Math.PI * 2 + rand() * 0.65;
      const reach = (type === 'sakura' ? 2.15 : (type === 'pine' ? 1.55 : 1.75)) * scale * (0.8 + rand() * 0.42);
      const startT = 0.52 + rand() * 0.45;
      const start = trunkCurve.getPointAt(startT);
      const midY = start.y + h * (0.14 + rand() * 0.1);
      const endY = start.y + h * (type === 'sakura' ? 0.16 + rand() * 0.18 : 0.2 + rand() * 0.2);
      const mid = new THREE.Vector3(start.x + Math.cos(a) * reach * 0.55, midY, start.z + Math.sin(a) * reach * 0.55);
      const end = new THREE.Vector3(start.x + Math.cos(a) * reach, endY, start.z + Math.sin(a) * reach);
      const bc = new THREE.CatmullRomCurve3([start, mid, end]);
      barkGeos.push(makeTaperedCurveGeo(bc, 5, 5, 0.12 * scale, 0.045 * scale));
      tipPts.push(end);
      tipPts.push(mid.clone().add(new THREE.Vector3(0, 0.42 * scale, 0)));
    }

    const cardsPerTip = type === 'sakura' ? 2 : 2;
    const tmpM = new THREE.Matrix4();
    const tmpE = new THREE.Euler();
    const tmpQ = new THREE.Quaternion();
    const tmpS = new THREE.Vector3();
    for (let t = 0; t < tipPts.length; t++) {
      const tp = tipPts[t];
      for (let c = 0; c < cardsPerTip; c++) {
        const cardSize = (type === 'sakura' ? 2.45 : (type === 'pine' ? 2.0 : 2.25)) * scale * (0.82 + rand() * 0.36);
        const cg = new THREE.PlaneGeometry(cardSize, cardSize * (type === 'pine' ? 0.85 : 0.96));
        tmpE.set(
          (rand() - 0.5) * 1.15 - (c === 0 ? 0.28 : 0.05),
          rand() * Math.PI * 2,
          (rand() - 0.5) * 0.9
        );
        tmpQ.setFromEuler(tmpE);
        tmpS.set(1, 1, 1);
        tmpM.compose(
          new THREE.Vector3(
            tp.x + (rand() - 0.5) * 0.55 * scale,
            tp.y + (rand() - 0.3) * 0.45 * scale,
            tp.z + (rand() - 0.5) * 0.55 * scale
          ),
          tmpQ,
          tmpS
        );
        cg.applyMatrix4(tmpM);
        folBuckets[type].push(cg);
      }
    }
    return { x, y: baseY, z, r: (type === 'sakura' ? 4.4 : 3.6) * scale };
  }

  function makeSeagull() {
    const grp = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#f6f5f2', roughness: 0.72 });
    const tipMat = new THREE.MeshStandardMaterial({ color: '#454c54', roughness: 0.78 });
    const beakMat = new THREE.MeshStandardMaterial({ color: '#e69b3a', roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), bodyMat);
    body.scale.set(0.75, 0.65, 2.3);
    grp.add(body);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.18, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.01, 0.44);
    grp.add(beak);
    const tailMat = new THREE.MeshStandardMaterial({ color: '#f6f5f2', roughness: 0.72, side: THREE.DoubleSide });
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), tailMat);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 0.02, -0.45);
    grp.add(tail);

    const makeWing = (side) => {
      const innerPivot = new THREE.Group();
      innerPivot.position.set(side * 0.08, 0.04, 0.04);
      const innerGeo = new THREE.PlaneGeometry(0.58, 0.24);
      innerGeo.rotateX(-Math.PI / 2);
      innerGeo.translate(side * 0.29, 0, -0.04);
      const inner = new THREE.Mesh(innerGeo, bodyMat);
      inner.material.side = THREE.DoubleSide;
      innerPivot.add(inner);

      const outerPivot = new THREE.Group();
      outerPivot.position.set(side * 0.56, 0, -0.03);
      const outerGeo = new THREE.PlaneGeometry(0.52, 0.18);
      outerGeo.rotateX(-Math.PI / 2);
      outerGeo.translate(side * 0.24, 0, -0.08);
      const outer = new THREE.Mesh(outerGeo, tipMat);
      outer.material.side = THREE.DoubleSide;
      outerPivot.add(outer);
      innerPivot.add(outerPivot);
      return { innerPivot, outerPivot };
    };
    const wL = makeWing(-1);
    const wR = makeWing(1);
    grp.add(wL.innerPivot, wR.innerPivot);
    return { grp, wL, wR };
  }

  function build(scene) {
    const root = new THREE.Group();
    scene.add(root);

    // ─── Lighting & Fog ──────────────────────────────────────────────────
    const fog = new THREE.FogExp2('#bdd8ec', 0.0055);
    scene.fog = fog;

    const hemiLight = new THREE.HemisphereLight('#9ad0f8', '#4d4a3f', 0.58);
    root.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff5df', 2.35);
    sunLight.position.set(36, 42, 34);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -36;
    sunLight.shadow.camera.right = 36;
    sunLight.shadow.camera.top = 36;
    sunLight.shadow.camera.bottom = -36;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.035;
    root.add(sunLight);
    root.add(sunLight.target);

    const fillLight = new THREE.DirectionalLight('#7db6eb', 0.32);
    fillLight.position.set(-40, 22, -26);
    root.add(fillLight);

    // High-contrast procedural envMap for cars, train windows, wet puddles, rails & boat glass
    const envCache = {
      morning: makeEnvTex('#3580c8', '#f7efe2', '#2f3b38', '#fff6dc', -0.55, '#98cae8'),
      afternoon: makeEnvTex('#1d68c0', '#e4f2fb', '#2e3b38', '#fff7dc', 0.45, '#6bb2e6'),
      sunset: makeEnvTex('#202759', '#ff9a5a', '#2b2430', '#ffd088', -0.35, '#e86a7c'),
      twilight: makeEnvTex('#0c1736', '#6e5274', '#121824', '#ffbe8c', -0.35, '#3e3260')
    };
    scene.environment = envCache.afternoon;

    // ─── Sky Dome ShaderMaterial (Rayleigh/Mie + Procedural Cumulus) ────
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uZenith: { value: new THREE.Color('#1b62b8') },
        uMid: { value: new THREE.Color('#5aa6e0') },
        uHorizon: { value: new THREE.Color('#cfe6f7') },
        uGround: { value: new THREE.Color('#5f7e96') },
        uSunColor: { value: new THREE.Color('#fff5df') },
        uSunDir: { value: new THREE.Vector3(0.55, 0.56, 0.62).normalize() },
        uMieStrength: { value: 0.48 },
        uCloudLit: { value: new THREE.Color('#fffaf2') },
        uCloudShadow: { value: new THREE.Color('#7ca6cf') },
        uCloudOpacity: { value: 0.56 }
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uZenith, uMid, uHorizon, uGround, uSunColor, uSunDir, uCloudLit, uCloudShadow;
        uniform float uTime, uMieStrength, uCloudOpacity;
        varying vec3 vDir;

        float cloudFbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          v += a * (0.5 + 0.5 * (sin(p.x * 1.15 + sin(p.y * 0.92)) * cos(p.y * 1.05 - cos(p.x * 0.78))));
          p = vec2(p.x * 1.62 - p.y * 1.18, p.x * 1.18 + p.y * 1.62) + vec2(1.7, -2.3);
          a *= 0.5;
          v += a * (0.5 + 0.5 * (sin(p.x * 0.98 + cos(p.y * 1.12)) * cos(p.y * 0.87 + sin(p.x * 0.84))));
          p = vec2(p.x * 1.68 + p.y * 1.12, -p.x * 1.12 + p.y * 1.68) + vec2(-2.9, 1.4);
          a *= 0.5;
          v += a * (0.5 + 0.5 * sin(p.x * 1.2 + sin(p.y * 1.3)));
          p = vec2(p.x * 1.75 - p.y * 1.05, p.x * 1.05 + p.y * 1.75) + vec2(0.8, 3.1);
          a *= 0.5;
          v += a * (0.5 + 0.5 * cos(p.x * 1.1 - sin(p.y * 0.9)));
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          vec3 sDir = normalize(uSunDir);
          float h = d.y;
          vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.28, max(h, 0.0)));
          sky = mix(sky, uZenith, smoothstep(0.2, 0.86, max(h, 0.0)));
          sky = mix(sky, uGround, smoothstep(0.0, -0.22, h));

          float mu = max(dot(d, sDir), 0.0001);
          float horizonBand = pow(max(1.0 - abs(h), 0.0001), 5.5);
          sky += uSunColor * horizonBand * 0.26 * uMieStrength;
          float mie = pow(mu, 8.0) * 0.3 + pow(mu, 56.0) * 0.48;
          sky += uSunColor * mie * uMieStrength * 0.72;
          float sunDisc = smoothstep(0.9978, 0.9994, mu);
          sky = mix(sky, uSunColor * 1.55, sunDisc);

          // Procedural drifting layered coastal cumulus & high cirrus bands (zero textures)
          if (h > 0.015 && uCloudOpacity > 0.01) {
            vec2 cp = d.xz / (max(h, 0.07) + 0.16);
            vec2 drift = vec2(uTime * 0.022, uTime * 0.009);
            float base = cloudFbm(cp * 0.5 + drift);
            float xzLen = max(length(sDir.xz), 0.001);
            vec2 sunStep = (sDir.xz / xzLen) * 0.19;
            float litSample = cloudFbm((cp + sunStep) * 0.5 + drift);

            float cloudMask = smoothstep(0.025, 0.19, h) * smoothstep(0.96, 0.34, h);
            float cover = smoothstep(0.45, 0.75, base) * cloudMask * uCloudOpacity;
            float cirrus = smoothstep(0.57, 0.86, cloudFbm(cp * vec2(0.92, 0.27) + drift * 0.62 + vec2(4.2, -1.7)))
                         * smoothstep(0.08, 0.34, h) * smoothstep(0.98, 0.42, h) * 0.28 * uCloudOpacity;

            float sunFacing = clamp((base - litSample) * 4.0 + 0.46, 0.0, 1.0);
            float fwd = pow(mu, 5.0) * 0.62 + pow(mu, 24.0) * 0.48;
            vec3 cShadow = mix(uCloudShadow, uMid, 0.18);
            vec3 cLit = mix(uCloudLit, uSunColor, clamp(0.32 + fwd * 0.52, 0.0, 0.85));
            vec3 cloudCol = mix(cShadow, cLit, clamp(sunFacing * 0.84 + fwd * 0.4, 0.0, 1.0));
            float underRim = smoothstep(0.43, 0.6, base) * (1.0 - smoothstep(0.6, 0.8, base)) * (0.3 + 0.7 * fwd);
            cloudCol += uCloudLit * underRim * 0.42;

            sky = mix(sky, mix(uHorizon, cLit, 0.68), clamp(cirrus, 0.0, 0.46));
            sky = mix(sky, cloudCol, clamp(cover, 0.0, 0.86));
          }

          // Subtle backlit sun veil over cloud edges
          sky += uSunColor * pow(mu, 18.0) * 0.24 * uMieStrength;
          gl_FragColor = vec4(sky, 1.0);
        }`
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), skyMat);
    skyDome.frustumCulled = false;
    skyDome.renderOrder = -100;
    root.add(skyDome);

    // ─── 18 Painted Cumulus Cloud Sprites ────────────────────────────────
    const cloudTex = PT.cloudTex();
    const cloudRand = seeded(42);
    const clouds = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (cloudRand() - 0.5) * 0.24;
      const dist = 122 + cloudRand() * 72;
      const cy = 24 + cloudRand() * 34;
      const sm = new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.56 + cloudRand() * 0.26,
        fog: false,
        depthWrite: false,
        color: '#fffcf6'
      });
      const sp = new THREE.Sprite(sm);
      const sw = 38 + cloudRand() * 44;
      sp.scale.set(sw, sw * (0.44 + cloudRand() * 0.14), 1);
      sp.position.set(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
      root.add(sp);
      clouds.push({ sp, ang, dist, cy, speed: 0.002 + cloudRand() * 0.003 });
    }

    // ─── Distant Misty Coastal Headland / Peninsula Silhouettes ──────────
    const headlandMat1 = new THREE.MeshBasicMaterial({ color: '#7ea1b6', fog: true });
    const headlandMat2 = new THREE.MeshBasicMaterial({ color: '#9ab4c4', fog: true });
    function makeHeadland(pts, zPos, mat) {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], -6);
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) sh.lineTo(pts[0][0], pts[0][1]);
        else {
          const prev = pts[i - 1], cur = pts[i];
          sh.quadraticCurveTo((prev[0] + cur[0]) * 0.5, (prev[1] + cur[1]) * 0.5 + 1.2, cur[0], cur[1]);
        }
      }
      sh.lineTo(pts[pts.length - 1][0], -6);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false });
      const m = new THREE.Mesh(geo, mat);
      m.position.z = zPos;
      return m;
    }
    root.add(
      makeHeadland([[-190, 0], [-145, 13], [-105, 8], [-72, 16], [-38, 6], [-18, -2]], 155, headlandMat2),
      makeHeadland([[16, -2], [46, 11], [78, 17], [116, 10], [156, 15], [195, 2]], 142, headlandMat1),
      makeHeadland([[-32, -2], [-18, 4.2], [-2, 1.8], [12, -2]], 178, headlandMat2)
    );

    // ─── Ground Terrain PlaneGeometry(116, 84, 64, 48) ───────────────────
    const tGeo = new THREE.PlaneGeometry(116, 84, 64, 48);
    tGeo.rotateX(-Math.PI / 2);
    tGeo.translate(0, 0, -12);
    const tPos = tGeo.attributes.position;
    const tCols = new Float32Array(tPos.count * 3);
    const cTmp = new THREE.Color();
    for (let i = 0; i < tPos.count; i++) {
      const vx = tPos.getX(i), vz = tPos.getZ(i);
      let vy = WH.getGroundHeight(vx, vz);
      // Slight depression beneath paved road/promenade to prevent z-fighting
      if (vz >= -20.2 && vz <= 26.2 && Math.abs(vx) < 43.5) vy -= 0.04;
      if (vz <= -40.0 && Math.abs(vx) <= 11.4 && vz >= -51.6) vy -= 0.06;
      // Push terrain down under open ocean beyond seawall (except beach cove!)
      if (vz > 26.2 && !(vx >= -5.2 && vx <= 5.8 && vz <= 33.5)) vy = -2.8;
      tPos.setY(i, vy);

      if (vz > 25.0 && vx >= -6.0 && vx <= 6.6) {
        cTmp.set('#d8c49c'); // warm cove sand
      } else if (vz < -20.0) {
        const f = Math.min(1, Math.max(0, (-20 - vz) / 20));
        const pinkPatch = Math.sin(vx * 0.22) * Math.cos(vz * 0.18) > 0.35;
        cTmp.set(pinkPatch ? '#6c8559' : '#4f7348');
        cTmp.lerp(new THREE.Color('#6a8858'), f * 0.42);
      } else if (Math.abs(vz - 14.5) < 2.1) {
        cTmp.set('#8f8b80'); // gravel bed
      } else {
        const n = Math.sin(vx * 0.14 + vz * 0.11) * 0.04;
        cTmp.setRGB(0.45 + n, 0.56 + n, 0.41 + n * 0.5);
      }
      tCols[i * 3] = cTmp.r;
      tCols[i * 3 + 1] = cTmp.g;
      tCols[i * 3 + 2] = cTmp.b;
    }
    tGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
    tGeo.computeVertexNormals();
    const terrain = new THREE.Mesh(
      tGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.02 })
    );
    terrain.receiveShadow = true;
    root.add(terrain);

    // ─── Central Street Asphalt, Lines, Curbs, Crosswalks ────────────────
    const asphMat = new THREE.MeshStandardMaterial({
      map: PT.asphalt(1.6, 8.8),
      bumpMap: PT.asphaltBump(1.6, 8.8),
      bumpScale: 0.032,
      roughness: 0.84,
      metalness: 0.06
    });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 46.2), asphMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.015, 2.9); // Z=-20.2..26.0
    road.receiveShadow = true;
    root.add(road);

    // Harbour Promenade paving (Z=18..26)
    const promMat = new THREE.MeshStandardMaterial({
      color: '#cfd0c9',
      map: PT.asphalt(12, 1.8),
      bumpMap: PT.asphaltBump(12, 1.8),
      bumpScale: 0.018,
      roughness: 0.82,
      metalness: 0.04
    });
    const promLeft = new THREE.Mesh(new THREE.PlaneGeometry(39.2, 8.0), promMat);
    promLeft.rotation.x = -Math.PI / 2;
    promLeft.position.set(-23.4, 0.012, 22.0);
    promLeft.receiveShadow = true;
    const promRight = new THREE.Mesh(new THREE.PlaneGeometry(39.2, 8.0), promMat);
    promRight.rotation.x = -Math.PI / 2;
    promRight.position.set(23.4, 0.012, 22.0);
    promRight.receiveShadow = true;
    root.add(promLeft, promRight);

    // Faded white road edge lines
    const lineMat = new THREE.MeshBasicMaterial({
      color: '#edece4',
      transparent: true,
      opacity: 0.68,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    [-3.42, 3.42].forEach((lx) => {
      const seg1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 31.8), lineMat);
      seg1.rotation.x = -Math.PI / 2;
      seg1.position.set(lx, 0.021, -4.1);
      const seg2 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 7.6), lineMat);
      seg2.rotation.x = -Math.PI / 2;
      seg2.position.set(lx, 0.021, 20.6);
      root.add(seg1, seg2);
    });

    // Subtle dashed center line (avoiding crosswalks & railway crossing)
    for (let dz = -17.5; dz <= 8.0; dz += 3.6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 1.65), lineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(0, 0.021, dz);
      root.add(dash);
    }

    // Zebra crosswalk stripes at Z=10.6 and Z=18.4
    const stripeMat = new THREE.MeshBasicMaterial({
      map: makeFadedStripeTex(),
      transparent: true,
      opacity: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2
    });
    [10.6, 18.4].forEach((cz) => {
      for (let sx = -2.85; sx <= 2.86; sx += 0.95) {
        const st = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 2.25), stripeMat);
        st.rotation.x = -Math.PI / 2;
        st.position.set(sx, 0.022, cz);
        root.add(st);
      }
    });

    // Concrete curbs along Central Street sides (broken at railway crossing & promenade)
    const curbMat = new THREE.MeshStandardMaterial({ color: '#b9bab2', roughness: 0.88 });
    [-4.0, 4.0].forEach((cx) => {
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 32.6), curbMat);
      c1.position.set(cx, 0.07, -3.9);
      c1.receiveShadow = true;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 1.7), curbMat);
      c2.position.set(cx, 0.07, 17.15);
      c2.receiveShadow = true;
      root.add(c1, c2);
    });

    // ─── Wet-Road Sky-Reflecting Rain Puddles, Manholes, Drains, Petals ──
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#d8e8f2',
      roughness: 0.03,
      metalness: 0.96,
      transparent: true,
      opacity: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    const puddles = [];
    const puddleSpecs = [
      { x: -1.65, z: 6.2, rx: 1.15, rz: 1.85, rot: 0.22 },
      { x: 1.8, z: -4.8, rx: 1.0, rz: 1.55, rot: -0.32 },
      { x: -1.2, z: 21.4, rx: 1.45, rz: 0.95, rot: 0.12 },
      { x: 6.8, z: 22.8, rx: 1.35, rz: 0.82, rot: -0.2 },
      { x: 1.4, z: 14.2, rx: 0.9, rz: 1.1, rot: 0.4 }
    ];
    puddleSpecs.forEach((ps, i) => {
      const sh = new THREE.Shape();
      const segs = 14;
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const wob = 0.82 + Math.sin(a * 3 + i * 2.1) * 0.16 + Math.cos(a * 2 - i) * 0.1;
        const px = Math.cos(a) * ps.rx * wob;
        const pz = Math.sin(a) * ps.rz * wob;
        if (k === 0) sh.moveTo(px, pz);
        else sh.lineTo(px, pz);
      }
      sh.closePath();
      const g = new THREE.ShapeGeometry(sh, 10);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, puddleMat);
      m.position.set(ps.x, 0.025, ps.z);
      m.rotation.y = ps.rot;
      root.add(m);
      puddles.push(m);
    });

    // Cast-iron manhole covers
    const manholeMat = new THREE.MeshStandardMaterial({
      map: PT.manholeTex(),
      roughness: 0.62,
      metalness: 0.58,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3
    });
    [[0.85, -13.4], [-0.9, 2.2], [1.2, 20.6], [-8.4, 21.2]].forEach(([mx, mz]) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 18), manholeMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(mx, 0.027, mz);
      root.add(m);
    });

    // Storm drain grates along curbs
    const drainMat = new THREE.MeshStandardMaterial({
      map: PT.drainTex(),
      roughness: 0.58,
      metalness: 0.62,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3
    });
    [[-3.48, -11.0], [3.48, -2.5], [-3.48, 7.6], [3.48, 17.0], [-3.48, 22.8], [3.48, 22.8]].forEach(([dx, dz]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.92), drainMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(dx, 0.026, dz);
      root.add(m);
    });

    // Fallen sakura petal decals near shrine entrance, street edges & promenade
    const fallenMat = new THREE.MeshBasicMaterial({
      map: PT.fallenPetalsTex(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4
    });
    const fpRand = seeded(551);
    [
      [-3.1, -18.5, 2.6], [3.2, -17.4, 2.8], [-2.8, -13.2, 2.2], [2.9, -9.8, 2.0],
      [-4.6, 20.2, 2.4], [5.8, 20.4, 2.5], [-2.4, -20.0, 2.2], [2.6, -19.8, 2.2],
      [-14.5, 20.8, 2.6], [22.0, 21.0, 2.8], [-6.8, 24.1, 2.1], [12.4, 24.0, 2.0]
    ].forEach(([fx, fz, fs]) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(fs, fs), fallenMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = fpRand() * Math.PI * 2;
      m.position.set(fx, 0.03, fz);
      root.add(m);
    });

    // ─── Harbour Seawall, Sandy Cove Beach & White Railings ──────────────
    const wallMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(7, 1),
      bumpMap: PT.stoneBump(7, 1),
      bumpScale: 0.055,
      roughness: 0.88
    });
    // Left seawall X=-43..-5.0, Right seawall X=5.6..43.0
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(38.0, 2.65, 1.05), wallMat);
    leftWall.position.set(-24.0, -1.24, 26.0);
    leftWall.receiveShadow = true;
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(37.4, 2.65, 1.05), wallMat);
    rightWall.position.set(24.3, -1.24, 26.0);
    rightWall.receiveShadow = true;
    root.add(leftWall, rightWall);

    // Coping lip cap on seawall
    const capGeoL = new THREE.BoxGeometry(38.1, 0.18, 1.24);
    const capL = new THREE.Mesh(capGeoL, curbMat);
    capL.position.set(-24.0, 0.09, 26.0);
    capL.receiveShadow = true;
    const capR = new THREE.Mesh(new THREE.BoxGeometry(37.5, 0.18, 1.24), curbMat);
    capR.position.set(24.3, 0.09, 26.0);
    capR.receiveShadow = true;
    root.add(capL, capR);

    // Cheek retaining walls flanking sandy cove beach
    const cheekMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(2, 1),
      bumpMap: PT.stoneBump(2, 1),
      bumpScale: 0.04,
      roughness: 0.9
    });
    [-5.18, 5.78].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.3, 7.6), cheekMat);
      cheek.position.set(cx, -1.1, 29.5);
      cheek.receiveShadow = true;
      root.add(cheek);
    });

    // Dedicated smooth sandy cove beach ramp down to Z=33.5
    const bGeo = new THREE.PlaneGeometry(11.0, 8.2, 14, 14);
    bGeo.rotateX(-Math.PI / 2);
    bGeo.translate(0.3, 0, 29.8);
    const bp = bGeo.attributes.position;
    const bCols = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) {
      const bx = bp.getX(i), bz = bp.getZ(i);
      const t = Math.max(0, Math.min(1, (bz - 25.8) / 7.7));
      const y = 0.01 - t * 1.95 + Math.sin(bx * 0.45) * 0.06 * (1 - t);
      bp.setY(i, y);
      // Darker wet sand band near shoreline
      const wet = Math.max(0, Math.min(1, (bz - 30.2) / 2.2));
      cTmp.set('#e2cea6').lerp(new THREE.Color('#9f8a69'), wet * 0.85);
      bCols[i * 3] = cTmp.r;
      bCols[i * 3 + 1] = cTmp.g;
      bCols[i * 3 + 2] = cTmp.b;
    }
    bGeo.setAttribute('color', new THREE.BufferAttribute(bCols, 3));
    bGeo.computeVertexNormals();
    const beach = new THREE.Mesh(bGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }));
    beach.receiveShadow = true;
    root.add(beach);

    // Smooth coastal pebbles & driftwood accent along cove flanks (center clear!)
    const pebbleMat = new THREE.MeshStandardMaterial({ color: '#787d7c', roughness: 0.85 });
    [[-4.2, -0.35, 27.6, 0.34], [-4.5, -0.78, 29.4, 0.42], [4.9, -0.4, 27.9, 0.38], [4.7, -0.82, 29.7, 0.28]].forEach(([px, py, pz, pr]) => {
      const p = new THREE.Mesh(new THREE.SphereGeometry(pr, 9, 7), pebbleMat);
      p.scale.set(1.3, 0.55, 1.0);
      p.position.set(px, py, pz);
      p.receiveShadow = true;
      root.add(p);
    });

    // White harbour railings with exact gaps: west pier (-20..-15.2), beach (-5..5.6), east pier (14.5..19.6), breakwater (29..41)
    const railMat = new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.38, metalness: 0.2 });
    const railGeoList = [];
    function addRailSpan(x0, x1, z, yBase) {
      const len = x1 - x0;
      if (len < 0.3) return;
      const top = new THREE.CylinderGeometry(0.042, 0.042, len, 7);
      top.rotateZ(Math.PI / 2);
      top.translate((x0 + x1) * 0.5, yBase + 1.02, z);
      railGeoList.push(top);
      const mid = new THREE.CylinderGeometry(0.028, 0.028, len, 6);
      mid.rotateZ(Math.PI / 2);
      mid.translate((x0 + x1) * 0.5, yBase + 0.54, z);
      railGeoList.push(mid);
      const posts = Math.max(2, Math.round(len / 2.2) + 1);
      for (let i = 0; i < posts; i++) {
        const px = x0 + (i / (posts - 1)) * len;
        const p = new THREE.CylinderGeometry(0.045, 0.055, 1.06, 7);
        p.translate(px, yBase + 0.53, z);
        railGeoList.push(p);
        const ball = new THREE.SphereGeometry(0.068, 7, 6);
        ball.translate(px, yBase + 1.08, z);
        railGeoList.push(ball);
      }
    }
    addRailSpan(-42.0, -20.0, 25.72, 0.08);
    addRailSpan(-15.2, -5.0, 25.72, 0.08);
    addRailSpan(5.6, 14.5, 25.72, 0.08);
    addRailSpan(19.6, 29.0, 25.72, 0.08);
    addRailSpan(41.0, 43.0, 25.72, 0.08);
    const railMesh = new THREE.Mesh(mergeGeos(railGeoList), railMat);
    railMesh.castShadow = true;
    root.add(railMesh);

    // ─── Custom GLSL Fresnel Reflective Ocean ShaderMaterial ──────────────
    const oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color('#189ab4') },
        uDeep: { value: new THREE.Color('#073156') },
        uSkyZenith: { value: new THREE.Color('#1b62b8') },
        uSkyMid: { value: new THREE.Color('#5aa6e0') },
        uSkyHorizon: { value: new THREE.Color('#cfe6f7') },
        uSunColor: { value: new THREE.Color('#fff5df') },
        uSunDir: { value: new THREE.Vector3(0.55, 0.56, 0.62).normalize() },
        uFogColor: { value: new THREE.Color('#bdd8ec') },
        uFogDensity: { value: 0.0055 },
        uGlintPower: { value: 140.0 },
        uGlintBoost: { value: 1.35 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vWaveH;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float h = sin(wp.x * 0.21 + uTime * 1.15) * 0.11
                  + cos(wp.z * 0.25 - uTime * 0.92) * 0.09
                  + sin((wp.x + wp.z) * 0.13 + uTime * 0.65) * 0.06;
          wp.y += h;
          vWorldPos = wp.xyz;
          vWaveH = h;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime, uFogDensity, uGlintPower, uGlintBoost;
        uniform vec3 uShallow, uDeep, uSkyZenith, uSkyMid, uSkyHorizon, uSunColor, uSunDir, uFogColor;
        varying vec3 vWorldPos;
        varying float vWaveH;

        void main() {
          vec2 p = vWorldPos.xz;
          // Smooth animated multi-octave wave normal
          float nx = cos(p.x * 0.21 + uTime * 1.15) * 0.024
                   + cos(p.x * 0.52 - p.y * 0.31 + uTime * 1.75) * 0.032
                   + cos(p.x * 1.18 + p.y * 0.85 - uTime * 2.2) * 0.024;
          float nz = -sin(p.y * 0.25 - uTime * 0.92) * 0.022
                   + cos(p.y * 0.64 + p.x * 0.29 - uTime * 1.5) * 0.03
                   + sin(p.y * 1.25 - p.x * 0.72 + uTime * 2.0) * 0.022;
          vec3 N = normalize(vec3(-nx * 2.25, 1.0, -nz * 2.25));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          float dist = length(cameraPosition - vWorldPos);

          // Depth blend: shallow turquoise near seawall / cove / breakwater -> deep cobalt offshore
          float distWall = max(0.0, p.y - 26.0);
          float nearBW = 1.0 - smoothstep(0.0, 9.0, max(max(29.0 - p.x, p.x - 41.0), p.y - 38.2));
          float depthT = smoothstep(0.0, 44.0, distWall) * (1.0 - nearBW * 0.65);
          vec3 waterCol = mix(uShallow, uDeep, depthT);

          // Subtle subsurface wave crest glow
          waterCol += uShallow * smoothstep(0.02, 0.22, vWaveH) * 0.16;

          // Crisper Schlick Fresnel sky reflection (mirrors horizon -> coral/azure mid -> zenith)
          float ndv = max(dot(N, V), 0.0001);
          float fresnel = 0.05 + 0.93 * pow(max(1.0 - ndv, 0.0001), 3.35);
          vec3 R = normalize(reflect(-V, N));
          float ry = max(R.y, 0.0);
          vec3 skyRefl = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.24, ry));
          skyRefl = mix(skyRefl, uSkyZenith, smoothstep(0.2, 0.72, ry));
          float rdl = max(dot(R, L), 0.0001);
          float sunPath = pow(rdl, 10.0) * 0.28 + pow(rdl, 42.0) * 0.42;
          skyRefl += uSunColor * sunPath * uGlintBoost * 0.52;
          vec3 col = mix(waterCol, skyRefl, clamp(fresnel * 0.92, 0.0, 0.95));

          // Crisp specular sun sparkle + glittering golden shimmer path
          vec3 H = normalize(L + V);
          float ndh = max(dot(N, H), 0.0001);
          float sparkleFade = smoothstep(260.0, 18.0, dist);
          float sparkle = mix(1.0, 0.74 + 0.26 * sin(p.x * 2.9 + uTime * 3.1) * cos(p.y * 2.7 - uTime * 2.6), sparkleFade);
          float glint = pow(ndh, max(uGlintPower, 1.0)) * 2.05 * sparkle
                      + pow(ndh, max(uGlintPower * 0.35, 16.0)) * 0.28
                      + pow(ndh, 14.0) * 0.14;
          col += uSunColor * glint * uGlintBoost;

          // Animated white shoreline foam hugging seawall, beach cove & east breakwater
          float fWave = sin(p.x * 1.1 + uTime * 2.1) * 0.35 + sin(p.y * 1.4 - uTime * 1.6) * 0.25;
          float wallFoam = smoothstep(2.2, 0.15, distWall + fWave) * step(p.y, 29.0);
          float inBeachX = smoothstep(-5.6, -4.6, p.x) * (1.0 - smoothstep(5.0, 6.0, p.x));
          float beachLine = abs((p.y - 31.8) + fWave * 0.85);
          float beachFoam = inBeachX * smoothstep(1.35, 0.1, beachLine);
          float bwEdge = max(max(29.0 - p.x, p.x - 41.0), p.y - 38.2);
          float bwFoam = step(26.2, p.y) * smoothstep(1.8, 0.1, abs(bwEdge) + fWave * 0.5) * smoothstep(-1.2, 0.2, bwEdge);
          float foam = clamp(max(max(wallFoam * (1.0 - inBeachX), beachFoam), bwFoam), 0.0, 1.0);
          float foamBreak = 0.68 + 0.32 * sin(p.x * 2.8 - uTime * 2.4 + p.y * 1.9);
          col = mix(col, mix(vec3(0.92, 0.96, 0.98), uSunColor, 0.22), foam * foamBreak * 0.72);

          // Exact exponential fog match
          float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    const oceanGeo = new THREE.PlaneGeometry(440, 210, 112, 72);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(0, -1.6, 129.0);
    root.add(ocean);

    // ─── 2 Wooden Piers (X=-18 and X=+17, Z=26..39) ──────────────────────
    const pierDeckMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#94704d', 1.4, 4.6),
      roughness: 0.86
    });
    const pilingMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#5c4632', 1, 2),
      roughness: 0.92
    });
    const bollardMat = new THREE.MeshStandardMaterial({ color: '#3b434a', roughness: 0.48, metalness: 0.72 });

    function makePier(cx) {
      const grp = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 13.4), pierDeckMat);
      deck.position.set(cx, -0.02, 32.5);
      deck.castShadow = true;
      deck.receiveShadow = true;
      grp.add(deck);
      [-1.92, 1.92].forEach((ox) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 13.4), pilingMat);
        beam.position.set(cx + ox, -0.18, 32.5);
        grp.add(beam);
      });
      // Round timber pilings & mooring bollards
      for (let pz = 27.2; pz <= 38.6; pz += 3.8) {
        [-1.82, 1.82].forEach((ox) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.24, 3.6, 10), pilingMat);
          post.position.set(cx + ox, -1.68, pz);
          post.castShadow = true;
          grp.add(post);
          if (pz > 30) {
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.44, 10), bollardMat);
            cap.position.set(cx + ox, 0.32, pz);
            cap.castShadow = true;
            const top = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), bollardMat);
            top.scale.set(1, 0.35, 1);
            top.position.set(cx + ox, 0.54, pz);
            grp.add(cap, top);
          }
        });
      }
      // Pier end timber bumper rail
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.2, 0.24), pilingMat);
      bumper.position.set(cx, 0.14, 39.1);
      grp.add(bumper);
      // Coiled mooring rope prop
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 6, 14), new THREE.MeshStandardMaterial({ color: '#b59a6f', roughness: 0.92 }));
      coil.rotation.x = Math.PI / 2;
      coil.position.set(cx + 1.25, 0.14, 36.2);
      grp.add(coil);
      return grp;
    }
    root.add(makePier(-18.0), makePier(17.0));

    // ─── East Breakwater (X=29..41, Z=26.6..38.2) & Red-White Lighthouse ──
    const bwShape = new THREE.Shape();
    bwShape.moveTo(29.0, 26.0);
    bwShape.lineTo(41.0, 26.0);
    bwShape.lineTo(41.0, 35.8);
    bwShape.quadraticCurveTo(41.0, 38.2, 38.6, 38.2);
    bwShape.lineTo(31.4, 38.2);
    bwShape.quadraticCurveTo(29.0, 38.2, 29.0, 35.8);
    bwShape.closePath();
    const bwGeo = new THREE.ExtrudeGeometry(bwShape, {
      depth: 2.8,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.12,
      bevelSegments: 2
    });
    bwGeo.rotateX(Math.PI / 2);
    const bwMesh = new THREE.Mesh(bwGeo, new THREE.MeshStandardMaterial({
      map: PT.stoneWall(2.5, 1.5),
      bumpMap: PT.stoneBump(2.5, 1.5),
      bumpScale: 0.04,
      roughness: 0.88
    }));
    bwMesh.position.y = 0.04;
    bwMesh.receiveShadow = true;
    root.add(bwMesh);

    // Smooth concrete top apron on breakwater (normal +Y)
    const bwTopShape = new THREE.Shape();
    bwTopShape.moveTo(29.0, -26.0);
    bwTopShape.lineTo(41.0, -26.0);
    bwTopShape.lineTo(41.0, -35.8);
    bwTopShape.quadraticCurveTo(41.0, -38.2, 38.6, -38.2);
    bwTopShape.lineTo(31.4, -38.2);
    bwTopShape.quadraticCurveTo(29.0, -38.2, 29.0, -35.8);
    bwTopShape.closePath();
    const bwTopGeo = new THREE.ShapeGeometry(bwTopShape, 10);
    bwTopGeo.rotateX(-Math.PI / 2);
    const bwTop = new THREE.Mesh(bwTopGeo, new THREE.MeshStandardMaterial({
      color: '#cbc9c0',
      map: PT.asphalt(2, 2),
      bumpMap: PT.asphaltBump(2, 2),
      bumpScale: 0.015,
      roughness: 0.84
    }));
    bwTop.position.y = 0.17;
    bwTop.receiveShadow = true;
    root.add(bwTop);

    // Lighthouse tower centered at (35.2, 33.4)
    const lhX = 35.2, lhZ = 33.4;
    const lhGrp = new THREE.Group();
    lhGrp.position.set(lhX, 0.16, lhZ);

    const lhPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.75, 0.9, 20), cheekMat);
    lhPlinth.position.y = 0.45;
    lhPlinth.castShadow = true;
    lhPlinth.receiveShadow = true;
    lhGrp.add(lhPlinth);

    const lhTower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.38, 2.15, 10.6, 24),
      new THREE.MeshStandardMaterial({ map: makeLighthouseTex(), roughness: 0.56, metalness: 0.05 })
    );
    lhTower.position.y = 6.15;
    lhTower.castShadow = true;
    lhTower.receiveShadow = true;
    lhGrp.add(lhTower);

    // Recessed arched doorway facing north toward promenade
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.1, 0.45), new THREE.MeshStandardMaterial({ color: '#474c52', roughness: 0.7 }));
    doorFrame.position.set(0, 1.85, -1.96);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.86, 0.48), new THREE.MeshStandardMaterial({ color: '#2b4352', roughness: 0.58 }));
    door.position.set(0, 1.78, -1.98);
    lhGrp.add(doorFrame, door);

    // Gallery cornice & white railing
    const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.48, 0.65, 22), new THREE.MeshStandardMaterial({ color: '#e5e2d8', roughness: 0.66 }));
    galleryDeck.position.y = 11.65;
    galleryDeck.castShadow = true;
    lhGrp.add(galleryDeck);

    const lhRailTop = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.045, 7, 28), railMat);
    lhRailTop.rotation.x = Math.PI / 2;
    lhRailTop.position.y = 12.68;
    const lhRailMid = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.032, 6, 28), railMat);
    lhRailMid.rotation.x = Math.PI / 2;
    lhRailMid.position.y = 12.32;
    lhGrp.add(lhRailTop, lhRailMid);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.78, 6), railMat);
      st.position.set(Math.cos(a) * 1.88, 12.32, Math.sin(a) * 1.88);
      lhGrp.add(st);
    }

    // Glowing lantern glass room
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.16, 1.65, 18),
      new THREE.MeshStandardMaterial({
        color: '#fff2cc',
        emissive: '#ffcf70',
        emissiveIntensity: 0.9,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88
      })
    );
    lanternGlass.position.y = 12.78;
    lhGrp.add(lanternGlass);

    // Domed red cap & finial
    const domePts = [
      new THREE.Vector2(0.01, 1.4),
      new THREE.Vector2(0.14, 1.25),
      new THREE.Vector2(0.65, 0.92),
      new THREE.Vector2(1.26, 0.35),
      new THREE.Vector2(1.36, 0.0),
      new THREE.Vector2(0.01, 0.0)
    ];
    const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 20), new THREE.MeshStandardMaterial({ color: '#c44536', roughness: 0.44, metalness: 0.25 }));
    dome.position.y = 13.56;
    dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 1.2, 6), new THREE.MeshStandardMaterial({ color: '#c7aa68', roughness: 0.35, metalness: 0.8 }));
    finial.position.y = 15.1;
    lhGrp.add(dome, finial);

    // Rotating beacon halo + soft volumetric light cones
    const beacon = new THREE.Group();
    beacon.position.y = 12.8;
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe8a8',
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const beamGeo = new THREE.ConeGeometry(4.2, 28, 16, 1, true);
    beamGeo.translate(0, -14, 0);
    beamGeo.rotateZ(Math.PI / 2);
    const beam1 = new THREE.Mesh(beamGeo, beamMat);
    const beam2 = beam1.clone();
    beam2.rotation.y = Math.PI;
    beacon.add(beam1, beam2);
    const lhHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: PT.glowTex('255,226,158'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65
    }));
    lhHalo.scale.set(6.8, 6.8, 1);
    beacon.add(lhHalo);
    lhGrp.add(beacon);

    // Small brass-style plaque post facing walkway
    const plaquePost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 8), bollardMat);
    plaquePost.position.set(-2.9, 0.52, -2.5);
    const plaqueBoard = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.48, 0.06), new THREE.MeshStandardMaterial({ color: '#d8c598', roughness: 0.5, metalness: 0.38 }));
    plaqueBoard.position.set(-2.9, 1.08, -2.5);
    plaqueBoard.rotation.x = -0.5;
    lhGrp.add(plaquePost, plaqueBoard);

    root.add(lhGrp);
    WC.addCircle(lhX, lhZ, 2.75, { id: 'lighthouse', tag: 'solid' });
    WC.addInteractable({
      id: 'lighthouse-plaque',
      x: lhX - 2.9,
      y: 0,
      z: lhZ - 2.8,
      radius: 2.3,
      kind: 'lore',
      label: 'Lighthouse Plaque',
      title: 'Shiokaze East Light (Est. 1954)',
      text: 'Built after the great autumn typhoon to guide local mackerel boats safely through the misty bay.'
    });

    // ─── 3 Smooth Curved-Hull Fishing Boats ──────────────────────────────
    const boats = [
      makeBoat({ x: -23.4, z: 34.0, yaw: 0.24, len: 6.8, hw: 1.28, stripeColor: '#265c78', trimColor: '#c84b3b', phase: 0.2 }),
      makeBoat({ x: 11.4, z: 35.6, yaw: -0.42, len: 6.4, hw: 1.22, stripeColor: '#c84b3b', trimColor: '#2e5c6e', phase: 1.9 }),
      makeBoat({ x: -10.6, z: 43.8, yaw: 1.18, len: 7.1, hw: 1.32, stripeColor: '#2d6352', trimColor: '#d96b43', phase: 3.7 })
    ];
    boats.forEach((b) => root.add(b));

    // ─── 3 Smooth Wooden Benches ─────────────────────────────────────────
    const benchSpecs = [
      { id: 'bench-harbour-w', x: -10.6, y: 0.02, z: 23.6, rotY: 0, title: 'Harbour Bench', text: 'Salt breeze drifts over the wooden pier as gulls circle above the bobbing boats.' },
      { id: 'bench-harbour-e', x: 9.8, y: 0.02, z: 23.6, rotY: 0, title: 'Promenade Bench', text: 'A quiet seat facing the red-and-white lighthouse across the shimmering cove.' },
      { id: 'bench-viewpoint', x: -5.8, y: 11.52, z: -46.8, rotY: 0, title: 'Hilltop Bench', text: 'From beneath the sakura boughs, the entire town rests peacefully between hills and sea.' }
    ];
    benchSpecs.forEach((bs) => {
      root.add(makeBench(bs.x, bs.y, bs.z, bs.rotY));
      WC.addBoxCenter(bs.x, bs.z, 2.2, 0.9, { id: bs.id, tag: 'bench' });
      WC.addInteractable({
        id: bs.id,
        x: bs.x,
        y: bs.y,
        z: bs.z + 1.0,
        radius: 2.1,
        kind: 'rest',
        label: 'Rest on Bench',
        title: bs.title,
        text: bs.text
      });
    });

    // ─── 34-Step Stone Shrine Staircase & 2 Curved-Top Vermilion Torii ───
    const stairStoneMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(2, 0.5),
      bumpMap: PT.stoneBump(2, 0.5),
      bumpScale: 0.032,
      roughness: 0.88
    });
    const stairGeos = [];
    const steps = 34;
    const stepD = 20.0 / steps;
    const stepH = WH.HILL_HEIGHT / steps;
    for (let i = 0; i < steps; i++) {
      const sz = -20.0 - (i + 0.5) * stepD;
      const sy = (i + 0.5) * stepH;
      const sg = new THREE.BoxGeometry(6.4, stepH + 0.08, stepD + 0.05);
      sg.translate(0, sy - 0.02, sz);
      stairGeos.push(sg);
    }
    const stairMesh = new THREE.Mesh(mergeGeos(stairGeos), stairStoneMat);
    stairMesh.castShadow = true;
    stairMesh.receiveShadow = true;
    root.add(stairMesh);

    // Flank sloped stone cheek walls along staircase
    const cheekLen = Math.hypot(20.2, WH.HILL_HEIGHT);
    const cheekAngle = Math.atan2(WH.HILL_HEIGHT, 20.0);
    [-3.45, 3.45].forEach((cx) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.35, cheekLen), wallMat);
      wall.position.set(cx, WH.HILL_HEIGHT * 0.5 + 0.16, -30.0);
      wall.rotation.x = cheekAngle;
      wall.castShadow = true;
      wall.receiveShadow = true;
      root.add(wall);
    });

    const plaqueTex = makeToriiPlaqueTex();
    const torii1 = makeToriiGate(0, 0.25, -21.0, 6.2, 6.8, plaqueTex);
    const torii2 = makeToriiGate(0, WH.HILL_HEIGHT - 0.05, -39.8, 5.9, 6.4, plaqueTex);
    root.add(torii1, torii2);
    [-3.1, 3.1].forEach((px) => WC.addCircle(px, -21.0, 0.45, { tag: 'torii' }));
    [-2.95, 2.95].forEach((px) => WC.addCircle(px, -39.8, 0.42, { tag: 'torii' }));

    // ─── Hilltop Wood Viewpoint Deck (X=-11..11, Z=-40..-51.4, Y=11.5) ───
    const vpDeck = new THREE.Mesh(
      new THREE.BoxGeometry(22.0, 0.34, 11.4),
      new THREE.MeshStandardMaterial({ map: PT.woodPlanks('#8d6948', 4.6, 2.4), roughness: 0.84 })
    );
    vpDeck.position.set(0, WH.HILL_HEIGHT - 0.15, -45.7);
    vpDeck.castShadow = true;
    vpDeck.receiveShadow = true;
    root.add(vpDeck);

    // Timber rim & railing posts around viewpoint deck (leaving stairs gap at south X=-3.4..3.4)
    const vpRailGeos = [];
    function addWoodRail(x0, z0, x1, z1) {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const ang = Math.atan2(x1 - x0, z1 - z0);
      const top = new THREE.CylinderGeometry(0.055, 0.055, len, 7);
      top.rotateX(Math.PI / 2);
      top.rotateY(ang);
      top.translate((x0 + x1) * 0.5, WH.HILL_HEIGHT + 1.0, (z0 + z1) * 0.5);
      vpRailGeos.push(top);
      const mid = new THREE.CylinderGeometry(0.036, 0.036, len, 6);
      mid.rotateX(Math.PI / 2);
      mid.rotateY(ang);
      mid.translate((x0 + x1) * 0.5, WH.HILL_HEIGHT + 0.52, (z0 + z1) * 0.5);
      vpRailGeos.push(mid);
      const cnt = Math.max(2, Math.round(len / 2.6) + 1);
      for (let i = 0; i < cnt; i++) {
        const t = i / (cnt - 1);
        const px = x0 + (x1 - x0) * t;
        const pz = z0 + (z1 - z0) * t;
        const post = new THREE.CylinderGeometry(0.068, 0.075, 1.08, 7);
        post.translate(px, WH.HILL_HEIGHT + 0.54, pz);
        vpRailGeos.push(post);
      }
    }
    addWoodRail(-10.8, -51.2, 10.8, -51.2);
    addWoodRail(-10.8, -40.2, -10.8, -51.2);
    addWoodRail(10.8, -40.2, 10.8, -51.2);
    addWoodRail(-10.8, -40.2, -3.5, -40.2);
    addWoodRail(3.5, -40.2, 10.8, -40.2);
    const vpRailMesh = new THREE.Mesh(mergeGeos(vpRailGeos), pilingMat);
    vpRailMesh.castShadow = true;
    root.add(vpRailMesh);

    // 4 stone lanterns with warm halos
    const lanterns = [
      makeStoneLantern(-4.1, 0.08, -20.5),
      makeStoneLantern(4.1, 0.08, -20.5),
      makeStoneLantern(-4.35, WH.HILL_HEIGHT + 0.02, -41.4),
      makeStoneLantern(4.35, WH.HILL_HEIGHT + 0.02, -41.4)
    ];
    lanterns.forEach((lt) => {
      root.add(lt);
      WC.addCircle(lt.position.x, lt.position.z, 0.58, { tag: 'lantern' });
    });

    // Hilltop Viewpoint Town Map Board overlooking the town, railway & harbour
    const vpMapGrp = new THREE.Group();
    vpMapGrp.position.set(-3.6, WH.HILL_HEIGHT, -45.4);
    vpMapGrp.rotation.y = 0.25; // Facing South over the panoramic bay
    const vpPostMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.85 });
    [-0.58, 0.58].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.85, 0.1), vpPostMat);
      p.position.set(px, 0.925, 0);
      p.castShadow = true;
      vpMapGrp.add(p);
    });
    const vpBoardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.92, 0.09), vpPostMat);
    vpBoardFrame.position.set(0, 1.38, 0);
    vpBoardFrame.castShadow = true;
    vpMapGrp.add(vpBoardFrame);
    const vpMapCanvas = document.createElement('canvas');
    vpMapCanvas.width = 512; vpMapCanvas.height = 360;
    const vmg = vpMapCanvas.getContext('2d');
    vmg.fillStyle = '#efe7d5'; vmg.fillRect(0, 0, 512, 360);
    vmg.fillStyle = '#2d7fa3'; vmg.fillRect(16, 232, 480, 112);
    vmg.fillStyle = '#739e72'; vmg.fillRect(16, 16, 480, 74);
    vmg.fillStyle = '#8b9296'; vmg.fillRect(16, 178, 480, 18); // railway
    vmg.fillStyle = '#5c6670'; vmg.fillRect(236, 90, 40, 142); // central street
    vmg.fillStyle = '#a04d3a'; vmg.fillRect(164, 118, 60, 40); // cafe
    vmg.fillStyle = '#4e6f8c'; vmg.fillRect(288, 118, 60, 40); // shop
    vmg.fillStyle = '#3b6e52'; vmg.fillRect(92, 204, 48, 26); // minato chaya
    vmg.fillStyle = '#d94e41'; vmg.beginPath(); vmg.arc(415, 290, 12, 0, Math.PI * 2); vmg.fill(); // lighthouse
    vmg.fillStyle = '#222b33'; vmg.font = 'bold 20px sans-serif'; vmg.fillText('SHIOKAZE OVERVIEW', 142, 46);
    vmg.font = '14px sans-serif';
    vmg.fillText('Cafe', 176, 143); vmg.fillText('Shop', 300, 143);
    vmg.fillStyle = '#fff'; vmg.fillText('Tea', 102, 222); vmg.fillText('Lighthouse', 376, 320);
    vmg.fillText('★ You Are Here (Hilltop)', 170, 76);
    const vpMapTex = new THREE.CanvasTexture(vpMapCanvas);
    if (THREE.sRGBEncoding) vpMapTex.encoding = THREE.sRGBEncoding;
    const vpFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.8),
      new THREE.MeshStandardMaterial({ map: vpMapTex, roughness: 0.55 })
    );
    vpFace.position.set(0, 1.38, 0.05);
    vpMapGrp.add(vpFace);
    root.add(vpMapGrp);
    WC.addBoxCenter(-3.6, -45.4, 1.35, 0.45, { id: 'viewpoint_map_board', tag: 'prop' });
    WC.addInteractable({
      id: 'viewpoint-map',
      x: -3.6,
      y: WH.HILL_HEIGHT,
      z: -44.6,
      radius: 2.3,
      kind: 'lore',
      label: 'Viewpoint Town Map',
      title: 'Shiokaze Town Map',
      text: 'Below: Central Street, Kissaten Nagisa (west), Bunbougu Umibe (east), Shiokaze Station, Minato Chaya harbour tea house, swaying boats & East Point Lighthouse.'
    });

    // Overlook interactable
    WC.addInteractable({
      id: 'hilltop-overlook',
      x: 0,
      y: WH.HILL_HEIGHT,
      z: -43.2,
      radius: 2.8,
      kind: 'viewpoint',
      label: 'Hilltop Overlook',
      title: 'Shiokaze Panorama',
      text: 'The coastal train glints along the tracks, sakura petals ride the sea breeze, and the headland glows on the horizon.'
    });

    // ─── 22 Organic Non-Blocky Trees (Sakura / Pine / Green) ─────────────
    const treeSpecs = [
      // Shrine stairs flanks & Sakura Hillside (14 trees)
      { x: -6.4, z: -22.8, type: 'sakura', scale: 1.08 },
      { x: 6.6, z: -23.4, type: 'sakura', scale: 1.04 },
      { x: -9.8, z: -26.5, type: 'pine', scale: 1.12 },
      { x: 10.2, z: -27.2, type: 'green', scale: 1.08 },
      { x: -7.2, z: -31.8, type: 'sakura', scale: 1.14 },
      { x: 7.4, z: -32.6, type: 'sakura', scale: 1.06 },
      { x: -13.6, z: -34.2, type: 'green', scale: 1.16 },
      { x: 13.8, z: -34.8, type: 'pine', scale: 1.18 },
      { x: -15.4, z: -43.6, type: 'sakura', scale: 1.12 },
      { x: 15.2, z: -43.2, type: 'sakura', scale: 1.15 },
      { x: -18.5, z: -24.5, type: 'pine', scale: 1.2 },
      { x: 18.8, z: -24.8, type: 'pine', scale: 1.15 },
      { x: -13.2, z: -21.8, type: 'sakura', scale: 0.96 },
      { x: 13.4, z: -21.6, type: 'green', scale: 1.02 },
      // Backdrop behind viewpoint (2 trees)
      { x: -6.2, z: -53.2, type: 'pine', scale: 1.25 },
      { x: 6.4, z: -53.4, type: 'sakura', scale: 1.2 },
      // Far west/east town flanks clear of houses & tracks (4 trees)
      { x: -29.5, z: -16.8, type: 'green', scale: 1.1 },
      { x: -33.2, z: -4.2, type: 'sakura', scale: 1.05 },
      { x: 29.8, z: -15.4, type: 'pine', scale: 1.12 },
      { x: 32.4, z: -3.2, type: 'sakura', scale: 1.02 },
      // Promenade ends (2 trees)
      { x: -28.6, z: 20.6, type: 'green', scale: 0.96 },
      { x: 26.8, z: 20.4, type: 'sakura', scale: 0.98 }
    ];
    const barkGeos = [];
    const folBuckets = { sakura: [], pine: [], green: [] };
    const tRand = seeded(717);
    treeSpecs.forEach((sp) => {
      const info = makeOrganicTreeGeos(sp, tRand, barkGeos, folBuckets);
      const cs = makeContactShadow(info.r * 1.18, info.r * 1.18, 0.5);
      cs.position.set(info.x, info.y + 0.04, info.z);
      root.add(cs);
      WC.addCircle(info.x, info.z, 0.42, { tag: 'tree' });
    });

    const barkMesh = new THREE.Mesh(
      mergeGeos(barkGeos),
      new THREE.MeshStandardMaterial({ color: '#5c4637', roughness: 0.94 })
    );
    barkMesh.castShadow = true;
    barkMesh.receiveShadow = true;
    root.add(barkMesh);

    const folMats = {};
    ['sakura', 'pine', 'green'].forEach((type) => {
      const fm = new THREE.MeshStandardMaterial({
        map: PT.foliageCluster(type),
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0
      });
      const mesh = new THREE.Mesh(mergeGeos(folBuckets[type]), fm);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
      folMats[type] = fm;
    });

    // ─── 7 Soaring Articulated Coastal Seagulls ──────────────────────────
    const gullRand = seeded(888);
    const gulls = [];
    for (let i = 0; i < 7; i++) {
      const g = makeSeagull();
      const s = 0.85 + gullRand() * 0.45;
      g.grp.scale.setScalar(s);
      root.add(g.grp);
      gulls.push({
        ...g,
        cx: -6 + (gullRand() - 0.5) * 34,
        cz: 26 + gullRand() * 20,
        rx: 10 + gullRand() * 14,
        rz: 7 + gullRand() * 11,
        baseY: 7.5 + gullRand() * 8.5,
        speed: 0.22 + gullRand() * 0.16,
        phase: gullRand() * Math.PI * 2,
        flapSpeed: 3.4 + gullRand() * 2.0
      });
    }

    // ─── Drifting Sakura Petal Points ────────────────────────────────────
    const petalCount = 190;
    const petalPos = new Float32Array(petalCount * 3);
    const petalVel = [];
    const pRand = seeded(1234);
    for (let i = 0; i < petalCount; i++) {
      petalPos[i * 3] = (pRand() - 0.5) * 62;
      petalPos[i * 3 + 1] = pRand() * 18 + 0.5;
      petalPos[i * 3 + 2] = -50 + pRand() * 78;
      petalVel.push({
        vx: 0.55 + pRand() * 0.65,
        vy: -0.45 - pRand() * 0.5,
        vz: 0.25 + (pRand() - 0.5) * 0.4,
        ph: pRand() * Math.PI * 2
      });
    }
    const petalGeo = new THREE.BufferGeometry();
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
    const petalMat = new THREE.PointsMaterial({
      map: makePetalPointTex(),
      size: 0.34,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true
    });
    const petals = new THREE.Points(petalGeo, petalMat);
    root.add(petals);

    // ─── Subtle Golden Volumetric Sun God-Ray Shafts ─────────────────────
    const godRayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color('#ffe2a8') },
        uOpacity: { value: 0.085 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float edge = sin(vUv.x * 3.14159265);
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
          float a = edge * edge * vert * uOpacity;
          gl_FragColor = vec4(uColor, a);
        }`
    });
    const godRays = new THREE.Group();
    const rayGeo = new THREE.PlaneGeometry(8.5, 42);
    [[-16, 15, 22], [-2, 17, 16], [14, 14, 24], [26, 12, 30]].forEach(([rx, ry, rz], i) => {
      const m = new THREE.Mesh(rayGeo, godRayMat);
      m.position.set(rx, ry, rz);
      m.rotation.set(0.18, 0.12 * i, 0.36);
      godRays.add(m);
    });
    root.add(godRays);

    // ─── Mood System: Morning, Afternoon, Sunset, Twilight (Blue Hour!) ──
    const moods = {
      morning: {
        sunPos: [-44, 28, 34], sunColor: '#ffecc8', sunInt: 2.05,
        hemiSky: '#a8d4f4', hemiGround: '#4b5549', hemiInt: 0.55,
        fillColor: '#82b6e6', fillInt: 0.34,
        fogCol: '#cddfe8', fogDen: 0.0062,
        skyZ: '#296cb5', skyM: '#7cbbe2', skyH: '#f2e8da', skyG: '#688290', mie: 0.56,
        cloudCol: '#fff3e4', cloudOp: 0.44, skyCloudLit: '#fff1dc', skyCloudShadow: '#6d8cb5', skyCloudOp: 0.54,
        hl1: '#759eb4', hl2: '#9ab6c6',
        wShallow: '#2da6b4', wDeep: '#0d466d', glintPow: 120, glintBoost: 1.25,
        lhGlow: 0.48, beamOp: 0.05, lanternGlow: 0.24, rayCol: '#ffebc2', rayOp: 0.095, rayRotZ: -0.44
      },
      afternoon: {
        sunPos: [36, 42, 34], sunColor: '#fff5df', sunInt: 2.35,
        hemiSky: '#9ad0f8', hemiGround: '#4d4a3f', hemiInt: 0.58,
        fillColor: '#7db6eb', fillInt: 0.32,
        fogCol: '#bdd8ec', fogDen: 0.0055,
        skyZ: '#1b62b8', skyM: '#5aa6e0', skyH: '#cfe6f7', skyG: '#5f7e96', mie: 0.48,
        cloudCol: '#fffcf6', cloudOp: 0.42, skyCloudLit: '#fffaf2', skyCloudShadow: '#7ca6cf', skyCloudOp: 0.56,
        hl1: '#648ea8', hl2: '#88abc0',
        wShallow: '#189ab4', wDeep: '#073156', glintPow: 140, glintBoost: 1.35,
        lhGlow: 0.42, beamOp: 0.04, lanternGlow: 0.18, rayCol: '#ffe6ad', rayOp: 0.075, rayRotZ: 0.36
      },
      sunset: {
        sunPos: [-52, 11.5, 44], sunColor: '#ffad60', sunInt: 2.25,
        hemiSky: '#e88b9a', hemiGround: '#3e2f3d', hemiInt: 0.44,
        fillColor: '#6d68b8', fillInt: 0.38,
        fogCol: '#b86d7a', fogDen: 0.0062,
        skyZ: '#1a2150', skyM: '#be4d76', skyH: '#ff9452', skyG: '#3d2e42', mie: 1.05,
        cloudCol: '#ffb88c', cloudOp: 0.46, skyCloudLit: '#ffc07a', skyCloudShadow: '#422c5c', skyCloudOp: 0.68,
        hl1: '#4d4468', hl2: '#7a5870',
        wShallow: '#224d6c', wDeep: '#0c1d3d', glintPow: 64, glintBoost: 1.85,
        lhGlow: 0.98, beamOp: 0.22, lanternGlow: 0.82, rayCol: '#ffab66', rayOp: 0.125, rayRotZ: -0.58
      },
      twilight: {
        sunPos: [-40, 11, -18], sunColor: '#b098d8', sunInt: 0.62,
        hemiSky: '#4b5c96', hemiGround: '#1b1f2e', hemiInt: 0.42,
        fillColor: '#6872b8', fillInt: 0.34,
        fogCol: '#2d2e4c', fogDen: 0.0072,
        skyZ: '#1a2b4a', skyM: '#3e3260', skyH: '#5e4c72', skyG: '#181d2c', mie: 0.42,
        cloudCol: '#6d5b86', cloudOp: 0.34, skyCloudLit: '#9a708c', skyCloudShadow: '#1e2240', skyCloudOp: 0.52,
        hl1: '#232844', hl2: '#3a3458',
        wShallow: '#1e3d5e', wDeep: '#0a1730', glintPow: 84, glintBoost: 0.95,
        lhGlow: 1.4, beamOp: 0.3, lanternGlow: 1.12, rayCol: '#9e88d4', rayOp: 0.0, rayRotZ: -0.4
      }
    };

    let activeMood = 'afternoon';
    function setMood(mood) {
      const m = moods[mood] || moods.afternoon;
      activeMood = moods[mood] ? mood : 'afternoon';
      sunLight.position.set(m.sunPos[0], m.sunPos[1], m.sunPos[2]);
      sunLight.color.set(m.sunColor);
      sunLight.intensity = m.sunInt;
      hemiLight.color.set(m.hemiSky);
      hemiLight.groundColor.set(m.hemiGround);
      hemiLight.intensity = m.hemiInt;
      fillLight.color.set(m.fillColor);
      fillLight.intensity = m.fillInt;
      fog.color.set(m.fogCol);
      fog.density = m.fogDen;

      skyMat.uniforms.uZenith.value.set(m.skyZ);
      skyMat.uniforms.uMid.value.set(m.skyM);
      skyMat.uniforms.uHorizon.value.set(m.skyH);
      skyMat.uniforms.uGround.value.set(m.skyG);
      skyMat.uniforms.uSunColor.value.set(m.sunColor);
      skyMat.uniforms.uSunDir.value.set(m.sunPos[0], m.sunPos[1], m.sunPos[2]).normalize();
      skyMat.uniforms.uMieStrength.value = m.mie;
      skyMat.uniforms.uCloudLit.value.set(m.skyCloudLit);
      skyMat.uniforms.uCloudShadow.value.set(m.skyCloudShadow);
      skyMat.uniforms.uCloudOpacity.value = m.skyCloudOp;
      scene.background = new THREE.Color(m.skyH);

      for (let i = 0; i < clouds.length; i++) {
        clouds[i].sp.material.color.set(m.cloudCol);
        clouds[i].sp.material.opacity = m.cloudOp * (0.78 + (i % 3) * 0.11);
      }
      headlandMat1.color.set(m.hl1);
      headlandMat2.color.set(m.hl2);

      oceanMat.uniforms.uShallow.value.set(m.wShallow);
      oceanMat.uniforms.uDeep.value.set(m.wDeep);
      oceanMat.uniforms.uSkyZenith.value.set(m.skyZ);
      oceanMat.uniforms.uSkyMid.value.set(m.skyM);
      oceanMat.uniforms.uSkyHorizon.value.set(m.skyH);
      oceanMat.uniforms.uSunColor.value.set(m.sunColor);
      oceanMat.uniforms.uSunDir.value.copy(skyMat.uniforms.uSunDir.value);
      oceanMat.uniforms.uFogColor.value.set(m.fogCol);
      oceanMat.uniforms.uFogDensity.value = m.fogDen;
      oceanMat.uniforms.uGlintPower.value = m.glintPow;
      oceanMat.uniforms.uGlintBoost.value = m.glintBoost;

      scene.environment = envCache[activeMood];
      lanternGlass.material.emissiveIntensity = m.lhGlow;
      beamMat.opacity = m.beamOp;
      lhHalo.material.opacity = Math.min(0.95, m.lhGlow * 0.7);

      lanterns.forEach((lt) => {
        lt.userData.halo.material.opacity = m.lanternGlow;
        lt.userData.glowMat.color.set(activeMood === 'twilight' || activeMood === 'sunset' ? '#ffc966' : '#ffe4a8');
      });
      boats.forEach((b) => {
        b.userData.mastGlow.material.opacity = m.lanternGlow * 0.85;
      });
      godRayMat.uniforms.uColor.value.set(m.rayCol);
      godRayMat.uniforms.uOpacity.value = m.rayOp;
      godRays.visible = m.rayOp > 0.005;
      godRays.children.forEach((ch) => { ch.rotation.z = m.rayRotZ; });
    }
    setMood('afternoon');

    const anim = {
      boats, gulls, beacon, puddles, petals, godRays, clouds,
      skyMat, oceanMat, sunLight, lanterns, folMats,
      get mood() { return activeMood; }
    };

    function update(t, dt, reduceMotion) {
      const d = Math.min(0.05, dt || 0.016);
      const motion = reduceMotion ? 0.2 : 1.0;

      skyMat.uniforms.uTime.value = t * (reduceMotion ? 0.25 : 1.0);
      oceanMat.uniforms.uTime.value = t * (reduceMotion ? 0.35 : 1.0);
      beacon.rotation.y = t * (reduceMotion ? 0.22 : 0.78);

      // Smooth cloud drift
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.ang += c.speed * d * motion;
        c.sp.position.x = Math.cos(c.ang) * c.dist;
        c.sp.position.z = Math.sin(c.ang) * c.dist;
      }

      // Smooth curved-hull boat bobbing & wave pitch/roll
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        const bx = b.userData.bx, bz = b.userData.bz;
        const wt = t * (reduceMotion ? 0.35 : 1.0);
        const hC = WH.getWaterHeight(bx, bz, wt);
        const hF = WH.getWaterHeight(bx + Math.sin(b.userData.baseYaw) * 2.2, bz + Math.cos(b.userData.baseYaw) * 2.2, wt);
        const hS = WH.getWaterHeight(bx + Math.cos(b.userData.baseYaw) * 1.1, bz - Math.sin(b.userData.baseYaw) * 1.1, wt);
        b.position.y = hC + 0.02;
        b.rotation.x = (hC - hF) * 0.14 * motion;
        b.rotation.z = (hS - hC) * 0.18 * motion;
        b.rotation.y = b.userData.baseYaw + Math.sin(wt * 0.3 + b.userData.phase) * 0.04 * motion;
      }

      // 7 soaring articulated coastal seagulls
      for (let i = 0; i < gulls.length; i++) {
        const g = gulls[i];
        const a = t * g.speed * motion + g.phase;
        const nx = g.cx + Math.cos(a) * g.rx;
        const nz = g.cz + Math.sin(a * 1.0) * g.rz + Math.sin(a * 2.0) * 1.8;
        const ny = g.baseY + Math.sin(a * 1.6) * 1.3;
        const dx = -Math.sin(a) * g.rx * g.speed;
        const dz = Math.cos(a) * g.rz * g.speed;
        g.grp.position.set(nx, ny, nz);
        g.grp.rotation.y = Math.atan2(dx, dz);
        g.grp.rotation.z = -Math.sin(a) * 0.16;
        const flap = Math.sin(t * g.flapSpeed * motion + g.phase) * 0.48;
        const glideMask = Math.sin(t * 0.55 + g.phase) > -0.2 ? 1.0 : 0.18;
        g.wL.innerPivot.rotation.z = -flap * glideMask + 0.08;
        g.wR.innerPivot.rotation.z = flap * glideMask - 0.08;
        g.wL.outerPivot.rotation.z = -flap * 0.65 * glideMask - 0.1;
        g.wR.outerPivot.rotation.z = flap * 0.65 * glideMask + 0.1;
      }

      // Drifting sakura petals
      if (!reduceMotion) {
        const pa = petalGeo.attributes.position.array;
        for (let i = 0; i < petalCount; i++) {
          const v = petalVel[i];
          const k = i * 3;
          pa[k] += (v.vx + Math.sin(t * 1.2 + v.ph) * 0.35) * d;
          pa[k + 1] += v.vy * d;
          pa[k + 2] += (v.vz + Math.cos(t * 0.9 + v.ph) * 0.25) * d;
          if (pa[k + 1] < 0.08 || pa[k] > 32) {
            pa[k] = -32 + (i * 0.37) % 52;
            pa[k + 1] = 14 + (i % 6);
            pa[k + 2] = -46 + ((i * 3.1) % 72);
          }
        }
        petalGeo.attributes.position.needsUpdate = true;
      }
    }

    return { update, setMood, anim, skyDome };
  }

  return { build };
})();
