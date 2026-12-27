/* Walk-in non-blocky interiors: Kissaten Nagisa Cafe & Bunbougu Umibe Stationery Shop. */
window.InteriorsBuilder = (() => {
  const FLOOR_Y = 0.04;
  const WALL_H = 3.55;
  const TOP_Y = FLOOR_Y + WALL_H; // 3.59
  const DOOR_GAP = 1.92;
  const DOOR_H = 2.48;
  const WALL_T = 0.24;

  function makeCanvasTex(w, h, draw, srgb = true, rx = 1, ry = 1) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (rx !== 1 || ry !== 1) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
    }
    t.anisotropy = 4;
    if (srgb && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeRoundedShape(w, d, r) {
    const hw = w / 2, hd = d / 2, rr = Math.min(r, hw, hd);
    const s = new THREE.Shape();
    s.moveTo(-hw + rr, -hd);
    s.lineTo(hw - rr, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + rr);
    s.lineTo(hw, hd - rr);
    s.quadraticCurveTo(hw, hd, hw - rr, hd);
    s.lineTo(-hw + rr, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - rr);
    s.lineTo(-hw, -hd + rr);
    s.quadraticCurveTo(-hw, -hd, -hw + rr, -hd);
    return s;
  }

  function makeRoundedSlab(w, d, h, r, bevel = 0.025, mat) {
    const shape = makeRoundedShape(w, d, r);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.01, h - bevel * 2),
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 10
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, bevel, 0);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function makeBox(w, h, d, mat, x = 0, y = 0, z = 0, cast = true, recv = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = recv;
    return m;
  }

  function makeCyl(rt, rb, h, seg, mat, x = 0, y = 0, z = 0, cast = true) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  function makeDualWall(len, h, extMat, intMat, trimMat, hasWainscot = true, wainscotMat = null) {
    const g = new THREE.Group();
    const half = WALL_T / 2;
    // Exterior layer sits on -Z local face, interior layer sits on +Z local face
    g.add(makeBox(len, h, half, extMat, 0, h / 2, -half / 2, true, true));
    g.add(makeBox(len, h, half, intMat, 0, h / 2, half / 2, false, true));
    if (hasWainscot && wainscotMat) {
      g.add(makeBox(len, 0.96, 0.032, wainscotMat, 0, 0.48, half + 0.014, false, true));
      g.add(makeBox(len, 0.06, 0.055, trimMat, 0, 0.97, half + 0.02, false, true));
    }
    // Baseboard + crown molding interior
    g.add(makeBox(len, 0.12, 0.045, trimMat, 0, 0.06, half + 0.018, false, true));
    g.add(makeBox(len, 0.09, 0.055, trimMat, 0, h - 0.045, half + 0.022, false, true));
    return g;
  }

  // Build wall with centered horizontal window opening (local -Z = exterior, +Z = interior)
  function makeWindowWall(len, h, winW, winBottom, winTop, extMat, intMat, trimMat, glassMat, wainscotMat, mullions = 2) {
    const g = new THREE.Group();
    const sideW = (len - winW) / 2;
    if (sideW > 0.05) {
      const lw = makeDualWall(sideW, h, extMat, intMat, trimMat, !!wainscotMat, wainscotMat);
      lw.position.x = -(winW / 2 + sideW / 2);
      g.add(lw);
      const rw = makeDualWall(sideW, h, extMat, intMat, trimMat, !!wainscotMat, wainscotMat);
      rw.position.x = winW / 2 + sideW / 2;
      g.add(rw);
    }
    // Below window
    const bot = makeDualWall(winW, winBottom, extMat, intMat, trimMat, !!wainscotMat && winBottom > 0.25, wainscotMat);
    g.add(bot);
    // Above window
    const topH = h - winTop;
    if (topH > 0.04) {
      const top = makeDualWall(winW, topH, extMat, intMat, trimMat, false, null);
      top.position.y = winTop;
      g.add(top);
    }
    // Outer & inner window frame + sill
    const wy = (winBottom + winTop) / 2;
    const wh = winTop - winBottom;
    g.add(makeBox(winW + 0.16, 0.09, WALL_T + 0.12, trimMat, 0, winBottom, 0, true, true));
    g.add(makeBox(winW + 0.12, 0.08, WALL_T + 0.08, trimMat, 0, winTop, 0, true, true));
    g.add(makeBox(0.08, wh + 0.08, WALL_T + 0.07, trimMat, -winW / 2, wy, 0, true, true));
    g.add(makeBox(0.08, wh + 0.08, WALL_T + 0.07, trimMat, winW / 2, wy, 0, true, true));
    // Glass pane
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.06, wh - 0.06), glassMat);
    glass.position.set(0, wy, 0);
    g.add(glass);
    // Mullions
    for (let i = 1; i <= mullions; i++) {
      const mx = -winW / 2 + (winW / (mullions + 1)) * i;
      g.add(makeBox(0.045, wh - 0.04, 0.06, trimMat, mx, wy, 0, false, false));
    }
    g.add(makeBox(winW - 0.04, 0.042, 0.055, trimMat, 0, winBottom + wh * 0.42, 0, false, false));
    return g;
  }

  // Smooth curved Japanese tiled roof (ridge along Z, overhanging X and Z)
  function buildCurvedRoof(widthX, depthZ, peakH, eaveDrop, roofMat, trimMat, fasciaMat) {
    const g = new THREE.Group();
    const hw = widthX / 2;
    const t = 0.22;

    const s = new THREE.Shape();
    s.moveTo(-hw, -eaveDrop);
    s.quadraticCurveTo(-hw * 0.42, peakH * 0.26, 0, peakH);
    s.quadraticCurveTo(hw * 0.42, peakH * 0.26, hw, -eaveDrop);
    s.lineTo(hw, -eaveDrop - t);
    s.quadraticCurveTo(hw * 0.42, peakH * 0.26 - t * 1.15, 0, peakH - t * 1.2);
    s.quadraticCurveTo(-hw * 0.42, peakH * 0.26 - t * 1.15, -hw, -eaveDrop - t);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: depthZ,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 2,
      curveSegments: 16
    });
    geo.translate(0, 0, -depthZ / 2);
    // Normalize UVs nicely for tile pattern
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getZ(i) * 0.35, (pos.getX(i) + hw) * 0.32);
    }
    const mesh = new THREE.Mesh(geo, roofMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    // Curved ridge beam with rounded end caps
    const ridge = makeCyl(0.16, 0.16, depthZ + 0.3, 12, fasciaMat, 0, peakH + 0.08, 0, true);
    ridge.rotation.x = Math.PI / 2;
    g.add(ridge);

    [-1, 1].forEach((sz) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), fasciaMat);
      cap.scale.set(1.0, 1.12, 0.55);
      cap.position.set(0, peakH + 0.1, sz * (depthZ / 2 + 0.14));
      g.add(cap);
    });

    // Dark timber eave fascia boards along East & West overhangs
    [-1, 1].forEach((sx) => {
      const eave = makeBox(0.14, 0.16, depthZ + 0.16, trimMat, sx * (hw - 0.06), -eaveDrop - 0.12, 0, true, false);
      g.add(eave);
      // Decorative round tile ends (nokimarugawara)
      const count = 12;
      for (let i = 0; i < count; i++) {
        const tz = -depthZ / 2 + 0.35 + (i / (count - 1)) * (depthZ - 0.7);
        const cap = makeCyl(0.065, 0.065, 0.1, 8, fasciaMat, sx * (hw + 0.04), -eaveDrop - 0.06, tz, false);
        cap.rotation.z = Math.PI / 2;
        g.add(cap);
      }
    });

    // Subtle exposed underside rafters
    for (let i = 0; i < 9; i++) {
      const rz = -depthZ / 2 + 0.45 + (i / 8) * (depthZ - 0.9);
      const rBeam = makeBox(widthX - 0.25, 0.11, 0.1, trimMat, 0, -eaveDrop - 0.05, rz, false, false);
      g.add(rBeam);
    }

    return g;
  }

  // Smooth rounded sliding wood-and-glass door panel
  function buildSlidingDoorPanel(width, height, woodMat, glassMat, brassMat) {
    const g = new THREE.Group();
    const frameT = 0.085;
    const stileW = 0.11;
    // Left/right stiles
    g.add(makeBox(stileW, height, frameT, woodMat, -width / 2 + stileW / 2, height / 2, 0, true, true));
    g.add(makeBox(stileW, height, frameT, woodMat, width / 2 - stileW / 2, height / 2, 0, true, true));
    // Lower kick panel (warm wood slats)
    const kickH = 0.78;
    g.add(makeBox(width - stileW * 2, kickH, frameT * 0.85, woodMat, 0, kickH / 2, 0, true, true));
    // Recessed decorative horizontal wood moulding strip
    g.add(makeBox(width - stileW * 1.4, 0.06, frameT + 0.018, woodMat, 0, kickH, 0, false, false));
    // Top rail
    const topRailH = 0.14;
    g.add(makeBox(width - stileW * 2, topRailH, frameT, woodMat, 0, height - topRailH / 2, 0, true, true));
    // Center glass pane
    const glassH = height - kickH - topRailH;
    const glassW = width - stileW * 2;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(glassW, glassH), glassMat);
    glass.position.set(0, kickH + glassH / 2, 0);
    g.add(glass);
    // Clean wood muntin cross
    g.add(makeBox(0.032, glassH, 0.045, woodMat, 0, kickH + glassH / 2, 0, false, false));
    g.add(makeBox(glassW, 0.032, 0.045, woodMat, 0, kickH + glassH * 0.52, 0, false, false));
    // Rounded vertical brass pull handles on both sides
    [-1, 1].forEach((side) => {
      const pull = makeCyl(0.014, 0.014, 0.34, 10, brassMat, -width / 2 + stileW * 0.58, 1.12, side * 0.068, false);
      g.add(pull);
      g.add(makeCyl(0.01, 0.01, 0.045, 8, brassMat, -width / 2 + stileW * 0.58, 1.24, side * 0.048, false).rotateX(Math.PI / 2));
      g.add(makeCyl(0.01, 0.01, 0.045, 8, brassMat, -width / 2 + stileW * 0.58, 1.0, side * 0.048, false).rotateX(Math.PI / 2));
    });
    return g;
  }

  // Build glowing pendant lamp (cord, flared dome shade, bulb, additive halo)
  function buildPendantLamp(cordLen, shadeColor, innerColor, brassMat, glowTex) {
    const g = new THREE.Group();
    const mount = makeCyl(0.08, 0.06, 0.05, 16, brassMat, 0, -0.025, 0, false);
    g.add(mount);
    const cord = makeCyl(0.01, 0.01, cordLen, 8, new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 0.9 }), 0, -cordLen / 2, 0, false);
    g.add(cord);

    const lampHead = new THREE.Group();
    lampHead.position.y = -cordLen;
    // Brass socket collar
    lampHead.add(makeCyl(0.042, 0.058, 0.11, 16, brassMat, 0, -0.03, 0, false));
    // Smooth flared dome shade (LatheGeometry)
    const pts = [
      new THREE.Vector2(0.052, 0.0),
      new THREE.Vector2(0.09, -0.02),
      new THREE.Vector2(0.17, -0.09),
      new THREE.Vector2(0.245, -0.19),
      new THREE.Vector2(0.275, -0.245),
      new THREE.Vector2(0.26, -0.255)
    ];
    const shadeOuter = new THREE.Mesh(
      new THREE.LatheGeometry(pts, 28),
      new THREE.MeshStandardMaterial({ color: shadeColor, roughness: 0.32, metalness: 0.45 })
    );
    shadeOuter.position.y = -0.07;
    shadeOuter.castShadow = true;
    lampHead.add(shadeOuter);

    const shadeInner = new THREE.Mesh(
      new THREE.LatheGeometry(pts, 24),
      new THREE.MeshBasicMaterial({ color: innerColor, side: THREE.BackSide })
    );
    shadeInner.scale.set(0.96, 0.96, 0.96);
    shadeInner.position.y = -0.07;
    lampHead.add(shadeInner);

    // Warm filament bulb
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 12), bulbMat);
    bulb.scale.set(0.92, 1.15, 0.92);
    bulb.position.y = -0.27;
    lampHead.add(bulb);

    // Additive warm halo sprite
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffd28a,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(1.45, 1.45, 1);
    halo.position.y = -0.29;
    lampHead.add(halo);

    g.add(lampHead);
    return { group: g, head: lampHead, halo };
  }

  // Smooth shiny copper gooseneck pour-over kettle
  function buildCopperKettle() {
    const g = new THREE.Group();
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97d4c, metalness: 0.92, roughness: 0.16 });
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x452b1b, roughness: 0.58, metalness: 0.05 });

    // Bulbous tapered body via LatheGeometry
    const bodyPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.105, 0.0),
      new THREE.Vector2(0.118, 0.025),
      new THREE.Vector2(0.112, 0.08),
      new THREE.Vector2(0.095, 0.155),
      new THREE.Vector2(0.072, 0.21),
      new THREE.Vector2(0.076, 0.222),
      new THREE.Vector2(0.064, 0.225),
      new THREE.Vector2(0.036, 0.244),
      new THREE.Vector2(0.0, 0.25)
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(bodyPts, 28), copperMat);
    body.castShadow = true;
    g.add(body);

    // Lid rim ring & walnut knob
    const lidRim = new THREE.Mesh(new THREE.TorusGeometry(0.071, 0.006, 8, 24), copperMat);
    lidRim.rotation.x = Math.PI / 2;
    lidRim.position.y = 0.222;
    g.add(lidRim);
    const knobStem = makeCyl(0.01, 0.013, 0.022, 12, walnutMat, 0, 0.256, 0, false);
    g.add(knobStem);
    const knobTop = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), walnutMat);
    knobTop.scale.set(1.15, 0.68, 1.15);
    knobTop.position.y = 0.275;
    g.add(knobTop);

    // Graceful S-curved gooseneck spout (TubeGeometry)
    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.096, 0.045, 0),
      new THREE.Vector3(0.165, 0.065, 0),
      new THREE.Vector3(0.195, 0.15, 0),
      new THREE.Vector3(0.218, 0.225, 0),
      new THREE.Vector3(0.265, 0.238, 0)
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 24, 0.014, 12, false), copperMat);
    spout.castShadow = true;
    g.add(spout);
    // Tiny spout collar where it joins the kettle
    const collar = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), copperMat);
    collar.scale.set(0.7, 1.1, 1.0);
    collar.position.set(0.104, 0.048, 0);
    g.add(collar);

    // Curved handle with walnut grip
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.072, 0.198, 0),
      new THREE.Vector3(-0.155, 0.202, 0),
      new THREE.Vector3(-0.185, 0.132, 0),
      new THREE.Vector3(-0.155, 0.062, 0),
      new THREE.Vector3(-0.108, 0.055, 0)
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 20, 0.012, 10, false), walnutMat);
    handle.castShadow = true;
    g.add(handle);

    return g;
  }

  // Sculpted ceramic mug
  function buildCeramicMug(colorHex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.04 });
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.046, 0.0),
      new THREE.Vector2(0.054, 0.012),
      new THREE.Vector2(0.057, 0.088),
      new THREE.Vector2(0.06, 0.118),
      new THREE.Vector2(0.052, 0.118),
      new THREE.Vector2(0.049, 0.02),
      new THREE.Vector2(0.0, 0.02)
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 18), mat);
    body.castShadow = true;
    g.add(body);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0085, 8, 16, Math.PI * 1.15), mat);
    handle.rotation.z = -Math.PI * 0.57;
    handle.position.set(0.055, 0.062, 0);
    g.add(handle);
    return g;
  }

  // Rounded leather & wood cafe bar stool
  function buildBarStool(leatherMat, woodMat, brassMat) {
    const g = new THREE.Group();
    // Tufted rounded leather seat cushion
    const cushionPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.20, 0.0),
      new THREE.Vector2(0.23, 0.02),
      new THREE.Vector2(0.235, 0.075),
      new THREE.Vector2(0.21, 0.108),
      new THREE.Vector2(0.11, 0.122),
      new THREE.Vector2(0.0, 0.124)
    ];
    const cushion = new THREE.Mesh(new THREE.LatheGeometry(cushionPts, 24), leatherMat);
    cushion.position.y = 0.68;
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    g.add(cushion);
    // Brass tack trim ring under cushion
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.011, 8, 24), brassMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.695;
    g.add(trim);
    // Wood seat base disc
    g.add(makeCyl(0.205, 0.185, 0.038, 20, woodMat, 0, 0.662, 0, true));
    // 4 tapered splayed oak legs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = makeCyl(0.026, 0.019, 0.69, 10, woodMat, Math.cos(a) * 0.155, 0.335, Math.sin(a) * 0.155, true);
      leg.rotation.z = -Math.cos(a) * 0.13;
      leg.rotation.x = Math.sin(a) * 0.13;
      g.add(leg);
      // Brass foot ferrule
      const tip = makeCyl(0.02, 0.018, 0.045, 10, brassMat, Math.cos(a) * 0.2, 0.022, Math.sin(a) * 0.2, false);
      g.add(tip);
    }
    // Circular brass footrest ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.013, 10, 28), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    g.add(ring);
    return g;
  }

  // Lush non-blocky potted indoor plant
  function buildPottedPlant(potColor, leafColor, scale = 1.0) {
    const g = new THREE.Group();
    const potMat = new THREE.MeshStandardMaterial({ color: potColor, roughness: 0.72 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.95 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b5c34, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.56, side: THREE.DoubleSide });

    const potPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.22, 0.26),
      new THREE.Vector2(0.255, 0.39),
      new THREE.Vector2(0.27, 0.42),
      new THREE.Vector2(0.265, 0.47),
      new THREE.Vector2(0.225, 0.47),
      new THREE.Vector2(0.22, 0.40)
    ];
    const pot = new THREE.Mesh(new THREE.LatheGeometry(potPts, 20), potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);
    // Soil disc
    g.add(makeCyl(0.22, 0.22, 0.04, 16, soilMat, 0, 0.41, 0, false));

    // Rounded leaf shape
    const lShape = new THREE.Shape();
    lShape.moveTo(0, 0);
    lShape.quadraticCurveTo(0.12, 0.08, 0.11, 0.23);
    lShape.quadraticCurveTo(0.06, 0.33, 0, 0.38);
    lShape.quadraticCurveTo(-0.06, 0.33, -0.11, 0.23);
    lShape.quadraticCurveTo(-0.12, 0.08, 0, 0);
    const leafGeo = new THREE.ShapeGeometry(lShape, 8);
    // Slight organic cup bend
    const lp = leafGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const lx = lp.getX(i), ly = lp.getY(i);
      lp.setZ(i, -(lx * lx) * 1.4 - Math.pow(ly, 1.8) * 0.22);
    }
    leafGeo.computeVertexNormals();

    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.22;
      const tierH = 0.56 + (i % 3) * 0.18;
      const spread = 0.14 + (i % 2) * 0.1;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.41, 0),
        new THREE.Vector3(Math.cos(a) * spread * 0.5, 0.41 + tierH * 0.55, Math.sin(a) * spread * 0.5),
        new THREE.Vector3(Math.cos(a) * spread, 0.41 + tierH, Math.sin(a) * spread)
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.011, 6, false), stemMat);
      g.add(stem);

      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(Math.cos(a) * spread, 0.41 + tierH, Math.sin(a) * spread);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = 0.65 + (i % 3) * 0.18;
      const ls = 0.78 + (i % 3) * 0.14;
      leaf.scale.set(ls, ls, ls);
      leaf.castShadow = true;
      g.add(leaf);
    }

    g.scale.setScalar(scale);
    return g;
  }

  // Smooth sculpted owner NPC (NO boxy head or body!)
  function buildOwnerNPC(opts) {
    const {
      shirtColor = 0xf4ede0,
      apronColor = 0x3b2d26,
      pantsColor = 0x323b42,
      hairColor = 0x2d2624,
      skinColor = 0xf0c9a8,
      glasses = false,
      hairStyle = 'short', // 'short' | 'bob'
      hairClipColor = null,
      accentColor = 0xc86446
    } = opts;

    const g = new THREE.Group();
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
    const apronMat = new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.85 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.88 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.68 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1e1917 });
    const gleamMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cheekMat = new THREE.MeshBasicMaterial({ color: 0xe9a396, transparent: true, opacity: 0.42 });

    // Lower legs (rounded tapered cylinders)
    [-0.1, 0.1].forEach((lx) => {
      g.add(makeCyl(0.088, 0.068, 0.74, 14, pantsMat, lx, 0.37, 0, true));
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.7 }));
      shoe.scale.set(0.95, 0.56, 1.45);
      shoe.position.set(lx, 0.048, 0.04);
      g.add(shoe);
    });

    // Upper body animated group for gentle breathing
    const upper = new THREE.Group();
    upper.position.y = 0.72;
    g.add(upper);

    // Smooth sculpted torso (LatheGeometry with natural waist, chest, rounded shoulders)
    const torsoPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.19, 0.1),
      new THREE.Vector2(0.18, 0.24),
      new THREE.Vector2(0.215, 0.42),
      new THREE.Vector2(0.21, 0.53),
      new THREE.Vector2(0.155, 0.61),
      new THREE.Vector2(0.085, 0.64),
      new THREE.Vector2(0.0, 0.64)
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 24), shirtMat);
    torso.scale.set(1.06, 1.0, 0.74);
    torso.castShadow = true;
    upper.add(torso);

    // Crisp rounded shop apron wrapped across front & lower waist
    const apronSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.218, 0.46, 22, 1, false, -Math.PI * 0.58, Math.PI * 1.16), apronMat);
    apronSkirt.scale.set(1.08, 1.0, 0.78);
    apronSkirt.position.y = 0.04;
    apronSkirt.castShadow = true;
    upper.add(apronSkirt);

    // Apron bib on front chest
    const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.195, 0.34, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68), apronMat);
    bib.scale.set(1.06, 1.0, 0.80);
    bib.position.y = 0.41;
    upper.add(bib);

    // Apron neck straps & waist tie bow
    const strapL = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 18, Math.PI * 0.9), apronMat);
    strapL.rotation.set(Math.PI * 0.38, -0.36, 0.18);
    strapL.position.set(-0.072, 0.56, 0.02);
    upper.add(strapL);
    const strapR = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.012, 8, 18, Math.PI * 0.9), apronMat);
    strapR.rotation.set(Math.PI * 0.38, 0.36, -0.18);
    strapR.position.set(0.072, 0.56, 0.02);
    upper.add(strapR);

    // Front apron pocket + subtle rounded brass/coral accent pen
    const pocket = makeRoundedSlab(0.14, 0.028, 0.11, 0.02, 0.008, apronMat);
    pocket.position.set(0.05, 0.09, 0.165);
    upper.add(pocket);
    const pen = makeCyl(0.008, 0.008, 0.09, 8, new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.4 }), 0.08, 0.19, 0.168, false);
    pen.rotation.z = -0.12;
    upper.add(pen);

    // Waist tie bow behind back
    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 8, 22), apronMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.scale.set(1.06, 0.78, 1);
    waistBand.position.y = 0.24;
    upper.add(waistBand);

    // Rounded shoulder caps + smooth tapered arms + rounded hands
    const arms = [];
    [-1, 1].forEach((side) => {
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 14), shirtMat);
      shoulder.position.set(side * 0.24, 0.535, 0);
      upper.add(shoulder);

      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.255, 0.515, 0.02);
      // Smooth upper sleeve
      const sleeve = makeCyl(0.068, 0.058, 0.22, 14, shirtMat, 0, -0.11, 0, true);
      armPivot.add(sleeve);
      // Rolled cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 16), shirtMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.21;
      armPivot.add(cuff);
      // Rounded forearm
      const forearm = makeCyl(0.048, 0.04, 0.23, 14, skinMat, 0, -0.32, 0.045, true);
      forearm.rotation.x = -0.45;
      armPivot.add(forearm);
      // Rounded hand
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), skinMat);
      hand.scale.set(0.9, 1.05, 0.78);
      hand.position.set(0, -0.42, 0.115);
      armPivot.add(hand);

      armPivot.rotation.x = -0.24;
      armPivot.rotation.z = side * 0.08;
      upper.add(armPivot);
      arms.push(armPivot);
    });

    // Smooth neck
    upper.add(makeCyl(0.066, 0.075, 0.13, 16, skinMat, 0, 0.675, 0, true));

    // Rounded sculpted head group
    const head = new THREE.Group();
    head.position.set(0, 0.855, 0.01);
    upper.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.168, 24, 20), skinMat);
    skull.scale.set(0.96, 1.06, 0.98);
    skull.castShadow = true;
    head.add(skull);

    // Subtle rounded ears
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), skinMat);
      ear.scale.set(0.5, 1.05, 0.8);
      ear.position.set(side * 0.158, -0.012, -0.01);
      head.add(ear);
    });

    // Gentle sculpted nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), skinMat);
    nose.scale.set(0.85, 0.9, 1.25);
    nose.position.set(0, -0.018, 0.162);
    head.add(nose);

    // Warm smiling eyes + highlights + rosy cheeks
    const eyelids = [];
    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), eyeMat);
      eye.scale.set(0.85, 1.05, 0.55);
      eye.position.set(side * 0.056, 0.024, 0.149);
      head.add(eye);
      eyelids.push(eye);

      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), gleamMat);
      glint.position.set(side * 0.056 + 0.006, 0.032, 0.161);
      head.add(glint);

      // Soft curved eyebrow
      const brow = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0055, 6, 12, Math.PI * 0.65), hairMat);
      brow.rotation.z = Math.PI * 0.175;
      brow.position.set(side * 0.056, 0.048, 0.148);
      head.add(brow);

      // Warm blush cheek
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.026, 12), cheekMat);
      cheek.position.set(side * 0.088, -0.025, 0.141);
      cheek.rotation.y = side * 0.42;
      head.add(cheek);
    });

    // Warm smiling arc mouth
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0065, 8, 16, Math.PI * 0.72), new THREE.MeshBasicMaterial({ color: 0x8d4a3d }));
    smile.rotation.z = Math.PI * 1.14;
    smile.position.set(0, -0.048, 0.152);
    head.add(smile);

    // Optional rounded wire-frame glasses (great Kissaten master charm!)
    if (glasses) {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, metalness: 0.75, roughness: 0.25 });
      [-1, 1].forEach((side) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.0045, 8, 20), frameMat);
        rim.position.set(side * 0.058, 0.024, 0.162);
        head.add(rim);
        const temple = makeCyl(0.003, 0.003, 0.14, 6, frameMat, side * 0.098, 0.025, 0.095, false);
        temple.rotation.x = Math.PI / 2;
        head.add(temple);
      });
      const bridge = makeCyl(0.004, 0.004, 0.042, 6, frameMat, 0, 0.03, 0.164, false);
      bridge.rotation.z = Math.PI / 2;
      head.add(bridge);
    }

    // Sculpted hair cap
    if (hairStyle === 'bob') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.184, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
      cap.scale.set(0.99, 1.02, 1.04);
      cap.position.set(0, 0.018, -0.014);
      cap.rotation.x = -0.18;
      head.add(cap);
      // Soft curved bob side locks
      [-1, 1].forEach((side) => {
        const lock = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), hairMat);
        lock.scale.set(0.68, 1.45, 1.08);
        lock.position.set(side * 0.135, -0.045, 0.012);
        head.add(lock);
      });
      // Back bob fullness
      const back = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), hairMat);
      back.scale.set(1.12, 1.08, 0.85);
      back.position.set(0, -0.055, -0.088);
      head.add(back);
      // Soft swept fringe bangs
      const bang = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 12, 0, Math.PI, 0, Math.PI * 0.35), hairMat);
      bang.rotation.set(0.95, 0, -0.12);
      bang.position.set(0.012, 0.085, 0.04);
      head.add(bang);
      if (hairClipColor) {
        const clip = makeRoundedSlab(0.052, 0.018, 0.016, 0.008, 0.003, new THREE.MeshStandardMaterial({ color: hairClipColor, roughness: 0.35 }));
        clip.rotation.z = 0.28;
        clip.rotation.y = -0.45;
        clip.position.set(0.12, 0.085, 0.115);
        head.add(clip);
      }
    } else {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.178, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      cap.scale.set(1.0, 1.05, 1.04);
      cap.position.set(0, 0.025, -0.016);
      cap.rotation.x = -0.25;
      head.add(cap);
      // Soft parted front crest
      const tuftL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), hairMat);
      tuftL.scale.set(1.15, 0.58, 0.9);
      tuftL.position.set(-0.05, 0.14, 0.07);
      tuftL.rotation.z = 0.24;
      head.add(tuftL);
      const tuftR = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 10), hairMat);
      tuftR.scale.set(1.0, 0.52, 0.85);
      tuftR.position.set(0.06, 0.135, 0.068);
      tuftR.rotation.z = -0.22;
      head.add(tuftR);
    }

    return { group: g, upper, head, arms, eyelids };
  }

  // Curved notebook mesh (rounded spine + cream page block + colorful cover)
  function buildCurvedNotebook(colorHex, h = 0.28, w = 0.21, thick = 0.036) {
    const g = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.88 });
    const spineMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(colorHex).multiplyScalar(0.8), roughness: 0.65 });

    // Cream page block
    g.add(makeBox(w - 0.012, h - 0.016, thick - 0.01, pageMat, 0.005, h / 2, 0, true, true));
    // Front & back rounded cover slabs
    const covGeo = new THREE.BoxGeometry(w, h, 0.007);
    const fc = new THREE.Mesh(covGeo, coverMat);
    fc.position.set(0, h / 2, thick / 2 - 0.003);
    g.add(fc);
    const bc = new THREE.Mesh(covGeo, coverMat);
    bc.position.set(0, h / 2, -thick / 2 + 0.003);
    g.add(bc);
    // Curved rounded spine
    const spine = makeCyl(thick / 2 + 0.002, thick / 2 + 0.002, h, 10, spineMat, -w / 2, h / 2, 0, true);
    g.add(spine);
    // Subtle ivory title band on front cover
    const band = makeBox(w * 0.62, 0.042, 0.009, pageMat, 0.01, h * 0.68, thick / 2 + 0.001, false, false);
    g.add(band);
    return g;
  }

  function build(scene) {
    const WC = window.WorldCollision;
    const PT = window.ProceduralTextures;
    const Audio = window.ShiokazeAudio;

    const root = new THREE.Group();
    scene.add(root);

    // Shared textures & materials
    const glowTex = PT.glowTex('255,222,150');
    const softLanternGlow = PT.glowTex('255,214,142');
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe6f2f6,
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc99c52, metalness: 0.85, roughness: 0.24 });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x353230, metalness: 0.65, roughness: 0.48 });

    const roofMatCafe = new THREE.MeshStandardMaterial({
      map: PT.roofTiles('#3b4a56', 4, 2),
      bumpMap: PT.roofBump(4, 2),
      bumpScale: 0.055,
      roughness: 0.72
    });
    const roofMatShop = new THREE.MeshStandardMaterial({
      map: PT.roofTiles('#405262', 4, 2),
      bumpMap: PT.roofBump(4, 2),
      bumpScale: 0.055,
      roughness: 0.7
    });

    // Procedural awning stripe texture for Kissaten Nagisa (stripes project along X outward)
    const awningTex = makeCanvasTex(256, 256, (ctx, w, h) => {
      const stripes = 10, sh = h / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#9c3f32' : '#f4ebd8';
        ctx.fillRect(0, i * sh, w, sh);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.fillRect(w - 18, 0, 18, h);
    }, true, 1, 2);

    // Procedural cafe chalkboard menu texture
    const menuTex = makeCanvasTex(512, 288, (ctx, w, h) => {
      ctx.fillStyle = '#2d3b34';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d6c8ad';
      ctx.lineWidth = 6;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#f5eedc';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('— KISSATEN MENU —', w / 2, 58);
      ctx.font = '24px Georgia, serif';
      ctx.textAlign = 'left';
      const items = [
        ['Hand-Drip Coffee', '¥450'],
        ['Nagisa Cream Soda', '¥520'],
        ['Sea-Salt Butter Toast', '¥380'],
        ['Caramel Pudding', '¥420'],
        ['Iced Matcha Latte', '¥500']
      ];
      items.forEach(([name, price], i) => {
        const y = 108 + i * 36;
        ctx.fillStyle = '#f3ead5';
        ctx.fillText(name, 52, y);
        ctx.fillStyle = '#f0c47a';
        ctx.textAlign = 'right';
        ctx.fillText(price, w - 52, y);
        ctx.textAlign = 'left';
      });
    });

    // Procedural framed coastal print
    const cafeArtTex = makeCanvasTex(256, 320, (ctx, w, h) => {
      ctx.fillStyle = '#efe5d2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4e7994';
      ctx.fillRect(28, 30, w - 56, 150);
      ctx.fillStyle = '#f2c48c';
      ctx.beginPath(); ctx.arc(w * 0.65, 92, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d5364';
      ctx.fillRect(28, 130, w - 56, 52);
      ctx.fillStyle = '#70442c';
      ctx.beginPath(); ctx.ellipse(w / 2, 232, 48, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8f2e6';
      ctx.fillRect(w / 2 - 26, 198, 52, 34);
      ctx.fillStyle = '#2f2924';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('NAGISA BLEND', w / 2, 286);
    });

    // Animation trackers
    const animState = {
      time: 0,
      cafeDoorOpen: false,
      cafeDoorProg: 0,
      shopDoorOpen: false,
      shopDoorProg: 0,
      chayaDoorOpen: false,
      chayaDoorProg: 0
    };
    const swayingNoren = [];
    const pendantAnim = [];
    const steamPuffs = [];
    const dustMotes = [];
    const npcs = [];
    let clockMinuteHand = null;
    let clockHourHand = null;

    // Helper: create subtle drifting dust motes inside a room
    function addDustMotes(cx, cz, spanX, spanZ, colorHex) {
      const mMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: colorHex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      for (let i = 0; i < 12; i++) {
        const s = new THREE.Sprite(mMat.clone());
        const basePos = {
          x: cx + (Math.random() - 0.5) * spanX,
          y: 0.85 + Math.random() * 1.9,
          z: cz + (Math.random() - 0.5) * spanZ
        };
        s.position.set(basePos.x, basePos.y, basePos.z);
        const sz = 0.055 + Math.random() * 0.055;
        s.scale.set(sz, sz, 1);
        root.add(s);
        dustMotes.push({ sprite: s, base: basePos, phase: Math.random() * Math.PI * 2, speed: 0.4 + Math.random() * 0.4 });
      }
    }

    // =========================================================================
    // 1. KISSATEN NAGISA (CAFE)  X = -12.0 .. -4.4, Z = -8.0 .. -0.6
    // =========================================================================
    const cafe = new THREE.Group();
    root.add(cafe);

    const cafeCX = -8.2, cafeCZ = -4.3;
    const cafeW = 7.6, cafeD = 7.4;

    const cafeCedarExt = new THREE.MeshStandardMaterial({
      map: PT.cedarSiding('#70533f', 3, 1),
      bumpMap: PT.cedarBump(3, 1),
      bumpScale: 0.06,
      roughness: 0.84
    });
    const cafePlasterInt = new THREE.MeshStandardMaterial({
      map: PT.plasterWall('#efe5d4'),
      roughness: 0.9
    });
    const cafeFloorMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#8d6442', 4, 4),
      roughness: 0.68
    });
    const cafeTrimMat = new THREE.MeshStandardMaterial({ color: 0x4b3322, roughness: 0.72 });
    const cafeWainscotMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#5c3e28', 2, 1),
      roughness: 0.75
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#9e6c42', 2, 1),
      roughness: 0.34,
      metalness: 0.04
    });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x6c3525, roughness: 0.42, metalness: 0.05 });

    // Wood plank floor (top exactly at Y = 0.04)
    const cafeFloor = makeBox(cafeW, 0.14, cafeD, cafeFloorMat, cafeCX, FLOOR_Y - 0.07, cafeCZ, false, true);
    cafe.add(cafeFloor);

    // Subtle interior woven runner rug along counter aisle
    const cafeRug = makeRoundedSlab(1.18, 4.4, 0.016, 0.18, 0.004, new THREE.MeshStandardMaterial({ color: 0x6c4c3f, roughness: 0.95 }));
    cafeRug.position.set(-7.62, FLOOR_Y + 0.002, cafeCZ);
    cafe.add(cafeRug);

    // Cozy timber-beamed ceiling (so 1st-person mode feels warm & finished)
    cafe.add(makeBox(cafeW - 0.04, 0.12, cafeD - 0.04, new THREE.MeshStandardMaterial({ color: 0x5c422f, roughness: 0.85 }), cafeCX, TOP_Y - 0.02, cafeCZ, false, true));
    for (let i = 0; i < 4; i++) {
      cafe.add(makeBox(cafeW - 0.2, 0.16, 0.18, cafeTrimMat, cafeCX, TOP_Y - 0.12, -7.2 + i * 1.93, false, false));
    }

    // North wall (Z = -8.0, facing -Z exterior)
    const cNorth = makeDualWall(cafeW, WALL_H, cafeCedarExt, cafePlasterInt, cafeTrimMat, true, cafeWainscotMat);
    cNorth.position.set(cafeCX, FLOOR_Y, -8.0);
    cafe.add(cNorth);

    // South wall (Z = -0.6, window facing alley +Z)
    const cSouth = makeWindowWall(cafeW, WALL_H, 2.8, 0.92, 2.38, cafeCedarExt, cafePlasterInt, cafeTrimMat, glassMat, cafeWainscotMat, 2);
    cSouth.rotation.y = Math.PI;
    cSouth.position.set(cafeCX, FLOOR_Y, -0.6);
    cafe.add(cSouth);

    // West wall (X = -12.0, facing -X exterior)
    const cWest = makeDualWall(cafeD, WALL_H, cafeCedarExt, cafePlasterInt, cafeTrimMat, true, cafeWainscotMat);
    cWest.rotation.y = Math.PI / 2;
    cWest.position.set(-12.0, FLOOR_Y, cafeCZ);
    cafe.add(cWest);

    // East wall (front facade facing Central Street at X = -4.4) with 1.92m door gap at Z = -4.3
    const cSideLen = (cafeD - DOOR_GAP) / 2; // 2.74m each side
    const cEastN = makeWindowWall(cSideLen, WALL_H, 1.85, 0.95, 2.42, cafeCedarExt, cafePlasterInt, cafeTrimMat, glassMat, cafeWainscotMat, 1);
    cEastN.rotation.y = -Math.PI / 2;
    cEastN.position.set(-4.4, FLOOR_Y, -8.0 + cSideLen / 2);
    cafe.add(cEastN);

    const cEastS = makeWindowWall(cSideLen, WALL_H, 1.85, 0.95, 2.42, cafeCedarExt, cafePlasterInt, cafeTrimMat, glassMat, cafeWainscotMat, 1);
    cEastS.rotation.y = -Math.PI / 2;
    cEastS.position.set(-4.4, FLOOR_Y, -0.6 - cSideLen / 2);
    cafe.add(cEastS);

    // Transom wall & frame above cafe door opening
    const cTransom = makeDualWall(DOOR_GAP, WALL_H - DOOR_H, cafeCedarExt, cafePlasterInt, cafeTrimMat, false, null);
    cTransom.rotation.y = -Math.PI / 2;
    cTransom.position.set(-4.4, FLOOR_Y + DOOR_H, cafeCZ);
    cafe.add(cTransom);
    // Timber door jambs + header + brass threshold
    cafe.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.11, cafeTrimMat, -4.4, FLOOR_Y + DOOR_H / 2, cafeCZ - DOOR_GAP / 2, true, true));
    cafe.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.11, cafeTrimMat, -4.4, FLOOR_Y + DOOR_H / 2, cafeCZ + DOOR_GAP / 2, true, true));
    cafe.add(makeBox(WALL_T + 0.1, 0.11, DOOR_GAP + 0.16, cafeTrimMat, -4.4, FLOOR_Y + DOOR_H, cafeCZ, true, true));
    cafe.add(makeBox(0.32, 0.025, DOOR_GAP, brassMat, -4.4, FLOOR_Y + 0.008, cafeCZ, false, true));

    // Corner cedar pilasters & stone wainscot plinth exterior
    [[-12.0, -8.0], [-4.4, -8.0], [-12.0, -0.6], [-4.4, -0.6]].forEach(([px, pz]) => {
      cafe.add(makeBox(0.24, WALL_H + 0.06, 0.24, cafeTrimMat, px, FLOOR_Y + WALL_H / 2, pz, true, true));
    });
    const stonePlinthMat = new THREE.MeshStandardMaterial({ map: PT.stoneWall(2, 1), roughness: 0.9 });
    cafe.add(makeBox(cafeW + 0.18, 0.36, 0.14, stonePlinthMat, cafeCX, FLOOR_Y + 0.18, -8.1, false, true));
    cafe.add(makeBox(0.14, 0.36, cSideLen, stonePlinthMat, -4.28, FLOOR_Y + 0.18, -8.0 + cSideLen / 2, false, true));
    cafe.add(makeBox(0.14, 0.36, cSideLen, stonePlinthMat, -4.28, FLOOR_Y + 0.18, -0.6 - cSideLen / 2, false, true));

    // Curved Japanese tile roof overhang
    const cafeRoof = buildCurvedRoof(cafeW + 1.55, cafeD + 1.1, 1.85, 0.14, roofMatCafe, cafeTrimMat, darkIronMat);
    cafeRoof.position.set(cafeCX, TOP_Y + 0.08, cafeCZ);
    cafe.add(cafeRoof);

    // Static exterior wall collision boxes (leaving 1.92m East door gap for dynamic blocker)
    WC.addBox(-12.12, -8.12, -4.28, -7.88, { id: 'cafe_wall_n', tag: 'wall' });
    WC.addBox(-12.12, -0.72, -4.28, -0.48, { id: 'cafe_wall_s', tag: 'wall' });
    WC.addBox(-12.12, -8.12, -11.88, -0.48, { id: 'cafe_wall_w', tag: 'wall' });
    WC.addBox(-4.52, -8.12, -4.28, -5.26, { id: 'cafe_wall_en', tag: 'wall' });
    WC.addBox(-4.52, -3.34, -4.28, -0.48, { id: 'cafe_wall_es', tag: 'wall' });

    // Striped canvas front awning projecting East over Central Street
    const awningGroup = new THREE.Group();
    awningGroup.position.set(-4.28, FLOOR_Y + 2.74, cafeCZ);
    const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78 });
    const awningSlope = makeBox(1.28, 0.045, 4.36, awningMat, 0.58, -0.18, 0, true, false);
    awningSlope.rotation.z = -0.28;
    awningGroup.add(awningSlope);
    // Scalloped front valance strip
    const valanceTex = makeCanvasTex(256, 64, (ctx, w, h) => {
      const stripes = 10, sw = w / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#9c3f32' : '#f4ebd8';
        ctx.fillRect(i * sw, 0, sw, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, h - 8, w, 8);
    }, true, 2, 1);
    const valance = makeBox(0.045, 0.22, 4.36, new THREE.MeshStandardMaterial({ map: valanceTex, roughness: 0.78 }), 1.2, -0.45, 0, true, false);
    awningGroup.add(valance);
    // Iron awning brackets
    [-1.95, 1.95].forEach((bz) => {
      awningGroup.add(makeCyl(0.018, 0.018, 1.18, 8, darkIronMat, 0.56, -0.2, bz, false).rotateZ(Math.PI / 2));
      awningGroup.add(makeCyl(0.015, 0.015, 0.68, 8, darkIronMat, 0.3, -0.36, bz, false).rotateZ(-0.98));
    });
    cafe.add(awningGroup);

    // Framed Kissaten Nagisa signboard facing Central Street (+X)
    const cSign = new THREE.Group();
    cSign.position.set(-4.18, FLOOR_Y + 3.12, cafeCZ);
    cSign.add(makeBox(0.12, 0.66, 2.86, cafeTrimMat, 0, 0, 0, true, false));
    const cSignFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 0.54),
      new THREE.MeshStandardMaterial({ map: PT.signBoard('喫茶 渚', 'KISSATEN NAGISA'), roughness: 0.45 })
    );
    cSignFace.rotation.y = Math.PI / 2;
    cSignFace.position.x = 0.068;
    cSign.add(cSignFace);
    cafe.add(cSign);

    // Openable sliding wood/glass cafe door (slides north along inside track!)
    const cafeDoorTrack = makeBox(0.09, 0.07, DOOR_GAP * 2.15, darkIronMat, -4.54, FLOOR_Y + DOOR_H + 0.035, cafeCZ - 0.96, false, false);
    cafe.add(cafeDoorTrack);
    const cafeDoorPanel = buildSlidingDoorPanel(DOOR_GAP + 0.08, DOOR_H - 0.02, cafeTrimMat, glassMat, brassMat);
    cafeDoorPanel.rotation.y = -Math.PI / 2;
    cafeDoorPanel.position.set(-4.52, FLOOR_Y, cafeCZ);
    cafe.add(cafeDoorPanel);

    const cafeDoorClosedZ = cafeCZ;
    const cafeDoorOpenZ = cafeCZ - 1.94;
    const cafeDoorBlocker = WC.addBoxCenter(-4.4, cafeCZ, 0.34, DOOR_GAP, { id: 'cafe_door', active: true, tag: 'door' });

    function toggleCafeDoor() {
      animState.cafeDoorOpen = !animState.cafeDoorOpen;
      cafeDoorBlocker.active = !animState.cafeDoorOpen;
      if (Audio && Audio.playDoorChime) Audio.playDoorChime();
    }

    WC.addInteractable({
      id: 'cafe_door_toggle',
      x: -4.4,
      y: FLOOR_Y,
      z: cafeCZ,
      radius: 1.95,
      get label() { return animState.cafeDoorOpen ? 'Close Cafe Door' : 'Open Cafe Door'; },
      action: toggleCafeDoor
    });

    // Warm PointLight + 2 hanging pendant lamps
    const cafeLight = new THREE.PointLight(0xffcf88, 1.6, 12.5, 1.5);
    cafeLight.position.set(-8.15, 2.75, cafeCZ);
    cafe.add(cafeLight);

    [-5.45, -3.15].forEach((pz, i) => {
      const p = buildPendantLamp(1.18, 0x3f4d43, 0xffefcc, brassMat, glowTex);
      p.group.position.set(-8.75, TOP_Y - 0.08, pz);
      cafe.add(p.group);
      pendantAnim.push({ head: p.head, halo: p.halo, baseOp: 0.56, phase: i * 1.9 });
    });

    // Smooth rounded cedar cafe counter (X = -9.64 .. -8.86, Z = -6.6 .. -2.0)
    const counterGroup = new THREE.Group();
    counterGroup.position.set(-9.25, FLOOR_Y, cafeCZ);
    // Curved rounded base body
    const cBaseMat = new THREE.MeshStandardMaterial({ map: PT.cedarSiding('#68462f', 2, 1), roughness: 0.72 });
    counterGroup.add(makeRoundedSlab(0.68, 4.46, 0.96, 0.14, 0.02, cBaseMat));
    // Vertical decorative wood slats along customer-facing East edge
    for (let z = -2.0; z <= 2.0; z += 0.22) {
      counterGroup.add(makeCyl(0.024, 0.024, 0.88, 8, cafeTrimMat, 0.34, 0.49, z, false));
    }
    // Brass kickplate along bottom East face
    counterGroup.add(makeBox(0.03, 0.12, 4.2, brassMat, 0.345, 0.07, 0, false, false));
    // Smooth overhanging beveled countertop
    const cTop = makeRoundedSlab(0.92, 4.68, 0.085, 0.18, 0.024, counterTopMat);
    cTop.position.y = 0.955;
    counterGroup.add(cTop);
    cafe.add(counterGroup);

    WC.addBox(-9.68, -6.62, -8.84, -1.98, { id: 'cafe_counter', tag: 'counter' });

    // 3 rounded leather & wood bar stools
    [-5.82, -4.3, -2.78].forEach((sz) => {
      const stool = buildBarStool(leatherMat, counterTopMat, brassMat);
      stool.position.set(-8.16, FLOOR_Y, sz);
      cafe.add(stool);
      WC.addCircle(-8.16, sz, 0.24, { tag: 'stool' });
    });

    // Shiny copper gooseneck pour-over kettle on counter + animated steam
    const kettle = buildCopperKettle();
    kettle.position.set(-9.18, FLOOR_Y + 1.04, -3.62);
    kettle.rotation.y = Math.PI * 0.72;
    cafe.add(kettle);

    const steamMatBase = new THREE.SpriteMaterial({
      map: PT.glowTex('255,248,236'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false
    });
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Sprite(steamMatBase.clone());
      const ox = -9.0 + (i % 2) * 0.02, oz = -3.72 + (i % 3) * 0.04;
      s.position.set(ox, FLOOR_Y + 1.32 + i * 0.1, oz);
      s.scale.set(0.11, 0.11, 1);
      cafe.add(s);
      steamPuffs.push({ sprite: s, baseX: ox, baseY: FLOOR_Y + 1.3, baseZ: oz, phase: i / 6 });
    }

    // Pour-over porcelain dripper & glass server
    const server = new THREE.Group();
    server.position.set(-9.16, FLOOR_Y + 1.04, -4.18);
    const serverPts = [
      new THREE.Vector2(0, 0), new THREE.Vector2(0.08, 0), new THREE.Vector2(0.095, 0.05),
      new THREE.Vector2(0.068, 0.145), new THREE.Vector2(0.052, 0.16)
    ];
    server.add(new THREE.Mesh(new THREE.LatheGeometry(serverPts, 20), new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.14, metalness: 0.15, transparent: true, opacity: 0.88 })));
    const v60Pts = [new THREE.Vector2(0.042, 0), new THREE.Vector2(0.058, 0.008), new THREE.Vector2(0.088, 0.11), new THREE.Vector2(0.082, 0.115)];
    const v60 = new THREE.Mesh(new THREE.LatheGeometry(v60Pts, 20), new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.28 }));
    v60.position.y = 0.158;
    server.add(v60);
    cafe.add(server);

    // Ceramic mugs & saucers on counter
    const mugCols = [0xf2ece1, 0x6f8c7b, 0xc76b4c];
    [[-9.14, -4.58], [-9.26, -4.86]].forEach(([mx, mz], i) => {
      const mug = buildCeramicMug(mugCols[i]);
      mug.position.set(mx, FLOOR_Y + 1.04, mz);
      mug.rotation.y = i * 1.3 + 0.4;
      cafe.add(mug);
    });

    // Glass pastry cloche dome with golden toast / croissant slice
    const cloche = new THREE.Group();
    cloche.position.set(-9.18, FLOOR_Y + 1.04, -2.56);
    cloche.add(makeCyl(0.16, 0.165, 0.03, 22, counterTopMat, 0, 0.015, 0, true));
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xf5f9fa, transparent: true, opacity: 0.3, roughness: 0.08, metalness: 0.2 })
    );
    dome.position.y = 0.028;
    cloche.add(dome);
    const domeKnob = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 10), glassMat);
    domeKnob.position.y = 0.185;
    cloche.add(domeKnob);
    // Cute golden croissant inside
    const pastry = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.024, 10, 16, Math.PI * 1.25), new THREE.MeshStandardMaterial({ color: 0xc98a42, roughness: 0.65 }));
    pastry.rotation.x = Math.PI / 2;
    pastry.position.y = 0.055;
    cloche.add(pastry);
    cafe.add(cloche);

    // Vintage rounded toaster oven on North end of counter
    const toaster = new THREE.Group();
    toaster.position.set(-9.26, FLOOR_Y + 1.04, -6.02);
    toaster.rotation.y = Math.PI / 2;
    const tBody = makeRoundedSlab(0.48, 0.34, 0.28, 0.055, 0.02, new THREE.MeshStandardMaterial({ color: 0xdfe3d2, roughness: 0.36, metalness: 0.18 }));
    tBody.position.y = 0.025;
    toaster.add(tBody);
    // Oven glass door & warm glowing heating bar inside
    toaster.add(makeBox(0.32, 0.16, 0.025, new THREE.MeshStandardMaterial({ color: 0x4b3322, emissive: 0x7c3818, emissiveIntensity: 0.45, roughness: 0.22 }), -0.04, 0.175, 0.17, false, false));
    // Chrome handle bar
    toaster.add(makeCyl(0.008, 0.008, 0.28, 8, brassMat, -0.04, 0.245, 0.195, false).rotateZ(Math.PI / 2));
    // Two rounded control dials
    toaster.add(makeCyl(0.024, 0.026, 0.026, 12, brassMat, 0.175, 0.21, 0.176, false).rotateX(Math.PI / 2));
    toaster.add(makeCyl(0.024, 0.026, 0.026, 12, brassMat, 0.175, 0.135, 0.176, false).rotateX(Math.PI / 2));
    cafe.add(toaster);

    // Wooden back shelf behind Kenji-san with espresso/bean jars & ceramic mugs
    const backShelf = new THREE.Group();
    backShelf.position.set(-11.55, FLOOR_Y, cafeCZ);
    // Lower sideboard cabinet
    backShelf.add(makeRoundedSlab(0.56, 4.9, 0.88, 0.06, 0.015, cafeTrimMat));
    // 3 floating wooden shelf planks with curved iron brackets
    [1.38, 1.88, 2.38].forEach((sy) => {
      const plank = makeRoundedSlab(0.36, 4.6, 0.045, 0.03, 0.008, counterTopMat);
      plank.position.set(-0.08, sy, 0);
      backShelf.add(plank);
      [-1.95, 0, 1.95].forEach((bz) => {
        backShelf.add(makeBox(0.28, 0.03, 0.035, darkIronMat, -0.1, sy - 0.03, bz, false, false));
        backShelf.add(makeBox(0.03, 0.16, 0.035, darkIronMat, -0.24, sy - 0.09, bz, false, false));
      });
    });

    // Coffee bean glass jars with cork dome lids
    const beanMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.8 });
    const jarGlassMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f2, transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.15 });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0xb98c5f, roughness: 0.92 });
    const labelMat = new THREE.MeshStandardMaterial({ color: 0xf5ecd9, roughness: 0.82 });
    [-1.8, -1.45, -1.1, 1.15, 1.5, 1.85].forEach((jz, i) => {
      const jh = i % 2 === 0 ? 0.28 : 0.22;
      const jar = new THREE.Group();
      jar.position.set(-0.05, 1.425, jz);
      jar.add(makeCyl(0.078, 0.078, jh * 0.68, 16, beanMat, 0, jh * 0.34, 0, false));
      jar.add(makeCyl(0.085, 0.085, jh, 16, jarGlassMat, 0, jh / 2, 0, false));
      jar.add(makeCyl(0.072, 0.078, 0.048, 14, corkMat, 0, jh + 0.02, 0, false));
      jar.add(makeCyl(0.087, 0.087, 0.07, 16, labelMat, 0, jh * 0.48, 0, false));
      backShelf.add(jar);
    });
    // Ceramic mugs lined on middle shelf
    const shelfMugCols = [0xf2ece1, 0x5c7f6f, 0xc76b4c, 0x3d5c78, 0xd8ad62, 0xe8d5c2];
    shelfMugCols.forEach((col, i) => {
      const m = buildCeramicMug(col);
      m.position.set(-0.05, 1.925, -1.75 + i * 0.32 + (i > 2 ? 1.55 : 0));
      m.rotation.y = Math.PI * 0.35 + i * 0.5;
      backShelf.add(m);
    });
    // Tin coffee canisters on top shelf
    [0x2f5241, 0x7c3e2e, 0x355068, 0xc6984d].forEach((col, i) => {
      const can = makeCyl(0.095, 0.095, 0.24, 16, new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.35 }), -0.05, 2.545, -1.55 + i * 1.03, true);
      backShelf.add(can);
      backShelf.add(makeCyl(0.099, 0.099, 0.032, 16, brassMat, -0.05, 2.665, -1.55 + i * 1.03, false));
    });
    cafe.add(backShelf);
    WC.addBox(-11.88, -6.9, -11.2, -1.7, { id: 'cafe_back_shelf', tag: 'shelf' });

    // Framed chalkboard menu on West wall above back shelf
    const menuFrame = new THREE.Group();
    menuFrame.position.set(-11.84, FLOOR_Y + 2.02, cafeCZ);
    menuFrame.add(makeBox(0.07, 1.06, 1.82, cafeTrimMat, 0, 0, 0, false, false));
    const menuFace = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.94), new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.85 }));
    menuFace.rotation.y = Math.PI / 2;
    menuFace.position.x = 0.04;
    menuFrame.add(menuFace);
    cafe.add(menuFrame);

    // Framed art poster on North wall + classic round wall clock
    const cPoster = new THREE.Group();
    cPoster.position.set(-7.6, FLOOR_Y + 2.05, -7.84);
    cPoster.add(makeBox(0.84, 1.02, 0.06, cafeTrimMat, 0, 0, 0, false, false));
    const cArt = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.9), new THREE.MeshStandardMaterial({ map: cafeArtTex, roughness: 0.7 }));
    cArt.position.z = 0.035;
    cPoster.add(cArt);
    cafe.add(cPoster);

    // Vintage round wall clock on North wall
    const clock = new THREE.Group();
    clock.position.set(-6.15, FLOOR_Y + 2.28, -7.84);
    clock.add(makeCyl(0.28, 0.28, 0.06, 24, cafeTrimMat, 0, 0, 0, false).rotateX(Math.PI / 2));
    clock.add(makeCyl(0.23, 0.23, 0.068, 24, new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.65 }), 0, 0, 0, false).rotateX(Math.PI / 2));
    clockHourHand = makeBox(0.022, 0.13, 0.015, darkIronMat, 0, 0.04, 0.042, false, false);
    clockMinuteHand = makeBox(0.014, 0.19, 0.015, darkIronMat, 0, 0.065, 0.048, false, false);
    clock.add(clockHourHand);
    clock.add(clockMinuteHand);
    cafe.add(clock);

    // Cozy round window table in SE corner (well out of door-to-counter aisle!)
    const sideTable = new THREE.Group();
    sideTable.position.set(-6.1, FLOOR_Y, -1.85);
    sideTable.add(makeCyl(0.46, 0.44, 0.055, 24, counterTopMat, 0, 0.74, 0, true));
    sideTable.add(makeCyl(0.045, 0.065, 0.72, 14, darkIronMat, 0, 0.36, 0, true));
    sideTable.add(makeCyl(0.28, 0.3, 0.04, 18, darkIronMat, 0, 0.02, 0, true));
    // Tiny ceramic flower bud vase on table
    const vasePts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.04, 0), new THREE.Vector2(0.055, 0.06), new THREE.Vector2(0.026, 0.13), new THREE.Vector2(0.032, 0.15)];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 16), new THREE.MeshStandardMaterial({ color: 0xd8e2e6, roughness: 0.25 }));
    vase.position.set(0.08, 0.768, -0.05);
    sideTable.add(vase);
    const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf4b6c8, roughness: 0.7 }));
    blossom.position.set(0.08, 0.94, -0.05);
    sideTable.add(blossom);
    cafe.add(sideTable);
    WC.addCircle(-6.1, -1.85, 0.48, { tag: 'table' });

    // Potted indoor plants
    const cafePlant1 = buildPottedPlant(0xb96a48, 0x4b7444, 1.15);
    cafePlant1.position.set(-5.25, FLOOR_Y, -7.12);
    cafe.add(cafePlant1);
    WC.addCircle(-5.25, -7.12, 0.28, { tag: 'plant' });

    const cafePlant2 = buildPottedPlant(0x9a8f7a, 0x557e4d, 0.85);
    cafePlant2.position.set(-11.2, FLOOR_Y, -1.25);
    cafe.add(cafePlant2);

    // Smooth sculpted owner NPC: Kenji-san behind counter at (-10.5, -4.3)
    const kenji = buildOwnerNPC({
      shirtColor: 0xf5efe2,
      apronColor: 0x3b2c25,
      pantsColor: 0x2f353b,
      hairColor: 0x3a3736,
      skinColor: 0xedc2a0,
      glasses: true,
      hairStyle: 'short',
      accentColor: 0xc99c52
    });
    kenji.group.position.set(-10.5, FLOOR_Y, cafeCZ);
    kenji.group.rotation.y = Math.PI / 2; // facing East toward door & customers
    cafe.add(kenji.group);
    npcs.push({ npc: kenji, phase: 0.0, baseHeadY: 0, waveArm: 1 });

    // Cafe counter interactable
    WC.addInteractable({
      id: 'cafe_counter_order',
      x: -8.1,
      y: FLOOR_Y,
      z: cafeCZ,
      radius: 2.6,
      label: 'Order at Cafe Counter',
      action: () => {
        if (window.ShiokazeMinigames && window.ShiokazeMinigames.openCafeMenu) {
          window.ShiokazeMinigames.openCafeMenu();
        }
      }
    });

    addDustMotes(cafeCX + 0.3, cafeCZ, 4.8, 4.8, 0xffe2a8);

    // =========================================================================
    // 2. BUNBOUGU UMIBE (STATIONERY SHOP)  X = 4.4 .. 12.0, Z = -8.0 .. -0.6
    // =========================================================================
    const shop = new THREE.Group();
    root.add(shop);

    const shopCX = 8.2, shopCZ = -4.3;
    const shopW = 7.6, shopD = 7.4;

    const shopPlasterExt = new THREE.MeshStandardMaterial({
      map: PT.plasterWall('#ede1ce'),
      roughness: 0.88
    });
    const shopPlasterInt = new THREE.MeshStandardMaterial({
      map: PT.plasterWall('#f6efe3'),
      roughness: 0.9
    });
    const shopFloorMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#be9872', 4, 4),
      roughness: 0.62
    });
    const shopTrimMat = new THREE.MeshStandardMaterial({ color: 0x6b4c32, roughness: 0.7 });
    const shopWainscotMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#a07d57', 2, 1),
      roughness: 0.72
    });
    const oakMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#b78e60', 2, 1),
      roughness: 0.42
    });

    // Wood plank floor (top at Y = 0.04)
    shop.add(makeBox(shopW, 0.14, shopD, shopFloorMat, shopCX, FLOOR_Y - 0.07, shopCZ, false, true));

    // Woven circular rug beneath display table
    const shopRug = makeCyl(1.42, 1.44, 0.014, 32, new THREE.MeshStandardMaterial({ color: 0xd9ccb2, roughness: 0.95 }), 7.4, FLOOR_Y + 0.007, shopCZ, false);
    shop.add(shopRug);

    // Bright warm wood-beamed interior ceiling
    shop.add(makeBox(shopW - 0.04, 0.12, shopD - 0.04, new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.82 }), shopCX, TOP_Y - 0.02, shopCZ, false, true));
    for (let i = 0; i < 4; i++) {
      shop.add(makeBox(shopW - 0.2, 0.15, 0.16, shopTrimMat, shopCX, TOP_Y - 0.12, -7.2 + i * 1.93, false, false));
    }

    // North wall (Z = -8.0)
    const sNorth = makeDualWall(shopW, WALL_H, shopPlasterExt, shopPlasterInt, shopTrimMat, true, shopWainscotMat);
    sNorth.position.set(shopCX, FLOOR_Y, -8.0);
    shop.add(sNorth);

    // South wall (Z = -0.6, window facing alley)
    const sSouth = makeWindowWall(shopW, WALL_H, 2.8, 0.92, 2.4, shopPlasterExt, shopPlasterInt, shopTrimMat, glassMat, shopWainscotMat, 2);
    sSouth.rotation.y = Math.PI;
    sSouth.position.set(shopCX, FLOOR_Y, -0.6);
    shop.add(sSouth);

    // East wall (X = 12.0)
    const sEast = makeDualWall(shopD, WALL_H, shopPlasterExt, shopPlasterInt, shopTrimMat, true, shopWainscotMat);
    sEast.rotation.y = -Math.PI / 2;
    sEast.position.set(12.0, FLOOR_Y, shopCZ);
    shop.add(sEast);

    // West wall (front facade facing Central Street at X = 4.4) with 1.92m door gap at Z = -4.3
    const sSideLen = (shopD - DOOR_GAP) / 2;
    const sWestN = makeWindowWall(sSideLen, WALL_H, 1.85, 0.94, 2.44, shopPlasterExt, shopPlasterInt, shopTrimMat, glassMat, shopWainscotMat, 1);
    sWestN.rotation.y = Math.PI / 2;
    sWestN.position.set(4.4, FLOOR_Y, -8.0 + sSideLen / 2);
    shop.add(sWestN);

    const sWestS = makeWindowWall(sSideLen, WALL_H, 1.85, 0.94, 2.44, shopPlasterExt, shopPlasterInt, shopTrimMat, glassMat, shopWainscotMat, 1);
    sWestS.rotation.y = Math.PI / 2;
    sWestS.position.set(4.4, FLOOR_Y, -0.6 - sSideLen / 2);
    shop.add(sWestS);

    // Transom wall & timber door jambs
    const sTransom = makeDualWall(DOOR_GAP, WALL_H - DOOR_H, shopPlasterExt, shopPlasterInt, shopTrimMat, false, null);
    sTransom.rotation.y = Math.PI / 2;
    sTransom.position.set(4.4, FLOOR_Y + DOOR_H, shopCZ);
    shop.add(sTransom);
    shop.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.11, shopTrimMat, 4.4, FLOOR_Y + DOOR_H / 2, shopCZ - DOOR_GAP / 2, true, true));
    shop.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.11, shopTrimMat, 4.4, FLOOR_Y + DOOR_H / 2, shopCZ + DOOR_GAP / 2, true, true));
    shop.add(makeBox(WALL_T + 0.1, 0.11, DOOR_GAP + 0.16, shopTrimMat, 4.4, FLOOR_Y + DOOR_H, shopCZ, true, true));
    shop.add(makeBox(0.32, 0.025, DOOR_GAP, brassMat, 4.4, FLOOR_Y + 0.008, shopCZ, false, true));

    // Corner timber posts & exterior cedar kickboard
    [[4.4, -8.0], [12.0, -8.0], [4.4, -0.6], [12.0, -0.6]].forEach(([px, pz]) => {
      shop.add(makeBox(0.24, WALL_H + 0.06, 0.24, shopTrimMat, px, FLOOR_Y + WALL_H / 2, pz, true, true));
    });
    shop.add(makeBox(0.1, 0.56, sSideLen, shopWainscotMat, 4.28, FLOOR_Y + 0.28, -8.0 + sSideLen / 2, false, true));
    shop.add(makeBox(0.1, 0.56, sSideLen, shopWainscotMat, 4.28, FLOOR_Y + 0.28, -0.6 - sSideLen / 2, false, true));

    // Static exterior wall collision boxes (leaving 1.92m West door gap for dynamic blocker)
    WC.addBox(4.28, -8.12, 12.12, -7.88, { id: 'shop_wall_n', tag: 'wall' });
    WC.addBox(4.28, -0.72, 12.12, -0.48, { id: 'shop_wall_s', tag: 'wall' });
    WC.addBox(11.88, -8.12, 12.12, -0.48, { id: 'shop_wall_e', tag: 'wall' });
    WC.addBox(4.28, -8.12, 4.52, -5.26, { id: 'shop_wall_wn', tag: 'wall' });
    WC.addBox(4.28, -3.34, 4.52, -0.48, { id: 'shop_wall_ws', tag: 'wall' });

    // Curved Japanese tiled roof
    const shopRoof = buildCurvedRoof(shopW + 1.55, shopD + 1.1, 1.85, 0.14, roofMatShop, shopTrimMat, darkIronMat);
    shopRoof.position.set(shopCX, TOP_Y + 0.08, shopCZ);
    shop.add(shopRoof);

    // Indigo noren curtain swaying gently above West door (PT.noren('海辺文具', '#2d4b6e'))
    const norenRod = makeCyl(0.026, 0.026, 2.28, 10, shopTrimMat, 4.16, FLOOR_Y + 2.66, shopCZ, true);
    norenRod.rotation.x = Math.PI / 2;
    shop.add(norenRod);
    [-1.12, 1.12].forEach((bz) => {
      shop.add(makeBox(0.22, 0.04, 0.05, shopTrimMat, 4.26, FLOOR_Y + 2.66, shopCZ + bz, false, false));
    });
    const norenTex = PT.noren('海辺文具', '#2d4b6e');
    for (let i = 0; i < 3; i++) {
      const subTex = norenTex.clone();
      subTex.needsUpdate = true;
      subTex.repeat.set(1 / 3, 1);
      subTex.offset.set(i / 3, 0);
      const panelPivot = new THREE.Group();
      panelPivot.position.set(4.16, FLOOR_Y + 2.66, shopCZ + (i - 1) * 0.66);
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.58, 1, 4),
        new THREE.MeshStandardMaterial({ map: subTex, roughness: 0.9, side: THREE.DoubleSide })
      );
      cloth.rotation.y = -Math.PI / 2;
      cloth.position.y = -0.3;
      cloth.castShadow = true;
      panelPivot.add(cloth);
      shop.add(panelPivot);
      swayingNoren.push({ pivot: panelPivot, phase: i * 0.85 });
    }

    // Framed Bunbougu Umibe signboard above door facing Central Street (-X)
    const sSign = new THREE.Group();
    sSign.position.set(4.18, FLOOR_Y + 3.12, shopCZ);
    sSign.add(makeBox(0.12, 0.66, 2.86, shopTrimMat, 0, 0, 0, true, false));
    const sSignFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 0.54),
      new THREE.MeshStandardMaterial({ map: PT.signBoard('文具 海辺', 'STATIONERY & POSTCARDS'), roughness: 0.45 })
    );
    sSignFace.rotation.y = -Math.PI / 2;
    sSignFace.position.x = -0.068;
    sSign.add(sSignFace);
    shop.add(sSign);

    // Openable sliding glass/wood shop door
    const shopDoorTrack = makeBox(0.09, 0.07, DOOR_GAP * 2.15, darkIronMat, 4.54, FLOOR_Y + DOOR_H + 0.035, shopCZ - 0.96, false, false);
    shop.add(shopDoorTrack);
    const shopDoorPanel = buildSlidingDoorPanel(DOOR_GAP + 0.08, DOOR_H - 0.02, shopTrimMat, glassMat, brassMat);
    shopDoorPanel.rotation.y = Math.PI / 2;
    shopDoorPanel.position.set(4.52, FLOOR_Y, shopCZ);
    shop.add(shopDoorPanel);

    const shopDoorClosedZ = shopCZ;
    const shopDoorOpenZ = shopCZ - 1.94;
    const shopDoorBlocker = WC.addBoxCenter(4.4, shopCZ, 0.34, DOOR_GAP, { id: 'shop_door', active: true, tag: 'door' });

    function toggleShopDoor() {
      animState.shopDoorOpen = !animState.shopDoorOpen;
      shopDoorBlocker.active = !animState.shopDoorOpen;
      if (Audio && Audio.playDoorChime) Audio.playDoorChime();
    }

    WC.addInteractable({
      id: 'shop_door_toggle',
      x: 4.4,
      y: FLOOR_Y,
      z: shopCZ,
      radius: 1.95,
      get label() { return animState.shopDoorOpen ? 'Close Shop Door' : 'Open Shop Door'; },
      action: toggleShopDoor
    });

    // Warm PointLight + hanging paper lantern globe with soft halo
    const shopLight = new THREE.PointLight(0xffd699, 1.55, 12.5, 1.5);
    shopLight.position.set(7.6, 2.75, shopCZ);
    shop.add(shopLight);

    const lantern = new THREE.Group();
    lantern.position.set(7.4, TOP_Y - 0.08, shopCZ);
    lantern.add(makeCyl(0.01, 0.01, 0.85, 8, new THREE.MeshStandardMaterial({ color: 0x2a211b }), 0, -0.425, 0, false));
    const lanternHead = new THREE.Group();
    lanternHead.position.y = -1.16;
    // Washi paper globe
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffc873,
      emissiveIntensity: 0.72,
      roughness: 0.9
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), globeMat);
    globe.scale.set(1.06, 0.9, 1.06);
    lanternHead.add(globe);
    // Bamboo horizontal ribs
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x6b4b2e, roughness: 0.8 });
    [-0.17, -0.06, 0.06, 0.17].forEach((ry) => {
      const rr = Math.sqrt(Math.max(0.02, 0.34 * 0.34 - ry * ry * 1.18));
      const rib = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006, 6, 24), ribMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      lanternHead.add(rib);
    });
    // Lacquered top & bottom collars + silk tassel
    lanternHead.add(makeCyl(0.11, 0.125, 0.05, 16, shopTrimMat, 0, 0.285, 0, false));
    lanternHead.add(makeCyl(0.11, 0.095, 0.045, 16, shopTrimMat, 0, -0.285, 0, false));
    lanternHead.add(makeCyl(0.015, 0.024, 0.18, 8, new THREE.MeshStandardMaterial({ color: 0xa63c35, roughness: 0.8 }), 0, -0.4, 0, false));
    const lanternHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: softLanternGlow,
      color: 0xffd28a,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    lanternHalo.scale.set(1.9, 1.9, 1);
    lanternHead.add(lanternHalo);
    lantern.add(lanternHead);
    shop.add(lantern);
    pendantAnim.push({ head: lanternHead, halo: lanternHalo, baseOp: 0.6, phase: 0.6 });

    // Wooden center display table with 4 illustrated postcards
    const dTable = new THREE.Group();
    dTable.position.set(7.4, FLOOR_Y, shopCZ);
    // Tabletop rounded slab
    const dTop = makeRoundedSlab(1.12, 2.08, 0.065, 0.12, 0.018, oakMat);
    dTop.position.y = 0.78;
    dTable.add(dTop);
    // Apron rails & tapered splayed oak legs
    dTable.add(makeBox(0.88, 0.09, 1.82, shopTrimMat, 0, 0.74, 0, true, false));
    [[-0.4, -0.84], [0.4, -0.84], [-0.4, 0.84], [0.4, 0.84]].forEach(([lx, lz]) => {
      dTable.add(makeCyl(0.036, 0.024, 0.76, 12, oakMat, lx, 0.38, lz, true));
    });
    // Slanted wooden easel rail displaying the 4 illustrated postcards facing West (-X)
    const easel = new THREE.Group();
    easel.position.set(0.06, 0.845, 0);
    easel.add(makeRoundedSlab(0.18, 1.78, 0.04, 0.025, 0.008, shopTrimMat));
    const cardIds = ['crossing', 'lighthouse', 'torii', 'coffee'];
    cardIds.forEach((cid, i) => {
      const cz = -0.63 + i * 0.42;
      const cardPivot = new THREE.Group();
      cardPivot.position.set(0.0, 0.185, cz);
      cardPivot.rotation.z = -0.34; // gently tilted back so front (-X) faces slightly up toward viewer!
      // Crisp white matte card backing
      cardPivot.add(makeBox(0.014, 0.25, 0.35, new THREE.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 0.78 }), 0, 0, 0, true, false));
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 0.22),
        new THREE.MeshStandardMaterial({ map: PT.postcardTexture(cid), roughness: 0.55 })
      );
      art.rotation.y = -Math.PI / 2;
      art.position.x = -0.009;
      cardPivot.add(art);
      // Small wooden lip holding the bottom edge
      cardPivot.add(makeBox(0.038, 0.02, 0.34, shopTrimMat, -0.018, -0.13, 0, false, false));
      easel.add(cardPivot);
    });
    dTable.add(easel);

    // Extra neatly stacked postcards + brass ink pad on West lip of table
    [-0.55, 0.55].forEach((sz, i) => {
      const stack = makeBox(0.18, 0.032, 0.25, new THREE.MeshStandardMaterial({ color: i ? 0xeed9c4 : 0xf4efe3, roughness: 0.8 }), -0.34, 0.86, sz, true, false);
      stack.rotation.y = i ? -0.18 : 0.14;
      dTable.add(stack);
    });
    // Small ceramic stamp dish + wood stamp handle
    const dish = makeCyl(0.075, 0.055, 0.03, 16, new THREE.MeshStandardMaterial({ color: 0x5c7f99, roughness: 0.3 }), -0.33, 0.86, 0, false);
    dTable.add(dish);
    dTable.add(makeCyl(0.018, 0.022, 0.08, 10, oakMat, -0.33, 0.91, 0, false));
    shop.add(dTable);

    WC.addBox(6.82, -5.36, 7.98, -3.24, { id: 'shop_display_table', tag: 'table' });

    // Side shelves with colorful curved notebooks (North & South walls)
    const nbColors = [0x34527a, 0xd88c9a, 0x5d8267, 0xd8a84a, 0xc7644b, 0xefe6d2, 0x4b7d8e, 0x8d769b];
    function buildNotebookShelf(len, zPos, rotY) {
      const sg = new THREE.Group();
      sg.position.set(7.4, FLOOR_Y, zPos);
      sg.rotation.y = rotY;
      // Back upright panels + rounded frame sides
      sg.add(makeBox(len, 2.08, 0.04, shopWainscotMat, 0, 1.04, -0.22, false, true));
      [-len / 2, len / 2].forEach((sx) => {
        sg.add(makeRoundedSlab(0.06, 0.44, 2.12, 0.03, 0.008, shopTrimMat).translateX(sx));
      });
      // 4 shelves
      [0.44, 0.94, 1.44, 1.94].forEach((sy, tier) => {
        const plank = makeRoundedSlab(len, 0.44, 0.045, 0.02, 0.008, oakMat);
        plank.position.y = sy;
        sg.add(plank);
        // Colorful rows of curved notebooks standing upright on shelves 0..2
        if (tier < 3) {
          const count = Math.floor(len * 3.1);
          for (let i = 0; i < count; i++) {
            const nx = -len / 2 + 0.28 + (i / (count - 1)) * (len - 0.56);
            const col = nbColors[(i + tier * 3) % nbColors.length];
            const nb = buildCurvedNotebook(col, 0.27 + ((i * 7) % 3) * 0.028, 0.21, 0.038);
            nb.position.set(nx, sy + 0.045, 0.02);
            // Slightly angled display variation for charming handmade look
            nb.rotation.y = Math.PI / 2 + (i % 4 === 0 ? -0.32 : 0.0);
            if (i % 5 === 3) nb.rotation.z = 0.09;
            sg.add(nb);
          }
        } else {
          // Top shelf: neatly stacked kraft gift boxes & rolled washi papers
          for (let i = 0; i < 3; i++) {
            const bx = -len / 2 + 0.65 + i * (len - 1.3) / 2;
            const roll = makeCyl(0.05, 0.05, 0.44, 12, new THREE.MeshStandardMaterial({ color: nbColors[(i + 2) % nbColors.length], roughness: 0.72 }), bx, sy + 0.095, 0.04, false);
            roll.rotation.z = Math.PI / 2;
            sg.add(roll);
          }
        }
      });
      return sg;
    }
    shop.add(buildNotebookShelf(3.9, -7.62, 0));
    WC.addBox(5.42, -7.9, 9.38, -7.28, { id: 'shop_north_shelf', tag: 'shelf' });

    shop.add(buildNotebookShelf(3.1, -0.98, Math.PI));
    WC.addBox(5.82, -1.32, 8.98, -0.7, { id: 'shop_south_shelf', tag: 'shelf' });

    // Back counter + Hana-san (East side at X = 9.8, Hana-san at X = 10.8)
    const sCounter = new THREE.Group();
    sCounter.position.set(9.81, FLOOR_Y, shopCZ);
    sCounter.add(makeRoundedSlab(0.64, 3.86, 0.94, 0.12, 0.018, shopWainscotMat));
    const sTop = makeRoundedSlab(0.78, 4.02, 0.075, 0.14, 0.02, oakMat);
    sTop.position.y = 0.94;
    sCounter.add(sTop);
    // Cute ceramic pen cup + colorful pencils on counter
    sCounter.add(makeCyl(0.055, 0.048, 0.13, 14, new THREE.MeshStandardMaterial({ color: 0xf4eee2, roughness: 0.3 }), -0.1, 1.08, -0.95, false));
    [0x2d4b6e, 0xd88c9a, 0xd8a84a].forEach((pc, i) => {
      const pencil = makeCyl(0.008, 0.008, 0.21, 6, new THREE.MeshStandardMaterial({ color: pc, roughness: 0.5 }), -0.1 + (i - 1) * 0.02, 1.15, -0.95 + (i % 2) * 0.02, false);
      pencil.rotation.z = (i - 1) * 0.18;
      sCounter.add(pencil);
    });
    // Tied kraft stationery parcel
    const parcel = makeRoundedSlab(0.32, 0.24, 0.12, 0.025, 0.008, new THREE.MeshStandardMaterial({ color: 0xc9a87c, roughness: 0.85 }));
    parcel.position.set(-0.04, 1.015, 0.72);
    parcel.rotation.y = 0.16;
    sCounter.add(parcel);
    // Vintage rounded brass register box
    const reg = makeRoundedSlab(0.34, 0.38, 0.24, 0.04, 0.015, brassMat);
    reg.position.set(0.04, 1.015, -0.18);
    sCounter.add(reg);
    shop.add(sCounter);
    WC.addBox(9.45, -6.32, 10.17, -2.28, { id: 'shop_counter', tag: 'counter' });

    // Back wall supply shelf behind Hana-san
    const sBackShelf = new THREE.Group();
    sBackShelf.position.set(11.6, FLOOR_Y, shopCZ);
    sBackShelf.add(makeRoundedSlab(0.46, 4.4, 0.9, 0.05, 0.012, shopTrimMat));
    [1.45, 1.98].forEach((sy) => {
      const pl = makeRoundedSlab(0.34, 4.2, 0.04, 0.02, 0.006, oakMat);
      pl.position.set(0.06, sy, 0);
      sBackShelf.add(pl);
      for (let i = 0; i < 6; i++) {
        const box = makeRoundedSlab(0.24, 0.34, 0.16, 0.02, 0.005, new THREE.MeshStandardMaterial({ color: nbColors[(i + (sy > 1.7 ? 2 : 0)) % nbColors.length], roughness: 0.76 }));
        box.position.set(0.04, sy + 0.04, -1.6 + i * 0.64);
        sBackShelf.add(box);
      }
    });
    shop.add(sBackShelf);

    // Potted coastal plants
    const shopPlant1 = buildPottedPlant(0xd5cbb8, 0x5c8456, 1.0);
    shopPlant1.position.set(5.1, FLOOR_Y, -7.12);
    shop.add(shopPlant1);
    WC.addCircle(5.1, -7.12, 0.25, { tag: 'plant' });

    const shopPlant2 = buildPottedPlant(0xb96a48, 0x4f7848, 0.86);
    shopPlant2.position.set(11.2, FLOOR_Y, -1.25);
    shop.add(shopPlant2);

    // Smooth sculpted owner NPC: Hana-san at (10.8, -4.3)
    const hana = buildOwnerNPC({
      shirtColor: 0xfbf4e8,
      apronColor: 0x48697c,
      pantsColor: 0x59524c,
      hairColor: 0x2a2322,
      skinColor: 0xf3cbb0,
      glasses: false,
      hairStyle: 'bob',
      hairClipColor: 0xd97366,
      accentColor: 0xd8a84a
    });
    hana.group.position.set(10.8, FLOOR_Y, shopCZ);
    hana.group.rotation.y = -Math.PI / 2; // facing West toward door & postcard table
    shop.add(hana.group);
    npcs.push({ npc: hana, phase: 2.3, baseHeadY: 0, waveArm: 0 });

    // Shop postcard table interactable
    WC.addInteractable({
      id: 'shop_postcard_inspect',
      x: 7.4,
      y: FLOOR_Y,
      z: shopCZ,
      radius: 2.6,
      label: 'Inspect Postcards & Notebooks',
      action: () => {
        if (window.ShiokazeMinigames && window.ShiokazeMinigames.openShopModal) {
          window.ShiokazeMinigames.openShopModal();
        }
      }
    });

    addDustMotes(shopCX - 0.3, shopCZ, 4.8, 4.8, 0xffeaaf);

    // =========================================================================
    // BUILDING 3: MINATO CHAYA (みなと茶屋 — Harbour Matcha & Bakery House)
    // Exact footprint: X = -26.4 .. -21.6 (W=4.8), Z = 20.1 .. 23.9 (D=3.8)
    // Clear of West Pier (-19.8..-16.2), tree (-28.6,20.6), railway (14.5)
    // =========================================================================
    const chayaW = 4.8, chayaD = 3.8, chayaCX = -24.0, chayaCZ = 22.0;
    const chaya = new THREE.Group();
    chaya.name = 'MinatoChaya';
    scene.add(chaya);

    const chayaWallExt = new THREE.MeshStandardMaterial({ color: 0xdfd3be, roughness: 0.88 });
    const chayaWallInt = new THREE.MeshStandardMaterial({ color: 0xf6eedf, roughness: 0.86 });
    const chayaTrimMat = new THREE.MeshStandardMaterial({ color: 0x4d6b58, roughness: 0.68 });
    const chayaFloorMat = new THREE.MeshStandardMaterial({ color: 0x8d6947, roughness: 0.72 });
    const chayaRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b584d, roughness: 0.66 });
    const matchaMat = new THREE.MeshStandardMaterial({ color: 0x678f46, roughness: 0.62 });
    const pastryMat = new THREE.MeshStandardMaterial({ color: 0xd9a14a, roughness: 0.78 });

    // Wooden floor & ceiling
    chaya.add(makeBox(chayaW, 0.14, chayaD, chayaFloorMat, chayaCX, FLOOR_Y - 0.07, chayaCZ, false, true));
    chaya.add(makeBox(chayaW + 0.1, 0.12, chayaD + 0.1, chayaTrimMat, chayaCX, TOP_Y, chayaCZ, false, true));

    // North wall (faces railway)
    const chN = makeWindowWall(chayaW, WALL_H, 1.8, 1.05, 2.35, chayaWallExt, chayaWallInt, chayaTrimMat, glassMat, chayaTrimMat, 1);
    chN.position.set(chayaCX, FLOOR_Y, chayaCZ - chayaD / 2);
    chaya.add(chN);

    // South wall (wide window overlooking ocean, seawall & gently rocking boats)
    const chS = makeWindowWall(chayaW, WALL_H, 2.8, 0.9, 2.45, chayaWallExt, chayaWallInt, chayaTrimMat, glassMat, chayaTrimMat, 2);
    chS.rotation.y = Math.PI;
    chS.position.set(chayaCX, FLOOR_Y, chayaCZ + chayaD / 2);
    chaya.add(chS);

    // West solid wall
    const chW = makeDualWall(chayaD, WALL_H, chayaWallExt, chayaWallInt, chayaTrimMat, true, chayaTrimMat);
    chW.rotation.y = Math.PI / 2;
    chW.position.set(chayaCX - chayaW / 2, FLOOR_Y, chayaCZ);
    chaya.add(chW);

    // East front facade (X = -21.6) with 1.56m sliding door opening centered at Z = 22.0
    const chDoorGap = 1.56;
    const chSideLen = (chayaD - chDoorGap) / 2;
    const chEN = makeDualWall(chSideLen, WALL_H, chayaWallExt, chayaWallInt, chayaTrimMat, true, chayaTrimMat);
    chEN.rotation.y = -Math.PI / 2;
    chEN.position.set(chayaCX + chayaW / 2, FLOOR_Y, chayaCZ - chayaD / 2 + chSideLen / 2);
    chaya.add(chEN);

    const chES = makeDualWall(chSideLen, WALL_H, chayaWallExt, chayaWallInt, chayaTrimMat, true, chayaTrimMat);
    chES.rotation.y = -Math.PI / 2;
    chES.position.set(chayaCX + chayaW / 2, FLOOR_Y, chayaCZ + chayaD / 2 - chSideLen / 2);
    chaya.add(chES);

    const chTransom = makeDualWall(chDoorGap, WALL_H - DOOR_H, chayaWallExt, chayaWallInt, chayaTrimMat, false, null);
    chTransom.rotation.y = -Math.PI / 2;
    chTransom.position.set(chayaCX + chayaW / 2, FLOOR_Y + DOOR_H, chayaCZ);
    chaya.add(chTransom);

    // Timber jambs + threshold + roof
    chaya.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.1, chayaTrimMat, chayaCX + chayaW / 2, FLOOR_Y + DOOR_H / 2, chayaCZ - chDoorGap / 2, true, true));
    chaya.add(makeBox(WALL_T + 0.08, DOOR_H + 0.06, 0.1, chayaTrimMat, chayaCX + chayaW / 2, FLOOR_Y + DOOR_H / 2, chayaCZ + chDoorGap / 2, true, true));
    chaya.add(makeBox(0.3, 0.025, chDoorGap, brassMat, chayaCX + chayaW / 2, FLOOR_Y + 0.008, chayaCZ, false, true));

    const chRoof = buildCurvedRoof(chayaW + 1.15, chayaD + 1.0, 1.45, 0.12, chayaRoofMat, chayaTrimMat, darkIronMat);
    chRoof.position.set(chayaCX, TOP_Y + 0.06, chayaCZ);
    chaya.add(chRoof);

    // Matcha-green signboard facing West Pier (+X)
    const chSign = new THREE.Group();
    chSign.position.set(chayaCX + chayaW / 2 + 0.18, FLOOR_Y + 2.95, chayaCZ);
    chSign.add(makeBox(0.1, 0.56, 2.24, chayaTrimMat, 0, 0, 0, true, false));
    const chSignFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.44),
      new THREE.MeshStandardMaterial({ map: PT.signBoard('みなと茶屋', 'MINATO CHAYA'), roughness: 0.45 })
    );
    chSignFace.rotation.y = Math.PI / 2;
    chSignFace.position.x = 0.06;
    chSign.add(chSignFace);
    chaya.add(chSign);

    // Swaying matcha noren curtains
    const norenMatCh = new THREE.MeshStandardMaterial({ color: 0x3b6e52, roughness: 0.85, side: THREE.DoubleSide });
    for (let i = -1; i <= 1; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(chayaCX + chayaW / 2 + 0.22, FLOOR_Y + DOOR_H + 0.02, chayaCZ + i * 0.48);
      const panel = makeBox(0.022, 0.54, 0.42, norenMatCh, 0, -0.27, 0, false, false);
      pivot.add(panel);
      chaya.add(pivot);
      swayingNoren.push({ pivot, phase: 4.1 + i * 0.65 });
    }

    // Openable sliding door + dynamic collision blocker
    const chayaDoorPanel = buildSlidingDoorPanel(chDoorGap + 0.06, DOOR_H - 0.02, chayaTrimMat, glassMat, brassMat);
    chayaDoorPanel.rotation.y = -Math.PI / 2;
    chayaDoorPanel.position.set(chayaCX + chayaW / 2 - 0.12, FLOOR_Y, chayaCZ);
    chaya.add(chayaDoorPanel);

    const chayaDoorClosedZ = chayaCZ;
    const chayaDoorOpenZ = chayaCZ - 1.56;
    const chayaDoorBlocker = WC.addBoxCenter(chayaCX + chayaW / 2, chayaCZ, 0.34, chDoorGap, { id: 'chaya_door', active: true, tag: 'door' });

    // Exterior static wall colliders (leaving East door gap)
    WC.addBox(chayaCX - chayaW / 2 - 0.12, chayaCZ - chayaD / 2 - 0.12, chayaCX + chayaW / 2 + 0.12, chayaCZ - chayaD / 2 + 0.12, { id: 'chaya_wall_n', tag: 'wall' });
    WC.addBox(chayaCX - chayaW / 2 - 0.12, chayaCZ + chayaD / 2 - 0.12, chayaCX + chayaW / 2 + 0.12, chayaCZ + chayaD / 2 + 0.12, { id: 'chaya_wall_s', tag: 'wall' });
    WC.addBox(chayaCX - chayaW / 2 - 0.12, chayaCZ - chayaD / 2 - 0.12, chayaCX - chayaW / 2 + 0.12, chayaCZ + chayaD / 2 + 0.12, { id: 'chaya_wall_w', tag: 'wall' });
    WC.addBox(chayaCX + chayaW / 2 - 0.12, chayaCZ - chayaD / 2 - 0.12, chayaCX + chayaW / 2 + 0.12, chayaCZ - chDoorGap / 2, { id: 'chaya_wall_en', tag: 'wall' });
    WC.addBox(chayaCX + chayaW / 2 - 0.12, chayaCZ + chDoorGap / 2, chayaCX + chayaW / 2 + 0.12, chayaCZ + chayaD / 2 + 0.12, { id: 'chaya_wall_es', tag: 'wall' });

    function toggleChayaDoor() {
      animState.chayaDoorOpen = !animState.chayaDoorOpen;
      chayaDoorBlocker.active = !animState.chayaDoorOpen;
      if (Audio && Audio.playDoorChime) Audio.playDoorChime();
    }

    WC.addInteractable({
      id: 'chaya_door_toggle',
      x: chayaCX + chayaW / 2,
      y: FLOOR_Y,
      z: chayaCZ,
      radius: 1.95,
      get label() { return animState.chayaDoorOpen ? 'Close Tea House Door' : 'Open Tea House Door'; },
      action: toggleChayaDoor
    });

    // Warm interior lighting + counter + matcha bowl + bakery tray + Mina-san
    const chayaLight = new THREE.PointLight(0xffdfa0, 1.35, 10.0, 1.5);
    chayaLight.position.set(chayaCX, 2.7, chayaCZ);
    chaya.add(chayaLight);

    const chCounter = makeBox(0.76, 0.94, 2.6, new THREE.MeshStandardMaterial({ color: 0x7b5638, roughness: 0.6 }), chayaCX - 1.05, FLOOR_Y + 0.47, chayaCZ, true, true);
    chaya.add(chCounter);
    chaya.add(makeBox(0.86, 0.06, 2.7, new THREE.MeshStandardMaterial({ color: 0xdac7a4, roughness: 0.48 }), chayaCX - 1.05, FLOOR_Y + 0.97, chayaCZ, true, true));
    WC.addBoxCenter(chayaCX - 1.05, chayaCZ, 0.88, 2.65, { id: 'chaya_counter', tag: 'prop' });

    // Matcha chawan bowls & golden melonpan / taiyaki bakery tray
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.09, 14), new THREE.MeshStandardMaterial({ color: 0x3a4a3f, roughness: 0.42 }));
    bowl.position.set(chayaCX - 0.95, FLOOR_Y + 1.04, chayaCZ - 0.45);
    chaya.add(bowl);
    const teaDisc = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), matchaMat);
    teaDisc.rotation.x = -Math.PI / 2;
    teaDisc.position.set(chayaCX - 0.95, FLOOR_Y + 1.086, chayaCZ - 0.45);
    chaya.add(teaDisc);

    const tray = makeBox(0.42, 0.03, 0.62, new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.72 }), chayaCX - 0.98, FLOOR_Y + 1.01, chayaCZ + 0.48, false, true);
    chaya.add(tray);
    for (let i = 0; i < 3; i++) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), pastryMat);
      bun.scale.set(1.0, 0.62, 1.0);
      bun.position.set(chayaCX - 0.98, FLOOR_Y + 1.055, chayaCZ + 0.28 + i * 0.2);
      chaya.add(bun);
    }

    const mina = buildOwnerNPC({
      shirtColor: 0xf4f0e6,
      apronColor: 0x456e54,
      pantsColor: 0x3b444b,
      hairColor: 0x2c221d,
      hairStyle: 'bob',
      hairClipColor: 0x8cc084,
      accentColor: 0x456e54
    });
    mina.group.position.set(chayaCX - 1.75, FLOOR_Y, chayaCZ);
    mina.group.rotation.y = Math.PI / 2;
    chaya.add(mina.group);
    npcs.push({ npc: mina, phase: 4.1, baseHeadY: 0, waveArm: 1 });

    WC.addInteractable({
      id: 'chaya_counter_order',
      x: chayaCX + 0.35,
      y: FLOOR_Y,
      z: chayaCZ,
      radius: 2.35,
      label: 'Order Matcha & Bakery',
      action: () => {
        if (window.ShiokazeMinigames && window.ShiokazeMinigames.openHarbourMenu) {
          window.ShiokazeMinigames.openHarbourMenu();
        }
      }
    });

    addDustMotes(chayaCX + 0.3, chayaCZ, 3.2, 2.8, 0xe8f5d6);

    // =========================================================================
    // PER-FRAME ANIMATION UPDATE
    // =========================================================================
    function update(dt, playerPos) {
      const clampedDt = Math.min(Math.max(dt || 0.016, 0), 0.05);
      animState.time += clampedDt;
      const t = animState.time;

      if (playerPos) {
        const px = playerPos.x, pz = playerPos.z;
        cafeLight.visible = Math.hypot(px - (-8.15), pz - cafeCZ) < 19;
        shopLight.visible = Math.hypot(px - 7.6, pz - shopCZ) < 19;
        chayaLight.visible = Math.hypot(px - chayaCX, pz - chayaCZ) < 17;
      }

      // Smooth lerp sliding doors
      const lerpRate = Math.min(1, clampedDt * 6.5);
      animState.cafeDoorProg += ((animState.cafeDoorOpen ? 1 : 0) - animState.cafeDoorProg) * lerpRate;
      cafeDoorPanel.position.z = cafeDoorClosedZ + (cafeDoorOpenZ - cafeDoorClosedZ) * animState.cafeDoorProg;

      animState.shopDoorProg += ((animState.shopDoorOpen ? 1 : 0) - animState.shopDoorProg) * lerpRate;
      shopDoorPanel.position.z = shopDoorClosedZ + (shopDoorOpenZ - shopDoorClosedZ) * animState.shopDoorProg;

      animState.chayaDoorProg += ((animState.chayaDoorOpen ? 1 : 0) - animState.chayaDoorProg) * lerpRate;
      chayaDoorPanel.position.z = chayaDoorClosedZ + (chayaDoorOpenZ - chayaDoorClosedZ) * animState.chayaDoorProg;

      // Gentle breeze sway on indigo noren curtain panels
      for (let i = 0; i < swayingNoren.length; i++) {
        const n = swayingNoren[i];
        n.pivot.rotation.z = Math.sin(t * 1.45 + n.phase) * 0.065 + Math.sin(t * 2.7 + n.phase) * 0.025 + 0.025;
      }

      // Warm pendant lamp & paper lantern breathing glow + subtle sway
      for (let i = 0; i < pendantAnim.length; i++) {
        const p = pendantAnim[i];
        p.head.rotation.z = Math.sin(t * 0.8 + p.phase) * 0.018;
        p.halo.material.opacity = p.baseOp + Math.sin(t * 2.1 + p.phase) * 0.055;
      }

      // Rising steam puffs above copper pour-over kettle
      for (let i = 0; i < steamPuffs.length; i++) {
        const sp = steamPuffs[i];
        const u = (t * 0.42 + sp.phase) % 1;
        sp.sprite.position.x = sp.baseX + Math.sin(u * Math.PI * 2 + sp.phase * 6) * 0.045;
        sp.sprite.position.y = sp.baseY + u * 0.62;
        sp.sprite.position.z = sp.baseZ + Math.cos(u * Math.PI * 2 + sp.phase * 4) * 0.03;
        const sc = 0.09 + u * 0.22;
        sp.sprite.scale.set(sc, sc, 1);
        sp.sprite.material.opacity = Math.sin(u * Math.PI) * 0.28;
      }

      // Subtle floating sunlit dust motes
      for (let i = 0; i < dustMotes.length; i++) {
        const dm = dustMotes[i];
        dm.sprite.position.x = dm.base.x + Math.sin(t * dm.speed + dm.phase) * 0.16;
        dm.sprite.position.y = dm.base.y + Math.sin(t * dm.speed * 0.7 + dm.phase * 2) * 0.12;
        dm.sprite.position.z = dm.base.z + Math.cos(t * dm.speed * 0.8 + dm.phase) * 0.14;
      }

      // Wall clock slow gentle ticking
      if (clockMinuteHand && clockHourHand) {
        clockMinuteHand.rotation.z = -t * 0.04;
        clockHourHand.rotation.z = -0.8 - t * 0.0033;
      }

      // Kenji-san & Hana-san warm idle animations (breathing, head glance, soft blink)
      for (let i = 0; i < npcs.length; i++) {
        const entry = npcs[i];
        const { npc, phase, waveArm } = entry;
        npc.upper.position.y = 0.72 + Math.sin(t * 1.65 + phase) * 0.011;
        npc.head.rotation.y = Math.sin(t * 0.65 + phase) * 0.2;
        npc.head.rotation.x = Math.sin(t * 0.9 + phase) * 0.045;
        npc.arms[waveArm].rotation.x = -0.26 + Math.sin(t * 1.3 + phase) * 0.07;

        const blinkCycle = (t + phase * 1.7) % 4.2;
        const eyeScaleY = blinkCycle > 4.02 ? 0.14 : 1.05;
        for (let e = 0; e < npc.eyelids.length; e++) {
          npc.eyelids[e].scale.y = eyeScaleY;
        }
      }
    }

    return {
      update,
      toggleCafeDoor,
      toggleShopDoor,
      toggleChayaDoor,
      getDoorStates: () => ({
        cafeOpen: animState.cafeDoorOpen,
        shopOpen: animState.shopDoorOpen,
        chayaOpen: animState.chayaDoorOpen
      })
    };
  }

  return { build };
})();
