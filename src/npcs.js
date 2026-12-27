/* Smooth sculpted coastal NPCs (12 walkers + 3 ambient + roaming calico cat "Mikan").
 * Built with Lathe/Sphere/Cylinder/Torus silhouettes (zero blocky cubes) for Three.js r128. */
window.TownNPCs = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;
  const Audio = window.ShiokazeAudio;

  // Helpers
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function angleLerp(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * clamp(t, 0, 1);
  }
  const groundY = (x, z) => (WH && WH.getGroundHeight ? WH.getGroundHeight(x, z) : 0);

  function showToast(msg) {
    if (window.ShiokazeUI && typeof window.ShiokazeUI.toast === 'function') {
      window.ShiokazeUI.toast(msg);
    }
  }

  function makeMat(color, roughness = 0.82, metalness = 0.0, extra = null) {
    const opts = { color, roughness, metalness };
    if (extra) Object.assign(opts, extra);
    return new THREE.MeshStandardMaterial(opts);
  }

  // Build reusable smooth geometries once for crisp silhouettes and low mobile memory
  function createSharedGeos() {
    // Tapered human leg: rounded hip cap (y=0) -> slim ankle (y=-0.71)
    const legPts = [
      new THREE.Vector2(0.001, 0.055),
      new THREE.Vector2(0.052, 0.045),
      new THREE.Vector2(0.074, 0.0),
      new THREE.Vector2(0.076, -0.09),
      new THREE.Vector2(0.068, -0.24),
      new THREE.Vector2(0.059, -0.35),
      new THREE.Vector2(0.063, -0.46),
      new THREE.Vector2(0.052, -0.60),
      new THREE.Vector2(0.041, -0.70),
      new THREE.Vector2(0.036, -0.73),
      new THREE.Vector2(0.001, -0.74)
    ];

    // Seated thigh (pivot at hip y=0, extends forward along +Z after rotation)
    const thighPts = [
      new THREE.Vector2(0.001, 0.05),
      new THREE.Vector2(0.064, 0.03),
      new THREE.Vector2(0.078, -0.02),
      new THREE.Vector2(0.072, -0.20),
      new THREE.Vector2(0.062, -0.35),
      new THREE.Vector2(0.056, -0.39),
      new THREE.Vector2(0.001, -0.405)
    ];

    // Seated shin (pivot at knee y=0, drops to ankle y=-0.385)
    const shinPts = [
      new THREE.Vector2(0.001, 0.045),
      new THREE.Vector2(0.054, 0.02),
      new THREE.Vector2(0.062, -0.10),
      new THREE.Vector2(0.054, -0.24),
      new THREE.Vector2(0.041, -0.365),
      new THREE.Vector2(0.034, -0.39),
      new THREE.Vector2(0.001, -0.40)
    ];

    // Smooth tapered arm (pivot at shoulder y=0, wrist at y=-0.47)
    const armPts = [
      new THREE.Vector2(0.001, 0.048),
      new THREE.Vector2(0.044, 0.038),
      new THREE.Vector2(0.058, 0.0),
      new THREE.Vector2(0.054, -0.09),
      new THREE.Vector2(0.048, -0.20),
      new THREE.Vector2(0.046, -0.26),
      new THREE.Vector2(0.040, -0.36),
      new THREE.Vector2(0.032, -0.455),
      new THREE.Vector2(0.001, -0.468)
    ];

    // Contoured sleeve cuff (covers upper arm -> elbow/forearm)
    const sleevePts = [
      new THREE.Vector2(0.001, 0.052),
      new THREE.Vector2(0.050, 0.04),
      new THREE.Vector2(0.064, 0.0),
      new THREE.Vector2(0.059, -0.10),
      new THREE.Vector2(0.054, -0.22),
      new THREE.Vector2(0.056, -0.28),
      new THREE.Vector2(0.045, -0.295),
      new THREE.Vector2(0.001, -0.295)
    ];

    // Long sleeve cover
    const longSleevePts = [
      new THREE.Vector2(0.001, 0.052),
      new THREE.Vector2(0.050, 0.04),
      new THREE.Vector2(0.064, 0.0),
      new THREE.Vector2(0.058, -0.12),
      new THREE.Vector2(0.052, -0.25),
      new THREE.Vector2(0.048, -0.38),
      new THREE.Vector2(0.049, -0.425),
      new THREE.Vector2(0.038, -0.435),
      new THREE.Vector2(0.001, -0.435)
    ];

    // Torso: 'jacket' (local y=0 at hip base, shoulders around y=0.51, collar y=0.56)
    const jacketPts = [
      new THREE.Vector2(0.001, -0.055),
      new THREE.Vector2(0.118, -0.045),
      new THREE.Vector2(0.168, 0.0),
      new THREE.Vector2(0.172, 0.09),
      new THREE.Vector2(0.156, 0.21),
      new THREE.Vector2(0.176, 0.34),
      new THREE.Vector2(0.194, 0.435),
      new THREE.Vector2(0.174, 0.495),
      new THREE.Vector2(0.115, 0.535),
      new THREE.Vector2(0.066, 0.55),
      new THREE.Vector2(0.001, 0.55)
    ];

    // Torso: 'coat' (mid-thigh draped coat/cardigan)
    const coatPts = [
      new THREE.Vector2(0.001, -0.24),
      new THREE.Vector2(0.198, -0.235),
      new THREE.Vector2(0.218, -0.18),
      new THREE.Vector2(0.200, -0.04),
      new THREE.Vector2(0.182, 0.11),
      new THREE.Vector2(0.164, 0.23),
      new THREE.Vector2(0.182, 0.35),
      new THREE.Vector2(0.198, 0.44),
      new THREE.Vector2(0.176, 0.50),
      new THREE.Vector2(0.118, 0.538),
      new THREE.Vector2(0.068, 0.552),
      new THREE.Vector2(0.001, 0.552)
    ];

    // Torso: 'dress' bodice
    const bodicePts = [
      new THREE.Vector2(0.001, 0.04),
      new THREE.Vector2(0.132, 0.05),
      new THREE.Vector2(0.140, 0.15),
      new THREE.Vector2(0.164, 0.30),
      new THREE.Vector2(0.176, 0.42),
      new THREE.Vector2(0.160, 0.485),
      new THREE.Vector2(0.106, 0.525),
      new THREE.Vector2(0.062, 0.542),
      new THREE.Vector2(0.001, 0.542)
    ];

    // Flared A-line skirt (from waist y=0.14 down to calf y=-0.39)
    const skirtPts = [
      new THREE.Vector2(0.001, -0.37),
      new THREE.Vector2(0.268, -0.38),
      new THREE.Vector2(0.278, -0.33),
      new THREE.Vector2(0.242, -0.19),
      new THREE.Vector2(0.196, -0.04),
      new THREE.Vector2(0.152, 0.08),
      new THREE.Vector2(0.138, 0.15),
      new THREE.Vector2(0.001, 0.15)
    ];

    // Curved straw hat (Lathe profile)
    const strawHatPts = [
      new THREE.Vector2(0.001, 0.118),
      new THREE.Vector2(0.095, 0.112),
      new THREE.Vector2(0.150, 0.082),
      new THREE.Vector2(0.162, 0.025),
      new THREE.Vector2(0.166, 0.0),
      new THREE.Vector2(0.255, -0.012),
      new THREE.Vector2(0.322, -0.036),
      new THREE.Vector2(0.338, -0.048)
    ];

    // Curved watering can body
    const canBodyPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.095, 0.0),
      new THREE.Vector2(0.112, 0.02),
      new THREE.Vector2(0.104, 0.15),
      new THREE.Vector2(0.088, 0.215),
      new THREE.Vector2(0.068, 0.228),
      new THREE.Vector2(0.060, 0.215)
    ];

    // Smooth terracotta pot
    const potPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.13, 0.0),
      new THREE.Vector2(0.16, 0.10),
      new THREE.Vector2(0.195, 0.24),
      new THREE.Vector2(0.215, 0.265),
      new THREE.Vector2(0.215, 0.305),
      new THREE.Vector2(0.192, 0.305),
      new THREE.Vector2(0.180, 0.255)
    ];

    // Smooth cat torso (revolved along Y, rotated +90 deg X so snout axis is +Z)
    const catBodyPts = [
      new THREE.Vector2(0.001, -0.255),
      new THREE.Vector2(0.072, -0.242),
      new THREE.Vector2(0.116, -0.190),
      new THREE.Vector2(0.128, -0.085),
      new THREE.Vector2(0.122, 0.035),
      new THREE.Vector2(0.114, 0.145),
      new THREE.Vector2(0.095, 0.220),
      new THREE.Vector2(0.056, 0.258),
      new THREE.Vector2(0.001, 0.265)
    ];
    const catBodyGeo = new THREE.LatheGeometry(catBodyPts, 14);
    catBodyGeo.rotateX(Math.PI / 2);

    // Smooth tapered cat leg (pivot y=0 down to ankle y=-0.185)
    const catLegPts = [
      new THREE.Vector2(0.001, 0.034),
      new THREE.Vector2(0.032, 0.022),
      new THREE.Vector2(0.038, -0.02),
      new THREE.Vector2(0.031, -0.09),
      new THREE.Vector2(0.025, -0.165),
      new THREE.Vector2(0.023, -0.185),
      new THREE.Vector2(0.001, -0.192)
    ];

    // Hair ponytail teardrop
    const ponyPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.044, -0.015),
      new THREE.Vector2(0.056, -0.065),
      new THREE.Vector2(0.048, -0.135),
      new THREE.Vector2(0.028, -0.205),
      new THREE.Vector2(0.008, -0.248),
      new THREE.Vector2(0.001, -0.255)
    ];

    const shadowGeo = new THREE.PlaneGeometry(0.72, 0.72);
    shadowGeo.rotateX(-Math.PI / 2);

    const catShadowGeo = new THREE.PlaneGeometry(0.56, 0.74);
    catShadowGeo.rotateX(-Math.PI / 2);

    return {
      leg: new THREE.LatheGeometry(legPts, 10),
      thigh: new THREE.LatheGeometry(thighPts, 10),
      shin: new THREE.LatheGeometry(shinPts, 10),
      arm: new THREE.LatheGeometry(armPts, 9),
      shortSleeve: new THREE.LatheGeometry(sleevePts, 10),
      longSleeve: new THREE.LatheGeometry(longSleevePts, 10),
      jacket: new THREE.LatheGeometry(jacketPts, 14),
      coat: new THREE.LatheGeometry(coatPts, 14),
      bodice: new THREE.LatheGeometry(bodicePts, 14),
      skirt: new THREE.LatheGeometry(skirtPts, 16),
      strawHat: new THREE.LatheGeometry(strawHatPts, 20),
      canBody: new THREE.LatheGeometry(canBodyPts, 14),
      pot: new THREE.LatheGeometry(potPts, 14),
      catBody: catBodyGeo,
      catLeg: new THREE.LatheGeometry(catLegPts, 9),
      ponytail: new THREE.LatheGeometry(ponyPts, 10),
      shoe: new THREE.SphereGeometry(0.062, 10, 8),
      hand: new THREE.SphereGeometry(0.041, 8, 6),
      shoulder: new THREE.SphereGeometry(0.066, 9, 7),
      neck: new THREE.CylinderGeometry(0.046, 0.056, 0.115, 10),
      head: new THREE.SphereGeometry(0.142, 16, 12),
      ear: new THREE.SphereGeometry(0.028, 7, 6),
      eye: new THREE.SphereGeometry(0.0155, 8, 6),
      blush: new THREE.SphereGeometry(0.025, 8, 6),
      nose: new THREE.SphereGeometry(0.015, 7, 6),
      hairCap: new THREE.SphereGeometry(0.150, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairBack: new THREE.SphereGeometry(0.148, 12, 10),
      bang: new THREE.SphereGeometry(0.058, 8, 6),
      bun: new THREE.SphereGeometry(0.072, 10, 8),
      hatBand: new THREE.TorusGeometry(0.163, 0.016, 8, 20),
      collar: new THREE.TorusGeometry(0.095, 0.024, 8, 16),
      belt: new THREE.TorusGeometry(0.146, 0.018, 7, 18),
      shadow: shadowGeo,
      catShadow: catShadowGeo,
      catHead: new THREE.SphereGeometry(0.118, 16, 12),
      catEar: new THREE.ConeGeometry(0.044, 0.088, 10),
      catInnerEar: new THREE.ConeGeometry(0.026, 0.058, 8),
      catPaw: new THREE.SphereGeometry(0.032, 9, 7),
      catPatch: new THREE.SphereGeometry(0.105, 10, 8),
      catTailSeg: new THREE.CylinderGeometry(0.022, 0.025, 0.088, 8),
      catTailTip: new THREE.SphereGeometry(0.023, 8, 6),
      drop: new THREE.SphereGeometry(0.016, 6, 5),
      leaf: new THREE.SphereGeometry(0.115, 9, 7),
      blossom: new THREE.SphereGeometry(0.055, 8, 7)
    };
  }

  // Build one smooth sculpted human character (local y=0 at soles of shoes, facing +Z)
  function buildSculptedHuman(geos, shadowMat, cfg) {
    const root = new THREE.Group();
    const sc = cfg.scale || 1.0;

    // Soft contact shadow directly under feet
    const shadow = new THREE.Mesh(geos.shadow, shadowMat);
    shadow.position.y = 0.018;
    shadow.scale.set(cfg.shadowScale || 1.0, 1, cfg.shadowScale || 1.0);
    shadow.renderOrder = 1;
    root.add(shadow);

    const bodyScale = new THREE.Group();
    bodyScale.scale.setScalar(sc);
    root.add(bodyScale);

    const skinMat = makeMat(cfg.skin || 0xf3d1b7, 0.86);
    const topMat = makeMat(cfg.top || 0x4c6f82, 0.84);
    const bottomMat = makeMat(cfg.bottom || 0x3b4450, 0.88);
    const shoeMat = makeMat(cfg.shoe || 0x5c4332, 0.56);
    const soleMat = makeMat(0xece6da, 0.84);
    const hairMat = makeMat(cfg.hair || 0x2c2420, 0.82);
    const accentMat = makeMat(cfg.accent || 0xd67c63, 0.8);
    const eyeMat = makeMat(0x1f1d1c, 0.18, 0.05);
    const blushMat = makeMat(0xeda3a0, 0.9, 0.0, { transparent: true, opacity: 0.42 });

    const hipY = cfg.seated ? 0.44 : 0.78;
    let leftLeg = null;
    let rightLeg = null;

    if (cfg.seated) {
      // Natural seated pose: thighs horizontal (+Z), calves vertical down to shoes resting at y=0
      [-0.095, 0.095].forEach((lx) => {
        const hipPivot = new THREE.Group();
        hipPivot.position.set(lx, hipY, 0.02);
        const thigh = new THREE.Mesh(geos.thigh, cfg.style === 'dress' ? skinMat : bottomMat);
        thigh.rotation.x = -Math.PI / 2;
        hipPivot.add(thigh);

        const shinPivot = new THREE.Group();
        shinPivot.position.set(0, -0.02, 0.36);
        const shin = new THREE.Mesh(geos.shin, cfg.style === 'dress' ? skinMat : bottomMat);
        shinPivot.add(shin);

        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(0, -0.384, 0.036);
        const shoe = new THREE.Mesh(geos.shoe, shoeMat);
        shoe.scale.set(0.88, 0.58, 1.56);
        shoeGroup.add(shoe);
        const sole = new THREE.Mesh(geos.shoe, soleMat);
        sole.position.y = -0.016;
        sole.scale.set(0.90, 0.32, 1.58);
        shoeGroup.add(sole);
        shinPivot.add(shoeGroup);

        hipPivot.add(shinPivot);
        bodyScale.add(hipPivot);
      });
    } else {
      const makeLeg = (lx) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, hipY, 0);
        const legMesh = new THREE.Mesh(geos.leg, cfg.style === 'dress' ? skinMat : bottomMat);
        pivot.add(legMesh);

        // Rounded ankle sock hint if dress
        if (cfg.style === 'dress') {
          const sock = new THREE.Mesh(geos.collar, makeMat(0xf4efe6, 0.88));
          sock.rotation.x = Math.PI / 2;
          sock.scale.set(0.45, 0.45, 0.8);
          sock.position.y = -0.68;
          pivot.add(sock);
        }

        // Rounded shoe resting exactly at y = -0.78 -> world local y = 0.000
        const shoeGroup = new THREE.Group();
        shoeGroup.position.set(0, -0.744, 0.035);
        const shoe = new THREE.Mesh(geos.shoe, shoeMat);
        shoe.scale.set(0.88, 0.58, 1.56);
        shoeGroup.add(shoe);
        const sole = new THREE.Mesh(geos.shoe, soleMat);
        sole.position.y = -0.016;
        sole.scale.set(0.90, 0.32, 1.58);
        shoeGroup.add(sole);
        pivot.add(shoeGroup);
        return pivot;
      };
      leftLeg = makeLeg(-0.095);
      rightLeg = makeLeg(0.095);
      bodyScale.add(leftLeg, rightLeg);
    }

    // Torso pivot (breathes & gently bobs during walk without lifting root group off ground!)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, cfg.seated ? 0.46 : 0.78, 0);
    bodyScale.add(torsoGroup);

    if (cfg.style === 'dress') {
      const bodice = new THREE.Mesh(geos.bodice, topMat);
      torsoGroup.add(bodice);
      const skirt = new THREE.Mesh(geos.skirt, bottomMat);
      if (cfg.seated) {
        // Softly drape skirt over seated thighs
        skirt.scale.set(1.06, 0.52, 1.24);
        skirt.position.set(0, 0.02, 0.16);
        skirt.rotation.x = -0.58;
      }
      torsoGroup.add(skirt);
      const belt = new THREE.Mesh(geos.belt, accentMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.145;
      torsoGroup.add(belt);
    } else if (cfg.style === 'coat') {
      const coat = new THREE.Mesh(geos.coat, topMat);
      if (cfg.seated) {
        coat.scale.set(1.04, 0.84, 1.12);
        coat.position.y = 0.09;
      }
      torsoGroup.add(coat);
      const innerShirt = new THREE.Mesh(geos.bodice, makeMat(cfg.inner || 0xf4efe4, 0.86));
      innerShirt.scale.set(0.92, 0.96, 1.05);
      innerShirt.position.z = 0.022;
      torsoGroup.add(innerShirt);
      const belt = new THREE.Mesh(geos.belt, accentMat);
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(1.16, 1.12, 0.9);
      belt.position.y = 0.21;
      torsoGroup.add(belt);
    } else {
      const jacket = new THREE.Mesh(geos.jacket, topMat);
      torsoGroup.add(jacket);
      if (cfg.apron) {
        const apron = new THREE.Mesh(geos.skirt, makeMat(cfg.apron, 0.88));
        apron.scale.set(0.76, 0.82, 0.72);
        apron.position.set(0, 0.06, 0.055);
        torsoGroup.add(apron);
      }
    }

    // Soft collar or cozy neckerchief
    const collar = new THREE.Mesh(geos.collar, cfg.scarf ? accentMat : makeMat(cfg.inner || 0xf3eee3, 0.86));
    collar.rotation.x = Math.PI / 2 + 0.06;
    collar.position.set(0, 0.535, 0.008);
    if (cfg.scarf) {
      collar.scale.set(1.25, 1.18, 1.45);
      const tail = new THREE.Mesh(geos.bang, accentMat);
      tail.scale.set(0.55, 1.85, 0.35);
      tail.position.set(0.055, 0.44, 0.145);
      tail.rotation.set(0.28, 0, -0.18);
      torsoGroup.add(tail);
    }
    torsoGroup.add(collar);

    // Optional rounded crossbody satchel/bag
    if (cfg.bag) {
      const strap = new THREE.Mesh(geos.belt, makeMat(cfg.bag, 0.74));
      strap.scale.set(1.38, 1.85, 0.45);
      strap.position.set(0, 0.28, 0.015);
      strap.rotation.set(0.08, 0.18, 0.62);
      torsoGroup.add(strap);
      const pouch = new THREE.Mesh(geos.head, makeMat(cfg.bag, 0.68));
      pouch.scale.set(0.78, 0.68, 0.42);
      pouch.position.set(0.185, 0.04, 0.025);
      pouch.rotation.z = -0.12;
      torsoGroup.add(pouch);
    }

    // Articulated rounded shoulder arms
    const makeArm = (sx) => {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0.455, 0);
      const cap = new THREE.Mesh(geos.shoulder, topMat);
      pivot.add(cap);
      const arm = new THREE.Mesh(geos.arm, skinMat);
      pivot.add(arm);
      const sleeve = new THREE.Mesh(cfg.shortSleeve ? geos.shortSleeve : geos.longSleeve, topMat);
      pivot.add(sleeve);
      const hand = new THREE.Mesh(geos.hand, skinMat);
      hand.position.set(0, -0.47, 0.012);
      hand.scale.set(0.84, 1.12, 0.76);
      pivot.add(hand);
      return pivot;
    };
    const leftArm = makeArm(-0.205);
    const rightArm = makeArm(0.205);
    torsoGroup.add(leftArm, rightArm);

    // Optional rounded vintage camera hanging on chest for Mei
    if (cfg.camera) {
      const cStrap = new THREE.Mesh(geos.belt, makeMat(0x2a2522, 0.78));
      cStrap.scale.set(0.95, 1.45, 0.35);
      cStrap.position.set(0, 0.36, 0.07);
      cStrap.rotation.x = 0.75;
      torsoGroup.add(cStrap);
      const camBody = new THREE.Mesh(geos.shoe, makeMat(0x2e3136, 0.45, 0.2));
      camBody.scale.set(0.95, 0.85, 0.58);
      camBody.position.set(0, 0.27, 0.195);
      torsoGroup.add(camBody);
      const lens = new THREE.Mesh(geos.eye, makeMat(0x7aa4b8, 0.18, 0.65));
      lens.scale.set(1.9, 1.9, 1.4);
      lens.position.set(0, 0.27, 0.232);
      torsoGroup.add(lens);
    }

    // Neck + Spherical Head group (turns gently toward player)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.555, 0);
    torsoGroup.add(headPivot);

    const neck = new THREE.Mesh(geos.neck, skinMat);
    neck.position.y = 0.035;
    headPivot.add(neck);

    const head = new THREE.Mesh(geos.head, skinMat);
    head.position.y = 0.17;
    head.scale.set(0.96, 1.03, 0.98);
    headPivot.add(head);

    // Soft rounded ears
    [-0.132, 0.132].forEach((ex) => {
      const ear = new THREE.Mesh(geos.ear, skinMat);
      ear.position.set(ex, 0.165, -0.005);
      ear.scale.set(0.65, 1.05, 0.85);
      headPivot.add(ear);
    });

    // Glossy cozy eyes, subtle nose, soft rosy cheeks
    [-0.047, 0.047].forEach((ex) => {
      const eye = new THREE.Mesh(geos.eye, eyeMat);
      eye.position.set(ex, 0.176, 0.128);
      headPivot.add(eye);
      const blush = new THREE.Mesh(geos.blush, blushMat);
      blush.position.set(ex * 1.42, 0.140, 0.118);
      blush.scale.set(1.15, 0.68, 0.45);
      headPivot.add(blush);
    });
    const nose = new THREE.Mesh(geos.nose, skinMat);
    nose.position.set(0, 0.156, 0.142);
    nose.scale.set(0.9, 0.8, 1.0);
    headPivot.add(nose);

    // Subtle sculpted smile arc
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.022, 0.0042, 6, 12, Math.PI * 0.72),
      makeMat(0x9b5a4e, 0.8)
    );
    smile.position.set(0, 0.138, 0.136);
    smile.rotation.set(0.18, 0, Math.PI * 1.14);
    headPivot.add(smile);

    // Sculpted hair cap + varied hair styles
    const hairStyle = cfg.hairStyle || 'short';
    const hairCap = new THREE.Mesh(geos.hairCap, hairMat);
    hairCap.position.set(0, 0.180, -0.006);
    hairCap.scale.set(0.98, 1.02, 1.01);
    headPivot.add(hairCap);

    // Smooth back dome so nape has soft silhouette
    const hairBack = new THREE.Mesh(geos.hairBack, hairMat);
    hairBack.position.set(0, 0.175, -0.036);
    hairBack.scale.set(0.93, 0.94, 0.86);
    headPivot.add(hairBack);

    // Soft layered forehead bangs
    [-0.068, -0.015, 0.048].forEach((bx, i) => {
      const bang = new THREE.Mesh(geos.bang, hairMat);
      bang.position.set(bx, 0.258 - (i === 1 ? 0.008 : 0), 0.105);
      bang.scale.set(1.0, 0.72, 0.78);
      bang.rotation.set(0.45, bx * 2.1, -bx * 1.4);
      headPivot.add(bang);
    });

    let ponytail = null;
    if (hairStyle === 'bob') {
      [-0.102, 0.102].forEach((hx) => {
        const side = new THREE.Mesh(geos.bun, hairMat);
        side.position.set(hx, 0.135, -0.012);
        side.scale.set(0.82, 1.38, 1.15);
        headPivot.add(side);
      });
      const backBob = new THREE.Mesh(geos.bun, hairMat);
      backBob.position.set(0, 0.115, -0.108);
      backBob.scale.set(1.65, 1.15, 0.82);
      headPivot.add(backBob);
    } else if (hairStyle === 'bun' || hairStyle === 'elder') {
      const bun = new THREE.Mesh(geos.bun, hairMat);
      bun.position.set(0, hairStyle === 'elder' ? 0.21 : 0.265, -0.145);
      bun.scale.set(0.98, 0.94, 0.94);
      headPivot.add(bun);
      const tie = new THREE.Mesh(geos.collar, accentMat);
      tie.position.set(0, hairStyle === 'elder' ? 0.21 : 0.265, -0.112);
      tie.rotation.x = Math.PI / 2 - 0.35;
      tie.scale.set(0.56, 0.56, 0.75);
      headPivot.add(tie);
    } else if (hairStyle === 'ponytail') {
      ponytail = new THREE.Group();
      ponytail.position.set(0, 0.225, -0.138);
      const tie = new THREE.Mesh(geos.collar, accentMat);
      tie.scale.set(0.46, 0.46, 0.75);
      ponytail.add(tie);
      const tail = new THREE.Mesh(geos.ponytail, hairMat);
      tail.rotation.x = 0.26;
      ponytail.add(tail);
      headPivot.add(ponytail);
    }

    // Optional curved hats
    if (cfg.hat === 'straw') {
      const hatMat = makeMat(0xe6cf9b, 0.88, 0.0, { side: THREE.DoubleSide });
      const hat = new THREE.Mesh(geos.strawHat, hatMat);
      hat.position.set(0, 0.258, -0.008);
      hat.rotation.set(-0.08, 0, 0.02);
      headPivot.add(hat);
      const band = new THREE.Mesh(geos.hatBand, makeMat(cfg.hatBand || 0xc8553d, 0.78));
      band.rotation.x = Math.PI / 2 - 0.08;
      band.position.set(0, 0.278, -0.008);
      headPivot.add(band);
    } else if (cfg.hat === 'cap') {
      const capMat = makeMat(cfg.hatColor || 0x2c4254, 0.85);
      const dome = new THREE.Mesh(geos.hairCap, capMat);
      dome.position.set(0, 0.195, -0.004);
      dome.scale.set(1.06, 0.96, 1.07);
      headPivot.add(dome);
      const visor = new THREE.Mesh(geos.shoe, capMat);
      visor.scale.set(1.95, 0.22, 1.35);
      visor.position.set(0, 0.252, 0.145);
      visor.rotation.x = 0.16;
      headPivot.add(visor);
    } else if (cfg.hat === 'beret') {
      const beretMat = makeMat(cfg.hatColor || 0x324762, 0.88);
      const beret = new THREE.Mesh(geos.bun, beretMat);
      beret.scale.set(2.45, 0.76, 2.38);
      beret.position.set(0.022, 0.292, -0.015);
      beret.rotation.set(-0.09, 0.1, -0.18);
      headPivot.add(beret);
      const pip = new THREE.Mesh(geos.nose, beretMat);
      pip.position.set(0.032, 0.348, -0.022);
      headPivot.add(pip);
    }

    return { root, torsoGroup, headPivot, leftLeg, rightLeg, leftArm, rightArm, ponytail };
  }

  // Build smooth roaming calico street cat "Mikan" (local y=0 at paw bottoms, facing +Z)
  function buildMikan(geos, shadowMat) {
    const root = new THREE.Group();

    const shadow = new THREE.Mesh(geos.catShadow, shadowMat);
    shadow.position.y = 0.012;
    shadow.renderOrder = 1;
    root.add(shadow);

    const creamMat = makeMat(0xf7eee0, 0.88);
    const gingerMat = makeMat(0xdf7b38, 0.86);
    const darkMat = makeMat(0x363840, 0.85);
    const pinkMat = makeMat(0xeb9ca2, 0.78);
    const collarMat = makeMat(0xc94238, 0.62);
    const bellMat = makeMat(0xe8bd52, 0.28, 0.78);
    const eyeMat = makeMat(0x527a46, 0.16, 0.08);
    const pupilMat = makeMat(0x16191a, 0.12);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const whiskerMat = makeMat(0xf8f5ef, 0.6);

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    // Smooth plump cream torso
    const torso = new THREE.Mesh(geos.catBody, creamMat);
    torso.position.set(0, 0.228, 0);
    bodyGroup.add(torso);

    // Smooth fluffy chest puff
    const chest = new THREE.Mesh(geos.catPatch, creamMat);
    chest.scale.set(0.84, 0.82, 0.78);
    chest.position.set(0, 0.22, 0.175);
    bodyGroup.add(chest);

    // Calico smooth fur patches (ginger + charcoal on rounded back & flanks)
    const patchDefs = [
      { m: gingerMat, p: [-0.056, 0.275, 0.075], s: [0.76, 0.66, 0.92] },
      { m: darkMat, p: [0.062, 0.272, -0.045], s: [0.74, 0.68, 0.96] },
      { m: gingerMat, p: [-0.042, 0.268, -0.155], s: [0.78, 0.72, 0.84] },
      { m: darkMat, p: [0.052, 0.258, 0.125], s: [0.58, 0.56, 0.68] }
    ];
    patchDefs.forEach((pd) => {
      const p = new THREE.Mesh(geos.catPatch, pd.m);
      p.position.set(pd.p[0], pd.p[1], pd.p[2]);
      p.scale.set(pd.s[0], pd.s[1], pd.s[2]);
      bodyGroup.add(p);
    });

    // Red collar + golden bell at throat
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.013, 8, 18), collarMat);
    collar.position.set(0, 0.268, 0.195);
    collar.rotation.x = Math.PI / 2 - 0.35;
    bodyGroup.add(collar);
    const bell = new THREE.Mesh(geos.nose, bellMat);
    bell.position.set(0, 0.225, 0.262);
    bell.scale.setScalar(1.35);
    bodyGroup.add(bell);

    // Head pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.305, 0.228);
    bodyGroup.add(headPivot);

    const head = new THREE.Mesh(geos.catHead, creamMat);
    head.scale.set(1.08, 0.93, 0.98);
    headPivot.add(head);

    // Classic asymmetric calico head markings
    const hPatchL = new THREE.Mesh(geos.catPatch, gingerMat);
    hPatchL.scale.set(0.68, 0.62, 0.72);
    hPatchL.position.set(-0.052, 0.045, 0.002);
    headPivot.add(hPatchL);
    const hPatchR = new THREE.Mesh(geos.catPatch, darkMat);
    hPatchR.scale.set(0.60, 0.56, 0.68);
    hPatchR.position.set(0.054, 0.048, -0.006);
    headPivot.add(hPatchR);

    // Pointed ears with pink inner ear
    const ears = [];
    [-0.072, 0.072].forEach((ex, idx) => {
      const ep = new THREE.Group();
      ep.position.set(ex, 0.095, 0.002);
      ep.rotation.set(0.18, idx === 0 ? 0.16 : -0.16, idx === 0 ? 0.24 : -0.24);
      const outer = new THREE.Mesh(geos.catEar, idx === 0 ? gingerMat : darkMat);
      outer.scale.set(1.0, 1.0, 0.62);
      ep.add(outer);
      const inner = new THREE.Mesh(geos.catInnerEar, pinkMat);
      inner.position.set(0, -0.006, 0.015);
      inner.scale.set(0.85, 0.92, 0.45);
      ep.add(inner);
      headPivot.add(ep);
      ears.push(ep);
    });

    // Cute muzzle puffs & tiny pink nose
    [-0.022, 0.022].forEach((mx) => {
      const puff = new THREE.Mesh(geos.nose, creamMat);
      puff.position.set(mx, -0.022, 0.104);
      puff.scale.set(1.65, 1.25, 1.25);
      headPivot.add(puff);
    });
    const nose = new THREE.Mesh(geos.nose, pinkMat);
    nose.position.set(0, -0.008, 0.122);
    nose.scale.set(1.0, 0.72, 0.78);
    headPivot.add(nose);

    // Glossy green-amber eyes + pupils + bright catchlights
    [-0.046, 0.046].forEach((ex) => {
      const iris = new THREE.Mesh(geos.eye, eyeMat);
      iris.position.set(ex, 0.018, 0.098);
      iris.scale.set(1.22, 1.22, 0.85);
      headPivot.add(iris);
      const pupil = new THREE.Mesh(geos.eye, pupilMat);
      pupil.position.set(ex, 0.018, 0.106);
      pupil.scale.set(0.55, 0.92, 0.5);
      headPivot.add(pupil);
      const shine = new THREE.Mesh(geos.eye, shineMat);
      shine.position.set(ex - 0.006, 0.025, 0.112);
      shine.scale.set(0.28, 0.28, 0.28);
      headPivot.add(shine);
    });

    // Delicate whiskers
    const whiskerGeo = new THREE.CylinderGeometry(0.0014, 0.0008, 0.088, 4);
    whiskerGeo.rotateZ(Math.PI / 2);
    [-1, 1].forEach((side) => {
      [-0.14, 0.0, 0.14].forEach((ang, wi) => {
        const w = new THREE.Mesh(whiskerGeo, whiskerMat);
        w.position.set(side * 0.082, -0.018 - wi * 0.007, 0.096);
        w.rotation.set(0, side * -0.18, side * ang);
        headPivot.add(w);
      });
    });

    // 4 animated legs (pivots at y=0.21; bottom of paw spheres hits local y=0.000 exactly!)
    const legSpecs = [
      { x: -0.068, z: 0.148, m: creamMat, phase: 0 },
      { x: 0.068, z: 0.148, m: gingerMat, phase: Math.PI },
      { x: -0.072, z: -0.155, m: darkMat, phase: Math.PI },
      { x: 0.072, z: -0.155, m: creamMat, phase: 0 }
    ];
    const legs = legSpecs.map((ls) => {
      const p = new THREE.Group();
      p.position.set(ls.x, 0.21, ls.z);
      const limb = new THREE.Mesh(geos.catLeg, ls.m);
      p.add(limb);
      const paw = new THREE.Mesh(geos.catPaw, creamMat);
      paw.position.set(0, -0.185, 0.014);
      paw.scale.set(0.96, 0.78, 1.18);
      p.add(paw);
      bodyGroup.add(p);
      return { pivot: p, phase: ls.phase };
    });

    // Multi-segment curved swaying calico tail (5 nested pivots)
    const tailMats = [creamMat, gingerMat, darkMat, gingerMat, creamMat];
    const tailSegs = [];
    let parent = bodyGroup;
    for (let i = 0; i < 5; i++) {
      const tp = new THREE.Group();
      if (i === 0) tp.position.set(0, 0.275, -0.228);
      else tp.position.set(0, 0.082, 0);
      const sScale = 1 - i * 0.085;
      const seg = new THREE.Mesh(geos.catTailSeg, tailMats[i]);
      seg.position.y = 0.042;
      seg.scale.set(sScale, 1.0, sScale);
      tp.add(seg);
      if (i === 4) {
        const tip = new THREE.Mesh(geos.catTailTip, creamMat);
        tip.position.y = 0.085;
        tip.scale.setScalar(sScale * 1.04);
        tp.add(tip);
      }
      parent.add(tp);
      tailSegs.push(tp);
      parent = tp;
    }

    return { root, bodyGroup, headPivot, ears, legs, tailSegs };
  }

  // Build potted hydrangeas cluster for the elderly gardener
  function buildHydrangeaCluster(geos, x, z) {
    const g = new THREE.Group();
    g.position.set(x, groundY(x, z), z);

    const potMat = makeMat(0xb86c4e, 0.86);
    const soilMat = makeMat(0x4b3b2e, 0.96);
    const leafMat1 = makeMat(0x3f6e44, 0.84);
    const leafMat2 = makeMat(0x528250, 0.82);
    const flowerCols = [0x8eb8e5, 0xa8a4e2, 0xebb2cb];

    const potOffsets = [
      { ox: 0.0, oz: 0.0, sc: 1.08, c: 0 },
      { ox: 0.42, oz: -0.26, sc: 0.92, c: 1 },
      { ox: -0.24, oz: 0.40, sc: 0.86, c: 2 }
    ];
    potOffsets.forEach((po, idx) => {
      const pg = new THREE.Group();
      pg.position.set(po.ox, 0, po.oz);
      pg.scale.setScalar(po.sc);

      const pot = new THREE.Mesh(geos.pot, potMat);
      pg.add(pot);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.17, 0.03, 12), soilMat);
      soil.position.y = 0.255;
      pg.add(soil);

      // Rounded leafy mound
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + idx * 0.4;
        const leaf = new THREE.Mesh(geos.leaf, i % 2 === 0 ? leafMat1 : leafMat2);
        leaf.position.set(Math.cos(a) * 0.11, 0.34 + (i % 2) * 0.04, Math.sin(a) * 0.11);
        leaf.scale.set(1.15, 0.78, 0.95);
        pg.add(leaf);
      }
      // Hydrangea blossom clusters
      const fMat = makeMat(flowerCols[po.c], 0.8);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + idx;
        const r = i === 0 ? 0.0 : 0.11;
        const fl = new THREE.Mesh(geos.blossom, fMat);
        fl.position.set(Math.cos(a) * r, 0.44 + (i === 0 ? 0.055 : 0.0), Math.sin(a) * r);
        fl.scale.set(1.12, 0.95, 1.12);
        pg.add(fl);
      }
      g.add(pg);
    });
    return g;
  }

  // Build curved watering can + animated droplet stream attached to gardener hand
  function buildWateringCan(geos) {
    const can = new THREE.Group();
    const metalMat = makeMat(0x528878, 0.36, 0.42);
    const roseMat = makeMat(0xc9a86a, 0.34, 0.65);

    const body = new THREE.Mesh(geos.canBody, metalMat);
    body.position.y = -0.10;
    can.add(body);

    // Curved top handle using TubeGeometry
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.105, -0.045),
      new THREE.Vector3(0, 0.185, -0.03),
      new THREE.Vector3(0, 0.195, -0.125),
      new THREE.Vector3(0, 0.055, -0.175),
      new THREE.Vector3(0, -0.04, -0.105)
    ]);
    can.add(new THREE.Mesh(new THREE.TubeGeometry(hCurve, 12, 0.011, 7, false), metalMat));

    // Curved spout extending forward (+Z)
    const sCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.05, 0.095),
      new THREE.Vector3(0, 0.01, 0.185),
      new THREE.Vector3(0, 0.085, 0.285),
      new THREE.Vector3(0, 0.11, 0.34)
    ]);
    can.add(new THREE.Mesh(new THREE.TubeGeometry(sCurve, 10, 0.016, 8, false), metalMat));

    const rose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), roseMat);
    rose.position.set(0, 0.115, 0.352);
    rose.scale.set(1.0, 1.0, 0.68);
    rose.rotation.x = 0.55;
    can.add(rose);

    // Spout tip marker in local space
    const spoutTip = new THREE.Object3D();
    spoutTip.position.set(0, 0.105, 0.365);
    can.add(spoutTip);

    return { can, spoutTip };
  }

  // Build draped coiled fishing net prop for West Pier fisherman
  function buildFishingNetProp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, groundY(x, z), z);

    const netMat = makeMat(0x4d6b62, 0.92);
    const ropeMat = makeMat(0xbfa273, 0.9);
    const floatMat = makeMat(0xd96e43, 0.72);

    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 10), netMat);
    mound.scale.set(1.18, 0.42, 0.95);
    mound.position.y = 0.12;
    g.add(mound);

    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24 + i * 0.085, 0.024, 7, 18), ropeMat);
      coil.rotation.x = Math.PI / 2 + (i % 2 ? 0.12 : -0.08);
      coil.position.set(-0.08 + i * 0.04, 0.06 + i * 0.035, 0.04);
      g.add(coil);
    }

    // Smooth cork/orange buoys along net edge
    [[0.44, 0.08, 0.16], [0.22, 0.14, 0.38], [-0.36, 0.08, 0.24], [0.12, 0.28, -0.06]].forEach(([fx, fy, fz]) => {
      const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), floatMat);
      buoy.scale.set(1.2, 0.85, 0.85);
      buoy.position.set(fx, fy, fz);
      g.add(buoy);
    });
    return g;
  }

  // Build smooth open book held by the peaceful seated reader
  function buildOpenBook() {
    const book = new THREE.Group();
    const coverMat = makeMat(0x526b82, 0.78);
    const pageMat = makeMat(0xf7f1e1, 0.86, 0.0, { side: THREE.DoubleSide });

    const leftCover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.19, 8, 1, true, 0, Math.PI * 0.32), coverMat);
    leftCover.rotation.z = Math.PI / 2;
    leftCover.rotation.y = Math.PI;
    leftCover.position.set(-0.01, -0.02, 0);
    book.add(leftCover);

    const pGeo = new THREE.SphereGeometry(0.125, 10, 6, 0, Math.PI * 0.48, 0.4, Math.PI * 0.42);
    const leftPage = new THREE.Mesh(pGeo, pageMat);
    leftPage.rotation.set(Math.PI * 0.18, -Math.PI * 0.48, -0.25);
    leftPage.position.set(-0.095, 0.0, -0.01);
    leftPage.scale.set(1.0, 1.35, 0.55);
    book.add(leftPage);

    const rightPage = new THREE.Mesh(pGeo, pageMat);
    rightPage.rotation.set(Math.PI * 0.18, -Math.PI * 0.52, 0.25);
    rightPage.position.set(0.095, 0.0, -0.01);
    rightPage.scale.set(1.0, 1.35, 0.55);
    book.add(rightPage);

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.21, 8), coverMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, -0.018, 0);
    book.add(spine);

    return book;
  }

  function build(scene) {
    const geos = createSharedGeos();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: PT && PT.contactShadowTex ? PT.contactShadowTex() : null,
      color: PT && PT.contactShadowTex ? 0xffffff : 0x182228,
      transparent: true,
      opacity: PT && PT.contactShadowTex ? 0.68 : 0.32,
      depthWrite: false
    });

    const npcRoot = new THREE.Group();
    npcRoot.name = 'TownNPCs';
    scene.add(npcRoot);

    // 12 Walking NPCs — ALL routes verified CLEAR of Kissaten Nagisa (X=-12..-4.4, Z=-8..-0.6)
    // and Bunbougu Umibe (X=4.4..12, Z=-8..-0.6). Central Street strictly uses X = ±2.8!
    const walkerDefs = [
      {
        name: 'Aoi', speed: 1.32, scale: 0.96,
        route: [[-2.8, -17.5], [-2.8, -8.5], [-2.8, 1.2], [-2.8, 10.5], [-2.8, 18.8]],
        cfg: { style: 'dress', top: 0x35506d, bottom: 0xe6e0d4, accent: 0xc85545, hair: 0x26201e, hairStyle: 'bob', bag: 0x8f6242, shortSleeve: false },
        quote: 'The breeze off the crossing always smells like sea salt and fresh coffee!'
      },
      {
        name: 'Haruto', speed: 1.40, scale: 1.04,
        route: [[2.8, 19.2], [2.8, 9.8], [2.8, 0.8], [2.8, -9.0], [2.8, -17.5]],
        cfg: { style: 'coat', top: 0xdfd5c3, inner: 0x566c7a, accent: 0x5b7667, hair: 0x2d241f, hairStyle: 'short', bag: 0x6c4e38, scarf: true },
        quote: 'Picked up a fresh sketchbook at Bunbougu Umibe—the light today is perfection.'
      },
      {
        name: 'Yuki', speed: 1.24, scale: 0.98, loop: true,
        route: [[-2.8, 1.4], [-2.8, -11.5], [-0.8, -15.5], [2.8, -11.5], [2.8, 1.4]],
        cfg: { style: 'dress', top: 0xf4eee2, bottom: 0xc96e57, accent: 0xead8b5, hair: 0x3d2c22, hairStyle: 'bun', hat: 'straw', hatBand: 0x355366, shortSleeve: true },
        quote: 'Kenji-san’s morning pour-over at Kissaten Nagisa is worth every single step.'
      },
      {
        name: 'Sora', speed: 1.56, scale: 0.99,
        route: [[-19.5, 20.6], [-8.0, 20.2], [4.0, 20.6], [18.0, 20.2]],
        cfg: { style: 'jacket', top: 0x5d9992, bottom: 0xebe5d9, shoe: 0x45606e, hair: 0x302420, hairStyle: 'ponytail', accent: 0xe69f5c, shortSleeve: false },
        quote: 'Listen to the tide against the seawall—best afternoon stroll in Shiokaze!'
      },
      {
        name: 'Mei', speed: 1.18, scale: 0.95,
        route: [[12.5, 22.8], [3.2, 22.4], [1.6, 26.2], [0.8, 29.5], [-1.6, 26.0], [-4.8, 22.8]],
        cfg: { style: 'coat', top: 0xe6c86e, inner: 0x36495c, accent: 0x36495c, hair: 0x241f1e, hairStyle: 'bob', hat: 'beret', hatColor: 0x2c4259, camera: true },
        quote: 'When the sun dips low, Quiet Cove turns into pure liquid gold.'
      },
      {
        name: 'Daichi', speed: 1.28, scale: 1.05,
        route: [[-14.2, 21.8], [-18.0, 22.8], [-18.0, 28.5], [-18.0, 33.4]],
        cfg: { style: 'coat', top: 0x39516b, inner: 0xe8e1d5, accent: 0xc29e68, hair: 0x322b26, hairStyle: 'short', hat: 'cap', hatColor: 0x4f5a60 },
        quote: 'Old cedar pier planks hold up nicely when the sea mist keeps them cool.'
      },
      {
        name: 'Natsuki', speed: 1.22, scale: 0.97,
        route: [[12.5, 22.0], [17.0, 23.0], [17.0, 30.2], [17.0, 36.0]],
        cfg: { style: 'dress', top: 0xf1ebd9, bottom: 0x6f8f72, accent: 0xd9a86c, hair: 0x2f2520, hairStyle: 'bun', hat: 'straw', hatBand: 0x5c8070, shortSleeve: true },
        quote: 'From the tip of East Pier you can almost hear the lighthouse gulls laughing.'
      },
      {
        name: 'Ren', speed: 1.26, scale: 1.02,
        route: [[-28.0, 11.1], [-22.0, 11.1], [-16.0, 11.1]],
        cfg: { style: 'coat', top: 0x474e57, inner: 0xdce4ea, accent: 0xa64e44, hair: 0x242120, hairStyle: 'short', scarf: true, bag: 0x4d3b2f },
        quote: 'The green coastal train is right on time—listen for the crossing chime!'
      },
      {
        name: 'Kana', speed: 1.16, scale: 0.95,
        route: [[-4.8, 2.2], [-9.2, 2.6], [-12.8, 2.8]],
        cfg: { style: 'dress', top: 0xf5efe6, bottom: 0xd47d78, accent: 0x6f8c6e, hair: 0x362820, hairStyle: 'bun', shortSleeve: true },
        quote: 'These back-alley hydrangeas always glow twice as bright after sea fog.'
      },
      {
        name: 'Taro', speed: 1.44, scale: 1.03,
        route: [[4.8, 2.2], [10.5, 2.5], [15.8, 2.6]],
        cfg: { style: 'jacket', top: 0x3c5d7a, bottom: 0x2e3c4c, shoe: 0x362d28, hair: 0x2b2420, hairStyle: 'short', hat: 'cap', hatColor: 0x294158, bag: 0x8f5838 },
        quote: 'Two postcards for the harbour and a parcel bound for Bunbougu Umibe!'
      },
      {
        name: 'Fumiko', speed: 0.96, scale: 0.94,
        route: [[-1.3, -18.5], [-1.1, -24.5], [-1.1, -32.0], [-1.1, -39.5], [-2.4, -42.5]],
        cfg: { style: 'coat', top: 0x795d78, inner: 0xf2ebe0, accent: 0xd6b785, hair: 0xd5d2cb, hairStyle: 'elder', scarf: false },
        quote: 'Take the shrine steps slowly—pause halfway and the whole bay opens up.'
      },
      {
        name: 'Kaito', speed: 1.30, scale: 1.02,
        route: [[1.4, -22.5], [1.4, -31.5], [1.4, -40.5], [4.6, -44.2], [0.0, -47.0], [-4.6, -44.2], [1.4, -40.5]],
        cfg: { style: 'jacket', top: 0xc98a4a, bottom: 0x3b4048, accent: 0x4b6a7a, hair: 0x452d20, hairStyle: 'short', scarf: true },
        quote: 'Even the seagulls glide right past eye level up here by the torii gate!'
      }
    ];

    let lastGlobalToast = -10;
    const walkers = walkerDefs.map((def, i) => {
      const startPt = def.route[0];
      const nextPt = def.route[1];
      const rig = buildSculptedHuman(geos, shadowMat, Object.assign({ scale: def.scale }, def.cfg));
      const y = groundY(startPt[0], startPt[1]);
      const facing = Math.atan2(nextPt[0] - startPt[0], nextPt[1] - startPt[1]);
      rig.root.position.set(startPt[0], y, startPt[1]);
      rig.root.rotation.y = facing;
      npcRoot.add(rig.root);

      return {
        id: `npc_${def.name.toLowerCase()}`,
        name: def.name,
        quote: def.quote,
        group: rig.root,
        rig,
        route: def.route,
        loop: !!def.loop,
        wpIndex: 1,
        wpDir: 1,
        x: startPt[0],
        y,
        z: startPt[1],
        facing,
        baseSpeed: def.speed,
        curSpeed: def.speed,
        phase: i * 0.9,
        stopped: false,
        lastGreetTime: -20
      };
    });

    // -------------------------------------------------------------
    // 3 Ambient NPCs
    // -------------------------------------------------------------
    const ambient = [];

    // 1. Elderly Gardener watering potted hydrangeas at (-15.6, 2.5)
    const gardenerPos = { x: -15.6, z: 2.5 };
    const gardenRig = buildSculptedHuman(geos, shadowMat, {
      scale: 0.97,
      style: 'jacket',
      top: 0xd9cfb8,
      bottom: 0x5c6656,
      apron: 0x6c8868,
      hair: 0xcbc7bf,
      hairStyle: 'elder',
      hat: 'straw',
      hatBand: 0x5e7c58,
      shortSleeve: true
    });
    const gy = groundY(gardenerPos.x, gardenerPos.z);
    gardenRig.root.position.set(gardenerPos.x, gy, gardenerPos.z);
    gardenRig.root.rotation.y = Math.atan2(0.85, 0.25); // Facing hydrangeas
    gardenRig.torsoGroup.rotation.x = 0.16;
    gardenRig.rightArm.rotation.set(-0.92, 0.12, -0.08);
    gardenRig.leftArm.rotation.set(-0.32, 0, 0.12);
    npcRoot.add(gardenRig.root);

    const hydrangeaCluster = buildHydrangeaCluster(geos, gardenerPos.x + 0.92, gardenerPos.z + 0.24);
    npcRoot.add(hydrangeaCluster);

    const { can: waterCan, spoutTip } = buildWateringCan(geos);
    waterCan.position.set(0.0, -0.44, 0.06);
    waterCan.rotation.set(1.22, 0, 0);
    gardenRig.rightArm.add(waterCan);

    // Animated falling water droplets in world space
    const dropMat = new THREE.MeshStandardMaterial({
      color: 0xaedcf0, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.78
    });
    const droplets = [];
    for (let i = 0; i < 14; i++) {
      const dMesh = new THREE.Mesh(geos.drop, dropMat);
      npcRoot.add(dMesh);
      droplets.push({ mesh: dMesh, life: (i / 14), sx: 0, sy: 0, sz: 0, vx: 0, vz: 0 });
    }
    const tmpTipWorld = new THREE.Vector3();
    ambient.push({
      name: 'Shige-san', quote: 'A splash of cool water keeps the hydrangeas smiling all afternoon.',
      rig: gardenRig, x: gardenerPos.x, y: gy, z: gardenerPos.z, lastGreetTime: -20, radius: 1.85
    });

    // 2. Fisherman tending nets on West Pier at (-18.0, 36.2)
    const fishPos = { x: -18.0, z: 36.2 };
    const fishRig = buildSculptedHuman(geos, shadowMat, {
      scale: 1.03,
      style: 'jacket',
      top: 0x354d63,
      bottom: 0x454f58,
      shoe: 0x2e3538,
      hair: 0x484440,
      hairStyle: 'short',
      hat: 'cap',
      hatColor: 0xc9943e,
      shortSleeve: false
    });
    const fy = groundY(fishPos.x, fishPos.z);
    fishRig.root.position.set(fishPos.x, fy, fishPos.z);
    fishRig.root.rotation.y = 0.28; // Slightly turned over nets toward harbour sea
    fishRig.torsoGroup.rotation.x = 0.26;
    npcRoot.add(fishRig.root);

    const netProp = buildFishingNetProp(fishPos.x + 0.22, fishPos.z + 0.78);
    npcRoot.add(netProp);
    ambient.push({
      name: 'Gen-san', quote: 'Mend one loose knot before sunrise and the harbour treats you kindly.',
      rig: fishRig, x: fishPos.x, y: fy, z: fishPos.z, lastGreetTime: -20, radius: 1.85
    });

    // 3. Peaceful Reader seated on harbour bench at (-9.5, 24.4)
    const readerPos = { x: -9.5, z: 24.4 };
    const readerRig = buildSculptedHuman(geos, shadowMat, {
      scale: 0.96,
      seated: true,
      style: 'dress',
      top: 0x9b8da6,
      bottom: 0xebe3d3,
      accent: 0x7c6a87,
      shoe: 0x6b4f3a,
      hair: 0x362a24,
      hairStyle: 'bun',
      shortSleeve: false,
      shadowScale: 0.92
    });
    const ry = groundY(readerPos.x, readerPos.z);
    readerRig.root.position.set(readerPos.x, ry, readerPos.z);
    readerRig.root.rotation.y = 0.08;
    readerRig.leftArm.rotation.set(-0.98, 0.26, 0.14);
    readerRig.rightArm.rotation.set(-0.98, -0.26, -0.14);
    readerRig.headPivot.rotation.x = 0.28;
    const book = buildOpenBook();
    book.position.set(0, 0.21, 0.38);
    book.rotation.x = -0.35;
    readerRig.torsoGroup.add(book);
    npcRoot.add(readerRig.root);
    ambient.push({
      name: 'Shiori-san', quote: 'A quiet chapter and the sound of waves—there is nowhere else I’d rather be.',
      rig: readerRig, x: readerPos.x, y: ry, z: readerPos.z, lastGreetTime: -20, radius: 1.95
    });

    // -------------------------------------------------------------
    // Roaming Calico Street Cat "Mikan"
    // -------------------------------------------------------------
    const mikanRig = buildMikan(geos, shadowMat);
    const catRoute = [
      [-2.2, -1.2], [-2.2, 2.2], [-8.5, 2.4], [-12.2, 3.0],
      [-2.4, 3.2], [-2.2, 9.8], [-2.2, 18.8], [-6.2, 21.8],
      [0.5, 21.6], [7.5, 21.8], [2.2, 18.8], [2.2, 8.5],
      [2.2, 1.8], [9.0, 2.1], [2.2, 1.4], [2.2, -5.5], [-2.2, -6.5]
    ];
    const catStart = catRoute[0];
    const catState = {
      id: 'mikan',
      name: 'Mikan',
      group: mikanRig.root,
      rig: mikanRig,
      route: catRoute,
      wpIndex: 1,
      x: catStart[0],
      y: groundY(catStart[0], catStart[1]),
      z: catStart[1],
      facing: Math.atan2(catRoute[1][0] - catStart[0], catRoute[1][1] - catStart[1]),
      speed: 0.78,
      pauseTimer: 0,
      happyTimer: 0,
      phase: 0,
      interactable: null
    };
    mikanRig.root.position.set(catState.x, catState.y, catState.z);
    mikanRig.root.rotation.y = catState.facing;
    npcRoot.add(mikanRig.root);

    function petMikan() {
      catState.happyTimer = 3.2;
      catState.pauseTimer = Math.max(catState.pauseTimer, 3.2);
      if (Audio && typeof Audio.playCatMeow === 'function') Audio.playCatMeow();
      if (window.ShiokazeUI && typeof window.ShiokazeUI.onPetCat === 'function') {
        window.ShiokazeUI.onPetCat();
      } else {
        showToast('Mikan purrs happily and wags her calico tail! ♪');
      }
    }
    catState.pet = petMikan;

    if (WC && typeof WC.addInteractable === 'function') {
      catState.interactable = WC.addInteractable({
        id: 'pet_mikan',
        get x() { return catState.x; },
        get y() { return catState.y; },
        get z() { return catState.z; },
        radius: 2.3,
        label: 'Pet Mikan (Cat)',
        icon: 'cat',
        onInteract: petMikan,
        action: petMikan
      });
    }

    // -------------------------------------------------------------
    // Per-frame animation update
    // -------------------------------------------------------------
    function update(t, dt, playerPos) {
      const stepDt = clamp(dt || 0.016, 0.001, 0.08);
      const hasPlayer = playerPos && typeof playerPos.x === 'number' && typeof playerPos.z === 'number';
      const px = hasPlayer ? playerPos.x : 9999;
      const py = hasPlayer ? (playerPos.y || 0) : 0;
      const pz = hasPlayer ? playerPos.z : 9999;

      // 1. Update 12 Walking NPCs
      for (let i = 0; i < walkers.length; i++) {
        const w = walkers[i];
        const dxP = px - w.x;
        const dzP = pz - w.z;
        const distP = Math.hypot(dxP, dzP);
        const vertDiff = Math.abs(py - w.y);
        const stopRadius = w.stopped ? 1.82 : 1.55; // Gentle hysteresis

        if (hasPlayer && distP < stopRadius && vertDiff < 2.2) {
          w.stopped = true;
          const targetFace = Math.atan2(dxP, dzP);
          w.facing = angleLerp(w.facing, targetFace, stepDt * 6.0);
          w.curSpeed = lerp(w.curSpeed, 0, clamp(stepDt * 8.0, 0, 1));
          // Slight warm head nod toward player
          w.rig.headPivot.rotation.y = lerp(w.rig.headPivot.rotation.y, 0, stepDt * 6);
          w.rig.headPivot.rotation.x = Math.sin(t * 3.8 + i) * 0.04;

          if (distP < 1.55 && (t - w.lastGreetTime > 9.0) && (t - lastGlobalToast > 2.8)) {
            w.lastGreetTime = t;
            lastGlobalToast = t;
            showToast(`${w.name}: "${w.quote}"`);
          }
        } else {
          w.stopped = false;
          w.curSpeed = lerp(w.curSpeed, w.baseSpeed, clamp(stepDt * 4.5, 0, 1));

          const target = w.route[w.wpIndex];
          const tx = target[0] - w.x;
          const tz = target[1] - w.z;
          const d = Math.hypot(tx, tz);

          if (d < 0.22) {
            if (w.loop) {
              w.wpIndex = (w.wpIndex + 1) % w.route.length;
            } else {
              w.wpIndex += w.wpDir;
              if (w.wpIndex >= w.route.length) {
                w.wpDir = -1;
                w.wpIndex = w.route.length - 2;
              } else if (w.wpIndex < 0) {
                w.wpDir = 1;
                w.wpIndex = 1;
              }
            }
          } else {
            const move = Math.min(d, w.curSpeed * stepDt);
            w.x += (tx / d) * move;
            w.z += (tz / d) * move;
            const moveFace = Math.atan2(tx, tz);
            w.facing = angleLerp(w.facing, moveFace, stepDt * 5.2);
          }
          w.rig.headPivot.rotation.x = lerp(w.rig.headPivot.rotation.x, 0, stepDt * 4);
        }

        // Ground STRICTLY every frame so floatingNPCs === 0!
        w.y = groundY(w.x, w.z);
        w.group.position.set(w.x, w.y, w.z);
        w.group.rotation.y = w.facing;

        // Smooth human walk cycle (or cozy idle breathing when paused)
        const moveRatio = clamp(w.curSpeed / w.baseSpeed, 0, 1);
        w.phase += stepDt * (1.8 + 5.6 * moveRatio);
        const swing = Math.sin(w.phase) * 0.44 * moveRatio;
        const armSwing = Math.sin(w.phase) * 0.36 * moveRatio;
        const bob = Math.abs(Math.cos(w.phase)) * 0.024 * moveRatio + Math.sin(t * 2.1 + i) * 0.008;

        w.rig.torsoGroup.position.y = 0.78 + bob;
        w.rig.torsoGroup.rotation.z = Math.sin(w.phase) * 0.025 * moveRatio;
        if (w.rig.leftLeg) w.rig.leftLeg.rotation.x = swing;
        if (w.rig.rightLeg) w.rig.rightLeg.rotation.x = -swing;
        w.rig.leftArm.rotation.x = -armSwing;
        w.rig.rightArm.rotation.x = armSwing;
        if (w.rig.ponytail) {
          w.rig.ponytail.rotation.z = Math.sin(w.phase * 1.0) * 0.14 * moveRatio;
          w.rig.ponytail.rotation.x = 0.12 + 0.18 * moveRatio;
        }
      }

      // 2. Update 3 Ambient NPCs
      // Gardener gentle pouring motion + animated droplet parabola
      gardenRig.torsoGroup.rotation.x = 0.16 + Math.sin(t * 1.2) * 0.03;
      gardenRig.rightArm.rotation.x = -0.94 + Math.sin(t * 1.8) * 0.07;
      gardenRig.rightArm.rotation.z = -0.08 + Math.sin(t * 0.9) * 0.05;
      gardenRig.root.position.y = groundY(gardenerPos.x, gardenerPos.z);
      gardenRig.root.updateMatrixWorld(true);
      spoutTip.getWorldPosition(tmpTipWorld);
      for (let i = 0; i < droplets.length; i++) {
        const dr = droplets[i];
        dr.life += stepDt * 1.45;
        if (dr.life >= 1.0) {
          dr.life -= 1.0;
          dr.sx = tmpTipWorld.x + (Math.random() - 0.5) * 0.04;
          dr.sy = tmpTipWorld.y;
          dr.sz = tmpTipWorld.z + (Math.random() - 0.5) * 0.04;
          dr.vx = 0.55 + Math.random() * 0.25;
          dr.vz = 0.14 + (Math.random() - 0.5) * 0.18;
        }
        const lt = dr.life * 0.45;
        const dropY = dr.sy + 0.05 * lt - 3.9 * lt * lt;
        dr.mesh.position.set(dr.sx + dr.vx * lt, dropY, dr.sz + dr.vz * lt);
        dr.mesh.visible = dropY > gy + 0.28;
        dr.mesh.scale.setScalar(0.65 + (1 - dr.life) * 0.65);
      }

      // Fisherman net-mending sway
      fishRig.root.position.y = groundY(fishPos.x, fishPos.z);
      fishRig.torsoGroup.rotation.x = 0.25 + Math.sin(t * 1.5) * 0.05;
      fishRig.leftArm.rotation.set(-0.72 + Math.sin(t * 2.2) * 0.14, 0.18, 0.12);
      fishRig.rightArm.rotation.set(-0.72 - Math.sin(t * 2.2) * 0.14, -0.18, -0.12);

      // Seated reader subtle breathing + page focus
      readerRig.root.position.y = groundY(readerPos.x, readerPos.z);
      readerRig.torsoGroup.position.y = 0.46 + Math.sin(t * 1.6) * 0.008;

      // Ambient gentle head-turn & toast when player visits
      for (let i = 0; i < ambient.length; i++) {
        const a = ambient[i];
        const ad = Math.hypot(px - a.x, pz - a.z);
        if (hasPlayer && ad < a.radius && Math.abs(py - a.y) < 2.2) {
          const relYaw = clamp(angleLerp(0, Math.atan2(px - a.x, pz - a.z) - a.rig.root.rotation.y, 1), -0.65, 0.65);
          a.rig.headPivot.rotation.y = lerp(a.rig.headPivot.rotation.y, relYaw, stepDt * 4.5);
          if (i === 2) a.rig.headPivot.rotation.x = lerp(a.rig.headPivot.rotation.x, 0.06, stepDt * 4.0);
          if (ad < 1.65 && (t - a.lastGreetTime > 12.0) && (t - lastGlobalToast > 3.2)) {
            a.lastGreetTime = t;
            lastGlobalToast = t;
            showToast(`${a.name}: "${a.quote}"`);
          }
        } else {
          a.rig.headPivot.rotation.y = lerp(a.rig.headPivot.rotation.y, 0, stepDt * 3.0);
          if (i === 2) a.rig.headPivot.rotation.x = lerp(a.rig.headPivot.rotation.x, 0.28, stepDt * 3.0);
        }
      }

      // 3. Update Roaming Calico Cat "Mikan"
      if (catState.happyTimer > 0) catState.happyTimer = Math.max(0, catState.happyTimer - stepDt);
      if (catState.pauseTimer > 0) catState.pauseTimer = Math.max(0, catState.pauseTimer - stepDt);

      const isMoving = catState.pauseTimer <= 0 && catState.happyTimer <= 0;
      if (isMoving) {
        const ct = catState.route[catState.wpIndex];
        const cx = ct[0] - catState.x;
        const cz = ct[1] - catState.z;
        const cd = Math.hypot(cx, cz);
        if (cd < 0.20) {
          catState.wpIndex = (catState.wpIndex + 1) % catState.route.length;
          // Pause gracefully at sunny corners every few waypoints
          if (catState.wpIndex % 3 === 0) catState.pauseTimer = 2.4 + (catState.wpIndex % 4) * 0.55;
        } else {
          const step = Math.min(cd, catState.speed * stepDt);
          catState.x += (cx / cd) * step;
          catState.z += (cz / cd) * step;
          catState.facing = angleLerp(catState.facing, Math.atan2(cx, cz), stepDt * 4.8);
        }
      } else if (catState.happyTimer > 0 && hasPlayer) {
        catState.facing = angleLerp(catState.facing, Math.atan2(px - catState.x, pz - catState.z), stepDt * 6.0);
      }

      // Ground Mikan STRICTLY every frame
      catState.y = groundY(catState.x, catState.z);
      catState.group.position.set(catState.x, catState.y, catState.z);
      catState.group.rotation.y = catState.facing;

      // Quadruped walk animation & curved calico tail sway
      if (isMoving) {
        catState.phase += stepDt * 7.8;
        mikanRig.bodyGroup.position.y = Math.abs(Math.sin(catState.phase)) * 0.015;
        mikanRig.headPivot.rotation.x = Math.sin(catState.phase * 2) * 0.035;
        mikanRig.headPivot.rotation.z = 0;
        mikanRig.legs.forEach((l) => {
          l.pivot.rotation.x = Math.sin(catState.phase + l.phase) * 0.42;
        });
      } else {
        const happyBounce = catState.happyTimer > 0 ? Math.abs(Math.sin(t * 11.0)) * 0.022 : 0;
        mikanRig.bodyGroup.position.y = lerp(mikanRig.bodyGroup.position.y, happyBounce, stepDt * 8);
        mikanRig.legs.forEach((l) => {
          l.pivot.rotation.x = lerp(l.pivot.rotation.x, 0, stepDt * 7);
        });
        mikanRig.headPivot.rotation.z = catState.happyTimer > 0 ? Math.sin(t * 5.2) * 0.16 : Math.sin(t * 0.8) * 0.06;
        mikanRig.headPivot.rotation.x = catState.happyTimer > 0 ? -0.14 + Math.sin(t * 6.4) * 0.06 : Math.sin(t * 1.1) * 0.05;
      }

      // Cute ear twitching
      const twitch = Math.pow(Math.max(0, Math.sin(t * 1.9 + 1.2)), 14) * 0.22;
      mikanRig.ears[0].rotation.z = 0.24 + twitch;
      mikanRig.ears[1].rotation.z = -0.24 - twitch * 0.4;

      // Multi-segment graceful S-curve calico tail (fast happy wag when petted!)
      const wagFreq = catState.happyTimer > 0 ? 11.5 : (isMoving ? 3.4 : 2.1);
      const wagAmp = catState.happyTimer > 0 ? 0.34 : 0.16;
      const baseCurve = catState.happyTimer > 0 ? [-0.22, 0.05, 0.14, 0.16, 0.12] : [-0.72, 0.22, 0.24, 0.16, 0.08];
      for (let i = 0; i < mikanRig.tailSegs.length; i++) {
        const seg = mikanRig.tailSegs[i];
        seg.rotation.x = baseCurve[i];
        seg.rotation.z = Math.sin(t * wagFreq - i * 0.58) * wagAmp * (0.6 + i * 0.18);
      }
    }

    return { update, walkers, ambient, cat: catState };
  }

  return { build };
})();
