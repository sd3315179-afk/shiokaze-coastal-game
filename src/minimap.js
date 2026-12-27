/* GTA 5-inspired circular coastal radar minimap for Shiokaze (潮風). */
window.ShiokazeMinimap = (() => {
  let canvas = null;
  let ctx = null;
  const SIZE = 132;
  const HALF = SIZE / 2;
  const RADIUS = HALF - 5;
  const SCALE = 2.05; // pixels per world meter

  function readEntity(obj) {
    if (!obj) return null;
    if (obj.visible === false) return null;
    if (obj.group && obj.group.visible === false) return null;
    if (obj.mesh && obj.mesh.visible === false) return null;
    const p = obj.position || (obj.group && obj.group.position) || (obj.mesh && obj.mesh.position) || obj;
    if (typeof p.x !== 'number' || typeof p.z !== 'number') return null;
    let yaw = 0;
    if (typeof obj.yaw === 'number') yaw = obj.yaw;
    else if (typeof obj.heading === 'number') yaw = obj.heading;
    else if (typeof obj.rotY === 'number') yaw = obj.rotY;
    else if (obj.rotation && typeof obj.rotation.y === 'number') yaw = obj.rotation.y;
    else if (obj.group && obj.group.rotation && typeof obj.group.rotation.y === 'number') yaw = obj.group.rotation.y;
    else if (obj.mesh && obj.mesh.rotation && typeof obj.mesh.rotation.y === 'number') yaw = obj.mesh.rotation.y;
    return { x: p.x, z: p.z, yaw, visible: obj.visible !== false };
  }

  function init(el) {
    canvas = typeof el === 'string' ? document.querySelector(el) : (el || document.getElementById('minimapCanvas'));
    if (!canvas) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(SIZE * dpr);
    canvas.height = Math.round(SIZE * dpr);
    ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return !!ctx;
  }

  function toRadar(wx, wz, px, pz) {
    return {
      x: HALF + (wx - px) * SCALE,
      y: HALF + (wz - pz) * SCALE
    };
  }

  function clampToRim(rx, ry, maxR) {
    const dx = rx - HALF;
    const dy = ry - HALF;
    const d = Math.hypot(dx, dy);
    if (d <= maxR || d < 0.001) return { x: rx, y: ry, clamped: false };
    return { x: HALF + (dx / d) * maxR, y: HALF + (dy / d) * maxR, clamped: true };
  }

  function drawRectWorld(x1, z1, x2, z2, px, pz, fill, stroke, lw = 0) {
    const a = toRadar(x1, z1, px, pz);
    const w = (x2 - x1) * SCALE;
    const h = (z2 - z1) * SCALE;
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(a.x, a.y, w, h); }
    if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(a.x, a.y, w, h); }
  }

  function drawDotBlip(wx, wz, px, pz, radius, color, ringColor = '#ffffff', clamp = false, pulse = 0) {
    let pt = toRadar(wx, wz, px, pz);
    if (clamp) pt = clampToRim(pt.x, pt.y, RADIUS - 7);
    const dist = Math.hypot(pt.x - HALF, pt.y - HALF);
    if (!clamp && dist > RADIUS - 1) return;

    if (pulse > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius + 2 + pulse * 4.5, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0, 0.55 * (1 - pulse));
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (ringColor) {
      ctx.lineWidth = pt.clamped ? 1.4 : 1.5;
      ctx.strokeStyle = ringColor;
      ctx.stroke();
    }
  }

  function drawCarIcon(wx, wz, yaw, px, pz) {
    let pt = toRadar(wx, wz, px, pz);
    pt = clampToRim(pt.x, pt.y, RADIUS - 8);
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(-yaw);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 3;
    ctx.fillStyle = '#18c6d8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    // Sleek compact top-down coupe silhouette
    ctx.beginPath();
    ctx.moveTo(0, -5.2);
    ctx.quadraticCurveTo(3.6, -4.6, 3.6, -1.6);
    ctx.lineTo(3.6, 3.2);
    ctx.quadraticCurveTo(3.4, 5.0, 0, 5.0);
    ctx.quadraticCurveTo(-3.4, 5.0, -3.6, 3.2);
    ctx.lineTo(-3.6, -1.6);
    ctx.quadraticCurveTo(-3.6, -4.6, 0, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Windshield glint
    ctx.fillStyle = 'rgba(13, 35, 50, 0.75)';
    ctx.fillRect(-2.1, -1.8, 4.2, 2.2);
    ctx.restore();
  }

  function update(playerPos, yaw = 0, trainObj = null, carObj = null, catObj = null, walkers = null) {
    if (!ctx || !playerPos) return;
    const px = typeof playerPos.x === 'number' ? playerPos.x : 0;
    const pz = typeof playerPos.z === 'number' ? playerPos.z : 0;
    const heading = typeof yaw === 'number' ? yaw : 0;
    const t = performance.now() * 0.001;

    ctx.clearRect(0, 0, SIZE, SIZE);

    // Outer ambient shadow ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(HALF, HALF, RADIUS + 4.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(14, 23, 33, 0.86)';
    ctx.fill();
    ctx.restore();

    // Clip to radar circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(HALF, HALF, RADIUS, 0, Math.PI * 2);
    ctx.clip();

    // Base coastal town canvas
    ctx.fillStyle = '#c8c5b8';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Subtle map grid lines
    ctx.strokeStyle = 'rgba(55, 68, 82, 0.08)';
    ctx.lineWidth = 1;
    const gridStep = 10;
    const startX = Math.floor((px - 40) / gridStep) * gridStep;
    const startZ = Math.floor((pz - 40) / gridStep) * gridStep;
    ctx.beginPath();
    for (let gx = startX; gx <= px + 40; gx += gridStep) {
      const rx = HALF + (gx - px) * SCALE;
      ctx.moveTo(rx, 0); ctx.lineTo(rx, SIZE);
    }
    for (let gz = startZ; gz <= pz + 40; gz += gridStep) {
      const ry = HALF + (gz - pz) * SCALE;
      ctx.moveTo(0, ry); ctx.lineTo(SIZE, ry);
    }
    ctx.stroke();

    // Green hillside north of Z = -20
    drawRectWorld(-120, -120, 120, -20, px, pz, '#5c9164');
    // Subtle hillside elevation bands
    drawRectWorld(-120, -120, 120, -30, px, pz, '#4f8358');
    drawRectWorld(-13.5, -54, 13.5, -39.5, px, pz, '#6d9f70', 'rgba(255,255,255,0.22)', 1);
    // Stone shrine staircase
    drawRectWorld(-3.2, -40, 3.2, -20, px, pz, '#d7d1c4');
    // Stair tread ticks
    ctx.strokeStyle = 'rgba(70, 74, 68, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let sz = -38; sz <= -21; sz += 2.5) {
      const l = toRadar(-2.8, sz, px, pz);
      const r = toRadar(2.8, sz, px, pz);
      ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y);
    }
    ctx.stroke();

    // Pacific Ocean blue south of Z = 25.6
    drawRectWorld(-120, 25.6, 120, 120, px, pz, '#2379a3');
    // Shallow turquoise coastline band
    drawRectWorld(-120, 25.6, 120, 29.2, px, pz, '#3e9ec0');
    // Animated subtle ocean wave glints
    ctx.strokeStyle = 'rgba(215, 245, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let wz = 30; wz <= 68; wz += 6) {
      const shift = Math.sin(t * 0.9 + wz * 0.4) * 3.5;
      const p1 = toRadar(-48 + shift, wz, px, pz);
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p1.x + 18, p1.y);
      ctx.moveTo(p1.x + 42, p1.y + 1.5);
      ctx.lineTo(p1.x + 62, p1.y + 1.5);
    }
    ctx.stroke();

    // Quiet Cove Beach sand
    drawRectWorld(-5.2, 25.6, 5.8, 33.0, px, pz, '#e4cf9f');

    // Lighthouse headland & East / West Piers
    drawRectWorld(29.0, 25.4, 41.0, 38.0, px, pz, '#8f968f', '#d9d4c7', 1);
    drawRectWorld(-20.2, 25.4, -15.8, 39.2, px, pz, '#9a7a56', '#d8c4a4', 1);
    drawRectWorld(14.8, 25.4, 19.2, 39.2, px, pz, '#9a7a56', '#d8c4a4', 1);

    // Coastal Promenade road along Z = 17.6..25.6
    drawRectWorld(-48, 17.6, 48, 25.6, px, pz, '#7b848c');
    // Concrete seawall edge
    drawRectWorld(-48, 24.9, 48, 25.7, px, pz, '#dedad0');

    // Seaside Back Alley (Z = 0.6..4.2) & side lanes
    drawRectWorld(-44, 0.8, 44, 4.0, px, pz, '#9ea5a8');
    drawRectWorld(-44, -12.6, 44, -9.8, px, pz, '#a6adb0');

    // Central Street (main north-south street)
    drawRectWorld(-4.0, -20.2, 4.0, 25.6, px, pz, '#68727a');
    // Crisp dashed center line on Central Street
    ctx.strokeStyle = 'rgba(248, 246, 236, 0.65)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3.5, 3.5]);
    ctx.beginPath();
    const csTop = toRadar(0, -19.5, px, pz);
    const csBot = toRadar(0, 24.5, px, pz);
    ctx.moveTo(csTop.x, csTop.y);
    ctx.lineTo(csBot.x, csBot.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanded Kaze no Sato Village (East Causeway, Plaza, Shrine, Stream & Rice Terraces)
    drawRectWorld(42, -28, 128, 25.6, px, pz, '#6f9c64');
    drawRectWorld(42, 25.6, 140, 60, px, pz, '#2379a3');
    drawRectWorld(42, 18.5, 92, 24.6, px, pz, '#68727a');
    drawRectWorld(80.7, -15, 87.3, 24.6, px, pz, '#68727a');
    drawRectWorld(76, -4, 92, 12, px, pz, '#cfc8b8', 'rgba(44,52,59,0.35)', 0.9);
    drawRectWorld(64, -10.5, 68, 25.0, px, pz, '#3b9eb8');
    drawRectWorld(62.3, -4.3, 69.7, -1.7, px, pz, '#b97b52');
    drawRectWorld(104, -20, 122, -9.5, px, pz, '#99b04e');
    drawRectWorld(51, -13, 60, 4, px, pz, '#99b04e');
    [
      [70.4, 11.0, 76.6, 16.0], [70.5, -15.9, 76.5, -11.1],
      [93.4, 11.0, 99.6, 16.0], [93.5, -15.9, 99.5, -11.1],
      [109.5, 10.4, 114.5, 16.6], [109.5, -4.6, 114.5, 1.6]
    ].forEach((b) => drawRectWorld(b[0], b[1], b[2], b[3], px, pz, '#b8a993', 'rgba(44,52,59,0.45)', 0.8));
    drawRectWorld(81.5, -21.0, 86.5, -16.0, px, pz, '#c8503c', '#ffffff', 0.8);
    // Kaze no Sato Village Station platform & curving island loop rail indicator
    drawRectWorld(75.5, -24.6, 92.5, -21.6, px, pz, '#e2dfd5', '#3b584d', 1);
    drawRectWorld(44, -27.5, 118, -25.5, px, pz, '#8c8a84'); // Village rail corridor
    drawRectWorld(45.5, -26.5, 48.0, 14.5, px, pz, '#8c8a84'); // East curve corridor

    // Coastal house footprints for authentic GTA town texture
    const blockColor = '#b0ab9d';
    const blockStroke = 'rgba(44, 52, 59, 0.35)';
    // Cafe, Shop & Harbour Tea House (3 enterable spaces)
    drawRectWorld(-12.0, -8.2, -4.4, -0.6, px, pz, '#98b49b', '#2f6a44', 1);
    drawRectWorld(4.4, -8.2, 12.0, -0.6, px, pz, '#9ca4c8', '#3c458c', 1);
    drawRectWorld(-26.4, 20.1, -21.6, 23.9, px, pz, '#7ba886', '#2e5c40', 1);
    // Surrounding neighborhood blocks
    [
      [-23, -8.4, -14.2, -0.8], [-34, -8.4, -25.4, -0.8],
      [14.2, -8.4, 23, -0.8], [25.4, -8.4, 34, -0.8],
      [-21, -18.2, -13, -13.2], [-11, -18.2, -5.2, -13.2],
      [5.2, -18.2, 11.5, -13.2], [13.5, -18.2, 21.5, -13.2],
      [-22, 4.6, -13.5, 8.8], [13.5, 4.6, 22.5, 8.8]
    ].forEach((b) => drawRectWorld(b[0], b[1], b[2], b[3], px, pz, blockColor, blockStroke, 0.8));

    // Shiokaze Station platform
    drawRectWorld(-30.5, 9.6, -13.5, 12.6, px, pz, '#e2dfd5', '#68737b', 1);

    // Horizontal Railway Track at Z = 14.5
    drawRectWorld(-65, 13.0, 65, 16.0, px, pz, '#8c8a84');
    // Crossing pad at Central Street
    drawRectWorld(-4.1, 12.8, 4.1, 16.2, px, pz, '#636c74');
    // Ties
    ctx.strokeStyle = 'rgba(65, 58, 48, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let tx = -60; tx <= 60; tx += 2.2) {
      const a = toRadar(tx, 13.4, px, pz);
      const b = toRadar(tx, 15.6, px, pz);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    // Dual steel rails
    ctx.strokeStyle = '#d7e3eb';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    const r1a = toRadar(-65, 13.85, px, pz), r1b = toRadar(65, 13.85, px, pz);
    const r2a = toRadar(-65, 15.15, px, pz), r2b = toRadar(65, 15.15, px, pz);
    ctx.moveTo(r1a.x, r1a.y); ctx.lineTo(r1b.x, r1b.y);
    ctx.moveTo(r2a.x, r2a.y); ctx.lineTo(r2b.x, r2b.y);
    ctx.stroke();

    // Living NPC pale dots
    if (Array.isArray(walkers)) {
      for (let i = 0; i < walkers.length; i++) {
        const w = readEntity(walkers[i]);
        if (!w) continue;
        drawDotBlip(w.x, w.z, px, pz, 2.1, 'rgba(248, 250, 252, 0.92)', 'rgba(30, 41, 59, 0.65)', false);
      }
    }

    // Landmark blips (Cafe green, Shop indigo, Lighthouse red)
    const pulse = (t * 0.85) % 1;
    drawDotBlip(-8.2, -4.3, px, pz, 4.0, '#2ea35c', '#ffffff', true);
    drawDotBlip(8.2, -4.3, px, pz, 4.0, '#5146e5', '#ffffff', true);
    drawDotBlip(35.0, 32.5, px, pz, 4.1, '#e14d43', '#ffffff', true, pulse);

    // Moving Train golden bar blip (when visible)
    const tr = readEntity(trainObj);
    if (tr) {
      const tp = toRadar(tr.x, tr.z || 14.5, px, pz);
      const barW = 26;
      const barH = 5.4;
      if (Math.hypot(tp.x - HALF, tp.y - HALF) < RADIUS + barW * 0.6) {
        ctx.save();
        ctx.fillStyle = '#f5be36';
        ctx.strokeStyle = '#3b2b05';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const bx = tp.x - barW / 2;
        const by = tp.y - barH / 2;
        ctx.roundRect ? ctx.roundRect(bx, by, barW, barH, 2.6) : ctx.rect(bx, by, barW, barH);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Street Cat "Mikan" orange dot
    const cat = readEntity(catObj);
    if (cat) {
      drawDotBlip(cat.x, cat.z, px, pz, 3.2, '#f5922b', '#ffffff', false);
    }

    // Drivable Car turquoise icon
    const car = readEntity(carObj);
    if (car) {
      drawCarIcon(car.x, car.z, car.yaw, px, pz);
    }

    // Subtle player FOV cone
    ctx.save();
    ctx.translate(HALF, HALF);
    ctx.rotate(-heading);
    const fovGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
    fovGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    fovGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fovGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 28, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    ctx.closePath();
    ctx.fill();

    // Crisp rotating player directional arrow at center
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -7.2);
    ctx.lineTo(5.0, 5.2);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-5.0, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Inner lens vignette inside radar
    const vig = ctx.createRadialGradient(HALF, HALF, RADIUS * 0.68, HALF, HALF, RADIUS);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10, 18, 28, 0.32)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, SIZE, SIZE);

    ctx.restore(); // end clip

    // Sleek dark slate GTA radar bezel
    ctx.beginPath();
    ctx.arc(HALF, HALF, RADIUS, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(HALF, HALF, RADIUS + 2.8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(15, 23, 32, 0.88)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Crisp 'N' North badge pinned at top rim
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(HALF, 6.2, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 7.2px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', HALF, 6.6);
    ctx.restore();
  }

  return { init, update };
})();
