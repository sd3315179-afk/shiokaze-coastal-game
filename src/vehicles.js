/* Sleek non-blocky retro coastal Kei-coupe (drivable) & parked coastal scooter. */
window.VehicleBuilder = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;
  const Audio = window.ShiokazeAudio;

  function makePlateTexture(line1, line2, bg = '#f7f4ea', fg = '#1e523a') {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, 240, 112);
    g.fillStyle = '#8b9296';
    g.beginPath(); g.arc(42, 26, 6, 0, Math.PI * 2); g.arc(214, 26, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = fg;
    g.font = 'bold 28px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(line1, 128, 38);
    g.font = 'bold 48px system-ui, sans-serif';
    g.fillText(line2, 128, 84);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeGaugeTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#182026'; g.fillRect(0, 0, 256, 96);
    [68, 128, 188].forEach((cx, i) => {
      const r = i === 1 ? 34 : 26;
      g.fillStyle = '#f5eedc'; g.beginPath(); g.arc(cx, 48, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#c4cdd1'; g.lineWidth = 4; g.stroke();
      g.strokeStyle = '#2d3740'; g.lineWidth = 2;
      for (let a = 0; a < 9; a++) {
        const ang = Math.PI * 0.78 + (a / 8) * Math.PI * 1.44;
        g.beginPath();
        g.moveTo(cx + Math.cos(ang) * (r - 9), 48 + Math.sin(ang) * (r - 9));
        g.lineTo(cx + Math.cos(ang) * (r - 3), 48 + Math.sin(ang) * (r - 3));
        g.stroke();
      }
      g.strokeStyle = '#d9534f'; g.lineWidth = 3;
      const na = i === 1 ? -Math.PI * 0.65 : Math.PI * 0.9;
      g.beginPath(); g.moveTo(cx, 48); g.lineTo(cx + Math.cos(na) * (r - 8), 48 + Math.sin(na) * (r - 8)); g.stroke();
      g.fillStyle = '#1d242b'; g.beginPath(); g.arc(cx, 48, 4, 0, Math.PI * 2); g.fill();
    });
    const t = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function createCurvedGlass(width, height, curveDepth, mat) {
    const geo = new THREE.PlaneGeometry(width, height, 18, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const nx = x / (width * 0.5);
      const ny = y / (height * 0.5);
      const zCurve = -(nx * nx) * curveDepth - (ny * ny) * (curveDepth * 0.16);
      pos.setZ(i, zCurve);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, mat);
  }

  function buildWheel(tireMat, rimMat, whitewallMat, darkMat, caliperMat, radius = 0.32, isFront = false) {
    const spinGroup = new THREE.Group();
    const tube = 0.09;
    const major = radius - tube;

    const tireGeo = new THREE.TorusGeometry(major, tube, 14, 28);
    tireGeo.rotateY(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    tire.receiveShadow = true;
    spinGroup.add(tire);

    // Inner tire barrel so no light leaks between spokes
    const barrelGeo = new THREE.CylinderGeometry(major - 0.01, major - 0.01, 0.15, 22);
    barrelGeo.rotateZ(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(barrelGeo, darkMat));

    // Vintage cream whitewall accents on both sides
    [-0.072, 0.072].forEach((ox) => {
      const wwGeo = new THREE.TorusGeometry(major - 0.015, 0.019, 8, 28);
      wwGeo.rotateY(Math.PI / 2);
      const ww = new THREE.Mesh(wwGeo, whitewallMat);
      ww.position.x = ox;
      spinGroup.add(ww);
    });

    // Outer alloy rim lip & hub on both faces (flips outward naturally per side)
    const lipGeo = new THREE.TorusGeometry(0.175, 0.018, 10, 24);
    lipGeo.rotateY(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.068, 0.19, 16);
    hubGeo.rotateZ(Math.PI / 2);
    spinGroup.add(new THREE.Mesh(hubGeo, rimMat));

    [-0.078, 0.078].forEach((ox) => {
      const lip = new THREE.Mesh(lipGeo, rimMat);
      lip.position.x = ox;
      spinGroup.add(lip);

      // 5 sculpted rounded spokes
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.155, 8), rimMat);
        spoke.position.set(ox * 0.94, Math.cos(a) * 0.095, Math.sin(a) * 0.095);
        spoke.rotation.x = a;
        spinGroup.add(spoke);
      }

      // Shiny center cap dome
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), rimMat);
      cap.scale.set(0.55, 1, 1);
      cap.position.x = ox * 1.15;
      spinGroup.add(cap);
    });

    // Brake disc tucked inside
    const discGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.022, 18);
    discGeo.rotateZ(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: 0x8f989e, metalness: 0.78, roughness: 0.35 }));
    spinGroup.add(disc);

    if (isFront) {
      const cal = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), caliperMat);
      cal.scale.set(0.85, 1.1, 0.9);
      cal.position.set(0, 0.08, 0.08);
      spinGroup.add(cal);
    }

    return spinGroup;
  }

  function buildCoastalCoupe() {
    const root = new THREE.Group();
    const bodyTilt = new THREE.Group(); // receives subtle accel pitch & corner roll
    root.add(bodyTilt);

    // Materials — glossy metallic coastal-teal clearcoat, pearl cream & mirror-tinted glass
    const paintMat = new THREE.MeshStandardMaterial({ color: 0x0d7d99, metalness: 0.72, roughness: 0.13, envMapIntensity: 2.0 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf6efe2, metalness: 0.35, roughness: 0.18, envMapIntensity: 1.6 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xedf3f6, metalness: 0.96, roughness: 0.08, envMapIntensity: 2.2 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0e1d2b, metalness: 0.94, roughness: 0.05, envMapIntensity: 2.4, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
    const trimDarkMat = new THREE.MeshStandardMaterial({ color: 0x21272d, metalness: 0.2, roughness: 0.62, envMapIntensity: 0.85 });
    const seatLeatherMat = new THREE.MeshStandardMaterial({ color: 0xdcc7ab, metalness: 0.04, roughness: 0.60, envMapIntensity: 0.7 });
    const seatAccentMat = new THREE.MeshStandardMaterial({ color: 0x28323a, metalness: 0.08, roughness: 0.70 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, metalness: 0.04, roughness: 0.88 });
    const caliperMat = new THREE.MeshStandardMaterial({ color: 0xd45b48, metalness: 0.48, roughness: 0.32, envMapIntensity: 1.3 });
    const headLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffeeb8, emissiveIntensity: 1.65, metalness: 0.3, roughness: 0.10, envMapIntensity: 1.8 });
    const tailLensMat = new THREE.MeshStandardMaterial({ color: 0xbc2828, emissive: 0xb81a1a, emissiveIntensity: 1.35, metalness: 0.25, roughness: 0.16, envMapIntensity: 1.5 });
    const amberLensMat = new THREE.MeshStandardMaterial({ color: 0xf2a33a, emissive: 0xd47d18, emissiveIntensity: 0.65, roughness: 0.22 });

    // Soft grounded contact shadow
    const shadowMat = new THREE.MeshBasicMaterial({ map: PT.contactShadowTex(), transparent: true, opacity: 0.82, depthWrite: false });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.45), shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.025;
    root.add(contactShadow);

    // Ultra-fast Blender 5.3.0 hero body shell (only 3-4 draw calls instead of ~50!)
    if (window.BlenderAssets && window.BlenderAssets.create) {
      const blPaintMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.56, roughness: 0.16, envMapIntensity: 1.95 });
      const blChromeMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.96, roughness: 0.09, envMapIntensity: 2.15 });
      const blEmissiveMat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.18, roughness: 0.24, emissive: new THREE.Color('#ffd098'), emissiveIntensity: 0.85 });
      const blCar = window.BlenderAssets.create('coastal_coupe', {
        castShadow: true,
        receiveShadow: true,
        materials: { opaque: blPaintMat, metal: blChromeMat, glass: glassMat, emissive: blEmissiveMat }
      });
      if (blCar) {
        blCar.rotation.y = Math.PI;
        bodyTilt.add(blCar);
        const steeringGroup = new THREE.Group();
        const tailHaloMat = new THREE.SpriteMaterial({ map: PT.glowTex('255,60,50'), transparent: true, opacity: 0.35, depthWrite: false });
        const headHaloMat = new THREE.SpriteMaterial({ map: PT.glowTex('255,244,200'), transparent: true, opacity: 0.5, depthWrite: false });
        [-0.54, 0.54].forEach((hx) => {
          const hh = new THREE.Sprite(headHaloMat); hh.position.set(hx, 0.60, -1.72); hh.scale.set(0.65, 0.65, 1); bodyTilt.add(hh);
          const th = new THREE.Sprite(tailHaloMat); th.position.set(hx, 0.56, 1.76); th.scale.set(0.45, 0.45, 1); bodyTilt.add(th);
        });
        const frontSteerPivots = [], wheelSpinPivots = [];
        [{ x: -0.78, z: -1.12, front: true }, { x: 0.78, z: -1.12, front: true }, { x: -0.78, z: 1.12, front: false }, { x: 0.78, z: 1.12, front: false }].forEach((ws) => {
          const steerPivot = new THREE.Group(); steerPivot.position.set(ws.x, 0.32, ws.z); root.add(steerPivot);
          const wheel = buildWheel(tireMat, chromeMat, creamMat, trimDarkMat, caliperMat, 0.32, ws.front);
          steerPivot.add(wheel); wheelSpinPivots.push(wheel); if (ws.front) frontSteerPivots.push(steerPivot);
        });
        return { root, bodyTilt, steeringGroup, frontSteerPivots, wheelSpinPivots, tailLensMat, tailHaloMat, headHaloMat, contactShadow };
      }
    }

    // 1. Sculpted rounded main body via THREE.Shape + ExtrudeGeometry (bevelEnabled:true)
    // Shape X -> car Z (front -X, rear +X); Shape Y -> car Y.
    // BevelSize=0.09 expands outward by 0.09m, so arches are cut wider (r=0.47).
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-1.58, 0.33);
    // Front wheel arch cutout (center -1.14, 0.31)
    bodyShape.lineTo(-1.60, 0.33);
    bodyShape.absarc(-1.14, 0.31, 0.46, Math.PI, 0, true);
    // Rocker sill between wheels
    bodyShape.lineTo(0.66, 0.33);
    // Rear wheel arch cutout (center +1.12, 0.31)
    bodyShape.absarc(1.12, 0.31, 0.46, Math.PI, 0, true);
    // Lower rear valence wrapping cleanly upward
    bodyShape.lineTo(1.62, 0.34);
    bodyShape.quadraticCurveTo(1.74, 0.40, 1.72, 0.60);
    // Rear trunk deck curving smoothly forward to cabin beltline
    bodyShape.quadraticCurveTo(1.68, 0.78, 1.38, 0.80);
    bodyShape.lineTo(0.84, 0.82);
    // Slightly sunken open-cockpit cabin beltline dip
    bodyShape.quadraticCurveTo(0.10, 0.76, -0.58, 0.80);
    // Sweeping front hood profile
    bodyShape.quadraticCurveTo(-1.12, 0.80, -1.52, 0.72);
    bodyShape.quadraticCurveTo(-1.75, 0.65, -1.74, 0.46);
    bodyShape.quadraticCurveTo(-1.72, 0.34, -1.58, 0.33);

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 1.22,
      bevelEnabled: true,
      bevelThickness: 0.15,
      bevelSize: 0.09,
      bevelSegments: 5,
      curveSegments: 18
    });
    bodyGeo.translate(0, 0, -0.61);
    bodyGeo.rotateY(Math.PI / 2);
    const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyTilt.add(bodyMesh);

    // Sculpted underbody dark floor pan & wheel well liners so wheels sit in recessed cavities
    const floorPan = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 2.95, 16), trimDarkMat);
    floorPan.rotation.x = Math.PI / 2;
    floorPan.scale.set(1.06, 1, 0.18);
    floorPan.position.set(0, 0.28, 0);
    bodyTilt.add(floorPan);

    [-1.14, 1.12].forEach((wz) => {
      const liner = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.44, 18, 1, false, 0, Math.PI), trimDarkMat);
      liner.rotation.z = Math.PI / 2;
      liner.position.set(0, 0.32, wz);
      bodyTilt.add(liner);
    });

    // Sculpted rounded cream lower hood dome & trunk crown highlight
    const hoodDome = new THREE.Mesh(new THREE.SphereGeometry(0.68, 22, 14), paintMat);
    hoodDome.scale.set(0.92, 0.18, 1.05);
    hoodDome.position.set(0, 0.82, -1.16);
    hoodDome.rotation.x = -0.09;
    hoodDome.castShadow = true;
    bodyTilt.add(hoodDome);

    // Subtle cream retro racing hood stripe / center crest
    const hoodStripe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), creamMat);
    hoodStripe.scale.set(1.05, 0.08, 2.2);
    hoodStripe.position.set(0, 0.90, -1.15);
    hoodStripe.rotation.x = -0.085;
    bodyTilt.add(hoodStripe);

    const trunkDome = new THREE.Mesh(new THREE.SphereGeometry(0.64, 20, 12), creamMat);
    trunkDome.scale.set(0.94, 0.19, 0.72);
    trunkDome.position.set(0, 0.84, 1.32);
    trunkDome.rotation.x = 0.09;
    bodyTilt.add(trunkDome);

    // Cream sculpted side accent trim & chrome waistline spear
    [-0.755, 0.755].forEach((sx) => {
      const sideCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx, 0.64, -1.52),
        new THREE.Vector3(sx * 1.015, 0.66, -0.45),
        new THREE.Vector3(sx * 1.015, 0.66, 0.58),
        new THREE.Vector3(sx, 0.64, 1.50)
      ]);
      const trim = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 22, 0.022, 8, false), creamMat);
      bodyTilt.add(trim);
      const chromeSpear = new THREE.Mesh(new THREE.TubeGeometry(sideCurve, 22, 0.009, 6, false), chromeMat);
      chromeSpear.position.set(Math.sign(sx) * 0.015, 0.028, 0);
      bodyTilt.add(chromeSpear);
    });

    // Sculpted wheel arch fender flares + chrome lip
    [-1.14, 1.12].forEach((wz) => {
      [-0.75, 0.75].forEach((sx) => {
        const archGeo = new THREE.TorusGeometry(0.39, 0.045, 10, 22, Math.PI * 1.04);
        archGeo.rotateY(Math.PI / 2);
        const arch = new THREE.Mesh(archGeo, paintMat);
        arch.position.set(sx, 0.32, wz);
        arch.rotation.x = -0.02;
        bodyTilt.add(arch);

        const archChrome = new THREE.Mesh(new THREE.TorusGeometry(0.395, 0.011, 8, 22, Math.PI), chromeMat);
        archChrome.rotation.y = Math.PI / 2;
        archChrome.position.set(sx + Math.sign(sx) * 0.036, 0.32, wz);
        bodyTilt.add(archChrome);
      });
    });

    // 2. Sculpted cream rounded roof canopy (retro Kei-coupe hardtop) + slender A/B/C pillars
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.34, 0.0);
    roofShape.quadraticCurveTo(-0.02, 0.14, 0.38, 0.11);
    roofShape.quadraticCurveTo(0.68, 0.08, 0.78, -0.02);
    roofShape.quadraticCurveTo(0.34, -0.02, -0.34, 0.0);
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 0.96,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.055,
      bevelSegments: 4,
      curveSegments: 14
    });
    roofGeo.translate(0, 0, -0.48);
    roofGeo.rotateY(Math.PI / 2);
    const roofCap = new THREE.Mesh(roofGeo, creamMat);
    roofCap.position.set(0, 1.32, 0.16);
    roofCap.castShadow = true;
    bodyTilt.add(roofCap);

    // Pillars curving cleanly from beltline to cream roof
    [-1, 1].forEach((side) => {
      const aCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.65, 0.85, -0.68),
        new THREE.Vector3(side * 0.59, 1.15, -0.38),
        new THREE.Vector3(side * 0.54, 1.36, -0.14)
      );
      bodyTilt.add(new THREE.Mesh(new THREE.TubeGeometry(aCurve, 12, 0.032, 8, false), creamMat));

      const cCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(side * 0.66, 0.85, 1.14),
        new THREE.Vector3(side * 0.60, 1.16, 0.96),
        new THREE.Vector3(side * 0.54, 1.36, 0.76)
      );
      bodyTilt.add(new THREE.Mesh(new THREE.TubeGeometry(cCurve, 12, 0.044, 8, false), creamMat));

      // Slender dark B-pillar chrome strip
      const bCurve = new THREE.LineCurve3(
        new THREE.Vector3(side * 0.63, 0.85, 0.42),
        new THREE.Vector3(side * 0.56, 1.34, 0.40)
      );
      bodyTilt.add(new THREE.Mesh(new THREE.TubeGeometry(bCurve, 4, 0.015, 6, false), chromeMat));
    });

    // 3. Curved dark reflective windshield & rear glass
    // Windshield: bottom at hood (-0.65), top leaning back toward roof (-0.19), edges wrap back (+Z)
    const windshield = createCurvedGlass(1.18, 0.66, -0.12, glassMat);
    windshield.position.set(0, 1.11, -0.42);
    windshield.rotation.x = 0.78;
    bodyTilt.add(windshield);

    // Rear glass: bottom at rear deck (+1.13), top leaning forward toward roof (+0.78), edges wrap forward (-Z)
    const rearGlass = createCurvedGlass(1.12, 0.59, 0.10, glassMat);
    rearGlass.position.set(0, 1.11, 0.96);
    rearGlass.rotation.x = -0.64;
    bodyTilt.add(rearGlass);

    // Subtle windshield chrome bottom trim & wipers
    [-0.24, 0.18].forEach((wx) => {
      const wiper = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), trimDarkMat);
      wiper.rotation.z = Math.PI / 2 - 0.18;
      wiper.position.set(wx, 0.91, -0.68);
      bodyTilt.add(wiper);
    });

    // Interior rear-view mirror
    const rMirror = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), trimDarkMat);
    rMirror.scale.set(2.2, 0.55, 0.35);
    rMirror.position.set(0, 1.27, -0.22);
    bodyTilt.add(rMirror);

    // 4. Open-cockpit visible interior (seats, dash, steering wheel, shifter)
    // Interior tub dark recessed cushion
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.56, 1.18, 12), seatAccentMat);
    tub.rotation.x = Math.PI / 2;
    tub.scale.set(1.06, 1, 0.25);
    tub.position.set(0, 0.42, 0.16);
    bodyTilt.add(tub);

    // Curved retro cream-topped dashboard
    const dashTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.22, 16), creamMat);
    dashTop.rotation.z = Math.PI / 2;
    dashTop.scale.set(0.65, 1, 1.25);
    dashTop.position.set(0, 0.80, -0.44);
    bodyTilt.add(dashTop);

    const dashLower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.18, 12), trimDarkMat);
    dashLower.rotation.z = Math.PI / 2;
    dashLower.scale.set(0.85, 1, 0.95);
    dashLower.position.set(0, 0.70, -0.46);
    bodyTilt.add(dashLower);

    // Vintage gauge cluster on right-hand side (+X, Japanese Kei-coupe!)
    const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.14), new THREE.MeshBasicMaterial({ map: makeGaugeTexture() }));
    gaugePanel.position.set(0.32, 0.84, -0.29);
    gaugePanel.rotation.x = -0.18;
    bodyTilt.add(gaugePanel);

    // Round chrome-spoked steering wheel (pivots with steering!)
    const steeringGroup = new THREE.Group();
    steeringGroup.position.set(0.32, 0.81, -0.17);
    steeringGroup.rotation.x = -0.36;
    const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.017, 10, 24), new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.4, metalness: 0.15 }));
    steeringGroup.add(swRim);
    const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12), chromeMat);
    swHub.rotation.x = Math.PI / 2;
    steeringGroup.add(swHub);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.135, 6), chromeMat);
      sp.position.set(Math.cos(a) * 0.068, Math.sin(a) * 0.068, 0);
      sp.rotation.z = a + Math.PI / 2;
      steeringGroup.add(sp);
    }
    bodyTilt.add(steeringGroup);

    // Center console & chrome gear shifter
    const consoleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.78, 10), trimDarkMat);
    consoleMesh.rotation.x = Math.PI / 2;
    consoleMesh.scale.set(1.1, 1, 0.65);
    consoleMesh.position.set(0, 0.56, 0.05);
    bodyTilt.add(consoleMesh);
    const shifter = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.22, 6), chromeMat);
    shifter.position.set(0, 0.70, -0.06);
    shifter.rotation.x = 0.18;
    bodyTilt.add(shifter);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), creamMat);
    knob.position.set(0, 0.81, -0.04);
    bodyTilt.add(knob);

    // Two sculpted cream-and-espresso bucket seats
    [-0.31, 0.31].forEach((sx) => {
      const seat = new THREE.Group();
      seat.position.set(sx, 0.44, 0.26);
      const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), seatLeatherMat);
      cushion.scale.set(1.0, 0.36, 1.15);
      cushion.position.set(0, 0.06, -0.04);
      seat.add(cushion);

      const back = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), seatLeatherMat);
      back.scale.set(0.96, 1.48, 0.36);
      back.position.set(0, 0.34, 0.16);
      back.rotation.x = 0.22;
      seat.add(back);

      // Rounded side bolsters
      [-0.17, 0.17].forEach((bx) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.46, 8), seatAccentMat);
        b.position.set(bx, 0.30, 0.14);
        b.rotation.x = 0.22;
        seat.add(b);
      });

      const headrest = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), seatLeatherMat);
      headrest.scale.set(1.15, 0.72, 0.56);
      headrest.position.set(0, 0.67, 0.24);
      seat.add(headrest);

      bodyTilt.add(seat);
    });

    // 5. Rounded chrome front & rear bumpers, oval retro grille, plates
    const frontBumperCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.74, 0.36, -1.72),
      new THREE.Vector3(0, 0.35, -1.91),
      new THREE.Vector3(0.74, 0.36, -1.72)
    );
    bodyTilt.add(new THREE.Mesh(new THREE.TubeGeometry(frontBumperCurve, 18, 0.048, 10, false), chromeMat));

    const rearBumperCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.74, 0.37, 1.68),
      new THREE.Vector3(0, 0.36, 1.88),
      new THREE.Vector3(0.74, 0.37, 1.68)
    );
    bodyTilt.add(new THREE.Mesh(new THREE.TubeGeometry(rearBumperCurve, 18, 0.048, 10, false), chromeMat));

    // Rounded chrome front grille oval
    const grilleBg = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10), trimDarkMat);
    grilleBg.scale.set(1.25, 0.38, 0.22);
    grilleBg.position.set(0, 0.50, -1.78);
    bodyTilt.add(grilleBg);
    const grilleRim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.018, 8, 22), chromeMat);
    grilleRim.scale.set(1.65, 0.52, 1);
    grilleRim.position.set(0, 0.50, -1.80);
    bodyTilt.add(grilleRim);
    [-0.035, 0.0, 0.035].forEach((gy) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.68, 6), chromeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 0.50 + gy, -1.825);
      bodyTilt.add(bar);
    });

    // Coastal license plates (front & rear)
    const plateTex = makePlateTexture('湘南 58', '42-19', '#f6f2e2', '#1c5238');
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45, metalness: 0.1 });
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), plateMat);
    fPlate.position.set(0, 0.32, -1.895);
    fPlate.rotation.y = Math.PI;
    bodyTilt.add(fPlate);
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), plateMat);
    rPlate.position.set(0, 0.54, 1.805);
    bodyTilt.add(rPlate);

    // 6. Round chrome headlights + additive glow halos + amber indicators
    const headHaloMat = new THREE.SpriteMaterial({
      map: PT.glowTex('255,244,200'),
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const tailHaloMat = new THREE.SpriteMaterial({
      map: PT.glowTex('255,74,64'),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    [-0.50, 0.50].forEach((hx) => {
      const hPod = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.14, 16), chromeMat);
      hPod.rotation.x = Math.PI / 2;
      hPod.position.set(hx, 0.67, -1.72);
      bodyTilt.add(hPod);

      const hLens = new THREE.Mesh(new THREE.SphereGeometry(0.10, 14, 10), headLensMat);
      hLens.scale.set(1, 1, 0.38);
      hLens.position.set(hx, 0.67, -1.785);
      bodyTilt.add(hLens);

      const halo = new THREE.Sprite(headHaloMat);
      halo.scale.set(0.68, 0.68, 1);
      halo.position.set(hx, 0.67, -1.89);
      bodyTilt.add(halo);

      // Amber round turn signal below headlight
      const turn = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), amberLensMat);
      turn.scale.set(1.2, 0.85, 0.6);
      turn.position.set(hx * 1.12, 0.49, -1.79);
      bodyTilt.add(turn);

      // Round retro taillights with chrome rings
      const tRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 18), chromeMat);
      tRing.position.set(hx * 1.06, 0.64, 1.78);
      bodyTilt.add(tRing);
      const tLens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), tailLensMat);
      tLens.scale.set(1, 1, 0.42);
      tLens.position.set(hx * 1.06, 0.64, 1.78);
      bodyTilt.add(tLens);

      const tHalo = new THREE.Sprite(tailHaloMat);
      tHalo.scale.set(0.42, 0.42, 1);
      tHalo.position.set(hx * 1.06, 0.64, 1.88);
      bodyTilt.add(tHalo);
    });

    // Side mirrors (teardrop chrome shells on slender stalks)
    [-1, 1].forEach((side) => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.14, 8), chromeMat);
      stalk.position.set(side * 0.72, 0.90, -0.52);
      stalk.rotation.z = side * -0.92;
      bodyTilt.add(stalk);

      const mirrorShell = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), chromeMat);
      mirrorShell.scale.set(1.28, 0.78, 0.65);
      mirrorShell.position.set(side * 0.82, 0.95, -0.52);
      bodyTilt.add(mirrorShell);

      // Chrome retro door handle
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8), chromeMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(side * 0.765, 0.74, 0.36);
      bodyTilt.add(handle);
    });

    // Exhaust tip & cute slender coastal whip antenna
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.24, 12), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.40, 0.24, 1.78);
    bodyTilt.add(exhaust);

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.56, 6), chromeMat);
    antenna.position.set(-0.62, 1.06, 1.38);
    antenna.rotation.x = 0.22;
    bodyTilt.add(antenna);

    // 7. Four spinning spoked alloy wheels (front pair on steer pivots)
    const frontSteerPivots = [];
    const wheelSpinPivots = [];
    const wheelSpecs = [
      { x: -0.71, z: -1.14, front: true },
      { x: 0.71, z: -1.14, front: true },
      { x: -0.71, z: 1.12, front: false },
      { x: 0.71, z: 1.12, front: false }
    ];
    wheelSpecs.forEach((ws) => {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(ws.x, 0.32, ws.z);
      root.add(steerPivot);
      const wheel = buildWheel(tireMat, chromeMat, creamMat, trimDarkMat, caliperMat, 0.32, ws.front);
      steerPivot.add(wheel);
      wheelSpinPivots.push(wheel);
      if (ws.front) frontSteerPivots.push(steerPivot);
    });

    return {
      root, bodyTilt, steeringGroup, frontSteerPivots, wheelSpinPivots,
      tailLensMat, tailHaloMat, headHaloMat, contactShadow
    };
  }

  function buildCoastalScooter() {
    const g = new THREE.Group();

    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e6, metalness: 0.34, roughness: 0.18, envMapIntensity: 1.65 });
    const coralMat = new THREE.MeshStandardMaterial({ color: 0xe35f4b, metalness: 0.60, roughness: 0.16, envMapIntensity: 1.9 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xedf3f6, metalness: 0.95, roughness: 0.09, envMapIntensity: 2.15 });
    const saddleMat = new THREE.MeshStandardMaterial({ color: 0x8a5636, metalness: 0.05, roughness: 0.60, envMapIntensity: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, metalness: 0.04, roughness: 0.86 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x22272c, metalness: 0.18, roughness: 0.54 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xffe4a8, emissiveIntensity: 1.25, metalness: 0.25, roughness: 0.10 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xc9352b, emissive: 0xa81c18, emissiveIntensity: 0.95, metalness: 0.2, roughness: 0.18 });

    // Soft contact shadow
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 2.05),
      new THREE.MeshBasicMaterial({ map: PT.contactShadowTex(), transparent: true, opacity: 0.72, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.022;
    g.add(sh);

    // Leaning body group (parked on kickstand!)
    const scooterBody = new THREE.Group();
    scooterBody.rotation.z = 0.085;
    g.add(scooterBody);

    // Two rounded rubber wheels with cream hubcaps
    [-0.56, 0.56].forEach((wz, idx) => {
      const wheel = new THREE.Group();
      wheel.position.set(0, 0.22, wz);
      const tireGeo = new THREE.TorusGeometry(0.16, 0.06, 12, 22);
      tireGeo.rotateY(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      wheel.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.09, 16), creamMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), chromeMat);
      cap.scale.set(0.6, 1, 1);
      cap.position.x = 0.045;
      wheel.add(cap);
      const capL = cap.clone(); capL.position.x = -0.045; wheel.add(capL);
      scooterBody.add(wheel);

      if (idx === 0) {
        // Curved front fender hugging front wheel
        const fnd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), creamMat);
        fnd.scale.set(0.68, 0.85, 1.15);
        fnd.position.set(0, 0.26, wz - 0.02);
        scooterBody.add(fnd);
      }
    });

    // Cute curved extruded leg shield & step-through floorboard
    const sShape = new THREE.Shape();
    sShape.moveTo(-0.48, 0.28);
    sShape.quadraticCurveTo(-0.56, 0.62, -0.34, 0.92);
    sShape.quadraticCurveTo(-0.24, 0.95, -0.22, 0.84);
    sShape.quadraticCurveTo(-0.34, 0.50, -0.20, 0.28);
    sShape.lineTo(0.22, 0.28);
    sShape.quadraticCurveTo(0.28, 0.62, 0.44, 0.64);
    sShape.lineTo(0.64, 0.62);
    sShape.quadraticCurveTo(0.76, 0.44, 0.66, 0.28);
    sShape.lineTo(-0.48, 0.28);

    const sGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.075,
      bevelSize: 0.045,
      bevelSegments: 4,
      curveSegments: 14
    });
    sGeo.translate(0, 0, -0.14);
    sGeo.rotateY(Math.PI / 2);
    const frameMesh = new THREE.Mesh(sGeo, creamMat);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    scooterBody.add(frameMesh);

    // Sculpted egg-shaped rear side cowls in coral!
    [-0.18, 0.18].forEach((cx) => {
      const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), coralMat);
      cowl.scale.set(0.45, 0.72, 1.38);
      cowl.position.set(cx, 0.46, 0.42);
      cowl.castShadow = true;
      scooterBody.add(cowl);
    });

    // Coral front apron stripe
    const apronAccent = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), coralMat);
    apronAccent.scale.set(0.88, 1.25, 0.35);
    apronAccent.position.set(0, 0.64, -0.49);
    apronAccent.rotation.x = 0.28;
    scooterBody.add(apronAccent);

    // Fork tubes
    [-0.08, 0.08].forEach((fx) => {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.56, 8), chromeMat);
      fork.position.set(fx, 0.44, -0.46);
      fork.rotation.x = 0.34;
      scooterBody.add(fork);
    });

    // Rounded headlight nacelle & chrome handlebar assembly
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.26, 12), creamMat);
    neck.position.set(0, 0.96, -0.30);
    neck.rotation.x = 0.22;
    scooterBody.add(neck);

    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), creamMat);
    pod.scale.set(1.1, 0.95, 1.05);
    pod.position.set(0, 1.02, -0.36);
    scooterBody.add(pod);

    const hBezel = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 8, 18), chromeMat);
    hBezel.position.set(0, 1.02, -0.46);
    scooterBody.add(hBezel);
    const hLens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), lensMat);
    hLens.scale.set(1, 1, 0.4);
    hLens.position.set(0, 1.02, -0.46);
    scooterBody.add(hLens);

    const hBarCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.34, 1.03, -0.22),
      new THREE.Vector3(0, 1.05, -0.32),
      new THREE.Vector3(0.34, 1.03, -0.22)
    );
    scooterBody.add(new THREE.Mesh(new THREE.TubeGeometry(hBarCurve, 14, 0.016, 8, false), chromeMat));

    [-1, 1].forEach((side) => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.12, 8), saddleMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(side * 0.30, 1.03, -0.23);
      grip.rotation.y = side * -0.24;
      scooterBody.add(grip);

      // Cute lollipop mirrors
      const mStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.22, 6), chromeMat);
      mStem.position.set(side * 0.22, 1.15, -0.26);
      mStem.rotation.z = side * -0.25;
      scooterBody.add(mStem);
      const mDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 12), chromeMat);
      mDisk.rotation.x = Math.PI / 2;
      mDisk.position.set(side * 0.25, 1.25, -0.26);
      scooterBody.add(mDisk);
    });

    // Plush contoured tan saddle seat
    const seat = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), saddleMat);
    seat.scale.set(0.84, 0.36, 1.38);
    seat.position.set(0, 0.72, 0.32);
    seat.castShadow = true;
    scooterBody.add(seat);

    // Chrome rear luggage rack & ruby taillight
    const rack = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.011, 6, 18), chromeMat);
    rack.rotation.x = Math.PI / 2;
    rack.scale.set(0.95, 1.1, 1);
    rack.position.set(0, 0.71, 0.70);
    scooterBody.add(rack);

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), tailMat);
    tail.scale.set(1.2, 0.85, 0.55);
    tail.position.set(0, 0.52, 0.75);
    scooterBody.add(tail);

    // Dark rubber floor mat & kickstand resting on ground
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 10), darkMat);
    mat.rotation.x = Math.PI / 2;
    mat.scale.set(1.0, 1, 0.12);
    mat.position.set(0, 0.28, -0.02);
    scooterBody.add(mat);

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6), darkMat);
    stand.position.set(-0.16, 0.13, 0.08);
    stand.rotation.z = 0.52;
    g.add(stand);

    return g;
  }

  function build(scene) {
    // 1. Drivable Coastal Kei-Coupe parked on Central Street at (2.0, 2.2) facing North (yaw=0)
    const coupeParts = buildCoastalCoupe();
    const car = coupeParts.root;

    const state = {
      x: 2.0,
      z: 2.2,
      y: WH.getGroundHeight(2.0, 2.2),
      yaw: 0,
      speed: 0,
      steer: 0,
      wheelSpin: 0,
      pitchTilt: 0,
      rollTilt: 0,
      driving: false,
      hornCooldown: 0,
      lastTime: 0
    };

    car.position.set(state.x, state.y, state.z);
    car.rotation.y = state.yaw;
    scene.add(car);

    // Soft dynamic collision circles for the parked car (disabled while driving!)
    const colFront = WC.addCircle(state.x, state.z - 0.85, 0.84, { id: 'coupe_front', tag: 'vehicle' });
    const colRear = WC.addCircle(state.x, state.z + 0.85, 0.84, { id: 'coupe_rear', tag: 'vehicle' });

    function syncCarColliders() {
      const fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
      colFront.x = state.x + fx * 0.85;
      colFront.z = state.z + fz * 0.85;
      colRear.x = state.x - fx * 0.85;
      colRear.z = state.z - fz * 0.85;
      colFront.active = !state.driving;
      colRear.active = !state.driving;
    }
    syncCarColliders();

    // Register interactable so players can walk up and drive
    WC.addInteractable({
      id: 'drive_car',
      get x() { return state.x; },
      get y() { return state.y; },
      get z() { return state.z; },
      radius: 3.2,
      label: () => (state.driving ? 'Exit Car' : 'Drive Coastal Coupe'),
      action: () => {
        if (window.ShiokazeUI && typeof window.ShiokazeUI.toggleDrive === 'function') {
          window.ShiokazeUI.toggleDrive();
        }
      }
    });

    // 2. Cute parked cream & coral coastal scooter near (-3.2, 4.6)
    const scooter = buildCoastalScooter();
    const scX = -3.2, scZ = 4.6;
    scooter.position.set(scX, WH.getGroundHeight(scX, scZ), scZ);
    scooter.rotation.y = 0.55;
    scene.add(scooter);
    WC.addCircle(scX, scZ, 0.72, { id: 'parked_scooter', tag: 'prop' });

    function honk() {
      if (state.hornCooldown <= 0 && Audio && typeof Audio.playHorn === 'function') {
        Audio.playHorn();
        state.hornCooldown = 0.42;
      }
    }

    function update(dt, input = {}, isDriving = false) {
      const safeDt = Math.min(0.05, dt || 0.016);
      state.lastTime += safeDt;
      state.hornCooldown = Math.max(0, state.hornCooldown - safeDt);
      state.driving = !!isDriving;

      const throttle = state.driving ? Math.max(-1, Math.min(1, input.throttle || 0)) : 0;
      const steerInput = state.driving ? Math.max(-1, Math.min(1, input.steer || 0)) : 0;
      const brake = state.driving ? !!input.brake : false;

      if (state.driving && input.horn) honk();

      const prevSpeed = state.speed;
      const MAX_FWD = 13.5;
      const MAX_REV = -5.0;

      if (state.driving) {
        if (brake) {
          if (state.speed > 0.45) {
            state.speed = Math.max(0, state.speed - 17.5 * safeDt);
          } else {
            // Hold brake at rest to smoothly reverse
            state.speed = Math.max(MAX_REV, state.speed - 6.8 * safeDt);
          }
        } else if (throttle > 0.04) {
          state.speed = Math.min(MAX_FWD, state.speed + throttle * 11.2 * safeDt);
        } else if (throttle < -0.04) {
          if (state.speed > 0.4) {
            state.speed = Math.max(0, state.speed + throttle * 16.5 * safeDt);
          } else {
            state.speed = Math.max(MAX_REV, state.speed + throttle * 7.2 * safeDt);
          }
        } else {
          // Gentle rolling resistance
          const drag = 4.2 * safeDt;
          if (Math.abs(state.speed) <= drag) state.speed = 0;
          else state.speed -= Math.sign(state.speed) * drag;
        }
      } else {
        // Parked gentle brake to rest
        const stopDrag = 8.5 * safeDt;
        if (Math.abs(state.speed) <= stopDrag) state.speed = 0;
        else state.speed -= Math.sign(state.speed) * stopDrag;
      }

      // Smooth front wheel steering angle (visual + turning)
      const targetSteer = state.driving ? steerInput * 0.56 : 0;
      state.steer += (targetSteer - state.steer) * Math.min(1, safeDt * 8.5);

      if (Math.abs(state.speed) > 0.08) {
        // Driftless arcade steering: tighter at low/medium speed, smooth at top speed
        const speedNorm = Math.min(1, Math.abs(state.speed) / 4.2);
        const hiDamp = 1 - Math.min(0.32, Math.max(0, (Math.abs(state.speed) - 7.5) / 18));
        const dirSign = state.speed >= 0 ? 1 : -1;
        state.yaw += state.steer * 2.55 * speedNorm * hiDamp * dirSign * safeDt;
      }

      // Advance along car forward (-Z in local space)
      const fwdX = -Math.sin(state.yaw);
      const fwdZ = -Math.cos(state.yaw);
      const nx = state.x + fwdX * state.speed * safeDt;
      const nz = state.z + fwdZ * state.speed * safeDt;

      // Stay on lower town roads (allowStairs=false)
      const resolved = WC.resolve(nx, nz, 1.32, false);
      const pushX = resolved.x - nx;
      const pushZ = resolved.z - nz;
      const pushMag = Math.hypot(pushX, pushZ);
      state.x = resolved.x;
      state.z = resolved.z;
      if (pushMag > 0.015) {
        // Project away head-on wall impact so car slides smoothly instead of buzzing/jittering
        const pnx = pushX / pushMag;
        const pnz = pushZ / pushMag;
        const dirSign = state.speed >= 0 ? 1 : -1;
        const headOn = -(fwdX * dirSign * pnx + fwdZ * dirSign * pnz);
        if (headOn > 0.35) state.speed *= Math.max(0.0, 1 - headOn * 0.85);
        else state.speed *= 0.90;
        if (Math.abs(state.speed) < 0.25) state.speed = 0;
      }

      const targetGround = WH.getGroundHeight(state.x, state.z);
      state.y += (targetGround - state.y) * Math.min(1, safeDt * 14);

      // Update wheel rotations (rolling forward moves wheel top toward -Z -> negative X rotation)
      state.wheelSpin -= (state.speed / 0.32) * safeDt;
      for (let i = 0; i < coupeParts.wheelSpinPivots.length; i++) {
        coupeParts.wheelSpinPivots[i].rotation.x = state.wheelSpin;
      }
      for (let i = 0; i < coupeParts.frontSteerPivots.length; i++) {
        coupeParts.frontSteerPivots[i].rotation.y = state.steer;
      }
      coupeParts.steeringGroup.rotation.z = state.steer * 2.4;

      // Subtle GTA-style suspension pitch & corner roll
      const accel = (state.speed - prevSpeed) / safeDt;
      const targetPitch = Math.max(-0.045, Math.min(0.045, accel * 0.0032));
      const targetRoll = Math.max(-0.055, Math.min(0.055, -state.steer * (state.speed / MAX_FWD) * 0.11));
      state.pitchTilt += (targetPitch - state.pitchTilt) * Math.min(1, safeDt * 7.5);
      state.rollTilt += (targetRoll - state.rollTilt) * Math.min(1, safeDt * 7.5);

      const surface = WH.getSurfaceType(state.x, state.z);
      const bumpAmp = surface === 'gravel' ? 0.018 : 0.004;
      const bump = Math.min(1, Math.abs(state.speed) / 5) * Math.sin(state.lastTime * 22) * bumpAmp;

      coupeParts.bodyTilt.rotation.x = state.pitchTilt;
      coupeParts.bodyTilt.rotation.z = state.rollTilt;
      coupeParts.bodyTilt.position.y = bump;

      // Brighten taillights when braking or reversing
      const braking = brake || (throttle < -0.1 && state.speed > 0.4) || state.speed < -0.2;
      coupeParts.tailLensMat.emissiveIntensity = braking ? 1.85 : (state.driving ? 0.85 : 0.55);
      coupeParts.tailHaloMat.opacity = braking ? 0.72 : (state.driving ? 0.42 : 0.25);
      coupeParts.headHaloMat.opacity = state.driving ? 0.65 : 0.44;

      car.position.set(state.x, state.y, state.z);
      car.rotation.y = state.yaw;
      syncCarColliders();
    }

    function tryEnterCar(playerPos) {
      if (!playerPos) return false;
      const d = Math.hypot(playerPos.x - state.x, playerPos.z - state.z);
      return d <= 3.6;
    }

    function getCarState() {
      return {
        x: state.x,
        y: state.y,
        z: state.z,
        yaw: state.yaw,
        speed: state.speed,
        steer: state.steer,
        driving: state.driving,
        groundY: state.y
      };
    }

    return { car, scooter, update, tryEnterCar, honk, getCarState };
  }

  return { build };
})();
