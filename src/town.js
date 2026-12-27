/* Coastal Japanese town architecture & streetscape builder (non-blocky sculpted assets). */
window.TownBuilder = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;

  function groundY(x, z) {
    return WH && WH.getGroundHeight ? WH.getGroundHeight(x, z) : 0;
  }

  // Normalize ExtrudeGeometry UVs so Kawara roof tile textures stay crisp and evenly scaled.
  function scaleExtrudeUVs(geo, su, sv) {
    const uv = geo.attributes.uv;
    if (!uv) return;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
  }

  // Compute extruded curved Japanese Kawara gable roof shape centered at X = 0.
  function createCurvedRoofShape(halfSpan, rise, thickness) {
    const s = new THREE.Shape();
    const flare = 0.14;
    // Bottom soffit profile: left eave -> concave sweep -> ridge -> concave sweep -> right eave
    s.moveTo(-halfSpan, flare);
    s.quadraticCurveTo(-halfSpan * 0.42, rise * 0.24, 0, rise);
    s.quadraticCurveTo(halfSpan * 0.42, rise * 0.24, halfSpan, flare);
    // Right eave thickness edge
    s.lineTo(halfSpan + 0.04, flare + thickness * 0.92);
    // Top tiled profile (slight upward curl at eaves + gentle concave sweep to peak)
    s.quadraticCurveTo(halfSpan * 0.42, rise * 0.25 + thickness, 0, rise + thickness * 1.15);
    s.quadraticCurveTo(-halfSpan * 0.42, rise * 0.25 + thickness, -halfSpan - 0.04, flare + thickness * 0.92);
    s.closePath();
    return s;
  }

  // Triangular gable infill wall matching the curved roof soffit so zero gaps show or poke through tiles.
  function createGableInfillShape(halfWall, wallBaseY, rise) {
    const s = new THREE.Shape();
    s.moveTo(-halfWall, wallBaseY);
    s.lineTo(halfWall, wallBaseY);
    s.lineTo(halfWall, 0.06);
    s.quadraticCurveTo(halfWall * 0.42, rise * 0.16, 0, rise - 0.08);
    s.quadraticCurveTo(-halfWall * 0.42, rise * 0.16, -halfWall, 0.06);
    s.closePath();
    return s;
  }

  // Gently drooping Japanese porch awning profile (extends forward along local +X, rotated onto +Z).
  function createAwningShape(proj, drop, thick) {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(proj * 0.45, -drop * 0.32, proj, -drop);
    s.lineTo(proj + 0.02, -drop + thick * 0.85);
    s.quadraticCurveTo(proj * 0.45, -drop * 0.28 + thick, 0, thick * 1.15);
    s.closePath();
    return s;
  }

  // Soft radial contact shadow decal placed just above ground to ground every structure.
  function makeContactShadow(w, d, mat, y = 0.015) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.renderOrder = 1;
    return m;
  }

  // Build crisp illustrated Town Map CanvasTexture for the signboard at (-4.0, 7.6).
  function makeTownMapTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const g = c.getContext('2d');

    // Warm cream aged paper background
    g.fillStyle = '#f4ecda';
    g.fillRect(0, 0, 512, 384);
    g.strokeStyle = '#5c4632';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 496, 368);
    g.strokeStyle = '#b99f7d';
    g.lineWidth = 2;
    g.strokeRect(18, 18, 476, 348);

    // Header bar
    g.fillStyle = '#2d4b5e';
    g.fillRect(22, 22, 468, 52);
    g.fillStyle = '#f7f1e3';
    g.font = 'bold 26px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('潮風町案内図  SHIOKAZE MAP', 256, 48);

    // Ocean band at bottom
    g.fillStyle = '#70a5bf';
    g.fillRect(22, 294, 468, 68);
    g.fillStyle = '#c8e1eb';
    for (let i = 0; i < 6; i++) {
      g.fillRect(42 + i * 74, 314 + (i % 2) * 14, 38, 4);
    }

    // Hillside band at top
    g.fillStyle = '#a3be96';
    g.fillRect(22, 74, 468, 52);
    g.fillStyle = '#f0b8c9';
    [[64, 96, 16], [116, 104, 13], [392, 98, 15], [442, 106, 12]].forEach(([x, y, r]) => {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });

    // Central Street & Railway
    g.fillStyle = '#d0c9be';
    g.fillRect(228, 100, 56, 198);
    g.fillStyle = '#7f8689';
    g.fillRect(22, 242, 468, 16);
    g.strokeStyle = '#3c4043';
    g.lineWidth = 2;
    for (let x = 26; x < 484; x += 14) {
      g.beginPath();
      g.moveTo(x, 242);
      g.lineTo(x, 258);
      g.stroke();
    }

    // Landmarks
    const blocks = [
      [152, 150, 62, 42, '#8b5e3c', 'Cafe'],
      [298, 150, 62, 42, '#5e7688', 'Shop'],
      [78, 212, 96, 26, '#506458', 'Station'],
      [350, 304, 42, 24, '#e8e2d6', 'Light'],
    ];
    blocks.forEach(([x, y, w, h, col, label]) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
      g.strokeStyle = '#2d2620';
      g.lineWidth = 2;
      g.strokeRect(x, y, w, h);
      g.fillStyle = '#fff9ee';
      g.font = 'bold 12px sans-serif';
      g.fillText(label, x + w / 2, y + h / 2 + 1);
    });

    // Torii icon on hillside
    g.fillStyle = '#c84b36';
    g.fillRect(236, 86, 40, 6);
    g.fillRect(243, 92, 6, 18);
    g.fillRect(263, 92, 6, 18);

    // Piers
    g.fillStyle = '#8b6848';
    g.fillRect(112, 292, 24, 52);
    g.fillRect(368, 292, 24, 52);

    // Cove beach
    g.fillStyle = '#ebd5a7';
    g.fillRect(228, 292, 56, 26);

    // "You are here" marker near Central Street north of crossing
    g.fillStyle = '#d93829';
    g.beginPath();
    g.arc(236, 224, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = '#2b241e';
    g.font = 'bold 12px sans-serif';
    g.textAlign = 'left';
    g.fillText('YOU', 200, 228);

    // Compass rose
    g.save();
    g.translate(454, 128);
    g.strokeStyle = '#40342a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#c84b36';
    g.beginPath();
    g.moveTo(0, -16);
    g.lineTo(5, 0);
    g.lineTo(-5, 0);
    g.closePath();
    g.fill();
    g.fillStyle = '#40342a';
    g.font = 'bold 10px sans-serif';
    g.textAlign = 'center';
    g.fillText('N', 0, -21);
    g.restore();

    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // Retro red Japanese postbox emblem band texture.
  function makePostMarkTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#c83428';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#f5f1e6';
    g.fillRect(0, 6, 256, 6);
    g.fillRect(0, 52, 256, 6);
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('〒', 128, 34);
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'TownArchitecture';
    scene.add(root);

    // Animated registries (zero per-frame allocations inside update)
    const laundryPivots = [];
    const lampHalos = [];
    const porchHalos = [];

    // Shared Materials & Textures
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: PT.contactShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(3, 1),
      bumpMap: PT.stoneBump(3, 1),
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.02
    });
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: PT.stoneWall(4, 1),
      bumpMap: PT.stoneBump(4, 1),
      bumpScale: 0.045,
      roughness: 0.93,
      metalness: 0.02
    });
    const stoneCapMat = new THREE.MeshStandardMaterial({
      color: 0x9aa09a,
      roughness: 0.88,
      metalness: 0.03
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#423025', 1, 1),
      roughness: 0.82,
      metalness: 0.03
    });
    const warmWoodMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#7c5a3e', 2, 1),
      roughness: 0.8,
      metalness: 0.02
    });
    const fenceWoodMat = new THREE.MeshStandardMaterial({
      map: PT.cedarSiding('#6b5542', 2, 1),
      bumpMap: PT.cedarBump(2, 1),
      bumpScale: 0.025,
      roughness: 0.88
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x263947,
      roughness: 0.14,
      metalness: 0.65
    });
    const shojiMat = new THREE.MeshStandardMaterial({
      map: PT.shojiLattice(),
      emissive: 0xffd599,
      emissiveIntensity: 0.22,
      roughness: 0.72
    });
    const ridgeCapMat = new THREE.MeshStandardMaterial({
      color: 0x293239,
      roughness: 0.68,
      metalness: 0.18
    });
    const gutterMat = new THREE.MeshStandardMaterial({
      color: 0x4b5358,
      roughness: 0.55,
      metalness: 0.48
    });
    const acFrontMat = new THREE.MeshStandardMaterial({
      map: PT.acUnitTex(),
      roughness: 0.62,
      metalness: 0.15
    });
    const acBodyMat = new THREE.MeshStandardMaterial({
      color: 0xddd9cf,
      roughness: 0.65,
      metalness: 0.12
    });
    const conduitMat = new THREE.MeshStandardMaterial({
      color: 0xc2bdb2,
      roughness: 0.7,
      metalness: 0.08
    });
    const lanternGlassMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffca7a,
      emissiveIntensity: 0.88,
      roughness: 0.3
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xc7a35c,
      roughness: 0.32,
      metalness: 0.72
    });
    const concretePoleMat = new THREE.MeshStandardMaterial({
      color: 0x9fa3a2,
      roughness: 0.9,
      metalness: 0.05
    });
    const poleSteelMat = new THREE.MeshStandardMaterial({
      color: 0x454e54,
      roughness: 0.42,
      metalness: 0.68
    });
    const transformerMat = new THREE.MeshStandardMaterial({
      color: 0x7b868c,
      roughness: 0.34,
      metalness: 0.64
    });
    const insulatorMat = new THREE.MeshStandardMaterial({
      color: 0xebeff0,
      roughness: 0.22,
      metalness: 0.08
    });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1d2124 });

    // Palette material banks
    const cedarMats = [
      new THREE.MeshStandardMaterial({ map: PT.cedarSiding('#6e5847', 2, 1), bumpMap: PT.cedarBump(2, 1), bumpScale: 0.032, roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ map: PT.cedarSiding('#6c645a', 2, 1), bumpMap: PT.cedarBump(2, 1), bumpScale: 0.032, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: PT.cedarSiding('#4d4138', 2, 1), bumpMap: PT.cedarBump(2, 1), bumpScale: 0.032, roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ map: PT.cedarSiding('#7b5e46', 2, 1), bumpMap: PT.cedarBump(2, 1), bumpScale: 0.032, roughness: 0.84 })
    ];
    const plasterMats = [
      new THREE.MeshStandardMaterial({ map: PT.plasterWall('#ebe3d5'), roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: PT.plasterWall('#e1e6e2'), roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: PT.plasterWall('#e8ddcc'), roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ map: PT.plasterWall('#e5dac8'), roughness: 0.92 })
    ];
    const roofMats = [
      new THREE.MeshStandardMaterial({ map: PT.roofTiles('#3b4a56', 1, 1), bumpMap: PT.roofBump(1, 1), bumpScale: 0.05, roughness: 0.62, metalness: 0.14 }),
      new THREE.MeshStandardMaterial({ map: PT.roofTiles('#31404c', 1, 1), bumpMap: PT.roofBump(1, 1), bumpScale: 0.05, roughness: 0.58, metalness: 0.16 }),
      new THREE.MeshStandardMaterial({ map: PT.roofTiles('#3b4146', 1, 1), bumpMap: PT.roofBump(1, 1), bumpScale: 0.05, roughness: 0.64, metalness: 0.12 }),
      new THREE.MeshStandardMaterial({ map: PT.roofTiles('#465862', 1, 1), bumpMap: PT.roofBump(1, 1), bumpScale: 0.05, roughness: 0.6, metalness: 0.14 })
    ];
    const accentMats = [
      new THREE.MeshStandardMaterial({ color: 0x354b63, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x556e5c, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x8e4c3b, roughness: 0.78 }),
      new THREE.MeshStandardMaterial({ color: 0x485662, roughness: 0.78 })
    ];

    const glowSpriteMat = new THREE.SpriteMaterial({
      map: PT.glowTex('255,224,158'),
      color: 0xffd592,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.68
    });
    const porchGlowMat = new THREE.SpriteMaterial({
      map: PT.glowTex('255,212,140'),
      color: 0xffcb82,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.45
    });

    // Helper: Recessed dark-wood window with reflective glass / warm shoji panel & optional shutter
    function addWindow(parent, x, y, z, rotY, winW, winH, opts = {}) {
      const wg = new THREE.Group();
      wg.position.set(x, y, z);
      wg.rotation.y = rotY;

      const recessDepth = 0.12;
      // Inner recessed pane (shoji or reflective dark glass)
      const useShoji = !!opts.shoji;
      const paneMat = useShoji ? shojiMat : glassMat;
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.12, winH - 0.12), paneMat);
      pane.position.z = -0.02;
      wg.add(pane);

      // Subtle glass strip overlay over shoji corners or split sash
      if (opts.splitGlass) {
        const gHalf = new THREE.Mesh(new THREE.PlaneGeometry((winW - 0.14) * 0.5, winH - 0.14), glassMat);
        gHalf.position.set((winW - 0.14) * 0.25, 0, -0.01);
        wg.add(gHalf);
      }

      // Recessed dark-wood frame jambs, lintel & projecting sill
      const top = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.09, recessDepth + 0.05), darkWoodMat);
      top.position.set(0, winH * 0.5, 0.02);
      wg.add(top);

      const bot = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.2, 0.08, recessDepth + 0.1), darkWoodMat);
      bot.position.set(0, -winH * 0.5, 0.04);
      wg.add(bot);

      const left = new THREE.Mesh(new THREE.BoxGeometry(0.08, winH, recessDepth + 0.04), darkWoodMat);
      left.position.set(-winW * 0.5, 0, 0.015);
      wg.add(left);

      const right = new THREE.Mesh(new THREE.BoxGeometry(0.08, winH, recessDepth + 0.04), darkWoodMat);
      right.position.set(winW * 0.5, 0, 0.015);
      wg.add(right);

      // Center mullion bars
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, winH - 0.08, 0.04), darkWoodMat);
      vBar.position.z = 0.01;
      wg.add(vBar);
      if (winH > 0.95) {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.08, 0.04, 0.04), darkWoodMat);
        hBar.position.set(0, 0.08, 0.01);
        wg.add(hBar);
      }

      // Mini rain hood (hisashi) on upper exposed windows
      if (opts.hood) {
        const hoodGeo = new THREE.ExtrudeGeometry(createAwningShape(0.32, 0.12, 0.05), { depth: winW + 0.34, bevelEnabled: false });
        hoodGeo.rotateY(-Math.PI / 2);
        hoodGeo.translate((winW + 0.34) * 0.5, winH * 0.5 + 0.13, 0.0);
        const hood = new THREE.Mesh(hoodGeo, ridgeCapMat);
        hood.castShadow = true;
        wg.add(hood);
      }

      // Optional traditional louvered amado shutter box parked on one side
      if (opts.shutter && opts.accentMat) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, winH + 0.04, 0.08), opts.accentMat);
        sh.position.set(-winW * 0.5 - 0.22, 0, 0.04);
        wg.add(sh);
        for (let l = -2; l <= 2; l++) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.02), darkWoodMat);
          slat.position.set(-winW * 0.5 - 0.22, l * (winH * 0.16), 0.085);
          wg.add(slat);
        }
      }

      parent.add(wg);
    }

    // Helper: Sculpted AC outdoor condenser unit with curved conduit hose
    function addAcUnit(parent, x, y, z, rotY) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;

      const boxMats = [acBodyMat, acBodyMat, acBodyMat, acBodyMat, acFrontMat, acBodyMat];
      const unit = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.3), boxMats);
      unit.position.y = 0.27 + 0.1;
      unit.castShadow = true;
      g.add(unit);

      // Two concrete/steel feet blocks
      [-0.26, 0.26].forEach((fx) => {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.34), stoneCapMat);
        foot.position.set(fx, 0.05, 0);
        g.add(foot);
      });

      // Curved insulated refrigerant hose entering the wall
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.34, 0.26, -0.02),
        new THREE.Vector3(0.46, 0.35, -0.08),
        new THREE.Vector3(0.44, 0.92, -0.14),
        new THREE.Vector3(0.35, 1.38, -0.22)
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.032, 6, false), conduitMat);
      g.add(hose);

      parent.add(g);
    }

    // Helper: Potted rounded hydrangea (ajisai) with curved glazed stoneware pot & blossom clusters
    const potColors = [0x4c6270, 0x8b6e5c, 0x616c5e, 0x73635c];
    const potMats = potColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.08 }));
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.98 });
    const leafPuffMat = new THREE.MeshStandardMaterial({ color: 0x3b6941, roughness: 0.85 });
    const hydrangeaMats = [
      new THREE.MeshStandardMaterial({ color: 0x7b9be0, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xa68dd6, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xe39eb8, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0x83b9c9, roughness: 0.72 })
    ];
    const potProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.16, 0.0),
      new THREE.Vector2(0.22, 0.14),
      new THREE.Vector2(0.25, 0.34),
      new THREE.Vector2(0.28, 0.39),
      new THREE.Vector2(0.23, 0.41),
      new THREE.Vector2(0.21, 0.35)
    ];
    const potGeo = new THREE.LatheGeometry(potProfile, 12);
    const leafGeo = new THREE.DodecahedronGeometry(0.19, 1);
    const bloomGeo = new THREE.DodecahedronGeometry(0.11, 1);

    function addHydrangeaPot(parent, x, y, z, scale = 1, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(scale);

      const pot = new THREE.Mesh(potGeo, potMats[seed % potMats.length]);
      pot.castShadow = true;
      pot.receiveShadow = true;
      g.add(pot);

      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 10), soilMat);
      soil.position.y = 0.35;
      g.add(soil);

      const leafOffsets = [
        [0, 0.56, 0, 1.05],
        [-0.14, 0.5, 0.11, 0.85],
        [0.14, 0.52, -0.1, 0.88],
        [0.11, 0.5, 0.14, 0.82],
        [-0.12, 0.49, -0.13, 0.8]
      ];
      leafOffsets.forEach(([lx, ly, lz, ls]) => {
        const lf = new THREE.Mesh(leafGeo, leafPuffMat);
        lf.position.set(lx, ly, lz);
        lf.scale.set(ls, ls * 0.78, ls);
        g.add(lf);
      });

      const bMat = hydrangeaMats[seed % hydrangeaMats.length];
      const bMat2 = hydrangeaMats[(seed + 1) % hydrangeaMats.length];
      const bloomOffsets = [
        [-0.12, 0.69, 0.08, 1.05, bMat],
        [0.13, 0.68, -0.05, 0.96, bMat],
        [0.02, 0.74, 0.12, 0.9, bMat2],
        [-0.03, 0.73, -0.14, 0.86, bMat]
      ];
      bloomOffsets.forEach(([bx, by, bz, bs, m]) => {
        const bl = new THREE.Mesh(bloomGeo, m);
        bl.position.set(bx, by, bz);
        bl.scale.setScalar(bs);
        g.add(bl);
      });

      parent.add(g);
    }

    // Build a single non-blocky traditional coastal Japanese house.
    function buildHouse(cfg, idx) {
      const { x, z, rotY = 0, w, d, twoStory = true, balcony = false } = cfg;
      const g = new THREE.Group();
      g.name = `House_${idx}`;
      const gy = groundY(x, z);
      g.position.set(x, gy, z);
      g.rotation.y = rotY;

      const cedarMat = cedarMats[cfg.cedar % cedarMats.length];
      const plasterMat = plasterMats[cfg.plaster % plasterMats.length];
      const roofMat = roofMats[cfg.roof % roofMats.length];
      const accentMat = accentMats[cfg.accent % accentMats.length];

      const fndH = 0.48;
      const lowH = 2.08;
      const upH = twoStory ? 2.25 : 1.18;
      const wallTopY = fndH + lowH + upH;
      const eaveOverX = 0.62;
      const eaveOverZ = 0.72;
      const roofHalfSpan = d * 0.5 + eaveOverZ;
      const roofRise = twoStory ? 1.52 : 1.38;
      const roofThick = 0.18;

      // Ground contact shadow decal
      g.add(makeContactShadow(w + 1.9, d + 2.2, contactShadowMat, 0.015));

      // 1. Stone foundation with subtle water-table drip cap ledge
      const fnd = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, fndH, d + 0.18), stoneMat);
      fnd.position.y = fndH * 0.5;
      fnd.castShadow = true;
      fnd.receiveShadow = true;
      g.add(fnd);

      const fndCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.08, d + 0.24), stoneCapMat);
      fndCap.position.y = fndH + 0.01;
      g.add(fndCap);

      // 2. Cedar lower wall cladding
      const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowH, d), cedarMat);
      lower.position.y = fndH + lowH * 0.5;
      lower.castShadow = true;
      lower.receiveShadow = true;
      g.add(lower);

      // 3. Weathered plaster upper wall
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, upH, d - 0.04), plasterMat);
      upper.position.y = fndH + lowH + upH * 0.5;
      upper.castShadow = true;
      upper.receiveShadow = true;
      g.add(upper);

      // Corner timber pilasters (bashira) + horizontal belt beams (nageshi) to kill any boxy edge
      const beltMid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 0.12, d + 0.14), darkWoodMat);
      beltMid.position.y = fndH + lowH;
      g.add(beltMid);

      const beltTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.11, d + 0.12), darkWoodMat);
      beltTop.position.y = wallTopY - 0.04;
      g.add(beltTop);

      const postH = lowH + upH;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        const cornerPost = new THREE.Mesh(new THREE.BoxGeometry(0.16, postH, 0.16), darkWoodMat);
        cornerPost.position.set(sx * (w * 0.5 - 0.02), fndH + postH * 0.5, sz * (d * 0.5 - 0.02));
        g.add(cornerPost);
      });

      // 4. Sculpted gable infill walls matching the concave roof sweep
      const gableShape = createGableInfillShape(d * 0.5 - 0.02, -0.15, roofRise);
      const gableExtrude = new THREE.ExtrudeGeometry(gableShape, { depth: w - 0.04, bevelEnabled: false });
      gableExtrude.rotateY(Math.PI / 2);
      gableExtrude.translate(-(w - 0.04) * 0.5, wallTopY - 0.02, 0);
      const gableMesh = new THREE.Mesh(gableExtrude, plasterMat);
      gableMesh.castShadow = true;
      gableMesh.receiveShadow = true;
      g.add(gableMesh);

      // Gable horizontal dark collar beam & vertical king-post decorative timber (shinkabe)
      [-1, 1].forEach((side) => {
        const gx = side * (w * 0.5 - 0.01);
        const king = new THREE.Mesh(new THREE.BoxGeometry(0.08, roofRise * 0.85, 0.12), darkWoodMat);
        king.position.set(gx, wallTopY + roofRise * 0.42, 0);
        g.add(king);
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, d * 0.72), darkWoodMat);
        tie.position.set(gx, wallTopY + 0.18, 0);
        g.add(tie);
        // Small circular gable vent louver
        const ventRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 16), darkWoodMat);
        ventRim.rotation.y = Math.PI / 2;
        ventRim.position.set(gx + side * 0.03, wallTopY + roofRise * 0.56, 0);
        g.add(ventRim);
        const ventBack = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), gutterMat);
        ventBack.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        ventBack.position.set(gx + side * 0.02, wallTopY + roofRise * 0.56, 0);
        g.add(ventBack);
      });

      // 5. SCULPTED CURVED KAWARA GABLE ROOF (ExtrudeGeometry + fascia + ridge + onigawara!)
      const roofLen = w + eaveOverX * 2;
      const roofShape = createCurvedRoofShape(roofHalfSpan, roofRise, roofThick);
      const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
        depth: roofLen,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.025,
        bevelSegments: 2,
        curveSegments: 10
      });
      scaleExtrudeUVs(roofGeo, 0.55, 0.55);
      roofGeo.rotateY(Math.PI / 2);
      roofGeo.translate(-roofLen * 0.5, wallTopY - 0.18, 0);
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      g.add(roofMesh);

      // Curved timber fascia trim (hafu) flanking both gable ends
      const fasciaShape = createCurvedRoofShape(roofHalfSpan + 0.02, roofRise + 0.01, roofThick + 0.07);
      const fasciaGeo = new THREE.ExtrudeGeometry(fasciaShape, { depth: 0.1, bevelEnabled: false, curveSegments: 10 });
      fasciaGeo.rotateY(Math.PI / 2);
      [-1, 1].forEach((side) => {
        const fg = fasciaGeo.clone();
        fg.translate(side * (roofLen * 0.5 - 0.05) - 0.05, wallTopY - 0.19, 0);
        const fMesh = new THREE.Mesh(fg, darkWoodMat);
        fMesh.castShadow = true;
        g.add(fMesh);
      });

      // Main sculpted ridge beam (mune) & raised curved onigawara end-caps
      const ridgeY = wallTopY - 0.18 + roofRise + roofThick * 1.15;
      const ridgeBase = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.14, 0.18, 0.34), ridgeCapMat);
      ridgeBase.position.set(0, ridgeY + 0.05, 0);
      ridgeBase.castShadow = true;
      g.add(ridgeBase);

      const ridgeRound = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, roofLen + 0.2, 8), ridgeCapMat);
      ridgeRound.rotation.z = Math.PI / 2;
      ridgeRound.position.set(0, ridgeY + 0.16, 0);
      g.add(ridgeRound);

      [-1, 1].forEach((side) => {
        const ex = side * (roofLen * 0.5 + 0.09);
        const oni = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.42), ridgeCapMat);
        oni.position.set(ex, ridgeY + 0.14, 0);
        g.add(oni);
        const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.16, 6), ridgeCapMat);
        horn.rotation.z = side * -0.35;
        horn.position.set(ex + side * 0.04, ridgeY + 0.34, 0);
        g.add(horn);
      });

      // Exposed timber eave rafters (taruki) peeking beneath front & back eaves
      const rafterGeo = new THREE.BoxGeometry(0.07, 0.07, 0.58);
      const rafterCount = 7;
      for (let i = 0; i < rafterCount; i++) {
        const rx = -w * 0.44 + (i / (rafterCount - 1)) * (w * 0.88);
        [-1, 1].forEach((sz) => {
          const rf = new THREE.Mesh(rafterGeo, darkWoodMat);
          rf.position.set(rx, wallTopY - 0.06, sz * (d * 0.5 + 0.28));
          rf.rotation.x = sz * 0.28;
          g.add(rf);
        });
      }

      // 6. Entrance porch with stone step, sliding wooden lattice door, curved awning & glowing lantern
      const porchX = (idx % 2 === 0) ? -w * 0.18 : w * 0.18;
      const porchW = 1.95;
      const porchD = 0.92;
      const frontZ = d * 0.5;

      // Stone step platform
      const step = new THREE.Mesh(new THREE.BoxGeometry(porchW + 0.25, fndH * 0.55, porchD), stoneCapMat);
      step.position.set(porchX, fndH * 0.275, frontZ + porchD * 0.5);
      step.receiveShadow = true;
      g.add(step);

      // Sliding koshi-do front door frame
      const doorW = 1.24;
      const doorH = 1.88;
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.18, doorH + 0.12, 0.14), darkWoodMat);
      doorFrame.position.set(porchX, fndH + doorH * 0.5, frontZ + 0.01);
      g.add(doorFrame);

      const doorPanel = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), shojiMat);
      doorPanel.position.set(porchX, fndH + doorH * 0.5, frontZ + 0.085);
      g.add(doorPanel);

      // Wooden vertical slats on lower door (koshi)
      for (let s = -4; s <= 4; s++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.032, doorH, 0.035), darkWoodMat);
        slat.position.set(porchX + s * (doorW / 10), fndH + doorH * 0.5, frontZ + 0.095);
        g.add(slat);
      }
      const doorKick = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.42, 0.04), warmWoodMat);
      doorKick.position.set(porchX, fndH + 0.21, frontZ + 0.095);
      g.add(doorKick);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 6), brassMat);
      handle.position.set(porchX + 0.22, fndH + 0.96, frontZ + 0.13);
      g.add(handle);

      // Curved drooping wooden/tile porch awning (hisashi)
      const awningY = fndH + lowH + 0.06;
      const awningGeo = new THREE.ExtrudeGeometry(createAwningShape(porchD + 0.22, 0.34, 0.1), {
        depth: porchW + 0.36,
        bevelEnabled: false,
        curveSegments: 8
      });
      awningGeo.rotateY(-Math.PI / 2);
      awningGeo.translate(porchX + (porchW + 0.36) * 0.5, awningY, frontZ + 0.02);
      const awning = new THREE.Mesh(awningGeo, roofMat);
      awning.castShadow = true;
      awning.receiveShadow = true;
      g.add(awning);

      // Slender porch cedar posts resting on stone tsuka-ishi pillar bases
      [-1, 1].forEach((side) => {
        const px = porchX + side * (porchW * 0.48);
        const pz = frontZ + porchD - 0.08;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.12, 8), stoneCapMat);
        base.position.set(px, fndH * 0.55 + 0.06, pz);
        g.add(base);
        const pHeight = awningY - 0.28 - (fndH * 0.55 + 0.12);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, pHeight, 8), darkWoodMat);
        post.position.set(px, fndH * 0.55 + 0.12 + pHeight * 0.5, pz);
        post.castShadow = true;
        g.add(post);
      });

      // Tiny noren cloth accent across porch top on select houses
      if (idx % 3 === 0) {
        const norenMat = new THREE.MeshStandardMaterial({
          map: PT.noren(idx % 2 === 0 ? '潮風' : '海辺', idx % 2 === 0 ? '#2f4c6e' : '#7b463b'),
          side: THREE.DoubleSide,
          roughness: 0.92
        });
        const noren = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.48), norenMat);
        noren.position.set(porchX, awningY - 0.52, frontZ + porchD - 0.04);
        g.add(noren);
      }

      // Warm porch wall lantern (andon) + subtle glow sprite
      const lx = porchX + (idx % 2 === 0 ? 0.86 : -0.86);
      const lFrame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.16), lanternGlassMat);
      lFrame.position.set(lx, fndH + 1.56, frontZ + 0.18);
      g.add(lFrame);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.09, 4), darkWoodMat);
      lCap.rotation.y = Math.PI / 4;
      lCap.position.set(lx, fndH + 1.71, frontZ + 0.18);
      g.add(lCap);
      const pHalo = new THREE.Sprite(porchGlowMat.clone());
      pHalo.position.set(lx, fndH + 1.56, frontZ + 0.24);
      pHalo.scale.set(0.95, 0.95, 1);
      g.add(pHalo);
      porchHalos.push({ sprite: pHalo, baseScale: 0.95, phase: idx * 1.1 });

      // 7. Ground floor front window opposite porch + rear & side windows
      const frontWinX = (idx % 2 === 0) ? w * 0.24 : -w * 0.24;
      addWindow(g, frontWinX, fndH + 1.18, frontZ + 0.02, 0, 1.48, 1.08, {
        shoji: true,
        splitGlass: idx % 2 === 1,
        hood: true,
        shutter: true,
        accentMat
      });

      // Back facade windows
      addWindow(g, -w * 0.22, fndH + 1.2, -d * 0.5 - 0.02, Math.PI, 1.3, 1.0, { shoji: false, hood: true });
      addWindow(g, w * 0.24, fndH + 1.2, -d * 0.5 - 0.02, Math.PI, 1.05, 0.95, { shoji: true });

      // Side gable windows
      addWindow(g, w * 0.5 + 0.01, fndH + 1.22, 0, Math.PI / 2, 1.1, 0.95, { shoji: idx % 2 === 0, hood: true });
      addWindow(g, -w * 0.5 - 0.01, fndH + 1.22, 0.2, -Math.PI / 2, 1.0, 0.92, { shoji: idx % 2 === 1 });

      // 8. Second floor windows + optional cantilevered wooden balcony railing
      if (twoStory) {
        const upWinY = fndH + lowH + upH * 0.5;
        if (balcony) {
          // Cantilevered wooden balcony deck & brackets
          const balW = w * 0.56;
          const balD = 0.78;
          const balX = (idx % 2 === 0) ? w * 0.14 : -w * 0.14;
          const deck = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.12, balD), warmWoodMat);
          deck.position.set(balX, fndH + lowH + 0.12, frontZ + balD * 0.5);
          deck.castShadow = true;
          deck.receiveShadow = true;
          g.add(deck);

          // Curved timber support brackets underneath deck
          [-0.42, 0, 0.42].forEach((frac) => {
            const bx = balX + balW * frac;
            const br = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.1), darkWoodMat);
            br.position.set(bx, fndH + lowH - 0.06, frontZ + 0.24);
            br.rotation.x = 0.78;
            g.add(br);
          });

          // Balcony posts, rails & thin balusters
          const railH = 0.88;
          const topRailF = new THREE.Mesh(new THREE.BoxGeometry(balW + 0.06, 0.07, 0.09), darkWoodMat);
          topRailF.position.set(balX, fndH + lowH + 0.18 + railH, frontZ + balD - 0.04);
          g.add(topRailF);
          const botRailF = new THREE.Mesh(new THREE.BoxGeometry(balW, 0.05, 0.07), darkWoodMat);
          botRailF.position.set(balX, fndH + lowH + 0.26, frontZ + balD - 0.04);
          g.add(botRailF);

          const balCount = Math.floor(balW / 0.24);
          for (let bi = 0; bi <= balCount; bi++) {
            const px = balX - balW * 0.5 + (bi / balCount) * balW;
            const isEnd = (bi === 0 || bi === balCount);
            const slat = new THREE.Mesh(new THREE.BoxGeometry(isEnd ? 0.075 : 0.036, railH, isEnd ? 0.075 : 0.036), darkWoodMat);
            slat.position.set(px, fndH + lowH + 0.18 + railH * 0.5, frontZ + balD - 0.04);
            g.add(slat);
          }

          // Side return rails
          [-1, 1].forEach((side) => {
            const sx = balX + side * (balW * 0.5);
            const topSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, balD), darkWoodMat);
            topSide.position.set(sx, fndH + lowH + 0.18 + railH, frontZ + balD * 0.5);
            g.add(topSide);
            for (let si = 1; si <= 2; si++) {
              const sSlat = new THREE.Mesh(new THREE.BoxGeometry(0.036, railH, 0.036), darkWoodMat);
              sSlat.position.set(sx, fndH + lowH + 0.18 + railH * 0.5, frontZ + (si / 3) * balD);
              g.add(sSlat);
            }
          });

          // Sliding glass/shoji balcony doors
          addWindow(g, balX, fndH + lowH + 1.02, frontZ + 0.01, 0, balW * 0.72, 1.56, {
            shoji: idx % 2 === 0,
            splitGlass: true
          });

          // Small planter box sitting on the balcony edge for coastal charm
          const plan = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.22), accentMat);
          plan.position.set(balX - balW * 0.24, fndH + lowH + 0.27, frontZ + balD - 0.18);
          g.add(plan);
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 6), hydrangeaMats[idx % hydrangeaMats.length]);
          fl.position.set(balX - balW * 0.24, fndH + lowH + 0.42, frontZ + balD - 0.18);
          g.add(fl);
        } else {
          addWindow(g, -w * 0.2, upWinY, frontZ + 0.01, 0, 1.25, 0.96, { hood: true, shoji: true });
          addWindow(g, w * 0.22, upWinY, frontZ + 0.01, 0, 1.15, 0.96, { hood: true, shoji: false });
        }

        // Back second-floor windows
        addWindow(g, 0, upWinY, -d * 0.5 - 0.01, Math.PI, 1.65, 1.02, { hood: true, shoji: idx % 2 === 1 });
      } else {
        // Cozy 1.5-story dormer/attic clerestory window
        addWindow(g, 0, fndH + lowH + upH * 0.5, frontZ + 0.01, 0, 1.4, 0.68, { shoji: true, hood: true });
      }

      // 9. Outdoor AC condenser unit + curved hose on side wall
      const acSide = (idx % 2 === 0) ? 1 : -1;
      addAcUnit(g, acSide * (w * 0.5 + 0.19), 0, -d * 0.22, acSide > 0 ? Math.PI / 2 : -Math.PI / 2);

      // 10. Horizontal eave rain gutter & vertical downspout pipe to stone splash pad
      const gutterY = wallTopY - 0.09;
      [-1, 1].forEach((sz) => {
        const trough = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, roofLen - 0.08, 6, 1, false, 0, Math.PI), gutterMat);
        trough.rotation.z = Math.PI / 2;
        trough.rotation.x = Math.PI;
        trough.position.set(0, gutterY, sz * (roofHalfSpan - 0.04));
        g.add(trough);
      });

      const pipeSide = -acSide;
      const pipeX = pipeSide * (w * 0.5 + 0.08);
      const pipeZ = frontZ + 0.08;
      // Elbow from front eave back into wall corner
      const elbowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pipeX, gutterY - 0.02, roofHalfSpan - 0.08),
        new THREE.Vector3(pipeX, gutterY - 0.14, roofHalfSpan - 0.16),
        new THREE.Vector3(pipeX, gutterY - 0.36, pipeZ + 0.04),
        new THREE.Vector3(pipeX, gutterY - 0.52, pipeZ)
      ]);
      const elbow = new THREE.Mesh(new THREE.TubeGeometry(elbowCurve, 8, 0.036, 6, false), gutterMat);
      g.add(elbow);

      const pipeH = gutterY - 0.52 - 0.08;
      const downspout = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, pipeH, 8), gutterMat);
      downspout.position.set(pipeX, 0.08 + pipeH * 0.5, pipeZ);
      g.add(downspout);

      // Wall clamp collars
      [1.2, 2.6].forEach((cy) => {
        if (cy < gutterY - 0.7) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 5, 8), darkWoodMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(pipeX, cy, pipeZ);
          g.add(ring);
        }
      });

      const splash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.34), stoneCapMat);
      splash.position.set(pipeX, 0.03, pipeZ + 0.08);
      g.add(splash);

      // 11. Potted rounded hydrangea flanking front corner
      addHydrangeaPot(g, porchX + (idx % 2 === 0 ? -1.16 : 1.16), 0, frontZ + 0.52, 0.95 + (idx % 3) * 0.08, idx);
      if (idx % 2 === 0) {
        addHydrangeaPot(g, frontWinX + (frontWinX > 0 ? 0.8 : -0.8), 0, frontZ + 0.38, 0.78, idx + 2);
      }

      root.add(g);

      // Register crisp collision AABB (all houses oriented 0 or PI)
      WC.addBoxCenter(x, z, w, d, { id: `house_${idx}`, tag: 'building' });
    }

    // Exact 11 traditional Japanese coastal houses (zero overlap with Cafe, Shop, Street, Station, Railway)
    const houseConfigs = [
      { x: -10.5, z: -14.2, rotY: 0, w: 5.8, d: 4.6, twoStory: true, balcony: true, cedar: 0, plaster: 0, roof: 0, accent: 0 },
      { x: 10.5, z: -14.2, rotY: 0, w: 5.8, d: 4.6, twoStory: true, balcony: true, cedar: 3, plaster: 2, roof: 1, accent: 2 },
      { x: -20.2, z: -5.0, rotY: 0, w: 5.6, d: 4.5, twoStory: true, balcony: true, cedar: 1, plaster: 1, roof: 2, accent: 1 },
      { x: -20.6, z: -14.2, rotY: 0, w: 5.6, d: 4.5, twoStory: false, balcony: false, cedar: 2, plaster: 3, roof: 3, accent: 0 },
      { x: 20.2, z: -5.0, rotY: 0, w: 5.6, d: 4.5, twoStory: true, balcony: true, cedar: 0, plaster: 2, roof: 1, accent: 3 },
      { x: 20.6, z: -14.2, rotY: 0, w: 5.6, d: 4.5, twoStory: false, balcony: false, cedar: 3, plaster: 0, roof: 0, accent: 1 },
      { x: -21.2, z: 5.8, rotY: Math.PI, w: 5.6, d: 4.4, twoStory: true, balcony: true, cedar: 2, plaster: 1, roof: 2, accent: 2 },
      { x: 12.2, z: 6.8, rotY: Math.PI, w: 5.4, d: 4.5, twoStory: true, balcony: true, cedar: 1, plaster: 0, roof: 3, accent: 0 },
      { x: 22.0, z: 6.8, rotY: Math.PI, w: 5.4, d: 4.5, twoStory: false, balcony: false, cedar: 0, plaster: 3, roof: 1, accent: 1 },
      { x: -29.2, z: -4.8, rotY: 0, w: 5.4, d: 4.4, twoStory: false, balcony: false, cedar: 3, plaster: 2, roof: 2, accent: 3 },
      { x: 29.8, z: -4.6, rotY: 0, w: 5.4, d: 4.4, twoStory: false, balcony: false, cedar: 1, plaster: 0, roof: 0, accent: 2 }
    ];
    houseConfigs.forEach((cfg, i) => buildHouse(cfg, i));

    // ---------- LOW STONE GARDEN WALLS & CURVED WOODEN FENCES ----------
    function addStoneWallSegment(cx, cz, len, rotY = 0) {
      const wg = new THREE.Group();
      wg.position.set(cx, groundY(cx, cz), cz);
      wg.rotation.y = rotY;
      const wallH = 1.02;
      const body = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, 0.42), stoneWallMat);
      body.position.y = wallH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      wg.add(body);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.1, 0.52), stoneCapMat);
      cap.position.y = wallH + 0.05;
      cap.castShadow = true;
      wg.add(cap);
      // End & mid piers
      const pierCount = Math.max(2, Math.floor(len / 5.2) + 1);
      for (let i = 0; i < pierCount; i++) {
        const px = -len * 0.5 + (i / (pierCount - 1)) * len;
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.54, wallH + 0.24, 0.54), stoneWallMat);
        pier.position.set(px, (wallH + 0.24) * 0.5, 0);
        pier.castShadow = true;
        wg.add(pier);
        const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.64), stoneCapMat);
        pCap.position.set(px, wallH + 0.29, 0);
        wg.add(pCap);
      }
      root.add(wg);
      const wCol = Math.abs(Math.cos(rotY)) > 0.5 ? len : 0.46;
      const dCol = Math.abs(Math.cos(rotY)) > 0.5 ? 0.46 : len;
      WC.addBoxCenter(cx, cz, wCol, dCol, { tag: 'stone_wall' });
    }

    // North hillside cottage stone walls flanking Shrine Staircase entrance (Z = -17.8)
    addStoneWallSegment(-15.0, -17.8, 21.6, 0);
    addStoneWallSegment(15.0, -17.8, 21.6, 0);

    // Curved-top wooden cedar fences framing cottage side yards
    function addCurvedWoodFence(cx, cz, len, rotY = 0) {
      const fg = new THREE.Group();
      fg.position.set(cx, groundY(cx, cz), cz);
      fg.rotation.y = rotY;
      const fH = 1.05;
      const slats = Math.max(6, Math.floor(len / 0.28));
      for (let i = 0; i <= slats; i++) {
        const u = i / slats;
        const sx = -len * 0.5 + u * len;
        const wave = Math.sin(u * Math.PI) * 0.18;
        const h = fH + wave;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.045), fenceWoodMat);
        slat.position.set(sx, h * 0.5, 0);
        slat.castShadow = true;
        fg.add(slat);
      }
      // Horizontal curved top rail & straight lower rail
      const curvePts = [];
      for (let i = 0; i <= 10; i++) {
        const u = i / 10;
        curvePts.push(new THREE.Vector3(-len * 0.5 + u * len, fH + Math.sin(u * Math.PI) * 0.18 + 0.02, 0));
      }
      const topCurve = new THREE.CatmullRomCurve3(curvePts);
      const topRail = new THREE.Mesh(new THREE.TubeGeometry(topCurve, 12, 0.042, 6, false), darkWoodMat);
      fg.add(topRail);
      const botRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.08), darkWoodMat);
      botRail.position.y = 0.26;
      fg.add(botRail);
      [-1, 1].forEach((side) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, fH + 0.12, 0.12), darkWoodMat);
        post.position.set(side * (len * 0.5), (fH + 0.12) * 0.5, 0);
        post.castShadow = true;
        fg.add(post);
      });
      root.add(fg);
    }

    addCurvedWoodFence(-15.6, -12.6, 3.6, 0);
    addCurvedWoodFence(15.6, -12.6, 3.6, 0);
    addCurvedWoodFence(-25.4, -3.4, 3.8, Math.PI / 2);
    addCurvedWoodFence(25.4, -3.4, 3.8, Math.PI / 2);
    addCurvedWoodFence(17.1, 7.6, 3.4, 0);

    // ---------- UTILITY POLES, TRANSFORMERS, INSULATORS & CATENARY WIRES ----------
    const poleDefs = [
      // West central street line (X = -4.55)
      { x: -4.55, z: -16.8, armRot: 0, tx: false },
      { x: -4.55, z: -9.2, armRot: 0, tx: true },
      { x: -4.55, z: 0.25, armRot: 0, tx: false },
      { x: -4.55, z: 9.0, armRot: 0, tx: true },
      { x: -4.55, z: 17.6, armRot: 0, tx: false },
      // East central street line (X = 4.55)
      { x: 4.55, z: -16.8, armRot: 0, tx: false },
      { x: 4.55, z: -9.2, armRot: 0, tx: false },
      { x: 4.55, z: 0.25, armRot: 0, tx: true },
      { x: 4.55, z: 10.6, armRot: 0, tx: false },
      { x: 4.55, z: 17.6, armRot: 0, tx: false },
      // West & East back alley extensions
      { x: -15.4, z: 0.25, armRot: Math.PI / 2, tx: true },
      { x: -25.6, z: 0.25, armRot: Math.PI / 2, tx: false },
      { x: 16.8, z: 0.25, armRot: Math.PI / 2, tx: false },
      { x: 26.2, z: 0.25, armRot: Math.PI / 2, tx: false }
    ];

    const poleNodes = [];
    const wireOffsets = [-0.72, 0.0, 0.72];

    poleDefs.forEach((p, i) => {
      const pg = new THREE.Group();
      pg.position.set(p.x, groundY(p.x, p.z), p.z);
      const pH = 7.9;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, pH, 9), concretePoleMat);
      pole.position.y = pH * 0.5;
      pole.castShadow = true;
      pg.add(pole);

      // Base protective collar + rust band
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.45, 9), stoneCapMat);
      collar.position.y = 0.225;
      pg.add(collar);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.158, 0.22, 9), poleSteelMat);
      band.position.y = 1.65;
      pg.add(band);

      // Climbing steel step-bolts alternating along pole
      for (let sy = 2.1; sy < 6.4; sy += 0.55) {
        const side = (Math.floor(sy * 2) % 2 === 0) ? 1 : -1;
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 4), poleSteelMat);
        peg.rotation.z = Math.PI / 2;
        peg.position.set(side * 0.19, sy, 0);
        pg.add(peg);
      }

      // Crossarm group with diagonal braces & white ceramic insulators
      const armGrp = new THREE.Group();
      armGrp.position.y = 7.15;
      armGrp.rotation.y = p.armRot;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.11, 0.11), poleSteelMat);
      armGrp.add(arm);

      [-0.42, 0.42].forEach((bx) => {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.05), poleSteelMat);
        brace.position.set(bx * 0.6, -0.25, 0);
        brace.rotation.z = bx > 0 ? 0.72 : -0.72;
        armGrp.add(brace);
      });

      const insWorldPts = [];
      wireOffsets.forEach((ox) => {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, 0.16, 8), insulatorMat);
        ins.position.set(ox, 0.12, 0);
        armGrp.add(ins);
        const cap = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 5, 8), insulatorMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(ox, 0.16, 0);
        armGrp.add(cap);

        const local = new THREE.Vector3(ox, 0.19, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), p.armRot);
        insWorldPts.push(new THREE.Vector3(p.x + local.x, groundY(p.x, p.z) + 7.15 + local.y, p.z + local.z));
      });
      pg.add(armGrp);

      // Lower secondary wire bracket
      const lowInsPos = new THREE.Vector3(p.x, groundY(p.x, p.z) + 6.18, p.z);
      const lowBracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), poleSteelMat);
      lowBracket.position.set(0, 6.12, 0);
      pg.add(lowBracket);
      const lowIns = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), insulatorMat);
      lowIns.position.set(0, 6.18, 0);
      pg.add(lowIns);

      // Cylindrical metallic transformer drum on select poles
      if (p.tx) {
        const side = p.x < 0 ? -1 : 1;
        const txDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.72, 12), transformerMat);
        txDrum.position.set(side * 0.42, 5.72, 0);
        txDrum.castShadow = true;
        pg.add(txDrum);
        const txCap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.08, 12), poleSteelMat);
        txCap.position.set(side * 0.42, 6.1, 0);
        pg.add(txCap);
        const txMount = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.1), poleSteelMat);
        txMount.position.set(side * 0.18, 5.75, 0);
        pg.add(txMount);
        [-0.09, 0.09].forEach((bz) => {
          const bush = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.2, 6), insulatorMat);
          bush.position.set(side * 0.42, 6.22, bz);
          pg.add(bush);
        });
      }

      root.add(pg);
      WC.addCircle(p.x, p.z, 0.24, { id: `pole_${i}`, tag: 'pole' });
      poleNodes.push({ top: insWorldPts, low: lowInsPos });
    });

    function addWire(a, b, sag = 0.48) {
      const pts = [];
      const segs = 14;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const x = a.x + (b.x - a.x) * u;
        const z = a.z + (b.z - a.z) * u;
        const y = a.y + (b.y - a.y) * u - 4 * sag * u * (1 - u);
        pts.push(new THREE.Vector3(x, y, z));
      }
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat);
      root.add(line);
    }

    const wireLinks = [
      // West street
      [0, 1, 0.42], [1, 2, 0.52], [2, 3, 0.48], [3, 4, 0.45],
      // East street
      [5, 6, 0.42], [6, 7, 0.52], [7, 8, 0.55], [8, 9, 0.38],
      // West alley & East alley
      [2, 10, 0.56], [10, 11, 0.5],
      [7, 12, 0.58], [12, 13, 0.48],
      // Cross-street jumper lines
      [0, 5, 0.48], [2, 7, 0.46], [4, 9, 0.46]
    ];
    wireLinks.forEach(([ia, ib, sag]) => {
      const na = poleNodes[ia], nb = poleNodes[ib];
      wireOffsets.forEach((_, wi) => addWire(na.top[wi], nb.top[wi], sag + wi * 0.04));
      addWire(na.low, nb.low, sag * 1.15);
    });

    // Subtle service drops feeding houses
    addWire(poleNodes[0].low, new THREE.Vector3(-8.5, 4.4, -12.0), 0.34);
    addWire(poleNodes[5].low, new THREE.Vector3(8.5, 4.4, -12.0), 0.34);
    addWire(poleNodes[10].low, new THREE.Vector3(-19.5, 4.1, -3.0), 0.28);
    addWire(poleNodes[12].low, new THREE.Vector3(19.5, 4.1, -3.0), 0.28);

    // ---------- 4 HANGING LAUNDRY LINES WITH SWAYING SHIRTS & TOWELS ----------
    const pastelColors = [0x8ec5e8, 0xf7f1e3, 0xf2b5c4, 0x9cd1b8, 0xf5de9d, 0x9aaec9];
    const laundryMats = pastelColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, side: THREE.DoubleSide }));
    const laundryPoleMat = new THREE.MeshStandardMaterial({ color: 0x6e5c48, roughness: 0.85 });

    function addLaundryLine(cx, cz, span, rotY, seed = 0) {
      const lg = new THREE.Group();
      lg.position.set(cx, groundY(cx, cz), cz);
      lg.rotation.y = rotY;
      const h = 2.65;

      // Twin bamboo/wood vertical props with fork tops
      [-1, 1].forEach((side) => {
        const px = side * span * 0.5;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, h, 7), laundryPoleMat);
        post.position.set(px, h * 0.5, 0);
        post.castShadow = true;
        lg.add(post);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.045), darkWoodMat);
        cap.position.set(px, h - 0.14, 0);
        lg.add(cap);
      });

      // Gently sagging clothesline rope
      const sag = 0.2;
      const ropePts = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        ropePts.push(new THREE.Vector3(-span * 0.5 + u * span, h - 0.12 - 4 * sag * u * (1 - u), 0));
      }
      lg.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ropePts), wireMat));

      // Hanging garments (towels + shaped shirts with sleeves)
      const items = 5;
      for (let i = 0; i < items; i++) {
        const u = 0.14 + (i / (items - 1)) * 0.72;
        const gx = -span * 0.5 + u * span;
        const gy = h - 0.12 - 4 * sag * u * (1 - u);
        const pivot = new THREE.Group();
        pivot.position.set(gx, gy, 0);
        const m = laundryMats[(seed + i) % laundryMats.length];

        if (i % 2 === 0) {
          // Shaped shirt with torso + angled sleeves
          const torso = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.52), m);
          torso.position.y = -0.28;
          pivot.add(torso);
          [-1, 1].forEach((ss) => {
            const sleeve = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.24), m);
            sleeve.position.set(ss * 0.22, -0.14, 0);
            sleeve.rotation.z = ss * 0.42;
            pivot.add(sleeve);
          });
        } else {
          // Coastal towel hanging folded
          const towel = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.62), m);
          towel.position.y = -0.32;
          pivot.add(towel);
        }

        // Tiny wooden clothespin pegs
        [-0.08, 0.08].forEach((px) => {
          const pin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.035), warmWoodMat);
          pin.position.set(px, 0.0, 0);
          pivot.add(pin);
        });

        lg.add(pivot);
        laundryPivots.push({ pivot, phase: seed * 1.7 + i * 0.85, amp: 0.09 + (i % 3) * 0.035 });
      }
      root.add(lg);
    }

    addLaundryLine(-15.6, -13.9, 3.8, 0, 0);
    addLaundryLine(15.6, -13.9, 3.8, 0, 2);
    addLaundryLine(-20.4, -9.6, 3.6, Math.PI / 2, 4);
    addLaundryLine(20.4, -9.6, 3.6, Math.PI / 2, 1);

    // ---------- 4 SCULPTED CURVED PARKED BICYCLES (MAMACHARI) ----------
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.86 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d6da, roughness: 0.24, metalness: 0.85 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.72 });
    const basketMat = new THREE.MeshStandardMaterial({ color: 0x8a7965, roughness: 0.7, metalness: 0.35 });
    const bikeColors = [0x4c7c94, 0xc75c48, 0x5c8068, 0xd8b25a];
    const bikeTireGeo = new THREE.TorusGeometry(0.32, 0.032, 8, 22);
    const bikeRimGeo = new THREE.TorusGeometry(0.285, 0.012, 6, 20);
    const spokeGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.56, 4);

    function addBicycle(x, z, rotY, colorIdx = 0) {
      const bg = new THREE.Group();
      bg.position.set(x, groundY(x, z), z);
      bg.rotation.y = rotY;
      bg.rotation.z = 0.09; // Slight charming kickstand lean

      const frameMat = new THREE.MeshStandardMaterial({ color: bikeColors[colorIdx % bikeColors.length], roughness: 0.35, metalness: 0.45 });

      bg.add(makeContactShadow(1.55, 0.62, contactShadowMat, 0.015));

      // Front & rear spoked wheels
      [-0.5, 0.5].forEach((wx) => {
        const wg = new THREE.Group();
        wg.position.set(wx, 0.34, 0);
        wg.add(new THREE.Mesh(bikeTireGeo, tireMat));
        wg.add(new THREE.Mesh(bikeRimGeo, chromeMat));
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.09, 8), chromeMat);
        hub.rotation.x = Math.PI / 2;
        wg.add(hub);
        // Crossed thin spokes
        for (let si = 0; si < 4; si++) {
          const sp = new THREE.Mesh(spokeGeo, chromeMat);
          sp.rotation.z = (si * Math.PI) / 4;
          wg.add(sp);
        }
        // Curved wheel fender
        const fender = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 6, 12, Math.PI * 0.95), frameMat);
        fender.rotation.z = Math.PI * 0.08;
        wg.add(fender);
        bg.add(wg);
      });

      // Tubular curved step-through frame
      const downCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.4, 0.78, 0),
        new THREE.Vector3(0.18, 0.48, 0),
        new THREE.Vector3(-0.08, 0.38, 0)
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(downCurve, 10, 0.021, 6, false), frameMat));

      const seatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.08, 0.38, 0),
        new THREE.Vector3(-0.2, 0.72, 0),
        new THREE.Vector3(-0.25, 0.88, 0)
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(seatCurve, 8, 0.02, 6, false), frameMat));

      // Chainstays (fork to rear axle)
      [-0.045, 0.045].forEach((fz) => {
        const cs = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.08, 0.38, fz * 0.5),
          new THREE.Vector3(-0.5, 0.34, fz)
        ]);
        bg.add(new THREE.Mesh(new THREE.TubeGeometry(cs, 6, 0.014, 5, false), frameMat));
        const ss = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.2, 0.72, fz * 0.5),
          new THREE.Vector3(-0.5, 0.34, fz)
        ]);
        bg.add(new THREE.Mesh(new THREE.TubeGeometry(ss, 6, 0.013, 5, false), frameMat));
      });

      // Head tube + front fork
      const forkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.36, 0.92, 0),
        new THREE.Vector3(0.41, 0.74, 0),
        new THREE.Vector3(0.5, 0.34, 0)
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 8, 0.02, 6, false), frameMat));

      // Sculpted padded saddle
      const seat = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), saddleMat);
      seat.scale.set(1.3, 0.42, 0.88);
      seat.position.set(-0.25, 0.9, 0);
      bg.add(seat);

      // Curved swept-back handlebars + rubber grips + tiny brass bell
      const barCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.24, 0.98, -0.24),
        new THREE.Vector3(0.36, 1.0, -0.11),
        new THREE.Vector3(0.37, 0.98, 0),
        new THREE.Vector3(0.36, 1.0, 0.11),
        new THREE.Vector3(0.24, 0.98, 0.24)
      ]);
      bg.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 12, 0.015, 6, false), chromeMat));
      [-0.24, 0.24].forEach((gz) => {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.11, 6), saddleMat);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(0.22, 0.98, gz);
        bg.add(grip);
      });

      // Front wire basket
      const basketBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.025, 0.28), basketMat);
      basketBase.position.set(0.56, 0.68, 0);
      bg.add(basketBase);
      [0.78, 0.9].forEach((ry) => {
        const fR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.34), basketMat);
        fR.position.set(0.7, ry, 0);
        bg.add(fR);
        const bR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.34), basketMat);
        bR.position.set(0.42, ry, 0);
        bg.add(bR);
        [-0.17, 0.17].forEach((sz) => {
          const sR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.02), basketMat);
          sR.position.set(0.56, ry, sz);
          bg.add(sR);
        });
      });
      [[0.42, -0.17], [0.42, 0.17], [0.7, -0.17], [0.7, 0.17]].forEach(([px, pz]) => {
        const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5), basketMat);
        rib.position.set(px, 0.79, pz);
        bg.add(rib);
      });

      // Rear luggage rack & kickstand
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.18), chromeMat);
      rack.position.set(-0.5, 0.73, 0);
      bg.add(rack);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 5), chromeMat);
      stand.position.set(-0.08, 0.18, 0.09);
      stand.rotation.x = 0.24;
      bg.add(stand);

      root.add(bg);
      WC.addCircle(x, z, 0.52, { id: `bike_${colorIdx}`, tag: 'prop' });
    }

    // Outside Cafe, Stationery Shop, Station & back alley
    addBicycle(-11.4, 0.35, 0.28, 0);
    addBicycle(11.2, 0.35, 2.86, 1);
    addBicycle(-13.0, 10.6, 1.48, 2);
    addBicycle(-16.9, 3.6, 0.55, 3);

    // ---------- VENDING MACHINE AT (6.2, 6.2) WITH INTERACTABLE ----------
    const vmGroup = new THREE.Group();
    vmGroup.position.set(6.2, groundY(6.2, 6.2), 6.2);
    vmGroup.rotation.y = -Math.PI / 2; // Facing West toward Central Street

    vmGroup.add(makeContactShadow(1.35, 1.15, contactShadowMat, 0.015));

    const vmWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.38, metalness: 0.18 });
    const vmRedMat = new THREE.MeshStandardMaterial({ color: 0xd35040, roughness: 0.36, metalness: 0.2 });
    const vmFrontMat = new THREE.MeshStandardMaterial({
      map: PT.vendingMachine(),
      emissive: 0xfff0dc,
      emissiveMap: PT.vendingMachine(),
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.15
    });

    const vmBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 1.88, 0.72),
      [vmWhiteMat, vmWhiteMat, vmRedMat, gutterMat, vmFrontMat, vmWhiteMat]
    );
    vmBody.position.y = 0.94;
    vmBody.castShadow = true;
    vmBody.receiveShadow = true;
    vmGroup.add(vmBody);

    // Rounded top weather visor
    const vmCapGeo = new THREE.CylinderGeometry(0.37, 0.37, 1.0, 12, 1, false, 0, Math.PI);
    vmCapGeo.rotateZ(Math.PI / 2);
    vmCapGeo.scale(1, 0.32, 1);
    const vmCap = new THREE.Mesh(vmCapGeo, vmRedMat);
    vmCap.position.set(0, 1.88, 0);
    vmGroup.add(vmCap);

    // Soft additive ambient light halo in front of vending machine display
    const vmGlow = new THREE.Sprite(porchGlowMat.clone());
    vmGlow.position.set(0, 1.24, 0.55);
    vmGlow.scale.set(1.5, 1.5, 1);
    vmGroup.add(vmGlow);

    // Side recycling can bin next to vending machine
    const binBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.78, 0.44), new THREE.MeshStandardMaterial({ color: 0x456b84, roughness: 0.55 }));
    binBody.position.set(-0.74, 0.39, 0.06);
    binBody.castShadow = true;
    vmGroup.add(binBody);
    const binHole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), tireMat);
    binHole.rotation.x = Math.PI / 2;
    binHole.position.set(-0.74, 0.62, 0.28);
    vmGroup.add(binHole);

    root.add(vmGroup);
    WC.addBoxCenter(6.2, 6.2, 0.96, 1.15, { id: 'vending_machine', tag: 'prop' });
    WC.addInteractable({
      id: 'vending_ramune',
      label: 'Buy Ramune (¥150)',
      x: 5.45,
      y: 0.9,
      z: 6.2,
      radius: 2.3,
      onInteract() {
        if (window.ShiokazeUI && window.ShiokazeUI.buySnack) {
          window.ShiokazeUI.buySnack('Ramune Soda', 150, 'Crisp lemon-soda fizz!');
        }
      }
    });

    // ---------- ROUNDED RED CYLINDRICAL JAPANESE POSTBOX AT (4.5, 8.6) ----------
    const pbGroup = new THREE.Group();
    pbGroup.position.set(4.5, groundY(4.5, 8.6), 8.6);
    pbGroup.rotation.y = -Math.PI / 2; // Slot facing West into Central Street

    pbGroup.add(makeContactShadow(0.9, 0.9, contactShadowMat, 0.015));

    const postRedMat = new THREE.MeshStandardMaterial({ color: 0xc83428, roughness: 0.32, metalness: 0.25 });
    const postBandMat = new THREE.MeshStandardMaterial({ map: makePostMarkTexture(), roughness: 0.36, metalness: 0.2 });

    const pbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.32, 0.22, 16), stoneCapMat);
    pbBase.position.y = 0.11;
    pbBase.castShadow = true;
    pbGroup.add(pbBase);

    const pbCol = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.96, 16), postRedMat);
    pbCol.position.y = 0.7;
    pbCol.castShadow = true;
    pbGroup.add(pbCol);

    const pbRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.024, 8, 16), postRedMat);
    pbRing.rotation.x = Math.PI / 2;
    pbRing.position.y = 1.15;
    pbGroup.add(pbRing);

    const pbBand = new THREE.Mesh(new THREE.CylinderGeometry(0.234, 0.234, 0.16, 16, 1, true), postBandMat);
    pbBand.rotation.y = Math.PI * 0.5;
    pbBand.position.y = 0.85;
    pbGroup.add(pbBand);

    // Domed rounded top cap
    const pbDome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), postRedMat);
    pbDome.position.y = 1.16;
    pbDome.castShadow = true;
    pbGroup.add(pbDome);

    // Hooded mail slot visor
    const slotVisor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.12), postRedMat);
    slotVisor.position.set(0, 1.07, 0.21);
    pbGroup.add(slotVisor);
    const slotOpening = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.036, 0.04), tireMat);
    slotOpening.position.set(0, 1.06, 0.265);
    pbGroup.add(slotOpening);

    root.add(pbGroup);
    WC.addCircle(4.5, 8.6, 0.36, { id: 'postbox', tag: 'prop' });

    // ---------- TOWN MAP SIGNBOARD AT (-4.0, 7.6) WITH INTERACTABLE ----------
    const mapGroup = new THREE.Group();
    mapGroup.position.set(-4.0, groundY(-4.0, 7.6), 7.6);
    mapGroup.rotation.y = Math.PI * 0.42; // Angled toward Central Street pedestrians

    mapGroup.add(makeContactShadow(1.65, 0.72, contactShadowMat, 0.015));

    [-0.64, 0.64].forEach((px) => {
      const mPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.11), darkWoodMat);
      mPost.position.set(px, 1.025, 0);
      mPost.castShadow = true;
      mapGroup.add(mPost);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.22), stoneCapMat);
      base.position.set(px, 0.09, 0);
      mapGroup.add(base);
    });

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.04, 0.1), darkWoodMat);
    boardFrame.position.y = 1.42;
    boardFrame.castShadow = true;
    mapGroup.add(boardFrame);

    const mapTexMat = new THREE.MeshStandardMaterial({ map: makeTownMapTexture(), roughness: 0.55 });
    const mapFaceF = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.9), mapTexMat);
    mapFaceF.position.set(0, 1.42, 0.056);
    mapGroup.add(mapFaceF);
    const mapFaceB = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.9), warmWoodMat);
    mapFaceB.rotation.y = Math.PI;
    mapFaceB.position.set(0, 1.42, -0.056);
    mapGroup.add(mapFaceB);

    // Small curved protective shingle roof over the map board
    const mapRoofShape = createCurvedRoofShape(0.42, 0.24, 0.07);
    const mapRoofGeo = new THREE.ExtrudeGeometry(mapRoofShape, { depth: 1.68, bevelEnabled: false, curveSegments: 6 });
    mapRoofGeo.rotateY(Math.PI / 2);
    mapRoofGeo.translate(-0.84, 1.98, 0);
    const mapRoof = new THREE.Mesh(mapRoofGeo, roofMats[0]);
    mapRoof.castShadow = true;
    mapGroup.add(mapRoof);

    root.add(mapGroup);
    WC.addBoxCenter(-4.0, 7.6, 0.65, 1.45, { id: 'town_map', tag: 'prop' });
    WC.addInteractable({
      id: 'town_map_sign',
      label: 'Read Town Map',
      x: -3.35,
      y: 1.0,
      z: 7.6,
      radius: 2.3,
      onInteract() {
        const msg = 'North: Sakura Hillside & Shrine · West: Shiokaze Station · Center: Nagisa Cafe & Bunbougu Shop · South: Cove Beach, Piers & Lighthouse.';
        if (window.ShiokazeUI) {
          if (window.ShiokazeUI.showToast) window.ShiokazeUI.showToast('Shiokaze Town Map', msg);
          else if (window.ShiokazeUI.notify) window.ShiokazeUI.notify(msg);
          else if (window.ShiokazeUI.openModal) window.ShiokazeUI.openModal('Shiokaze Town Map', msg);
        }
      }
    });

    // ---------- 6 CURVED-ARM COASTAL STREETLAMPS ----------
    const lampDefs = [
      { x: -4.35, z: -15.6, rotY: 0 },
      { x: 4.35, z: -11.2, rotY: Math.PI },
      { x: -4.35, z: 2.2, rotY: 0 },
      { x: 4.35, z: 3.0, rotY: Math.PI },
      { x: -4.35, z: 19.2, rotY: 0 },
      { x: 4.35, z: 19.2, rotY: Math.PI }
    ];

    const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x2f3b42, roughness: 0.44, metalness: 0.65 });
    const lampGlobeMat = new THREE.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: 0xffd284,
      emissiveIntensity: 1.05,
      roughness: 0.2
    });

    lampDefs.forEach((ld, i) => {
      const lg = new THREE.Group();
      lg.position.set(ld.x, groundY(ld.x, ld.z), ld.z);
      lg.rotation.y = ld.rotY;

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 0.56, 10), lampPostMat);
      base.position.y = 0.28;
      base.castShadow = true;
      lg.add(base);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.025, 6, 10), lampPostMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.56;
      lg.add(collar);

      // Graceful curved gooseneck pole
      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.55, 0),
        new THREE.Vector3(0, 3.35, 0),
        new THREE.Vector3(0.18, 4.18, 0),
        new THREE.Vector3(0.68, 4.36, 0),
        new THREE.Vector3(0.92, 4.12, 0)
      ]);
      const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.045, 7, false), lampPostMat);
      armMesh.castShadow = true;
      lg.add(armMesh);

      // Conical flanged reflector shade
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 12), lampPostMat);
      shade.position.set(0.92, 4.08, 0);
      lg.add(shade);

      // Warm glowing glass globe
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), lampGlobeMat);
      globe.position.set(0.92, 3.92, 0);
      lg.add(globe);

      // Additive warm glow halo sprite
      const halo = new THREE.Sprite(glowSpriteMat.clone());
      halo.position.set(0.92, 3.9, 0);
      halo.scale.set(2.35, 2.35, 1);
      lg.add(halo);
      lampHalos.push({ sprite: halo, baseScale: 2.35, baseOpacity: 0.65, phase: i * 1.05 });

      root.add(lg);
      WC.addCircle(ld.x, ld.z, 0.2, { id: `lamp_${i}`, tag: 'pole' });
    });

    // ---------- HARBOUR PIER WOODEN CRATES & COILED ROPE RINGS ----------
    const crateMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#9e7a52', 1, 1),
      roughness: 0.88
    });
    const crateFrameMat = new THREE.MeshStandardMaterial({
      map: PT.woodPlanks('#6d5034', 1, 1),
      roughness: 0.88
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2ab7d, roughness: 0.96 });

    function addCrate(parent, x, y, z, s, rotY) {
      const cg = new THREE.Group();
      cg.position.set(x, y + s * 0.5, z);
      cg.rotation.y = rotY;
      const core = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      core.castShadow = true;
      core.receiveShadow = true;
      cg.add(core);
      // Corner slats for handcrafted non-flat crate detail
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, s + 0.02, 0.08), crateFrameMat);
        post.position.set(sx * (s * 0.48), 0, sz * (s * 0.48));
        cg.add(post);
      }));
      parent.add(cg);
    }

    function addRopeCoil(parent, x, y, z) {
      const rg = new THREE.Group();
      rg.position.set(x, y, z);
      for (let i = 0; i < 4; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24 - i * 0.032, 0.038, 7, 16), ropeMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.036 + i * 0.062;
        ring.castShadow = true;
        rg.add(ring);
      }
      // Loose trailing rope tail
      const tail = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.22, 0.04, 0.04),
        new THREE.Vector3(0.4, 0.03, 0.16),
        new THREE.Vector3(0.54, 0.03, 0.06)
      ]);
      rg.add(new THREE.Mesh(new THREE.TubeGeometry(tail, 8, 0.032, 6, false), ropeMat));
      parent.add(rg);
    }

    // West pier clusters (keeping center path clear)
    addCrate(root, -19.05, groundY(-19.05, 30.2), 30.2, 0.72, 0.22);
    addCrate(root, -19.02, groundY(-19.02, 30.2) + 0.72, 30.26, 0.52, -0.35);
    addRopeCoil(root, -16.85, groundY(-16.85, 34.4), 34.4);
    addCrate(root, -18.9, groundY(-18.9, 36.2), 36.2, 0.62, 0.14);

    // East pier clusters
    addCrate(root, 18.15, groundY(18.15, 29.8), 29.8, 0.74, -0.18);
    addCrate(root, 18.1, groundY(18.1, 30.72), 30.72, 0.56, 0.4);
    addRopeCoil(root, 15.95, groundY(15.95, 34.8), 34.8);
    addCrate(root, 18.2, groundY(18.2, 36.4), 36.4, 0.64, -0.26);

    // Extra coastal hydrangea pots beside Café flank, Shop flank, Postbox & Town Map
    addHydrangeaPot(root, -12.45, groundY(-12.45, -1.2), -1.2, 1.05, 1);
    addHydrangeaPot(root, 12.45, groundY(12.45, -1.2), -1.2, 1.05, 2);
    addHydrangeaPot(root, 4.95, groundY(4.95, 7.6), 7.6, 0.85, 3);
    addHydrangeaPot(root, -4.65, groundY(-4.65, 6.6), 6.6, 0.88, 0);

    // ---------- 60 SOFTLY SWAYING GRASS BLADES (1 InstancedMesh draw call!) ----------
    const grassCount = 60;
    const bladeGeo = new THREE.BufferGeometry();
    const bladeVerts = new Float32Array([
      -0.045, 0.0, 0.0,    0.045, 0.0, 0.0,    -0.032, 0.2, 0.018,
       0.045, 0.0, 0.0,    0.032, 0.2, 0.018,  -0.032, 0.2, 0.018,
      -0.032, 0.2, 0.018,  0.032, 0.2, 0.018,  -0.015, 0.42, 0.055,
       0.032, 0.2, 0.018,  0.015, 0.42, 0.055, -0.015, 0.42, 0.055,
      -0.015, 0.42, 0.055, 0.015, 0.42, 0.055,  0.0, 0.62, 0.11
    ]);
    bladeGeo.setAttribute('position', new THREE.BufferAttribute(bladeVerts, 3));
    bladeGeo.computeVertexNormals();
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x628c4e,
      roughness: 0.82,
      side: THREE.DoubleSide
    });
    const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    grassMesh.frustumCulled = false;

    const grassData = [];
    const dummy = new THREE.Object3D();
    let seed = 4219;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    function isValidGrassSpot(gx, gz) {
      if (Math.abs(gx) < 4.25) return false; // Central Street
      if (gz >= 12.2 && gz <= 16.8) return false; // Railway
      if (gx >= -30.8 && gx <= -13.2 && gz >= 9.3 && gz <= 12.9) return false; // Station
      if (gz >= -8.3 && gz <= -0.3 && ((gx >= -12.3 && gx <= -4.1) || (gx >= 4.1 && gx <= 12.3))) return false; // Cafe & Shop
      return true;
    }

    const grassAnchors = [
      // Along north stone garden walls
      [-23.5, -17.3], [-19.2, -17.3], [-15.2, -17.3], [-11.0, -17.3], [-6.8, -17.3],
      [6.8, -17.3], [11.0, -17.3], [15.2, -17.3], [19.2, -17.3], [23.5, -17.3],
      // Around utility poles & side alleys
      [-15.2, 0.7], [-25.2, 0.7], [16.8, 0.8], [25.8, 0.8],
      [-13.5, -9.8], [13.6, -9.8], [-25.0, -7.2], [25.0, -7.2],
      // Near harbour promenade edge
      [-12.2, 18.8], [12.2, 18.8]
    ];

    for (let i = 0; i < grassCount; i++) {
      const anchor = grassAnchors[i % grassAnchors.length];
      let gx = anchor[0] + (rand() - 0.5) * 2.1;
      let gz = anchor[1] + (rand() - 0.5) * 1.4;
      if (!isValidGrassSpot(gx, gz)) {
        gx = anchor[0];
        gz = anchor[1];
      }
      const gy = groundY(gx, gz);
      const scale = 0.72 + rand() * 0.65;
      const yaw = rand() * Math.PI * 2;
      const phase = rand() * Math.PI * 2;
      grassData.push({ x: gx, y: gy, z: gz, scale, yaw, phase });
      dummy.position.set(gx, gy, gz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    root.add(grassMesh);

    // Pre-allocated update loop (zero allocations per frame)
    function update(t, reduceMotion) {
      if (reduceMotion) return;

      // Gently swaying pastel laundry clothes
      for (let i = 0; i < laundryPivots.length; i++) {
        const it = laundryPivots[i];
        it.pivot.rotation.x = Math.sin(t * 1.55 + it.phase) * it.amp + Math.sin(t * 2.8 + it.phase) * (it.amp * 0.35);
        it.pivot.rotation.z = Math.cos(t * 1.15 + it.phase) * (it.amp * 0.25);
      }

      // Subtle warm glow breathing on streetlamps & porch lanterns
      for (let i = 0; i < lampHalos.length; i++) {
        const lh = lampHalos[i];
        const pulse = 1 + Math.sin(t * 1.8 + lh.phase) * 0.06;
        lh.sprite.scale.set(lh.baseScale * pulse, lh.baseScale * pulse, 1);
        lh.sprite.material.opacity = lh.baseOpacity + Math.sin(t * 2.1 + lh.phase) * 0.05;
      }
      for (let i = 0; i < porchHalos.length; i++) {
        const ph = porchHalos[i];
        const pulse = 1 + Math.sin(t * 2.0 + ph.phase) * 0.05;
        ph.sprite.scale.set(ph.baseScale * pulse, ph.baseScale * pulse, 1);
      }

      // Soft sea-breeze sway on the 60 instanced grass blades
      for (let i = 0; i < grassCount; i++) {
        const g = grassData[i];
        const sway = Math.sin(t * 1.9 + g.phase + g.x * 0.22) * 0.16;
        dummy.position.set(g.x, g.y, g.z);
        dummy.rotation.set(sway, g.yaw, sway * 0.45);
        dummy.scale.set(g.scale, g.scale, g.scale);
        dummy.updateMatrix();
        grassMesh.setMatrixAt(i, dummy.matrix);
      }
      grassMesh.instanceMatrix.needsUpdate = true;
    }

    return { update };
  }

  return { build };
})();
