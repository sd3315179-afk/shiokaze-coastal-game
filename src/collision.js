/* Lightweight 2D collision registry (AABBs + circles) and dynamic interactable registry. */
window.WorldCollision = (() => {
  const boxes = [];
  const circles = [];
  const interactables = [];

  function clear() { boxes.length = 0; circles.length = 0; interactables.length = 0; }
  function addBox(minX, minZ, maxX, maxZ, opts = {}) {
    const b = { id: opts.id || null, minX: Math.min(minX, maxX), minZ: Math.min(minZ, maxZ), maxX: Math.max(minX, maxX), maxZ: Math.max(minZ, maxZ), active: opts.active !== false, tag: opts.tag || 'solid' };
    boxes.push(b); return b;
  }
  function addBoxCenter(cx, cz, w, d, opts = {}) { return addBox(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, opts); }
  function addCircle(x, z, r, opts = {}) {
    const c = { id: opts.id || null, x, z, r, active: opts.active !== false, tag: opts.tag || 'prop' };
    circles.push(c); return c;
  }
  function addInteractable(item) { interactables.push(item); return item; }

  function resolve(nx, nz, radius = 0.42, allowStairs = true) {
    let x = Math.max(-52, Math.min(54, nx));
    let z = Math.max(-185.0, Math.min(39.0, nz));

    // South Harbour Seawall
    if (z > 25.4) {
      const onBeach = allowStairs && x >= -4.8 && x <= 5.4 && z <= 31.8;
      const onWP = allowStairs && x >= -19.8 && x <= -16.2 && z <= 38.4;
      const onEP = allowStairs && x >= 15.2 && x <= 18.8 && z <= 38.4;
      const onLH = allowStairs && x >= 29.4 && x <= 40.6 && z <= 37.3;
      if (!onBeach && !onWP && !onEP && !onLH) z = Math.min(z, 25.4);
      else if (onBeach) z = Math.min(z, 31.8);
      else if (onWP || onEP) z = Math.min(z, 38.4);
      else if (onLH) z = Math.min(z, 37.3);
    }

    if (!allowStairs) {
      // Cars drive on Shiokaze town roads, East mountain coastal road (X=40..51), & Kaze no Sato Village!
      const inNorthVillage = z <= -127.0;
      const onEastRoad = x >= 39.0 && x <= 51.0 && z <= 24.6 && z >= -184.0;
      if (!inNorthVillage && !onEastRoad) {
        z = Math.max(-19.0, Math.min(24.6, z));
        x = Math.max(-42.0, Math.min(50.5, x));
      } else if (inNorthVillage) {
        z = Math.max(-184.0, Math.min(-127.0, z));
      }
    } else {
      // Allow Hilltop Viewpoint (-40..-50.5, |X|<=10.4), East coastal path, OR full distant North Village (Z<=-123)
      const inSouthHill = z < -20.2 && z > -53.0 && Math.abs(x) <= 12.0;
      const inStairs = z < -20.2 && z > -40.0 && Math.abs(x) <= 3.6;
      const onEastPass = x >= 38.0 && x <= 52.0;
      const inNorthVillage = z <= -123.5;
      if (!inNorthVillage && !onEastPass) {
        if (z < -40.0 && z > -53.0) { x = Math.max(-10.4, Math.min(10.4, x)); z = Math.max(-50.2, z); }
        else if (z < -20.2 && z >= -40.0 && !inStairs) { x = Math.max(-3.0, Math.min(3.0, x)); }
        else if (!inSouthHill && z <= -53.0) { z = -50.2; }
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i]; if (!b.active) continue;
        const cx = Math.max(b.minX, Math.min(x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
        const dx = x - cx, dz = z - cz, dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          if (dSq > 1e-8) { const d = Math.sqrt(dSq); x = cx + (dx / d) * radius; z = cz + (dz / d) * radius; }
          else {
            const dl = Math.abs(x - b.minX), dr = Math.abs(b.maxX - x), dt = Math.abs(z - b.minZ), db = Math.abs(b.maxZ - z);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) x = b.minX - radius; else if (m === dr) x = b.maxX + radius;
            else if (m === dt) z = b.minZ - radius; else z = b.maxZ + radius;
          }
        }
      }
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i]; if (!c.active) continue;
        const dx = x - c.x, dz = z - c.z, minD = radius + c.r, dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          if (dSq > 1e-8) { const d = Math.sqrt(dSq); x = c.x + (dx / d) * minD; z = c.z + (dz / d) * minD; }
          else { z = c.z - minD; }
        }
      }
    }
    return { x, z };
  }

  function findNearestInteractable(px, py, pz, maxExtra = 0) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (it.enabled && !it.enabled()) continue;
      const d = Math.hypot(px - it.x, pz - it.z);
      if (d <= (it.radius || 2.2) + maxExtra && Math.abs(py - (it.y || 0)) <= 2.4 && d < bestD) { best = it; bestD = d; }
    }
    return best;
  }

  return { boxes, circles, interactables, clear, addBox, addBoxCenter, addCircle, addInteractable, resolve, findNearestInteractable };
})();
