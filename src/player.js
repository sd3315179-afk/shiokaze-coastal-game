/* Sculpted articulated 3rd/1st-person player controller, held props, GTA-style follow camera & multitouch controls. */
window.PlayerController = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;
  const PT = window.ProceduralTextures;
  const Audio = window.ShiokazeAudio;

  function buildCoffeeCup(scale = 1) {
    const g = new THREE.Group();
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.42 });
    const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xb98a5b, roughness: 0.78 });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.6 });

    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.115, 14), cupMat);
    g.add(cup);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.036, 0.052, 14), sleeveMat);
    sleeve.position.y = -0.004;
    g.add(sleeve);
    const lidRim = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.047, 0.016, 14), lidMat);
    lidRim.position.y = 0.062;
    g.add(lidRim);
    const lidTop = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.047, 0.012, 14), lidMat);
    lidTop.position.y = 0.074;
    g.add(lidTop);
    const sip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), darkMat);
    sip.scale.set(1.5, 0.4, 0.9);
    sip.position.set(0, 0.080, -0.025);
    g.add(sip);

    const steam = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: PT.glowTex('255,252,246'), transparent: true, opacity: 0.28, depthWrite: false })
    );
    steam.scale.set(0.09, 0.12, 1);
    steam.position.set(0, 0.135, 0);
    g.add(steam);
    g.userData.steam = steam;

    g.scale.setScalar(scale);
    return g;
  }

  function buildPaperBag(scale = 1) {
    const g = new THREE.Group();
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf4ead6, roughness: 0.85, metalness: 0.02 });
    const gussetMat = new THREE.MeshStandardMaterial({ color: 0xe2d2b4, roughness: 0.88 });
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xc29e70, roughness: 0.8 });
    const stampMat = new THREE.MeshStandardMaterial({ color: 0xd96853, roughness: 0.7 });

    // Soft sculpted rounded paper bag profile via ExtrudeGeometry
    const bagShape = new THREE.Shape();
    bagShape.moveTo(-0.11, -0.15);
    bagShape.quadraticCurveTo(0, -0.16, 0.11, -0.15);
    bagShape.quadraticCurveTo(0.125, 0, 0.105, 0.13);
    bagShape.lineTo(-0.105, 0.13);
    bagShape.quadraticCurveTo(-0.125, 0, -0.11, -0.15);

    const bagGeo = new THREE.ExtrudeGeometry(bagShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 8
    });
    bagGeo.translate(0, 0, -0.0475);
    const bagBody = new THREE.Mesh(bagGeo, paperMat);
    bagBody.castShadow = true;
    g.add(bagBody);

    // Gusset crease folds & coral seaside shop emblem
    [-0.116, 0.116].forEach((gx) => {
      const crease = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.25, 6), gussetMat);
      crease.position.set(gx, -0.01, 0);
      g.add(crease);
    });
    [-0.062, 0.062].forEach((sz) => {
      const stamp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.004, 14), stampMat);
      stamp.rotation.x = Math.PI / 2;
      stamp.position.set(0, -0.01, sz);
      g.add(stamp);
    });

    // Twin curved twisted-paper loop handles
    [-0.045, 0.045].forEach((hz) => {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 6, 16, Math.PI), handleMat);
      handle.position.set(0, 0.138, hz);
      g.add(handle);
    });

    g.scale.setScalar(scale);
    return g;
  }

  function buildPlayerRig() {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b692, roughness: 0.50, envMapIntensity: 0.55 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.48, metalness: 0.08 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1f2e38, roughness: 0.44, metalness: 0.14, envMapIntensity: 0.95 });
    const teeMat = new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.68 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: 0xd94c4c, roughness: 0.62 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1c2838, roughness: 0.72, envMapIntensity: 0.45 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: 0x3b4e66, roughness: 0.70 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1d252e, roughness: 0.42, metalness: 0.12 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xf2eee6, roughness: 0.65 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x362318, roughness: 0.44, metalness: 0.12 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x18222e, roughness: 0.52, metalness: 0.08 });
    const capCreamMat = new THREE.MeshStandardMaterial({ color: 0xf0e9dc, roughness: 0.56 });
    const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0a1018, metalness: 0.96, roughness: 0.05, envMapIntensity: 2.3 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1918 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xe89b90, transparent: true, opacity: 0.42 });

    // Soft grounded contact shadow
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: PT.contactShadowTex(), transparent: true, opacity: 0.74, depthWrite: false })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.024;
    root.add(contactShadow);

    // Pelvis & leather belt
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), jeansMat);
    pelvis.scale.set(1.06, 0.68, 0.78);
    pelvis.position.set(0, 0.87, 0);
    pelvis.castShadow = true;
    body.add(pelvis);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.018, 8, 20), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.08, 0.78, 1);
    belt.position.set(0, 0.915, 0);
    body.add(belt);
    const buckle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshStandardMaterial({ color: 0xd4b26a, metalness: 0.82, roughness: 0.25 }));
    buckle.scale.set(1.1, 0.8, 0.45);
    buckle.position.set(0, 0.915, -0.118);
    body.add(buckle);

    // Tapered articulated legs (hip -> knee -> ankle/sneaker)
    const legPivots = [];
    const kneePivots = [];
    [-0.095, 0.095].forEach((lx) => {
      const hip = new THREE.Group();
      hip.position.set(lx, 0.85, 0);
      body.add(hip);

      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.40, 12), jeansMat);
      thigh.position.y = -0.20;
      thigh.castShadow = true;
      hip.add(thigh);

      const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.067, 10, 8), jeansMat);
      kneeBall.position.y = -0.40;
      hip.add(kneeBall);

      const knee = new THREE.Group();
      knee.position.set(0, -0.40, 0);
      hip.add(knee);

      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.052, 0.35, 12), jeansMat);
      calf.position.y = -0.175;
      calf.castShadow = true;
      knee.add(calf);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.015, 6, 14), cuffMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.345;
      knee.add(cuff);

      // Smooth rounded sneaker at y = -0.40 (total leg bottom = 0.05 -> sole touches 0.00!)
      const shoe = new THREE.Group();
      shoe.position.set(0, -0.415, -0.045);
      const sole = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8), soleMat);
      sole.scale.set(0.92, 0.36, 1.56);
      sole.position.y = -0.01;
      shoe.add(sole);

      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), shoeMat);
      upper.scale.set(0.88, 0.68, 1.38);
      upper.position.set(0, 0.018, 0.012);
      upper.castShadow = true;
      shoe.add(upper);

      const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), soleMat);
      toeCap.scale.set(0.92, 0.52, 0.92);
      toeCap.position.set(0, 0.008, -0.068);
      shoe.add(toeCap);

      const heelTab = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), scarfMat);
      heelTab.scale.set(1.1, 0.9, 0.5);
      heelTab.position.set(0, 0.036, 0.085);
      shoe.add(heelTab);

      knee.add(shoe);
      legPivots.push(hip);
      kneePivots.push(knee);
    });

    // Sculpted coastal bomber/linen jacket torso
    const torso = new THREE.Group();
    torso.position.set(0, 0.92, 0);
    body.add(torso);

    const jacketMain = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.155, 0.45, 16), jacketMat);
    jacketMain.scale.set(1.06, 1.0, 0.72);
    jacketMain.position.y = 0.22;
    jacketMain.castShadow = true;
    torso.add(jacketMain);

    // Rounded shoulders dome
    const shoulderDome = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12), jacketMat);
    shoulderDome.scale.set(1.12, 0.48, 0.72);
    shoulderDome.position.y = 0.41;
    shoulderDome.castShadow = true;
    torso.add(shoulderDome);

    // Ribbed hem at bottom of jacket
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.024, 8, 20), new THREE.MeshStandardMaterial({ color: 0x2c4b54, roughness: 0.75 }));
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.05, 0.72, 1);
    hem.position.y = 0.01;
    torso.add(hem);

    // Inner cream tee peek & front zipper line
    const teePeek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), teeMat);
    teePeek.scale.set(0.95, 1.4, 0.45);
    teePeek.position.set(0, 0.36, -0.108);
    torso.add(teePeek);

    // Turned-up rounded jacket collar + coral scarf + gently swaying scarf tail
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.026, 8, 18), jacketMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.47, 0.01);
    torso.add(collar);

    const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.032, 10, 20), scarfMat);
    scarfRing.rotation.x = Math.PI / 2;
    scarfRing.scale.set(1.06, 0.92, 1);
    scarfRing.position.set(0, 0.485, 0);
    torso.add(scarfRing);

    const scarfTail = new THREE.Group();
    scarfTail.position.set(0.06, 0.46, 0.115);
    const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.24, 8), scarfMat);
    tailMesh.scale.set(1.2, 1, 0.42);
    tailMesh.position.set(0, -0.11, 0.025);
    tailMesh.rotation.x = -0.24;
    scarfTail.add(tailMesh);
    torso.add(scarfTail);

    // Articulated arms (left holds shopping bag, right holds coffee cup)
    const armPivots = [];
    const elbowPivots = [];
    let thirdCoffee = null;
    let thirdBag = null;

    [-1, 1].forEach((side, idx) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.205, 0.405, 0);
      torso.add(shoulder);

      const sCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), jacketMat);
      sCap.scale.set(0.92, 0.86, 0.90);
      shoulder.add(sCap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.26, 10), jacketMat);
      upperArm.position.y = -0.13;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      shoulder.add(elbow);

      const eCap = new THREE.Mesh(new THREE.SphereGeometry(0.051, 8, 8), jacketMat);
      elbow.add(eCap);

      const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.042, 0.23, 10), jacketMat);
      foreArm.position.y = -0.115;
      foreArm.castShadow = true;
      elbow.add(foreArm);

      const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.012, 6, 12), new THREE.MeshStandardMaterial({ color: 0x2c4b54, roughness: 0.78 }));
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.y = -0.225;
      elbow.add(sleeveCuff);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
      hand.scale.set(0.88, 1.08, 0.92);
      hand.position.y = -0.265;
      elbow.add(hand);

      if (idx === 0) {
        // Left hand carries cream paper shopping bag
        thirdBag = buildPaperBag(0.95);
        thirdBag.position.set(-0.02, -0.45, -0.02);
        thirdBag.rotation.y = Math.PI / 2;
        thirdBag.visible = false;
        elbow.add(thirdBag);
      } else {
        // Right hand carries coastal coffee cup
        thirdCoffee = buildCoffeeCup(0.98);
        thirdCoffee.position.set(0, -0.27, -0.055);
        thirdCoffee.visible = false;
        elbow.add(thirdCoffee);
      }

      armPivots.push(shoulder);
      elbowPivots.push(elbow);
    });

    // Head, warm sculpted face, stylized dark hair & coastal cap
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.50, 0);
    torso.add(headPivot);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.12, 12), skinMat);
    neck.position.y = 0.02;
    headPivot.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 14), skinMat);
    head.scale.set(0.96, 1.06, 0.98);
    head.position.y = 0.165;
    head.castShadow = true;
    headPivot.add(head);

    // Subtle ears & cute nose
    [-0.132, 0.132].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skinMat);
      ear.scale.set(0.55, 1.0, 0.72);
      ear.position.set(ex, 0.16, 0.01);
      headPivot.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), skinMat);
    nose.position.set(0, 0.155, -0.142);
    headPivot.add(nose);

    // Expressive eyes facing -Z
    [-0.048, 0.048].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
      eye.scale.set(0.9, 1.15, 0.5);
      eye.position.set(ex, 0.18, -0.128);
      headPivot.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 6), glintMat);
      glint.position.set(ex + 0.005, 0.186, -0.135);
      headPivot.add(glint);
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), blushMat);
      blush.scale.set(1.2, 0.65, 0.2);
      blush.position.set(ex * 1.45, 0.142, -0.124);
      headPivot.add(blush);
      // Sleek GTA Vice-Coastal reflective aviator sunglasses lenses
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.012, 14), shadesMat);
      lens.rotation.x = Math.PI / 2;
      lens.scale.set(1.18, 1.0, 0.86);
      lens.position.set(ex, 0.178, -0.138);
      headPivot.add(lens);
    });
    const shadesBridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.009, 0.01), shadesMat);
    shadesBridge.position.set(0, 0.184, -0.142);
    headPivot.add(shadesBridge);

    // Stylized dark espresso hair covering back & sides cleanly
    const hairMain = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), hairMat);
    hairMain.scale.set(1.01, 1.02, 1.05);
    hairMain.position.set(0, 0.18, 0.022);
    hairMain.rotation.x = 0.28;
    headPivot.add(hairMain);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), hairMat);
    hairBack.scale.set(0.98, 0.92, 0.72);
    hairBack.position.set(0, 0.14, 0.088);
    headPivot.add(hairBack);

    [-0.105, 0.105].forEach((hx) => {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), hairMat);
      tuft.scale.set(0.65, 1.15, 0.95);
      tuft.position.set(hx, 0.175, -0.055);
      headPivot.add(tuft);
    });

    // Stylish navy-and-cream coastal cap with curved brim facing -Z
    const capCrown = new THREE.Mesh(new THREE.SphereGeometry(0.152, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), capMat);
    capCrown.scale.set(1.0, 0.9, 1.06);
    capCrown.position.set(0, 0.215, 0.008);
    capCrown.rotation.x = 0.06;
    capCrown.castShadow = true;
    headPivot.add(capCrown);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), capCreamMat);
    capButton.position.set(0, 0.352, 0.012);
    headPivot.add(capButton);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.014, 16, 1, false, Math.PI * 0.62, Math.PI * 0.76), capCreamMat);
    brim.position.set(0, 0.228, -0.085);
    brim.scale.set(1.02, 1, 1.28);
    brim.rotation.x = -0.08;
    headPivot.add(brim);

    return {
      root, body, torso, headPivot, scarfTail, contactShadow,
      legPivots, kneePivots, armPivots, elbowPivots,
      thirdCoffee, thirdBag
    };
  }

  function create(camera, domEl, state, vehicles) {
    const pos = new THREE.Vector3(0.0, WH.getGroundHeight(0.0, 8.2), 8.2);
    let yaw = 0; // facing North (-Z) along Central Street
    let pitch = -0.10;
    let camYaw = yaw;
    let camPitch = pitch;
    let viewMode = 'third'; // 'third' | 'first'
    let driving = false;
    let locked = false;
    let heldVisible = true;
    let sprinting = false;
    let walkPhase = 0;
    let bobPhase = 0;
    let timeNow = 0;
    let lastLookDragTime = -10;
    let curDist = 3.85;
    let curHeight = 1.62;
    let curShoulder = 0.26;
    let curLookY = 1.36;
    let camReady = false;

    // Build sculpted 3rd-person player character
    const rig = buildPlayerRig();
    const worldScene = (camera && camera.parent) || (vehicles && vehicles.car && vehicles.car.parent) || null;
    if (worldScene) {
      worldScene.add(rig.root);
      if (camera && !camera.parent) worldScene.add(camera);
    }
    rig.root.position.copy(pos);
    rig.root.rotation.y = yaw;

    // 1st-person foreground held props attached directly to camera
    const fpGroup = new THREE.Group();
    const fpCoffee = buildCoffeeCup(1.05);
    fpCoffee.position.set(0.24, -0.22, -0.44);
    fpCoffee.rotation.set(0.08, -0.22, 0.04);
    fpCoffee.visible = false;
    fpGroup.add(fpCoffee);

    const fpBag = buildPaperBag(0.88);
    fpBag.position.set(-0.27, -0.28, -0.48);
    fpBag.rotation.set(0.04, 0.34, -0.06);
    fpBag.visible = false;
    fpGroup.add(fpBag);

    if (camera) {
      camera.rotation.order = 'YXZ';
      camera.add(fpGroup);
    }

    function syncProps() {
      const wantCoffee = !!(heldVisible && !driving && state && state.heldDrink === 'coffee');
      const wantBag = !!(heldVisible && !driving && state && state.carryingBag);
      const isFirst = viewMode === 'first';

      if (rig.thirdCoffee) rig.thirdCoffee.visible = wantCoffee && !isFirst;
      if (rig.thirdBag) rig.thirdBag.visible = wantBag && !isFirst;
      fpCoffee.visible = wantCoffee && isFirst;
      fpBag.visible = wantBag && isFirst;
    }

    function setHeldVisible(v) {
      heldVisible = !!v;
      syncProps();
    }

    function setLocked(v) {
      locked = !!v;
      if (locked) {
        joyVec.x = 0; joyVec.y = 0;
        joyActiveId = null;
        if (joyKnob) joyKnob.style.transform = 'translate(0px, 0px)';
        brakeHeld = false;
        hornPressed = false;
        keys.clear();
      }
    }

    function setCameraView(mode) {
      const next = mode === 'first' ? 'first' : 'third';
      if (next === viewMode) return viewMode;
      viewMode = next;
      rig.root.visible = viewMode === 'third' && !(driving && viewMode === 'first');
      syncProps();
      return viewMode;
    }

    function toggleViewMode() {
      return setCameraView(viewMode === 'third' ? 'first' : 'third');
    }

    function setDriving(v) {
      const next = !!v;
      if (next === driving) return;
      driving = next;
      if (driving) {
        if (vehicles && vehicles.getCarState) {
          const cs = vehicles.getCarState();
          camYaw = cs.yaw;
          yaw = cs.yaw;
          camPitch = -0.16;
        }
        camReady = false;
        rig.contactShadow.visible = false;
        rig.body.scale.setScalar(0.76);
        rig.body.position.set(0, -0.10, 0);
      } else {
        // Step gracefully out on the first clear side (left -> right -> behind -> front)
        const cs = (vehicles && vehicles.getCarState) ? vehicles.getCarState() : { x: pos.x, z: pos.z, yaw };
        const rightX = Math.cos(cs.yaw), rightZ = -Math.sin(cs.yaw);
        const fwdX = -Math.sin(cs.yaw), fwdZ = -Math.cos(cs.yaw);
        const candidates = [
          [cs.x - rightX * 1.75, cs.z - rightZ * 1.75],
          [cs.x + rightX * 1.75, cs.z + rightZ * 1.75],
          [cs.x - fwdX * 2.55, cs.z - fwdZ * 2.55],
          [cs.x + fwdX * 2.55, cs.z + fwdZ * 2.55]
        ];
        let best = WC.resolve(candidates[0][0], candidates[0][1], 0.42, true);
        for (let i = 0; i < candidates.length; i++) {
          const cand = candidates[i];
          const res = WC.resolve(cand[0], cand[1], 0.42, true);
          const dFromCar = Math.hypot(res.x - cs.x, res.z - cs.z);
          if (Math.hypot(res.x - cand[0], res.z - cand[1]) < 0.12 && dFromCar >= 1.45) {
            best = res;
            break;
          }
        }
        pos.set(best.x, WH.getGroundHeight(best.x, best.z), best.z);
        yaw = cs.yaw;
        camYaw = cs.yaw;
        camPitch = -0.10;
        camReady = false;
        rig.body.position.set(0, 0, 0);
        rig.body.scale.set(1, 1, 1);
        rig.root.position.copy(pos);
        rig.root.rotation.y = yaw;
        rig.contactShadow.visible = viewMode === 'third';
      }
      rig.root.visible = viewMode === 'third';
      syncProps();
    }

    function setPose(x, z, newYaw, newPitch) {
      const ry = WH.getGroundHeight(x, z);
      pos.set(x, ry, z);
      if (typeof newYaw === 'number') { yaw = newYaw; camYaw = newYaw; }
      if (typeof newPitch === 'number') { pitch = newPitch; camPitch = newPitch; }
      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      camReady = false;
    }

    // ---- Input bindings: Multitouch virtual joystick, Sprint/Brake, Cam View, Look Drag & Desktop Keyboard ----
    const joyZone = document.getElementById('joyZone');
    const joyKnob = document.getElementById('joyKnob');
    const sprintBtn = document.getElementById('sprintBtn');
    const camViewBtn = document.getElementById('camViewBtn'); // viewBtn is handled by ShiokazeUI to avoid double toggle

    const joyVec = { x: 0, y: 0 };
    let joyActiveId = null;
    let joyMouseDown = false;
    let brakeHeld = false;
    let hornPressed = false;
    let lookTouchId = null;
    let lastLookX = 0, lastLookY = 0;
    let mouseLookDown = false;
    let lastMouseX = 0, lastMouseY = 0;
    const keys = new Set();

    function updateJoyFromPoint(clientX, clientY) {
      if (!joyZone) return;
      const rect = joyZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = Math.max(24, rect.width * 0.38);
      let dx = clientX - cx;
      let dy = clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
      joyVec.x = dx / maxR;
      joyVec.y = dy / maxR;
      if (joyKnob) joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }

    function resetJoy() {
      joyVec.x = 0; joyVec.y = 0;
      joyActiveId = null;
      joyMouseDown = false;
      if (joyKnob) joyKnob.style.transform = 'translate(0px, 0px)';
    }

    if (joyZone) {
      joyZone.addEventListener('touchstart', (e) => {
        if (locked) return;
        e.preventDefault();
        if (Audio && Audio.init) Audio.init();
        if (joyActiveId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          joyActiveId = t.identifier;
          updateJoyFromPoint(t.clientX, t.clientY);
        }
      }, { passive: false });
      joyZone.addEventListener('touchmove', (e) => {
        if (joyActiveId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === joyActiveId) {
            e.preventDefault();
            updateJoyFromPoint(t.clientX, t.clientY);
            break;
          }
        }
      }, { passive: false });
      const endJoy = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === joyActiveId) { resetJoy(); break; }
        }
      };
      joyZone.addEventListener('touchend', endJoy);
      joyZone.addEventListener('touchcancel', endJoy);

      joyZone.addEventListener('mousedown', (e) => {
        if (locked) return;
        e.preventDefault();
        if (Audio && Audio.init) Audio.init();
        joyMouseDown = true;
        updateJoyFromPoint(e.clientX, e.clientY);
      });
      window.addEventListener('mousemove', (e) => {
        if (joyMouseDown) updateJoyFromPoint(e.clientX, e.clientY);
      });
      window.addEventListener('mouseup', () => {
        if (joyMouseDown) resetJoy();
      });
    }

    if (sprintBtn) {
      const updateSprintVisual = () => {
        sprintBtn.classList.toggle('active', driving ? brakeHeld : sprinting);
      };
      sprintBtn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (Audio && Audio.init) Audio.init();
        if (driving) brakeHeld = true;
        else sprinting = !sprinting;
        updateSprintVisual();
      }, { passive: false });
      sprintBtn.addEventListener('touchend', () => {
        if (driving) { brakeHeld = false; updateSprintVisual(); }
      });
      sprintBtn.addEventListener('touchcancel', () => {
        if (driving) { brakeHeld = false; updateSprintVisual(); }
      });
      sprintBtn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (Audio && Audio.init) Audio.init();
        if (driving) brakeHeld = true;
        else sprinting = !sprinting;
        updateSprintVisual();
      });
      window.addEventListener('mouseup', () => {
        if (brakeHeld) { brakeHeld = false; updateSprintVisual(); }
      });
    }

    if (camViewBtn) {
      let lastToggleTs = 0;
      const onCamTap = (e) => {
        const now = performance.now();
        if (now - lastToggleTs < 240) return;
        lastToggleTs = now;
        if (e) e.preventDefault();
        if (Audio && Audio.init) Audio.init();
        toggleViewMode();
      };
      camViewBtn.addEventListener('touchstart', onCamTap, { passive: false });
      camViewBtn.addEventListener('click', onCamTap);
    }

    // Look orbit on renderer.domElement (right-side touch drag & desktop mouse drag)
    if (domEl) {
      domEl.addEventListener('touchstart', (e) => {
        if (locked) return;
        if (Audio && Audio.init) Audio.init();
        if (lookTouchId !== null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === joyActiveId) continue;
          // Prefer right side / non-joystick zone for look drag
          if (t.clientX >= window.innerWidth * 0.28 || !joyZone) {
            lookTouchId = t.identifier;
            lastLookX = t.clientX;
            lastLookY = t.clientY;
            break;
          }
        }
      }, { passive: true });

      domEl.addEventListener('touchmove', (e) => {
        if (lookTouchId === null || locked || e.touches.length >= 2) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === lookTouchId) {
            const dx = t.clientX - lastLookX;
            const dy = t.clientY - lastLookY;
            lastLookX = t.clientX;
            lastLookY = t.clientY;
            const userSens = (state && state.settings && Number(state.settings.sensitivity)) || 1.0;
            const sens = (viewMode === 'first' ? 0.0052 : 0.0056) * userSens;
            camYaw -= dx * sens;
            const pLimit = viewMode === 'first' ? 1.05 : 0.56;
            camPitch = Math.max(-pLimit, Math.min(pLimit, camPitch - dy * sens * 0.85));
            lastLookDragTime = timeNow;
            break;
          }
        }
      }, { passive: true });

      const endLookTouch = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === lookTouchId) { lookTouchId = null; break; }
        }
      };
      domEl.addEventListener('touchend', endLookTouch);
      domEl.addEventListener('touchcancel', endLookTouch);

      domEl.addEventListener('mousedown', (e) => {
        if (locked || e.button !== 0) return;
        if (Audio && Audio.init) Audio.init();
        mouseLookDown = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
      });
      window.addEventListener('mousemove', (e) => {
        if (!mouseLookDown || locked) return;
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        const userSens = (state && state.settings && Number(state.settings.sensitivity)) || 1.0;
        const sens = 0.0048 * userSens;
        camYaw -= dx * sens;
        const pLimit = viewMode === 'first' ? 1.05 : 0.56;
        camPitch = Math.max(-pLimit, Math.min(pLimit, camPitch - dy * sens * 0.85));
        lastLookDragTime = timeNow;
      });
      window.addEventListener('mouseup', () => { mouseLookDown = false; });
    }

    function handleInteractKey() {
      if (locked) return;
      if (driving) {
        if (window.ShiokazeUI && typeof window.ShiokazeUI.toggleDrive === 'function') {
          window.ShiokazeUI.toggleDrive();
        } else {
          setDriving(false);
        }
        return;
      }
      const nearest = WC.findNearestInteractable(pos.x, pos.y, pos.z, 0.35);
      if (nearest) {
        if (window.ShiokazeUI && typeof window.ShiokazeUI.triggerInteract === 'function') {
          window.ShiokazeUI.triggerInteract();
          return;
        }
        if (typeof nearest.action === 'function') { nearest.action(); return; }
        if (typeof nearest.onInteract === 'function') { nearest.onInteract(); return; }
      }
      if (vehicles && vehicles.tryEnterCar && vehicles.tryEnterCar(pos)) {
        if (window.ShiokazeUI && typeof window.ShiokazeUI.toggleDrive === 'function') {
          window.ShiokazeUI.toggleDrive();
        } else {
          setDriving(true);
        }
      }
    }

    window.addEventListener('keydown', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;
      if (Audio && Audio.init) Audio.init();
      if (e.code === 'KeyV' && !e.repeat && !locked) { toggleViewMode(); return; }
      if ((e.code === 'KeyE' || e.code === 'KeyF') && !e.repeat) { handleInteractKey(); return; }
      if (e.code === 'KeyH' && driving && !locked) { hornPressed = true; return; }
      keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
      if (e.code === 'KeyH') hornPressed = false;
    });
    window.addEventListener('blur', () => {
      keys.clear();
      brakeHeld = false;
      hornPressed = false;
      resetJoy();
    });

    function lerpAngle(a, b, t) {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * t;
    }

    function updateDriving(dt) {
      const kbThrottle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const kbSteer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      const kbBrake = keys.has('ShiftLeft') || keys.has('ShiftRight');

      const joyThrottle = Math.abs(joyVec.y) > 0.08 ? -joyVec.y : 0;
      const joySteer = Math.abs(joyVec.x) > 0.08 ? -joyVec.x : 0;

      const driveInput = locked ? { throttle: 0, steer: 0, brake: true, horn: false } : {
        throttle: Math.max(-1, Math.min(1, joyThrottle + kbThrottle)),
        steer: Math.max(-1, Math.min(1, joySteer + kbSteer)),
        brake: brakeHeld || kbBrake,
        horn: hornPressed
      };
      hornPressed = false;

      if (vehicles && vehicles.update) {
        vehicles.update(dt, driveInput, true);
      }
      const cs = (vehicles && vehicles.getCarState) ? vehicles.getCarState() : { x: pos.x, y: pos.y, z: pos.z, yaw, speed: 0, steer: 0 };
      pos.set(cs.x, cs.y, cs.z);
      yaw = cs.yaw;

      // Seat sculpted player inside the right-hand driver seat in 3rd-person view
      const isFirst = viewMode === 'first';
      rig.root.visible = !isFirst;
      if (!isFirst) {
        const rightX = Math.cos(cs.yaw), rightZ = -Math.sin(cs.yaw);
        const fwdX = -Math.sin(cs.yaw), fwdZ = -Math.cos(cs.yaw);
        rig.root.position.set(cs.x + rightX * 0.32 - fwdX * 0.10, cs.y + 0.04, cs.z + rightZ * 0.32 - fwdZ * 0.10);
        rig.root.rotation.y = cs.yaw;
        rig.body.scale.setScalar(0.76);
        rig.body.position.set(0, -0.10, 0);
        rig.legPivots[0].rotation.x = 1.35;
        rig.legPivots[1].rotation.x = 1.35;
        rig.kneePivots[0].rotation.x = -1.25;
        rig.kneePivots[1].rotation.x = -1.25;
        rig.armPivots[0].rotation.set(0.78, 0, -0.16);
        rig.armPivots[1].rotation.set(0.78, 0, 0.16);
        rig.elbowPivots[0].rotation.x = 0.42;
        rig.elbowPivots[1].rotation.x = 0.42;
        rig.headPivot.rotation.set(0, cs.steer * 0.35, 0);
      }

      // Gently auto-follow car heading if user hasn't dragged look recently
      if (Math.abs(cs.speed) > 0.35 && timeNow - lastLookDragTime > 1.25) {
        camYaw = lerpAngle(camYaw, cs.yaw, Math.min(1, dt * 3.8));
      }
      if (timeNow - lastLookDragTime > 1.8) {
        const restPitch = isFirst ? -0.04 : -0.18;
        camPitch += (restPitch - camPitch) * Math.min(1, dt * 2.2);
      }

      if (camera) {
        if (isFirst) {
          const rightX = Math.cos(cs.yaw), rightZ = -Math.sin(cs.yaw);
          const fwdX = -Math.sin(cs.yaw), fwdZ = -Math.cos(cs.yaw);
          camera.position.set(
            cs.x + rightX * 0.31 + fwdX * 0.02,
            cs.y + 1.18,
            cs.z + rightZ * 0.31 + fwdZ * 0.02
          );
          camera.rotation.set(camPitch, camYaw, 0);
        } else {
          const speedFrac = Math.min(1, Math.abs(cs.speed) / 13.5);
          const targetDist = 6.2 + speedFrac * 0.95;
          const targetH = 2.4 + speedFrac * 0.18;
          curDist += (targetDist - curDist) * Math.min(1, dt * 4.5);
          curHeight += (targetH - curHeight) * Math.min(1, dt * 4.5);
          curShoulder += (0 - curShoulder) * Math.min(1, dt * 5.0);
          curLookY += (1.15 - curLookY) * Math.min(1, dt * 5.0);

          const targetCamX = cs.x + Math.sin(camYaw) * Math.cos(camPitch) * curDist;
          const targetCamZ = cs.z + Math.cos(camYaw) * Math.cos(camPitch) * curDist;
          const desiredCamY = cs.y + curHeight - Math.sin(camPitch) * curDist * 0.65;
          const gFloor = WH.getGroundHeight(targetCamX, targetCamZ) + 0.45;
          const clampedY = Math.max(gFloor, desiredCamY);

          if (!camReady) {
            camera.position.set(targetCamX, clampedY, targetCamZ);
            camReady = true;
          } else {
            const smooth = Math.min(1, dt * 9.5);
            camera.position.x += (targetCamX - camera.position.x) * smooth;
            camera.position.y += (clampedY - camera.position.y) * smooth;
            camera.position.z += (targetCamZ - camera.position.z) * smooth;
          }
          camera.lookAt(cs.x, cs.y + curLookY, cs.z);
        }
      }
      pitch = camPitch;
    }

    function updateOnFoot(dt) {
      // Keep parked car gently updated (wheel settle, brake fade)
      if (vehicles && vehicles.update) vehicles.update(dt, { throttle: 0, steer: 0, brake: false }, false);

      const kbFwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const kbSide = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);

      let moveX = locked ? 0 : (joyVec.x + kbSide);
      let moveY = locked ? 0 : (joyVec.y - kbFwd); // negative Y = forward
      const mag = Math.hypot(moveX, moveY);
      if (mag > 1) { moveX /= mag; moveY /= mag; }
      const moving = mag > 0.08;

      const shiftSprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const runNow = moving && (sprinting || shiftSprint || mag > 0.88);
      const speed = runNow ? 6.1 : 3.5;

      let stepAmt = 0;
      if (moving) {
        // Move relative to camera yaw (GTA 5 feel!)
        const fwdX = -Math.sin(camYaw), fwdZ = -Math.cos(camYaw);
        const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
        const wx = fwdX * (-moveY) + rightX * moveX;
        const wz = fwdZ * (-moveY) + rightZ * moveX;
        const wLen = Math.hypot(wx, wz) || 1;
        const dirX = wx / wLen, dirZ = wz / wLen;

        stepAmt = speed * Math.min(1, mag);
        const nx = pos.x + dirX * stepAmt * dt;
        const nz = pos.z + dirZ * stepAmt * dt;
        const resolved = WC.resolve(nx, nz, 0.42, true);
        pos.set(resolved.x, WH.getGroundHeight(resolved.x, resolved.z), resolved.z);

        // Smoothly rotate character toward movement direction (3rd-person) or lock to camera (1st-person)
        if (viewMode === 'third') {
          const moveYaw = Math.atan2(-dirX, -dirZ);
          yaw = lerpAngle(yaw, moveYaw, Math.min(1, dt * 11.5));
        } else {
          yaw = camYaw;
        }

        // Advance walk cycle & trigger subtle surface-aware footsteps
        const cycleRate = runNow ? 12.0 : 8.2;
        const prevSin = Math.sin(walkPhase);
        walkPhase += cycleRate * dt;
        bobPhase += cycleRate * dt;
        if (prevSin <= 0 && Math.sin(walkPhase) > 0 && Audio && Audio.playFootstep) {
          Audio.playFootstep(WH.getSurfaceType(pos.x, pos.z));
        }
      } else {
        if (viewMode === 'first') yaw = camYaw;
        walkPhase = 0;
        bobPhase += dt * 1.8;
      }

      // Animate sculpted 3rd-person rig
      const isFirst = viewMode === 'first';
      rig.root.visible = !isFirst;
      rig.root.position.copy(pos);
      rig.root.rotation.y = yaw;
      rig.contactShadow.visible = !isFirst;

      if (!isFirst) {
        const swing = moving ? Math.sin(walkPhase) * (runNow ? 0.62 : 0.40) : 0;
        const bounce = moving ? Math.abs(Math.sin(walkPhase)) * (runNow ? 0.048 : 0.025) : Math.sin(timeNow * 2.1) * 0.008;
        rig.body.position.set(0, bounce, 0);
        rig.torso.rotation.x = moving ? (runNow ? 0.11 : 0.04) : 0;
        rig.scarfTail.rotation.x = moving ? -0.32 - Math.sin(walkPhase * 1.5) * 0.18 : -0.08 - Math.sin(timeNow * 2.6) * 0.06;

        // Legs + knee flex
        rig.legPivots[0].rotation.x = swing;
        rig.legPivots[1].rotation.x = -swing;
        rig.kneePivots[0].rotation.x = swing > 0 ? -0.06 : swing * 0.55;
        rig.kneePivots[1].rotation.x = -swing > 0 ? -0.06 : -swing * 0.55;

        // Left arm (holds bag gently lower/outward if carrying)
        const carryBag = !!(heldVisible && state && state.carryingBag);
        if (carryBag) {
          rig.armPivots[0].rotation.set(-0.10 + swing * 0.18, 0, -0.14);
          rig.elbowPivots[0].rotation.x = 0.22;
          if (rig.thirdBag) rig.thirdBag.rotation.x = -(rig.torso.rotation.x + rig.armPivots[0].rotation.x + rig.elbowPivots[0].rotation.x);
        } else {
          rig.armPivots[0].rotation.set(-swing * 0.72, 0, -0.06);
          rig.elbowPivots[0].rotation.x = moving ? 0.24 : 0.10;
        }

        // Right arm (raises smoothly when holding coffee cup)
        const holdCoffee = !!(heldVisible && state && state.heldDrink === 'coffee');
        if (holdCoffee) {
          rig.armPivots[1].rotation.set(0.45 + swing * 0.08, 0, 0.12);
          rig.elbowPivots[1].rotation.x = 0.72;
          if (rig.thirdCoffee) rig.thirdCoffee.rotation.x = -(rig.torso.rotation.x + rig.armPivots[1].rotation.x + rig.elbowPivots[1].rotation.x);
        } else {
          rig.armPivots[1].rotation.set(swing * 0.72, 0, 0.06);
          rig.elbowPivots[1].rotation.x = moving ? 0.24 : 0.10;
        }

        rig.headPivot.rotation.set(0, Math.sin(timeNow * 0.8) * 0.03, 0);
      }

      const steady = !!(state && state.settings && (state.settings.steadyCamera || state.settings.reduceMotion));

      // Subtle foreground bob for 1st-person held props (stabilized if Steady Camera or Reduce Motion is on)
      if (isFirst) {
        const bobScale = steady ? 0.0 : 1.0;
        const bobX = (moving ? Math.cos(bobPhase * 0.5) * 0.012 : Math.sin(timeNow * 1.4) * 0.003) * bobScale;
        const bobY = (moving ? Math.abs(Math.sin(bobPhase)) * 0.014 : Math.cos(timeNow * 1.6) * 0.004) * bobScale;
        fpCoffee.position.set(0.24 + bobX, -0.22 - bobY, -0.44);
        fpBag.position.set(-0.27 - bobX * 0.8, -0.28 - bobY * 0.9, -0.48);
        if (fpCoffee.userData.steam) {
          fpCoffee.userData.steam.material.opacity = 0.22 + Math.sin(timeNow * 3.5) * 0.08;
        }
      } else if (rig.thirdCoffee && rig.thirdCoffee.userData.steam && rig.thirdCoffee.visible) {
        rig.thirdCoffee.userData.steam.material.opacity = 0.22 + Math.sin(timeNow * 3.5) * 0.08;
      }

      // Update camera (GTA 5 over-the-shoulder 3rd-person or crisp eye-level 1st-person)
      if (camera) {
        if (isFirst) {
          const headBob = steady ? 0 : (moving ? Math.sin(bobPhase * 2) * (runNow ? 0.038 : 0.020) : Math.sin(timeNow * 1.7) * 0.006);
          camera.position.set(pos.x, pos.y + 1.56 + headBob, pos.z);
          camera.rotation.set(camPitch, camYaw, 0);
          camReady = true;
        } else {
          const targetDist = 3.85;
          const targetH = 1.62;
          const targetShoulder = 0.26;
          curDist += (targetDist - curDist) * Math.min(1, dt * 6.5);
          curHeight += (targetH - curHeight) * Math.min(1, dt * 6.5);
          curShoulder += (targetShoulder - curShoulder) * Math.min(1, dt * 6.0);
          curLookY += (1.36 - curLookY) * Math.min(1, dt * 6.0);

          const rightX = Math.cos(camYaw), rightZ = -Math.sin(camYaw);
          const pivotX = pos.x + rightX * curShoulder;
          const pivotZ = pos.z + rightZ * curShoulder;

          const targetCamX = pivotX + Math.sin(camYaw) * Math.cos(camPitch) * curDist;
          const targetCamZ = pivotZ + Math.cos(camYaw) * Math.cos(camPitch) * curDist;
          const desiredCamY = pos.y + curHeight - Math.sin(camPitch) * curDist * 0.72;
          const gFloor = WH.getGroundHeight(targetCamX, targetCamZ) + 0.36;
          const clampedY = Math.max(gFloor, desiredCamY);

          if (!camReady) {
            camera.position.set(targetCamX, clampedY, targetCamZ);
            camReady = true;
          } else {
            const smooth = Math.min(1, dt * 11.5);
            camera.position.x += (targetCamX - camera.position.x) * smooth;
            camera.position.y += (clampedY - camera.position.y) * smooth;
            camera.position.z += (targetCamZ - camera.position.z) * smooth;
          }
          camera.lookAt(pivotX, pos.y + curLookY, pivotZ);
        }
      }
      pitch = camPitch;
    }

    function update(dt) {
      const safeDt = Math.min(0.05, dt || 0.016);
      timeNow += safeDt;
      syncProps();
      if (driving) updateDriving(safeDt);
      else updateOnFoot(safeDt);
    }

    syncProps();

    return {
      pos,
      getYaw: () => yaw,
      getPitch: () => pitch,
      getViewMode: () => viewMode,
      setCameraView,
      toggleViewMode,
      isDriving: () => driving,
      setDriving,
      setLocked,
      setPose,
      syncProps,
      setHeldVisible,
      isHeldVisible: () => heldVisible,
      update
    };
  }

  return { create };
})();
