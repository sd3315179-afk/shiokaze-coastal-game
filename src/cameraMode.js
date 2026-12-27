/* Coastal Camera Mode viewfinder, live filters, zoom slider, shutter capture & Photo Album. */
window.ShiokazeCamera = (() => {
  let refs = {};
  let active = false;
  let showGrid = true;
  let zoom = 1.0;
  let baseFov = 62;
  let filterKey = 'natural';
  let albumCleanup = [];

  const FILTERS = {
    natural: { label: 'Natural', css: 'none' },
    warm: { label: 'Warm', css: 'sepia(0.18) saturate(1.18) brightness(1.03)' },
    cool: { label: 'Cool', css: 'hue-rotate(10deg) saturate(0.92) contrast(1.05) brightness(1.02)' },
    nostalgia: { label: 'Nostalgia', css: 'sepia(0.38) contrast(0.96) brightness(0.98) saturate(0.86)' }
  };

  function state() { return refs.state || { photos: [], settings: { fov: 62, quality: 'high' } }; }
  function save() { if (refs.save) refs.save(); }
  function syncHud() { if (refs.syncHud) refs.syncHud(); }
  function audio() { return refs.audio || window.ShiokazeAudio || null; }
  function toast(msg) { if (refs.toast) refs.toast(msg); else if (window.ShiokazeUI && window.ShiokazeUI.toast) window.ShiokazeUI.toast(msg); }

  function getZone() {
    const pos = refs.getPlayerPos ? refs.getPlayerPos() : (refs.player && refs.player.position ? refs.player.position : null);
    if (pos && window.WorldHeight && window.WorldHeight.getZoneName) {
      return window.WorldHeight.getZoneName(pos.x, pos.z);
    }
    return 'Shiokaze Coast';
  }

  function applyPreviewFilter() {
    const host = document.getElementById('canvasHost');
    if (!host) return;
    host.style.filter = active ? (FILTERS[filterKey]?.css || 'none') : '';
  }

  function applyZoom() {
    const cam = refs.camera || (refs.getCamera && refs.getCamera());
    if (!cam) return;
    cam.fov = Math.max(18, Math.min(86, baseFov / zoom));
    cam.updateProjectionMatrix();
    const readout = document.getElementById('camMetaFocal');
    if (readout) {
      const mm = Math.round(24 * zoom);
      readout.textContent = `${mm}mm · ${zoom.toFixed(1)}×`;
    }
  }

  function updateZoneMeta() {
    const el = document.getElementById('camMetaZone');
    if (el) el.textContent = getZone();
  }

  function buildOverlay() {
    let ov = document.getElementById('cameraOverlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'cameraOverlay';
    ov.innerHTML = `
      <div class="cam-flash" id="camFlash"></div>
      <div class="cam-grid" id="camGrid">
        <span class="g-v1"></span><span class="g-v2"></span>
        <span class="g-h1"></span><span class="g-h2"></span>
      </div>
      <div class="cam-corners" aria-hidden="true">
        <i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>
      </div>
      <div class="cam-topbar">
        <button type="button" class="cam-pill-btn" id="camCloseBtn">✕ Close</button>
        <div class="cam-meta-pill">
          <span id="camMetaZone">Shiokaze</span>
          <span class="dot">·</span>
          <span id="camMetaFocal">24mm · 1.0×</span>
        </div>
        <button type="button" class="cam-pill-btn active" id="camGridBtn">Grid</button>
      </div>
      <div class="cam-bottombar">
        <div class="cam-filters" id="camFilters">
          ${Object.entries(FILTERS).map(([k, f]) =>
            `<button type="button" class="cam-chip ${k === filterKey ? 'active' : ''}" data-filter="${k}">${f.label}</button>`
          ).join('')}
        </div>
        <div class="cam-zoom-row">
          <span>1×</span>
          <input type="range" id="camZoomSlider" min="1" max="3" step="0.05" value="1" aria-label="Zoom">
          <span>3×</span>
        </div>
        <div class="cam-shutter-row">
          <button type="button" class="cam-album-shortcut" id="camOpenAlbumBtn">Album</button>
          <button type="button" class="cam-shutter-btn" id="camShutterBtn" aria-label="Take photo">
            <span></span>
          </button>
          <div class="cam-spacer" aria-hidden="true"></div>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    bindOverlayEvents(ov);
    return ov;
  }

  function bindOverlayEvents(ov) {
    ov.querySelector('#camCloseBtn').addEventListener('click', closeCamera);
    ov.querySelector('#camGridBtn').addEventListener('click', (e) => {
      showGrid = !showGrid;
      ov.querySelector('#camGrid').classList.toggle('hidden', !showGrid);
      e.currentTarget.classList.toggle('active', showGrid);
    });
    ov.querySelector('#camOpenAlbumBtn').addEventListener('click', () => {
      closeCamera();
      openAlbum();
    });
    ov.querySelector('#camShutterBtn').addEventListener('click', takePhoto);
    ov.querySelector('#camZoomSlider').addEventListener('input', (e) => {
      zoom = parseFloat(e.target.value) || 1;
      applyZoom();
    });
    // Real two-finger mobile pinch-to-zoom gesture on viewfinder overlay
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    ov.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDist = Math.hypot(dx, dy) || 1;
        pinchStartZoom = zoom;
      }
    }, { passive: true });
    ov.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinchStartDist > 0) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const d = Math.hypot(dx, dy) || 1;
        zoom = Math.max(1, Math.min(3, pinchStartZoom * (d / pinchStartDist)));
        const sl = ov.querySelector('#camZoomSlider');
        if (sl) sl.value = zoom.toFixed(2);
        applyZoom();
      }
    }, { passive: false });
    ov.addEventListener('touchend', () => { pinchStartDist = 0; }, { passive: true });
    ov.querySelectorAll('[data-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        filterKey = chip.dataset.filter;
        ov.querySelectorAll('[data-filter]').forEach((c) => c.classList.toggle('active', c === chip));
        applyPreviewFilter();
      });
    });
  }

  function openCamera() {
    if (window.ShiokazeMinigames && window.ShiokazeMinigames.closeModal) {
      window.ShiokazeMinigames.closeModal();
    }
    const ov = buildOverlay();
    active = true;
    zoom = 1.0;
    baseFov = (state().settings && state().settings.fov) || 62;
    const slider = ov.querySelector('#camZoomSlider');
    if (slider) slider.value = '1';
    ov.classList.add('open');
    document.body.classList.add('camera-open');
    ov.querySelector('#camGrid').classList.toggle('hidden', !showGrid);
    updateZoneMeta();
    applyZoom();
    applyPreviewFilter();
    if (refs.onCameraChange) refs.onCameraChange(true);
  }

  function closeCamera() {
    if (!active) return;
    active = false;
    const ov = document.getElementById('cameraOverlay');
    if (ov) ov.classList.remove('open');
    document.body.classList.remove('camera-open');
    applyPreviewFilter();
    const cam = refs.camera || (refs.getCamera && refs.getCamera());
    if (cam) {
      cam.fov = (state().settings && state().settings.fov) || baseFov;
      cam.updateProjectionMatrix();
    }
    if (refs.onCameraChange) refs.onCameraChange(false);
  }

  function captureJpegDataUrl() {
    const renderer = refs.renderer || (refs.getRenderer && refs.getRenderer());
    const scene = refs.scene || (refs.getScene && refs.getScene());
    const cam = refs.camera || (refs.getCamera && refs.getCamera());
    const postFX = refs.postFX || (refs.getPostFX && refs.getPostFX());
    const useFX = !state().settings || state().settings.quality === 'high';

    if (renderer && scene && cam) {
      try {
        if (postFX && typeof postFX.render === 'function') {
          postFX.render(scene, cam, performance.now() * 0.001, useFX);
        } else {
          renderer.render(scene, cam);
        }
      } catch (_) {
        try { renderer.render(scene, cam); } catch (__) {}
      }
    }

    const src = (renderer && renderer.domElement) || document.querySelector('#canvasHost canvas');
    if (!src) return null;

    const maxW = 720;
    const scale = Math.min(1, maxW / Math.max(1, src.width));
    const w = Math.max(1, Math.round(src.width * scale));
    const h = Math.max(1, Math.round(src.height * scale));
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    if ('filter' in ctx) ctx.filter = FILTERS[filterKey]?.css || 'none';
    ctx.drawImage(src, 0, 0, w, h);
    if ('filter' in ctx) ctx.filter = 'none';
    return out.toDataURL('image/jpeg', 0.78);
  }

  function takePhoto() {
    if (!active) return;
    const flash = document.getElementById('camFlash');
    if (flash) {
      flash.classList.remove('fire');
      void flash.offsetWidth;
      flash.classList.add('fire');
    }
    const a = audio();
    if (a && a.playShutter) a.playShutter();

    const dataUrl = captureJpegDataUrl();
    if (!dataUrl) {
      toast('Could not capture frame.');
      return;
    }

    const s = state();
    if (!Array.isArray(s.photos)) s.photos = [];
    const zone = getZone();
    s.photos.unshift({
      id: `p_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      dataUrl,
      caption: '',
      zone,
      filter: FILTERS[filterKey]?.label || 'Natural',
      zoom: Number(zoom.toFixed(1)),
      ts: Date.now()
    });
    if (s.photos.length > 24) s.photos.length = 24;

    const ok = refs.save ? refs.save() : true;
    if (ok === false) {
      s.photos.pop();
      toast('Album storage full — delete an older photo.');
    } else {
      toast(`Saved photo · ${zone}`);
    }
    syncHud();
  }

  function clearAlbumCleanup() {
    while (albumCleanup.length) {
      const fn = albumCleanup.pop();
      try { fn(); } catch (_) {}
    }
  }

  function closeAlbum() {
    clearAlbumCleanup();
    const host = document.getElementById('modalHost');
    if (host) {
      host.innerHTML = '';
      host.classList.remove('open');
    }
    if (refs.setPaused) refs.setPaused(false);
    if (refs.onModalChange) refs.onModalChange(false);
  }

  function bindAlbum(target, type, fn) {
    target.addEventListener(type, fn);
    albumCleanup.push(() => target.removeEventListener(type, fn));
  }

  function dataUrlToBlob(dataUrl) {
    const parts = dataUrl.split(',');
    const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
    const bin = atob(parts[1] || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function exportPhoto(photo) {
    const filename = `shiokaze-${photo.id || Date.now()}.jpg`;
    try {
      const blob = dataUrlToBlob(photo.dataUrl);
      const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/jpeg' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: photo.caption || `Shiokaze — ${photo.zone}`,
          text: photo.caption || `Captured at ${photo.zone} in Shiokaze`
        });
        toast('Photo shared!');
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = photo.dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Photo exported to downloads.');
  }

  function openAlbum() {
    closeCamera();
    clearAlbumCleanup();
    let host = document.getElementById('modalHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'modalHost';
      document.body.appendChild(host);
    }

    const photos = state().photos || [];
    host.innerHTML = `
      <div class="sk-modal-backdrop" id="albumBackdrop">
        <div class="sk-modal-card sk-washi sk-album-modal" role="dialog" aria-modal="true">
          <div class="sk-modal-head">
            <div>
              <div class="sk-kicker">SHIOKAZE FILM ROLL · ${photos.length} SHOTS</div>
              <h2>Photo Album</h2>
            </div>
            <button class="sk-icon-close" id="albumCloseBtn" aria-label="Close">×</button>
          </div>
          ${photos.length === 0 ? `
            <div class="sk-album-empty">
              <div class="sk-empty-icon">📷</div>
              <p>No coastal snapshots yet. Frame the sea crossing, lighthouse, or shrine steps in Camera Mode.</p>
              <button class="sk-primary-btn" id="albumLaunchCam">Open Camera</button>
            </div>
          ` : `
            <div class="sk-album-grid">
              ${photos.map((p, i) => `
                <button type="button" class="sk-photo-tile" data-idx="${i}">
                  <img src="${p.dataUrl}" alt="${(p.caption || p.zone || 'Shiokaze photo').replace(/"/g, '&quot;')}" loading="lazy">
                  <div class="sk-photo-cap">
                    <strong>${p.caption || p.zone || 'Shiokaze'}</strong>
                    <span>${p.filter || 'Natural'}</span>
                  </div>
                </button>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;
    host.classList.add('open');
    if (refs.setPaused) refs.setPaused(true);
    if (refs.onModalChange) refs.onModalChange(true);

    bindAlbum(host.querySelector('#albumCloseBtn'), 'click', closeAlbum);
    bindAlbum(host.querySelector('#albumBackdrop'), 'click', (e) => {
      if (e.target.id === 'albumBackdrop') closeAlbum();
    });
    bindAlbum(window, 'keydown', (e) => {
      if (e.key === 'Escape') closeAlbum();
    });
    const launch = host.querySelector('#albumLaunchCam');
    if (launch) bindAlbum(launch, 'click', () => { closeAlbum(); openCamera(); });
    host.querySelectorAll('[data-idx]').forEach((tile) => {
      bindAlbum(tile, 'click', () => openPhotoViewer(Number(tile.dataset.idx)));
    });
  }

  function openPhotoViewer(idx) {
    const photos = state().photos || [];
    const photo = photos[idx];
    if (!photo) { openAlbum(); return; }
    clearAlbumCleanup();

    const host = document.getElementById('modalHost');
    const dateStr = photo.ts ? new Date(photo.ts).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const safeCap = (photo.caption || '').replace(/"/g, '&quot;');

    host.innerHTML = `
      <div class="sk-modal-backdrop" id="albumBackdrop">
        <div class="sk-modal-card sk-washi sk-viewer-modal" role="dialog" aria-modal="true">
          <div class="sk-modal-head">
            <div>
              <div class="sk-kicker">${photo.zone || 'Shiokaze'} · ${photo.filter || 'Natural'} · ${photo.zoom || 1}×</div>
              <h2>${dateStr || 'Saved Snapshot'}</h2>
            </div>
            <button class="sk-icon-close" id="viewerCloseBtn" aria-label="Close">×</button>
          </div>
          <div class="sk-viewer-frame">
            <img src="${photo.dataUrl}" alt="${safeCap || photo.zone || 'Photo'}">
          </div>
          <label class="sk-caption-label">
            <span>Caption</span>
            <input type="text" id="photoCaptionInput" maxlength="80" placeholder="Add a seaside memory…" value="${safeCap}">
          </label>
          <div class="sk-action-row">
            <button class="sk-ghost-btn" id="viewerBackBtn">← Album</button>
            <button class="sk-danger-btn" id="viewerDeleteBtn">Delete</button>
            <button class="sk-primary-btn" id="viewerShareBtn">Share / Save</button>
          </div>
        </div>
      </div>
    `;

    const capInput = host.querySelector('#photoCaptionInput');
    bindAlbum(capInput, 'input', () => {
      photo.caption = capInput.value.trim();
      save();
    });
    bindAlbum(host.querySelector('#viewerCloseBtn'), 'click', closeAlbum);
    bindAlbum(host.querySelector('#albumBackdrop'), 'click', (e) => {
      if (e.target.id === 'albumBackdrop') closeAlbum();
    });
    bindAlbum(host.querySelector('#viewerBackBtn'), 'click', openAlbum);
    bindAlbum(host.querySelector('#viewerShareBtn'), 'click', () => exportPhoto(photo));
    bindAlbum(host.querySelector('#viewerDeleteBtn'), 'click', () => {
      photos.splice(idx, 1);
      save();
      syncHud();
      toast('Photo deleted.');
      openAlbum();
    });
  }

  function init(config = {}) {
    refs = config || {};
    const ov = document.getElementById('cameraOverlay');
    if (ov) bindOverlayEvents(ov);
  }

  return {
    init,
    openCamera,
    closeCamera,
    takePhoto,
    openAlbum,
    openPhotoViewer,
    closeAlbum,
    setZoom: (z) => {
      zoom = Math.max(1, Math.min(3, Number(z) || 1));
      const sl = document.getElementById('camZoomSlider');
      if (sl) sl.value = zoom.toFixed(2);
      applyZoom();
    },
    isActive: () => active
  };
})();
