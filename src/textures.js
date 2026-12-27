/* High-detail procedural PBR CanvasTexture library (albedo, bump, foliage, clouds, decals, signage, postcards). */
window.ProceduralTextures = (() => {
  const cache = {};
  const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const seeded = (seed) => { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  function tex(canvas, rx = 1, ry = 1, wrap = true, srgb = false) {
    const t = new THREE.CanvasTexture(canvas);
    if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
    t.anisotropy = 4;
    if (srgb && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function asphalt(rx = 1, ry = 1) {
    const k = `asph_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d'), r = seeded(101);
    g.fillStyle = '#343940'; g.fillRect(0, 0, 512, 512);
    // Subtle warm/cool coastal damp & weathered patches (tile-wrapped cleanly)
    for (let i = 0; i < 40; i++) {
      const x = r() * 512, y = r() * 512, rad = 32 + r() * 92;
      const mode = r();
      const tint = mode < 0.42 ? 'rgba(20,24,30,0.30)' : (mode < 0.72 ? 'rgba(72,76,82,0.16)' : (mode < 0.88 ? 'rgba(58,52,48,0.16)' : 'rgba(34,46,56,0.20)'));
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        const px = x + ox, py = y + oy;
        if (px + rad < 0 || px - rad > 512 || py + rad < 0 || py - rad > 512) continue;
        const gr = g.createRadialGradient(px, py, 4, px, py, rad);
        gr.addColorStop(0, tint);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(px, py, rad, 0, Math.PI * 2); g.fill();
      }
    }
    // Subtle darker tire tracks along center lanes (seamless vertically)
    [138, 212, 300, 374].forEach((tx) => {
      const tw = 34;
      const gr = g.createLinearGradient(tx - tw, 0, tx + tw, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)');
      gr.addColorStop(0.5, 'rgba(18,21,26,0.20)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(tx - tw, 0, tw * 2, 512);
    });
    // Fine mineral aggregate speckle (dark basalt + slate + subtle quartz fleck)
    for (let i = 0; i < 15000; i++) {
      const rnd = r();
      const v = rnd > 0.90 ? 110 + Math.floor(r() * 58) : 28 + Math.floor(r() * 68);
      const warm = rnd > 0.92 ? 6 : 0;
      g.fillStyle = `rgba(${v + warm},${v + 2},${v + (rnd > 0.92 ? 0 : 6)},${rnd > 0.90 ? 0.24 : 0.32})`;
      g.fillRect(r() * 512, r() * 512, rnd > 0.86 ? 2 : 1.3, 1.5);
    }
    // Slightly stronger tar-sealed cracks with faint weathered halo
    for (let i = 0; i < 6; i++) {
      let x = r() * 512, y = r() * 512;
      const pts = [[x, y]];
      for (let s = 0; s < 11; s++) { x += (r() - 0.5) * 34; y += (r() - 0.5) * 34; pts.push([x, y]); }
      g.strokeStyle = 'rgba(14,16,20,0.28)'; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0], pts[s][1]); g.stroke();
      g.strokeStyle = 'rgba(12,14,18,0.62)'; g.lineWidth = 1.3;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let s = 1; s < pts.length; s++) g.lineTo(pts[s][0], pts[s][1]); g.stroke();
    }
    return (cache[k] = tex(c, rx, ry, true, true));
  }

  function asphaltBump(rx = 1, ry = 1) {
    const k = `asphb_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 256), g = c.getContext('2d'), r = seeded(102);
    g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) { const v = 80 + Math.floor(r() * 112); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
    return (cache[k] = tex(c, rx, ry, true, false));
  }

  function stoneWall(rx = 2, ry = 1) {
    const k = `stone_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d'), r = seeded(202);
    g.fillStyle = '#5a5d58'; g.fillRect(0, 0, 512, 512);
    const h = 64;
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 48;
      for (let x = -64; x < 576; x += 96) {
        const sh = 128 + Math.floor(r() * 46), wm = Math.floor(r() * 12);
        const gr = g.createLinearGradient(x + off, row * h, x + off, (row + 1) * h);
        gr.addColorStop(0, `rgb(${sh + 12 + wm},${sh + 10 + wm},${sh + 2})`);
        gr.addColorStop(1, `rgb(${sh - 18},${sh - 16},${sh - 20})`);
        g.fillStyle = gr; g.fillRect(x + off + 3, row * h + 3, 90, h - 6);
        g.strokeStyle = 'rgba(40,44,40,0.72)'; g.lineWidth = 3; g.strokeRect(x + off + 3, row * h + 3, 90, h - 6);
        if (r() > 0.55) { g.fillStyle = 'rgba(68,94,60,0.22)'; g.fillRect(x + off + 4, (row + 1) * h - 18, 88, 14); }
      }
    }
    return (cache[k] = tex(c, rx, ry, true, true));
  }

  function stoneBump(rx = 2, ry = 1) {
    const k = `stoneb_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#303030'; g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) for (let x = -32; x < 288; x += 48) { g.fillStyle = '#cfcfcf'; g.fillRect(x + (row % 2) * 24 + 2, row * 32 + 2, 44, 28); }
    return (cache[k] = tex(c, rx, ry, true, false));
  }

  function woodPlanks(base = '#94704d', rx = 2, ry = 2) {
    const k = `wood_${base}_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d'), r = seeded(303 + base.charCodeAt(1));
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    const h = 51.2;
    for (let i = 0; i < 10; i++) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,238,212,0.09)' : 'rgba(30,16,8,0.12)'; g.fillRect(0, i * h, 512, h);
      for (let j = 0; j < 18; j++) {
        g.strokeStyle = r() > 0.4 ? 'rgba(42,22,10,0.16)' : 'rgba(255,232,200,0.08)';
        g.beginPath(); const yy = i * h + 4 + r() * (h - 8);
        g.moveTo(0, yy); g.bezierCurveTo(160, yy + (r() - 0.5) * 10, 340, yy + (r() - 0.5) * 10, 512, yy); g.stroke();
      }
      g.fillStyle = 'rgba(28,16,8,0.48)'; g.fillRect(0, i * h, 512, 3);
    }
    return (cache[k] = tex(c, rx, ry, true, true));
  }

  function cedarSiding(color = '#6e5847', rx = 2, ry = 1) {
    const k = `cedar_${color}_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d'), r = seeded(404 + color.charCodeAt(2));
    g.fillStyle = color; g.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 24) {
      g.fillStyle = r() > 0.5 ? 'rgba(255,244,225,0.07)' : 'rgba(18,12,8,0.12)'; g.fillRect(x, 0, 21, 512);
      g.fillStyle = 'rgba(16,10,6,0.48)'; g.fillRect(x + 21, 0, 3, 512);
    }
    const gr = g.createLinearGradient(0, 360, 0, 512); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,16,12,0.28)');
    g.fillStyle = gr; g.fillRect(0, 360, 512, 152);
    return (cache[k] = tex(c, rx, ry, true, true));
  }

  function cedarBump(rx = 2, ry = 1) {
    const k = `cedarb_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 12) { g.fillStyle = '#383838'; g.fillRect(x + 10, 0, 2, 256); }
    return (cache[k] = tex(c, rx, ry, true, false));
  }

  function plasterWall(color = '#ebe3d5') {
    const k = `plaster_${color}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d'), r = seeded(505 + color.charCodeAt(1));
    g.fillStyle = color; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(110,98,84,0.08)'; g.fillRect(r() * 512, r() * 512, 3, 3); }
    for (let x = 0; x < 512; x += 28) if (r() > 0.5) {
      const sg = g.createLinearGradient(0, 0, 0, 140 + r() * 140); sg.addColorStop(0, 'rgba(90,82,70,0.14)'); sg.addColorStop(1, 'rgba(90,82,70,0)');
      g.fillStyle = sg; g.fillRect(x, 0, 8, 250);
    }
    return (cache[k] = tex(c, 1, 1, true, true));
  }

  function roofTiles(color = '#3b4a56', rx = 4, ry = 2) {
    const k = `roof_${color}_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 512), g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 512, 512);
    const rw = 51.2, rh = 51.2;
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
      const x = col * rw, y = row * rh;
      const gr = g.createLinearGradient(x, y, x + rw, y);
      gr.addColorStop(0, 'rgba(0,0,0,0.28)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = gr; g.fillRect(x, y, rw, rh);
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3;
      g.beginPath(); g.arc(x + rw / 2, y + rh * 0.72, rw * 0.5, 0.1 * Math.PI, 0.9 * Math.PI, false); g.stroke();
    }
    return (cache[k] = tex(c, rx, ry, true, true));
  }

  function roofBump(rx = 4, ry = 2) {
    const k = `roofb_${rx}_${ry}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 256), g = c.getContext('2d'), rw = 25.6, rh = 25.6;
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
      const x = col * rw, y = row * rh, gr = g.createLinearGradient(x, y, x + rw, y);
      gr.addColorStop(0, '#303030'); gr.addColorStop(0.5, '#eaeaea'); gr.addColorStop(1, '#303030');
      g.fillStyle = gr; g.fillRect(x, y, rw, rh); g.fillStyle = '#181818'; g.fillRect(x, y + rh - 3, rw, 3);
    }
    return (cache[k] = tex(c, rx, ry, true, false));
  }

  function foliageCluster(type = 'green') {
    const k = `fol_${type}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    const r = seeded(type === 'sakura' ? 777 : (type === 'pine' ? 888 : 999));
    const pal = type === 'sakura' ? ['#f9d7e3', '#f4b6cb', '#e896b3', '#fff0f5', '#dc7e9e']
      : (type === 'pine' ? ['#284934', '#31593f', '#3d6b4d', '#1f3a29', '#4c7c57'] : ['#3e6e42', '#50844e', '#639b56', '#315736', '#7cb063']);
    for (let i = 0; i < 72; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 0.62) * 86;
      g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * Math.PI);
      g.fillStyle = pal[Math.floor(r() * pal.length)];
      g.beginPath(); g.ellipse(0, 0, 10 + r() * 14, 7 + r() * 11, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    return (cache[k] = tex(c, 1, 1, false, true));
  }

  function cloudTex() {
    if (cache.cloud) return cache.cloud;
    const c = makeCanvas(256, 128), g = c.getContext('2d');
    [[128, 72, 66, 0.88], [76, 80, 48, 0.75], [182, 82, 46, 0.7], [104, 52, 44, 0.84], [156, 56, 40, 0.78], [128, 42, 34, 0.88]].forEach(([x, y, r, a]) => {
      const gr = g.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
      gr.addColorStop(0, `rgba(255,253,248,${a})`); gr.addColorStop(0.65, `rgba(225,234,242,${a * 0.48})`); gr.addColorStop(1, 'rgba(220,232,242,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    });
    return (cache.cloud = tex(c, 1, 1, false, true));
  }

  function glowTex(rgb = '255,228,168') {
    const k = `glow_${rgb}`; if (cache[k]) return cache[k];
    const c = makeCanvas(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.32, `rgba(${rgb},0.55)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (cache[k] = tex(c, 1, 1, false, true));
  }

  function contactShadowTex() {
    if (cache.cs) return cache.cs;
    const c = makeCanvas(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 58);
    gr.addColorStop(0, 'rgba(18,28,34,0.48)'); gr.addColorStop(0.55, 'rgba(18,28,34,0.2)'); gr.addColorStop(1, 'rgba(18,28,34,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (cache.cs = tex(c, 1, 1, false, false));
  }

  function manholeTex() {
    if (cache.mh) return cache.mh;
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#383d41'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#5c6368'; g.lineWidth = 8; g.stroke();
    g.strokeStyle = '#25292c'; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 128, 92, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(128, 128, 52, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52); g.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.stroke(); }
    return (cache.mh = tex(c, 1, 1, false, true));
  }

  function drainTex() {
    if (cache.dr) return cache.dr;
    const c = makeCanvas(128, 64), g = c.getContext('2d');
    g.fillStyle = '#42474b'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1b1e21';
    for (let x = 10; x < 120; x += 14) g.fillRect(x, 10, 7, 44);
    return (cache.dr = tex(c, 1, 1, false, true));
  }

  function fallenPetalsTex() {
    if (cache.fp) return cache.fp;
    const c = makeCanvas(256, 256), g = c.getContext('2d'), r = seeded(1212);
    for (let i = 0; i < 55; i++) {
      g.save(); g.translate(30 + r() * 196, 30 + r() * 196); g.rotate(r() * Math.PI);
      g.fillStyle = r() > 0.5 ? 'rgba(247,206,220,0.82)' : 'rgba(255,232,240,0.78)';
      g.beginPath(); g.ellipse(0, 0, 4 + r() * 4, 2 + r() * 2.5, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    return (cache.fp = tex(c, 1, 1, false, true));
  }

  function acUnitTex() {
    if (cache.ac) return cache.ac;
    const c = makeCanvas(128, 96), g = c.getContext('2d');
    g.fillStyle = '#e5e2d9'; g.fillRect(0, 0, 128, 96); g.strokeStyle = '#9aa0a3'; g.lineWidth = 3; g.strokeRect(2, 2, 124, 92);
    g.fillStyle = '#333b40'; g.beginPath(); g.arc(46, 48, 30, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c8ccce'; g.lineWidth = 2; for (let y = 20; y <= 76; y += 6) { g.beginPath(); g.moveTo(18, y); g.lineTo(74, y); g.stroke(); }
    g.fillStyle = '#aeb4b7'; g.fillRect(88, 16, 26, 62);
    return (cache.ac = tex(c, 1, 1, false, true));
  }

  function shojiLattice() {
    if (cache.shoji) return cache.shoji;
    const c = makeCanvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#f8f0dc'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#4e3525'; g.lineWidth = 8;
    for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    return (cache.shoji = tex(c, 1, 1, false, true));
  }

  function signBoard(jp, en, bg = '#f5eedf', fg = '#2a2a2a', ac = '#c8553d') {
    const k = `sign_${jp}_${en}_${bg}`; if (cache[k]) return cache[k];
    const c = makeCanvas(512, 192), g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 192); g.strokeStyle = ac; g.lineWidth = 10; g.strokeRect(10, 10, 492, 172);
    g.fillStyle = fg; g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(jp, 256, 78);
    g.fillStyle = ac; g.font = '600 28px system-ui, sans-serif'; g.fillText(en, 256, 140);
    return (cache[k] = tex(c, 1, 1, false, true));
  }

  function noren(jp, color = '#2f4c6e') {
    const k = `noren_${jp}_${color}`; if (cache[k]) return cache[k];
    const c = makeCanvas(256, 128), g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(84, 18, 4, 110); g.fillRect(168, 18, 4, 110);
    g.fillStyle = '#f6f0e2'; g.font = 'bold 46px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(jp, 128, 70);
    return (cache[k] = tex(c, 1, 1, false, true));
  }

  function vendingMachine() {
    if (cache.vm) return cache.vm;
    const c = makeCanvas(256, 512), g = c.getContext('2d');
    g.fillStyle = '#f7f5f0'; g.fillRect(0, 0, 256, 512); g.fillStyle = '#d35040'; g.fillRect(0, 0, 256, 80);
    g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText('SHIOKAZE', 128, 48);
    const cols = ['#4e89ae', '#70b37a', '#f2b144', '#d9534f', '#6b5b95', '#e88b5a'];
    for (let r = 0; r < 3; r++) {
      g.fillStyle = '#e7edf0'; g.fillRect(18, 98 + r * 86, 220, 74);
      for (let i = 0; i < 6; i++) { g.fillStyle = cols[(i + r * 2) % cols.length]; g.fillRect(28 + i * 34, 112 + r * 86, 22, 42); }
    }
    g.fillStyle = '#263038'; g.fillRect(26, 390, 204, 86);
    return (cache.vm = tex(c, 1, 1, false, true));
  }

  function crossingStripes() {
    if (cache.st) return cache.st;
    const c = makeCanvas(256, 64), g = c.getContext('2d');
    g.fillStyle = '#f2c12e'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#202225';
    for (let x = -64; x < 320; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, 0); g.lineTo(x + 64, 64); g.lineTo(x + 32, 64); g.closePath(); g.fill(); }
    return (cache.st = tex(c, 2, 1, true, true));
  }

  function drawPostcardArt(canvas, id) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    g.clearRect(0, 0, w, h);
    if (id === 'crossing') {
      const sk = g.createLinearGradient(0, 0, 0, h * 0.62); sk.addColorStop(0, '#4f7fa3'); sk.addColorStop(1, '#f7c894');
      g.fillStyle = sk; g.fillRect(0, 0, w, h * 0.62); g.fillStyle = '#fff0d4'; g.beginPath(); g.arc(w * 0.72, h * 0.32, 34, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3e7b94'; g.fillRect(0, h * 0.6, w, h * 0.4);
      g.fillStyle = '#2d634f'; g.fillRect(0, h * 0.5, w * 0.68, h * 0.14); g.fillStyle = '#f5eedc'; g.fillRect(0, h * 0.54, w * 0.68, h * 0.045);
      g.strokeStyle = '#f2c12e'; g.lineWidth = 7; g.beginPath(); g.moveTo(w * 0.08, h * 0.75); g.lineTo(w * 0.92, h * 0.75); g.stroke();
    } else if (id === 'lighthouse') {
      const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#7cb2d1'); sk.addColorStop(0.55, '#dcedf5'); sk.addColorStop(0.56, '#2f6d8a'); sk.addColorStop(1, '#1d4d66');
      g.fillStyle = sk; g.fillRect(0, 0, w, h); g.fillStyle = '#e8dec8'; g.fillRect(w * 0.45, h * 0.55, w * 0.55, 22);
      g.fillStyle = '#f8f6f0'; g.fillRect(w * 0.64, h * 0.25, 32, 108); g.fillStyle = '#c84b3b'; g.fillRect(w * 0.64, h * 0.34, 32, 24);
    } else if (id === 'torii') {
      const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#9ac2df'); sk.addColorStop(0.65, '#f6dce4'); sk.addColorStop(1, '#689378');
      g.fillStyle = sk; g.fillRect(0, 0, w, h); g.fillStyle = '#f4b6c8';
      [[55, 55, 48], [340, 62, 52]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = '#c64632'; g.fillRect(w * 0.34, h * 0.32, 18, 120); g.fillRect(w * 0.61, h * 0.32, 18, 120); g.fillRect(w * 0.26, h * 0.29, w * 0.48, 14);
    } else {
      g.fillStyle = '#e7d7be'; g.fillRect(0, 0, w, h); g.fillStyle = '#7aa7bf'; g.fillRect(30, 26, w - 60, h * 0.5);
      g.fillStyle = '#8b5e3c'; g.fillRect(0, h * 0.68, w, h * 0.32); g.fillStyle = '#f7f3eb'; g.fillRect(w * 0.5 - 26, h * 0.62, 52, 42);
    }
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  }

  function postcardTexture(id) { const c = makeCanvas(384, 256); drawPostcardArt(c, id); return tex(c, 1, 1, false, true); }

  return {
    asphalt, asphaltBump, stoneWall, stoneBump, woodPlanks, cedarSiding, cedarBump,
    plasterWall, roofTiles, roofBump, foliageCluster, cloudTex, glowTex, contactShadowTex,
    manholeTex, drainTex, fallenPetalsTex, acUnitTex, shojiLattice, signBoard, noren,
    vendingMachine, crossingStripes, drawPostcardArt, postcardTexture
  };
})();
