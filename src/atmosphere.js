/* SHIOKAZE (潮風) — World Realism, Wayfinding Signage, Coastal Props & Evening Fireflies
 * Self-contained ultra-low-draw-call atmosphere module.
 * Attaches window.ShiokazeAtmosphere = { build(scene) -> { update(t, dt, playerPos, mood), root, fireflies } } */
window.ShiokazeAtmosphere = (() => {
  const WH = window.WorldHeight;
  const WC = window.WorldCollision;

  function groundY(x, z) {
    try {
      if (WH && typeof WH.getGroundHeight === 'function') {
        const y = WH.getGroundHeight(x, z);
        return Number.isFinite(y) ? y : 0;
      }
    } catch (_) {}
    return 0;
  }

  function safeCreateBL(name, opts) {
    try {
      const BA = window.BlenderAssets;
      if (BA && typeof BA.create === 'function') {
        return BA.create(name, opts) || null;
      }
    } catch (_) {}
    return null;
  }

  function addColCircle(x, z, r, id, tag = 'prop') {
    if (WC && typeof WC.addCircle === 'function') {
      WC.addCircle(x, z, r, { id, tag });
    }
  }

  function addColBox(x, z, w, d, id, tag = 'prop') {
    if (WC && typeof WC.addBoxCenter === 'function') {
      WC.addBoxCenter(x, z, w, d, { id, tag });
    }
  }

  function addInteract(spec) {
    if (WC && typeof WC.addInteractable === 'function') {
      WC.addInteractable(spec);
    }
  }

  // Merge simple geometries into 1 draw call (normalizes non-indexed attributes)
  function mergeGeos(list) {
    const valid = list.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
    let total = 0;
    for (let i = 0; i < valid.length; i++) total += valid[i].attributes.position.count;
    const pos = new Float32Array(total * 3);
    const norm = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < valid.length; i++) {
      const g = valid[i];
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position.array;
      const n = g.attributes.normal.array;
      pos.set(p, off * 3);
      norm.set(n, off * 3);
      off += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    out.computeBoundingSphere();
    return out;
  }

  // Single-draw-call double-faced board (front +Z and back -Z both read left-to-right!)
  function createDoubleBoardGeo(w, h, thickness = 0.04) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hz = thickness * 0.5;
    const pos = new Float32Array([
      // Front (+Z)
      -hw, -hh, hz,   hw, -hh, hz,   hw,  hh, hz,
      -hw, -hh, hz,   hw,  hh, hz,  -hw,  hh, hz,
      // Back (-Z), horizontally flipped winding so text reads left-to-right from behind
       hw, -hh, -hz, -hw, -hh, -hz, -hw,  hh, -hz,
       hw, -hh, -hz, -hw,  hh, -hz,  hw,  hh, -hz
    ]);
    const norm = new Float32Array([
      0, 0, 1,  0, 0, 1,  0, 0, 1,
      0, 0, 1,  0, 0, 1,  0, 0, 1,
      0, 0, -1, 0, 0, -1, 0, 0, -1,
      0, 0, -1, 0, 0, -1, 0, 0, -1
    ]);
    const uv = new Float32Array([
      0, 0, 1, 0, 1, 1,
      0, 0, 1, 1, 0, 1,
      0, 0, 1, 0, 1, 1,
      0, 0, 1, 1, 0, 1
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    return geo;
  }

  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext && c.getContext('2d');
    if (g) drawFn(g, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function drawRoundedRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  // Crisp procedural <canvas> texture for directional wooden signposts
  function makeSignpostTex(titleJp, entries) {
    return makeCanvasTex(512, 320, (g, w, h) => {
      // Warm weathered Japanese cedar planks
      const bg = g.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#f3e7cf');
      bg.addColorStop(1, '#e4d1ae');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Subtle horizontal cedar grain lines
      g.strokeStyle = 'rgba(116, 78, 42, 0.12)';
      g.lineWidth = 2;
      for (let y = 16; y < h; y += 22) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y + ((y % 44 === 16) ? 3 : -2));
        g.stroke();
      }

      // Dark timber frame & inner accent rule
      g.strokeStyle = '#4e3523';
      g.lineWidth = 14;
      g.strokeRect(7, 7, w - 14, h - 14);
      g.strokeStyle = '#b94c38';
      g.lineWidth = 3;
      g.strokeRect(18, 18, w - 36, h - 36);

      // Header strip
      g.fillStyle = '#2c4c5c';
      g.fillRect(22, 22, w - 44, 48);
      g.fillStyle = '#fdf8ec';
      g.font = 'bold 24px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(titleJp, w * 0.5, 46);

      // Directional rows
      const count = entries.length;
      const topY = 86;
      const availH = h - topY - 28;
      const rowH = availH / Math.max(1, count);

      entries.forEach((line, idx) => {
        const cy = topY + rowH * (idx + 0.5);
        // Subtle plank divider
        if (idx > 0) {
          g.strokeStyle = 'rgba(78, 53, 35, 0.28)';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(32, topY + rowH * idx);
          g.lineTo(w - 32, topY + rowH * idx);
          g.stroke();
        }
        // Highlight directional arrow badge
        const arrow = line.slice(0, 1);
        const label = line.slice(1).trim();
        drawRoundedRect(g, 36, cy - 22, 46, 44, 10);
        g.fillStyle = '#c24c38';
        g.fill();

        g.fillStyle = '#fff9ee';
        g.font = 'bold 28px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(arrow, 59, cy + 1);

        g.fillStyle = '#2b2016';
        g.font = count === 1 ? 'bold 28px system-ui, sans-serif' : 'bold 26px system-ui, sans-serif';
        g.textAlign = 'left';
        g.fillText(label, 96, cy + 1, w - 132);
      });
    });
  }

  // Crisp procedural <canvas> Island Loop diagram for Station Route / Arrival Boards
  function makeRouteBoardTex(currentStationName) {
    return makeCanvasTex(768, 384, (g, w, h) => {
      // Clean cream enamel transit board
      g.fillStyle = '#f6f2e7';
      g.fillRect(0, 0, w, h);

      // Enoden coastal green & navy header
      g.fillStyle = '#1f4e43';
      g.fillRect(0, 0, w, 74);
      g.fillStyle = '#d79e3b';
      g.fillRect(0, 74, w, 6);

      g.fillStyle = '#fbf7ec';
      g.font = 'bold 26px system-ui, -apple-system, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText('SHIOKAZE ISLAND LOOP LINE · 潮風島環状線', 28, 30);

      g.fillStyle = '#cfe5dc';
      g.font = '600 17px system-ui, sans-serif';
      g.fillText('FULL-ISLAND COASTAL & MOUNTAIN TUNNEL ROUTE', 28, 56);

      // Current station badge on top right
      drawRoundedRect(g, w - 216, 16, 192, 42, 8);
      g.fillStyle = '#c84b36';
      g.fill();
      g.fillStyle = '#fff9f0';
      g.font = 'bold 17px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('★ ' + currentStationName, w - 120, 38);

      // Outer border
      g.strokeStyle = '#24343b';
      g.lineWidth = 10;
      g.strokeRect(5, 5, w - 10, h - 10);

      // Loop schematic diagram (rounded oval track)
      const lx = 96, ly = 128, lw = w - 192, lh = 136, lr = 66;
      g.strokeStyle = '#2c7565';
      g.lineWidth = 10;
      drawRoundedRect(g, lx, ly, lw, lh, lr);
      g.stroke();

      // Inner dashed rail track accent
      g.save();
      g.setLineDash([12, 10]);
      g.strokeStyle = '#d9b468';
      g.lineWidth = 2.5;
      drawRoundedRect(g, lx + 8, ly + 8, lw - 16, lh - 16, lr - 8);
      g.stroke();
      g.restore();

      // Directional arrows along loop
      g.fillStyle = '#2c7565';
      g.font = 'bold 24px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('⇄', w * 0.34, ly + 2);
      g.fillText('⇄', w * 0.66, ly + 2);
      g.fillText('⇄', w * 0.5, ly + lh + 2);

      // 5 loop stops positioned clearly on the circuit
      const stops = [
        { name: 'Shiokaze Sta.', jp: '潮風駅', x: 162, y: ly + lh, active: currentStationName === 'SHIOKAZE STA.' },
        { name: 'Crossing', jp: '踏切', x: 384, y: ly + lh, active: false },
        { name: 'East Tunnel', jp: '東トンネル', x: 652, y: ly + lh * 0.5, active: false },
        { name: 'Kaze no Sato Village', jp: '風の里駅', x: 384, y: ly, active: currentStationName === 'KAZE NO SATO' },
        { name: 'West Tunnel', jp: '西トンネル', x: 116, y: ly + lh * 0.5, active: false }
      ];

      stops.forEach((st) => {
        // Node circle
        g.beginPath();
        g.arc(st.x, st.y, st.active ? 15 : 11, 0, Math.PI * 2);
        g.fillStyle = st.active ? '#c84b36' : '#f7f3e8';
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = st.active ? '#fff3dc' : '#1f4e43';
        g.stroke();

        // Label placement relative to node
        const isTop = st.y === ly;
        const isSideL = st.x < 140;
        const isSideR = st.x > 620;
        let tx = st.x;
        let ty = isTop ? st.y - 26 : st.y + 28;
        g.textAlign = 'center';
        if (isSideL) { tx = st.x + 22; ty = st.y - 24; g.textAlign = 'left'; }
        if (isSideR) { tx = st.x - 22; ty = st.y - 24; g.textAlign = 'right'; }

        g.fillStyle = st.active ? '#b23624' : '#1d2b30';
        g.font = st.active ? 'bold 19px system-ui, sans-serif' : 'bold 17px system-ui, sans-serif';
        g.fillText(st.name, tx, ty);

        g.fillStyle = '#5c696d';
        g.font = '600 13px system-ui, sans-serif';
        g.fillText(st.jp, tx, ty + 18);
      });

      // Bottom full-loop summary strip
      g.fillStyle = '#eae3d2';
      g.fillRect(14, h - 54, w - 28, 40);
      g.fillStyle = '#243a40';
      g.font = 'bold 17px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('Shiokaze Sta. ⇄ Crossing ⇄ East Tunnel ⇄ Kaze no Sato Village ⇄ West Tunnel', w * 0.5, h - 34, w - 48);
    });
  }

  function build(scene) {
    const root = new THREE.Group();
    root.name = 'ShiokazeAtmosphere';
    if (scene) scene.add(root);

    // Shared materials (ultra-low draw calls)
    const cedarMat = new THREE.MeshStandardMaterial({ color: '#6b482f', roughness: 0.86, metalness: 0.04 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#2b363d', roughness: 0.48, metalness: 0.62 });
    const rockFallbackMat = new THREE.MeshStandardMaterial({ color: '#6c706b', roughness: 0.94, metalness: 0.03 });
    const awningFallbackMat = new THREE.MeshStandardMaterial({ color: '#b94c38', roughness: 0.82 });
    const benchFallbackMat = new THREE.MeshStandardMaterial({ color: '#8f623c', roughness: 0.78 });

    // Shared geometries
    const boardSignGeo = createDoubleBoardGeo(1.34, 0.82, 0.045);
    const routeBoardGeo = createDoubleBoardGeo(2.05, 1.02, 0.05);

    // Fallback signpost frame (1 merged geometry)
    let fallbackSignpostGeo = null;
    function getFallbackSignpostGeo() {
      if (fallbackSignpostGeo) return fallbackSignpostGeo;
      const base = new THREE.BoxGeometry(0.28, 0.18, 0.28);
      base.translate(0, 0.09, 0);
      const post = new THREE.CylinderGeometry(0.065, 0.08, 2.25, 8);
      post.translate(0, 1.125, 0);
      const cap = new THREE.BoxGeometry(1.48, 0.09, 0.22);
      cap.translate(0, 2.32, 0);
      fallbackSignpostGeo = mergeGeos([base, post, cap]);
      return fallbackSignpostGeo;
    }

    // ─── 1. Directional Wooden Signposts (3 districts) ────────────────────────
    const signpostSpecs = [
      {
        id: 'sign_harbour_fork',
        x: 4.2,
        z: 18.8,
        yaw: 0,
        title: '潮風案内 · SHIOKAZE',
        lines: ['↑ Shrine Viewpoint', '← Shiokaze Sta.', '→ Kaze no Sato (East Rd)']
      },
      {
        id: 'sign_east_road',
        x: 44.5,
        z: 16.0,
        yaw: 0,
        title: '東海岸道路 · EAST COAST RD',
        lines: ['↑ Kaze no Sato Village (130m)']
      },
      {
        id: 'sign_village_plaza',
        x: 6.8,
        z: -148.0,
        yaw: 0,
        title: '風の里 · KAZE NO SATO',
        lines: ['↑ Bell Shrine', '↓ Train Station', '← Waterwheel']
      }
    ];

    signpostSpecs.forEach((sp) => {
      const gy = groundY(sp.x, sp.z);
      const grp = new THREE.Group();
      grp.name = sp.id;
      grp.position.set(sp.x, gy, sp.z);
      grp.rotation.y = sp.yaw;

      const blPost = safeCreateBL('wooden_signpost', { castShadow: true, receiveShadow: true });
      if (blPost) {
        grp.add(blPost);
      } else {
        const postMesh = new THREE.Mesh(getFallbackSignpostGeo(), cedarMat);
        postMesh.castShadow = true;
        postMesh.receiveShadow = true;
        grp.add(postMesh);
      }

      // Mount crisp procedural <canvas> directional board cleanly onto the signpost
      const tex = makeSignpostTex(sp.title, sp.lines);
      const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.56, metalness: 0.04 });
      const plaque = new THREE.Mesh(boardSignGeo, signMat);
      plaque.position.set(0.02, 1.88, 0);
      plaque.castShadow = true;
      grp.add(plaque);

      root.add(grp);
      addColCircle(sp.x, sp.z, 0.28, sp.id, 'prop');
      addInteract({
        id: sp.id + '_read',
        x: sp.x,
        y: gy,
        z: sp.z,
        radius: 2.3,
        kind: 'sign',
        label: 'Read Signpost',
        title: sp.title,
        text: sp.lines.join(' · ')
      });
    });

    // ─── 2. Station Route / Arrival Boards (2 stations) ─────────────────────
    // Shared stand geometry (twin steel/timber uprights + base plates + header trim)
    const standP1 = new THREE.CylinderGeometry(0.045, 0.052, 2.08, 8);
    standP1.translate(-0.96, 1.04, 0);
    const standP2 = new THREE.CylinderGeometry(0.045, 0.052, 2.08, 8);
    standP2.translate(0.96, 1.04, 0);
    const standB1 = new THREE.BoxGeometry(0.22, 0.08, 0.22);
    standB1.translate(-0.96, 0.04, 0);
    const standB2 = new THREE.BoxGeometry(0.22, 0.08, 0.22);
    standB2.translate(0.96, 0.04, 0);
    const standFrame = new THREE.BoxGeometry(2.14, 1.12, 0.04);
    standFrame.translate(0, 1.48, 0);
    const routeStandGeo = mergeGeos([standP1, standP2, standB1, standB2, standFrame]);

    const routeBoardSpecs = [
      { id: 'route_board_shiokaze', x: -17.8, z: 10.6, yaw: 0, badge: 'SHIOKAZE STA.', title: 'Shiokaze Station Route Map' },
      { id: 'route_board_kaze', x: -5.8, z: -126.2, yaw: 0, badge: 'KAZE NO SATO', title: 'Kaze no Sato Station Route Map' }
    ];

    routeBoardSpecs.forEach((rb) => {
      const gy = groundY(rb.x, rb.z);
      const grp = new THREE.Group();
      grp.name = rb.id;
      grp.position.set(rb.x, gy, rb.z);
      grp.rotation.y = rb.yaw;

      const frame = new THREE.Mesh(routeStandGeo, darkMetalMat);
      frame.castShadow = true;
      frame.receiveShadow = true;
      grp.add(frame);

      const tex = makeRouteBoardTex(rb.badge);
      const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.08 });
      const face = new THREE.Mesh(routeBoardGeo, faceMat);
      face.position.set(0, 1.48, 0);
      grp.add(face);

      root.add(grp);
      addColBox(rb.x, rb.z, 2.15, 0.34, rb.id, 'prop');
      addInteract({
        id: rb.id + '_read',
        x: rb.x,
        y: gy,
        z: rb.z,
        radius: 2.3,
        kind: 'sign',
        label: 'Check Train Route',
        title: rb.title,
        text: 'Island Loop: Shiokaze Sta. ⇄ Crossing ⇄ East Tunnel ⇄ Kaze no Sato Village ⇄ West Tunnel.'
      });
    });

    // ─── 3. Cozy Village Market Stalls, Coastal Boulders, Pier Lamps & Benches ──
    // 3a. 2 Village Market Stalls flanking Village Plaza
    const stallSpecs = [
      {
        id: 'village_market_west',
        x: -9.5,
        z: -146.0,
        yaw: Math.PI * 0.5,
        title: 'Kaze no Sato Produce Stall',
        text: 'Fresh mountain citrus, roasted green tea leaves, and sweet bamboo rice cakes from the northern valley.'
      },
      {
        id: 'village_market_east',
        x: 9.5,
        z: -146.0,
        yaw: -Math.PI * 0.5,
        title: 'Handcraft & Pottery Stall',
        text: 'Glazed seaside teacups, woven cedar baskets, and brass wind-chimes made in Kaze no Sato.'
      }
    ];

    let fallbackStallCounterGeo = null;
    let fallbackStallRoofGeo = null;
    function getFallbackStallGeos() {
      if (!fallbackStallCounterGeo) {
        const counter = new THREE.BoxGeometry(2.8, 0.92, 1.15);
        counter.translate(0, 0.46, 0);
        const p1 = new THREE.BoxGeometry(0.12, 2.4, 0.12); p1.translate(-1.32, 1.2, -0.5);
        const p2 = new THREE.BoxGeometry(0.12, 2.4, 0.12); p2.translate(1.32, 1.2, -0.5);
        const p3 = new THREE.BoxGeometry(0.12, 2.2, 0.12); p3.translate(-1.32, 1.1, 0.5);
        const p4 = new THREE.BoxGeometry(0.12, 2.2, 0.12); p4.translate(1.32, 1.1, 0.5);
        fallbackStallCounterGeo = mergeGeos([counter, p1, p2, p3, p4]);
        fallbackStallRoofGeo = new THREE.BoxGeometry(3.1, 0.16, 1.75);
        fallbackStallRoofGeo.rotateX(0.18);
        fallbackStallRoofGeo.translate(0, 2.38, 0.04);
      }
      return { body: fallbackStallCounterGeo, roof: fallbackStallRoofGeo };
    }

    stallSpecs.forEach((st) => {
      const gy = groundY(st.x, st.z);
      const blStall = safeCreateBL('market_stall', { castShadow: true, receiveShadow: true });
      if (blStall) {
        blStall.position.set(st.x, gy, st.z);
        blStall.rotation.y = st.yaw;
        root.add(blStall);
      } else {
        const fb = getFallbackStallGeos();
        const grp = new THREE.Group();
        grp.position.set(st.x, gy, st.z);
        grp.rotation.y = st.yaw;
        const mBody = new THREE.Mesh(fb.body, cedarMat);
        mBody.castShadow = true;
        mBody.receiveShadow = true;
        const mRoof = new THREE.Mesh(fb.roof, awningFallbackMat);
        mRoof.castShadow = true;
        grp.add(mBody, mRoof);
        root.add(grp);
      }
      // Rotated +/-90 deg around Y -> 1.85m along X, 3.0m along Z
      addColBox(st.x, st.z, 1.85, 3.0, st.id, 'prop');
      addInteract({
        id: st.id + '_browse',
        x: st.x + (st.x < 0 ? 1.5 : -1.5),
        y: gy,
        z: st.z,
        radius: 2.2,
        kind: 'lore',
        label: 'Browse Market Stall',
        title: st.title,
        text: st.text
      });
    });

    // 3b. 10 Sculpted Coastal Boulders (cove beach edge, lighthouse headland & mountain pass)
    const boulderSpecs = [
      // Cove beach edge (3)
      { x: -4.8, z: 26.6, yaw: 0.4, scale: 0.78 },
      { x:  5.1, z: 27.1, yaw: 1.9, scale: 0.86 },
      { x:  5.0, z: 30.2, yaw: 3.1, scale: 0.95 },
      // Lighthouse headland / breakwater (3)
      { x: 30.2, z: 36.4, yaw: 0.8, scale: 1.05 },
      { x: 39.6, z: 36.2, yaw: 2.4, scale: 1.15 },
      { x: 39.8, z: 28.4, yaw: 4.1, scale: 0.90 },
      // Mountain pass & hillside (4)
      { x: 40.6, z: -48.0, yaw: 1.1, scale: 1.22 },
      { x: 49.4, z: -66.0, yaw: 2.7, scale: 1.30 },
      { x: 40.4, z: -92.0, yaw: 4.5, scale: 1.18 },
      { x: -10.2, z: -43.5, yaw: 0.6, scale: 1.08 }
    ];

    let rockFallbackGeo = null;
    function getRockFallbackGeo() {
      if (rockFallbackGeo) return rockFallbackGeo;
      const g = new THREE.DodecahedronGeometry(1.0, 1);
      g.scale(1.15, 0.56, 0.95);
      g.translate(0, 0.36, 0);
      rockFallbackGeo = g;
      return rockFallbackGeo;
    }

    boulderSpecs.forEach((b, idx) => {
      const gy = groundY(b.x, b.z);
      const blRock = safeCreateBL('mountain_rock', { scale: b.scale, castShadow: true, receiveShadow: true });
      if (blRock) {
        blRock.position.set(b.x, gy, b.z);
        blRock.rotation.y = b.yaw;
        root.add(blRock);
      } else {
        const m = new THREE.Mesh(getRockFallbackGeo(), rockFallbackMat);
        m.scale.setScalar(b.scale);
        m.position.set(b.x, gy, b.z);
        m.rotation.y = b.yaw;
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);
      }
      addColCircle(b.x, b.z, 0.95 * b.scale, 'coastal_boulder_' + idx, 'rock');
    });

    // 3c. 2 Pier Lamps flanking the Harbour Pier approaches (reusing BlenderAssets 'pier_lamp')
    const pierLampSpecs = [
      { id: 'pier_lamp_w', x: -15.4, z: 25.0, yaw: Math.PI },
      { id: 'pier_lamp_e', x: 14.8,  z: 25.0, yaw: 0 }
    ];
    let lampFallbackGeo = null;
    function getLampFallbackGeo() {
      if (lampFallbackGeo) return lampFallbackGeo;
      const base = new THREE.CylinderGeometry(0.12, 0.16, 0.35, 8); base.translate(0, 0.175, 0);
      const pole = new THREE.CylinderGeometry(0.045, 0.055, 2.55, 8); pole.translate(0, 1.45, 0);
      const arm = new THREE.BoxGeometry(0.65, 0.06, 0.06); arm.translate(0.32, 2.7, 0);
      lampFallbackGeo = mergeGeos([base, pole, arm]);
      return lampFallbackGeo;
    }
    pierLampSpecs.forEach((lp) => {
      const gy = groundY(lp.x, lp.z);
      const blLamp = safeCreateBL('pier_lamp', { castShadow: true, receiveShadow: true });
      if (blLamp) {
        blLamp.position.set(lp.x, gy, lp.z);
        blLamp.rotation.y = lp.yaw;
        root.add(blLamp);
      } else {
        const m = new THREE.Mesh(getLampFallbackGeo(), darkMetalMat);
        m.position.set(lp.x, gy, lp.z);
        m.rotation.y = lp.yaw;
        m.castShadow = true;
        root.add(m);
      }
      addColCircle(lp.x, lp.z, 0.24, lp.id, 'pole');
    });

    // 3d. 4 Benches along the scenic Harbour & Village Plaza
    const benchSpecs = [
      {
        id: 'atmo_bench_harbour_w',
        x: -22.0,
        z: 23.8,
        yaw: 0,
        w: 1.65,
        d: 0.68,
        title: 'West Pier Overlook Bench',
        text: 'Wooden fishing boats sway gently below as the tide washes against the stone seawall.'
      },
      {
        id: 'atmo_bench_harbour_e',
        x: 23.5,
        z: 23.8,
        yaw: 0,
        w: 1.65,
        d: 0.68,
        title: 'Lighthouse View Bench',
        text: 'Clear view across the east pier toward Shiokaze East Light and the open Pacific.'
      },
      {
        id: 'atmo_bench_plaza_w',
        x: -6.2,
        z: -151.6,
        yaw: Math.PI * 0.25,
        w: 1.35,
        d: 1.35,
        title: 'Village Plaza Bench',
        text: 'Stone lanterns glow beside the old village well while mountain water turns the mill.'
      },
      {
        id: 'atmo_bench_plaza_e',
        x: 6.2,
        z: -151.6,
        yaw: -Math.PI * 0.25,
        w: 1.35,
        d: 1.35,
        title: 'Sakura Terrace Bench',
        text: 'A calm rest stop looking toward the rice terraces and the northern bell shrine.'
      }
    ];

    let benchFallbackGeo = null;
    function getBenchFallbackGeo() {
      if (benchFallbackGeo) return benchFallbackGeo;
      const seat = new THREE.BoxGeometry(1.56, 0.08, 0.46); seat.translate(0, 0.44, 0);
      const back = new THREE.BoxGeometry(1.56, 0.34, 0.06); back.translate(0, 0.68, -0.2);
      const l1 = new THREE.BoxGeometry(0.08, 0.44, 0.42); l1.translate(-0.66, 0.22, 0);
      const l2 = new THREE.BoxGeometry(0.08, 0.44, 0.42); l2.translate(0.66, 0.22, 0);
      benchFallbackGeo = mergeGeos([seat, back, l1, l2]);
      return benchFallbackGeo;
    }

    benchSpecs.forEach((bn) => {
      const gy = groundY(bn.x, bn.z);
      const blBench = safeCreateBL('wooden_bench', { castShadow: true, receiveShadow: true });
      if (blBench) {
        blBench.position.set(bn.x, gy, bn.z);
        blBench.rotation.y = bn.yaw;
        root.add(blBench);
      } else {
        const m = new THREE.Mesh(getBenchFallbackGeo(), benchFallbackMat);
        m.position.set(bn.x, gy, bn.z);
        m.rotation.y = bn.yaw;
        m.castShadow = true;
        m.receiveShadow = true;
        root.add(m);
      }
      addColBox(bn.x, bn.z, bn.w, bn.d, bn.id, 'bench');
      addInteract({
        id: bn.id + '_rest',
        x: bn.x + Math.sin(bn.yaw) * 0.85,
        y: gy,
        z: bn.z + Math.cos(bn.yaw) * 0.85,
        radius: 2.0,
        kind: 'rest',
        label: 'Rest on Bench',
        title: bn.title,
        text: bn.text
      });
    });

    // ─── 4. Evening Fireflies (THREE.Points — 1 draw call, ~65 points) ───────
    const FIREFLY_COUNT = 66;
    const ffBasePos = new Float32Array(FIREFLY_COUNT * 3);
    const ffPos = new Float32Array(FIREFLY_COUNT * 3);
    const ffPhase = new Float32Array(FIREFLY_COUNT);
    const ffScale = new Float32Array(FIREFLY_COUNT);

    // Deterministic seeded PRNG for consistent organic scatter
    let seed = 9137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < FIREFLY_COUNT; i++) {
      let fx, fz, fh;
      if (i < 24) {
        // Kaze no Sato stream & plaza (-24..+8, -162..-135)
        fx = -23.5 + rand() * 31.5;
        fz = -161.0 + rand() * 26.0;
        fh = 0.45 + rand() * 1.95;
      } else if (i < 44) {
        // Kaze no Sato Rice Terraces (+18..+36, -147..-128)
        fx = 18.2 + rand() * 17.5;
        fz = -146.5 + rand() * 18.5;
        fh = 0.50 + rand() * 1.75;
      } else if (i < 58) {
        // South Sakura Shrine Hillside (-16..+16, -50..-22)
        fx = -15.5 + rand() * 31.0;
        fz = -49.5 + rand() * 27.0;
        fh = 0.65 + rand() * 2.15;
      } else {
        // North Bell Shrine hillside (-11..+11, -179..-165)
        fx = -10.5 + rand() * 21.0;
        fz = -178.5 + rand() * 13.0;
        fh = 0.60 + rand() * 2.00;
      }
      const fy = groundY(fx, fz) + fh;
      const k = i * 3;
      ffBasePos[k] = fx; ffBasePos[k + 1] = fy; ffBasePos[k + 2] = fz;
      ffPos[k] = fx;     ffPos[k + 1] = fy;     ffPos[k + 2] = fz;
      ffPhase[i] = rand() * Math.PI * 2;
      ffScale[i] = 0.75 + rand() * 0.65;
    }

    const ffGeo = new THREE.BufferGeometry();
    const ffPosAttr = new THREE.BufferAttribute(ffPos, 3);
    ffGeo.setAttribute('position', ffPosAttr);
    ffGeo.setAttribute('aPhase', new THREE.BufferAttribute(ffPhase, 1));
    ffGeo.setAttribute('aScale', new THREE.BufferAttribute(ffScale, 1));

    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const ffMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uPixelRatio: { value: dpr }
      },
      vertexShader: `
        attribute float aPhase;
        attribute float aScale;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vPulse;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.5, -mv.z);
          float pulse = 0.42 + 0.58 * (0.5 + 0.5 * sin(uTime * 2.3 + aPhase * 3.1));
          vPulse = pulse;
          float sz = (9.5 * aScale * (0.85 + 0.25 * pulse) * uPixelRatio) * (24.0 / dist);
          gl_PointSize = clamp(sz, 3.0, 22.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uOpacity;
        varying float vPulse;
        void main() {
          vec2 c = gl_PointCoord - vec2(0.5);
          float r2 = dot(c, c) * 4.0;
          if (r2 > 1.0) discard;
          float glow = exp(-r2 * 4.2);
          float core = smoothstep(0.32, 0.0, r2);
          vec3 col = mix(vec3(1.0, 0.78, 0.24), vec3(1.0, 0.97, 0.76), core);
          float a = glow * vPulse * uOpacity;
          if (a < 0.005) discard;
          gl_FragColor = vec4(col, a);
        }`
    });

    const fireflies = new THREE.Points(ffGeo, ffMat);
    fireflies.name = 'EveningFireflies';
    fireflies.frustumCulled = false;
    fireflies.visible = false;
    root.add(fireflies);

    // ─── 5. Low-Overhead Frame Update ───────────────────────────────────────
    let currentOpacity = 0;

    function resolveMood(moodArg) {
      if (typeof moodArg === 'string' && moodArg) return moodArg;
      const g = window.__SHIOKAZE__;
      return (g && g.world && g.world.anim && g.world.anim.mood) ||
             (g && g.state && g.state.settings && g.state.settings.mood) ||
             'afternoon';
    }

    function isReduceMotion(rmArg) {
      if (typeof rmArg === 'boolean') return rmArg;
      if (typeof document !== 'undefined' && document.body && document.body.classList.contains('reduce-motion')) {
        return true;
      }
      const g = window.__SHIOKAZE__;
      return !!(g && g.state && g.state.settings && g.state.settings.reduceMotion);
    }

    function update(t, dt, playerPos, mood, reduceMotionFlag) {
      const time = Number.isFinite(t) ? t : 0;
      const step = Math.min(0.05, Math.max(0.001, Number.isFinite(dt) ? dt : 0.016));
      const activeMood = resolveMood(mood);
      const reduceMotion = isReduceMotion(reduceMotionFlag);

      // Fireflies appear strictly during sunset & twilight moods
      const targetOp = activeMood === 'twilight' ? 1.0 : (activeMood === 'sunset' ? 0.82 : 0.0);
      if (Math.abs(currentOpacity - targetOp) > 0.002) {
        const blend = Math.min(1, step * 3.0);
        currentOpacity += (targetOp - currentOpacity) * blend;
      } else {
        currentOpacity = targetOp;
      }

      const isVis = currentOpacity > 0.01;
      fireflies.visible = isVis;
      ffMat.uniforms.uOpacity.value = currentOpacity;

      // Sleep particle updates when hidden, reduceMotion is on, or player is far from all clusters
      if (!isVis || reduceMotion) return;

      ffMat.uniforms.uTime.value = time;

      const hasP = playerPos && Number.isFinite(playerPos.z);
      const pz = hasP ? playerPos.z : -148;
      const nearNorth = !hasP || Math.abs(pz - (-150)) < 80;
      const nearSouth = !hasP || Math.abs(pz - (-36)) < 75;
      if (!nearNorth && !nearSouth) return;

      const arr = ffPosAttr.array;
      for (let i = 0; i < FIREFLY_COUNT; i++) {
        // Sleep distant hemisphere particles
        const isSouth = i >= 44 && i < 58;
        if (isSouth && !nearSouth) continue;
        if (!isSouth && !nearNorth) continue;

        const k = i * 3;
        const ph = ffPhase[i];
        arr[k]     = ffBasePos[k]     + Math.sin(time * 0.58 + ph) * 0.95 + Math.cos(time * 0.27 + ph * 1.7) * 0.45;
        arr[k + 1] = ffBasePos[k + 1] + Math.sin(time * 0.92 + ph * 1.3) * 0.42;
        arr[k + 2] = ffBasePos[k + 2] + Math.cos(time * 0.52 + ph * 0.9) * 0.95;
      }
      ffPosAttr.needsUpdate = true;
    }

    return { update, root, fireflies };
  }

  return { build };
})();
