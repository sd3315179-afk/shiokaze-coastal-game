/* Kissaten Nagisa coffee/toast mini-games & Bunbougu Umibe stationery shop with 3D postcard inspector. */
window.ShiokazeMinigames = (() => {
  let refs = {};
  let modalHost = null;
  let activeCleanup = [];

  const POSTCARDS = [
    {
      id: 'crossing',
      title: 'Sea Crossing at Dusk',
      jp: '潮風踏切',
      price: 220,
      note: 'Yellow warning lamps blink as the two-car coastal train glides past the Pacific.',
      art: `<svg viewBox="0 0 280 180" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="pc1sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#699dc4"/><stop offset="55%" stop-color="#e8b89b"/><stop offset="100%" stop-color="#f7d8a8"/></linearGradient></defs>
        <rect width="280" height="180" fill="url(#pc1sky)"/>
        <circle cx="215" cy="70" r="24" fill="#fff2d2" opacity="0.9"/>
        <rect y="94" width="280" height="44" fill="#2c7fa5"/>
        <path d="M0 104 Q70 98 140 106 T280 102" stroke="#a6e2f5" stroke-width="2" fill="none" opacity="0.6"/>
        <path d="M180 118 L245 118" stroke="#fff3cd" stroke-width="2.2" opacity="0.65"/>
        <rect y="132" width="280" height="48" fill="#636b73"/>
        <rect x="0" y="138" width="280" height="4" fill="#d8e3ea"/>
        <rect x="0" y="148" width="280" height="4" fill="#d8e3ea"/>
        <rect x="92" y="114" width="128" height="26" rx="6" fill="#eef2f3" stroke="#2d3b45" stroke-width="2"/>
        <rect x="92" y="129" width="128" height="6" fill="#2b849e"/>
        <rect x="104" y="119" width="22" height="9" rx="2" fill="#82bdd2"/>
        <rect x="132" y="119" width="22" height="9" rx="2" fill="#82bdd2"/>
        <rect x="160" y="119" width="22" height="9" rx="2" fill="#82bdd2"/>
        <rect x="188" y="119" width="22" height="9" rx="2" fill="#82bdd2"/>
        <rect x="46" y="42" width="7" height="122" fill="#e8eaec" stroke="#2f363c" stroke-width="1.2"/>
        <path d="M22 68 L77 104 M77 68 L22 104" stroke="#f2c230" stroke-width="9" stroke-linecap="round"/>
        <path d="M22 68 L77 104 M77 68 L22 104" stroke="#222" stroke-width="9" stroke-dasharray="9 9" opacity="0.78"/>
        <circle cx="38" cy="112" r="7" fill="#e14d43" stroke="#222" stroke-width="2"/>
        <circle cx="62" cy="112" r="7" fill="#ff9f43" stroke="#222" stroke-width="2"/>
        <line x1="53" y1="126" x2="152" y2="108" stroke="#f2c230" stroke-width="5"/>
        <line x1="53" y1="126" x2="152" y2="108" stroke="#222" stroke-width="5" stroke-dasharray="10 10"/>
      </svg>`
    },
    {
      id: 'lighthouse',
      title: 'East Point Lighthouse',
      jp: '岬の灯台',
      price: 240,
      note: 'Whitewashed masonry above gentle breakers, guiding harbor boats home every twilight.',
      art: `<svg viewBox="0 0 280 180" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="pc2sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2e6592"/><stop offset="65%" stop-color="#7eb8d6"/><stop offset="100%" stop-color="#dcedf5"/></linearGradient></defs>
        <rect width="280" height="180" fill="url(#pc2sky)"/>
        <ellipse cx="66" cy="52" rx="34" ry="14" fill="#fff" opacity="0.82"/>
        <ellipse cx="90" cy="48" rx="22" ry="12" fill="#fff" opacity="0.88"/>
        <path d="M188 54 L280 28 L280 80 Z" fill="#fff5cc" opacity="0.32"/>
        <rect y="114" width="280" height="66" fill="#21729b"/>
        <path d="M0 128 Q45 120 90 128 T180 128 T280 128" stroke="#b3e5fc" stroke-width="2.2" fill="none" opacity="0.65"/>
        <path d="M100 180 Q138 118 228 118 L280 126 L280 180 Z" fill="#5e8762"/>
        <path d="M114 150 Q150 128 214 130 L280 144 L280 162 Q200 142 114 150 Z" fill="#8b948c" opacity="0.5"/>
        <polygon points="164,126 172,56 196,56 204,126" fill="#f7f5ee" stroke="#313f4a" stroke-width="1.6"/>
        <rect x="171" y="76" width="26" height="16" fill="#d94e41"/>
        <rect x="170" y="45" width="28" height="12" rx="2" fill="#32404d"/>
        <rect x="174" y="47" width="20" height="8" fill="#ffe794"/>
        <path d="M167 45 Q184 30 201 45 Z" fill="#d94e41" stroke="#313f4a" stroke-width="1.4"/>
        <path d="M62 62 Q70 54 78 62 Q86 54 94 62" stroke="#fff" stroke-width="2" fill="none"/>
      </svg>`
    },
    {
      id: 'torii',
      title: 'Sakura Shrine Steps',
      jp: '桜の鳥居',
      price: 260,
      note: 'Vermilion cedar frames the cobalt bay from the breezy hilltop viewpoint.',
      art: `<svg viewBox="0 0 280 180" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="pc3sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8ec0df"/><stop offset="70%" stop-color="#f5dde4"/><stop offset="100%" stop-color="#fceae6"/></linearGradient></defs>
        <rect width="280" height="180" fill="url(#pc3sky)"/>
        <rect y="102" width="280" height="44" fill="#3f8db5"/>
        <path d="M85 180 L118 112 L162 112 L195 180 Z" fill="#d6cfc2"/>
        <g stroke="#9b9488" stroke-width="1.4"><line x1="114" y1="122" x2="166" y2="122"/><line x1="108" y1="134" x2="172" y2="134"/><line x1="102" y1="147" x2="178" y2="147"/><line x1="95" y1="162" x2="185" y2="162"/></g>
        <rect x="96" y="56" width="12" height="106" fill="#c84333"/>
        <rect x="172" y="56" width="12" height="106" fill="#c84333"/>
        <path d="M62 46 Q140 58 218 46 L214 58 Q140 66 66 58 Z" fill="#c84333"/>
        <path d="M60 44 Q140 56 220 44 L222 49 Q140 61 58 49 Z" fill="#2c3034"/>
        <rect x="78" y="74" width="124" height="9" rx="2" fill="#c84333"/>
        <rect x="132" y="54" width="16" height="22" fill="#262a2e"/>
        <circle cx="44" cy="48" r="36" fill="#f6bfd0" opacity="0.9"/>
        <circle cx="242" cy="54" r="40" fill="#f7c7d6" opacity="0.92"/>
        <circle cx="80" cy="24" r="22" fill="#f4b5c8" opacity="0.82"/>
        <g fill="#fde4ec"><ellipse cx="122" cy="96" rx="4" ry="2.2" transform="rotate(-24 122 96)"/><ellipse cx="158" cy="118" rx="3.5" ry="2" transform="rotate(18 158 118)"/><ellipse cx="76" cy="128" rx="3.8" ry="2" transform="rotate(42 76 128)"/></g>
      </svg>`
    },
    {
      id: 'coffee',
      title: 'Morning Pour-Over',
      jp: '喫茶なぎさ',
      price: 250,
      note: 'Warm brass kettle, fresh roasted beans, and gentle ocean breeze through open glass doors.',
      art: `<svg viewBox="0 0 280 180" xmlns="http://www.w3.org/2000/svg">
        <defs><linearGradient id="pc4bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f4e6d2"/><stop offset="100%" stop-color="#d7b892"/></linearGradient></defs>
        <rect width="280" height="180" fill="url(#pc4bg)"/>
        <rect x="0" y="132" width="280" height="48" fill="#8b5e3c"/>
        <rect x="18" y="16" width="106" height="96" rx="6" fill="#7cb8d4" stroke="#5b3d28" stroke-width="5"/>
        <rect x="18" y="76" width="106" height="36" fill="#2c7fa5"/>
        <ellipse cx="168" cy="144" rx="54" ry="12" fill="#e8dfd1" stroke="#6f5a47" stroke-width="1.5"/>
        <path d="M138 102 L198 102 L192 140 Q168 148 144 140 Z" fill="#fcfaf5" stroke="#5b4938" stroke-width="2"/>
        <path d="M196 109 Q214 110 212 124 Q210 134 193 132" fill="none" stroke="#5b4938" stroke-width="4" stroke-linecap="round"/>
        <ellipse cx="168" cy="103" rx="28" ry="6" fill="#59331c"/>
        <path d="M158 92 Q152 78 160 66 M170 90 Q176 74 168 60 M180 94 Q186 80 179 68" stroke="#fffdf9" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.72"/>
        <rect x="210" y="128" width="46" height="18" rx="4" fill="#d9a14a" stroke="#6e4418" stroke-width="1.6"/>
        <rect x="216" y="120" width="34" height="10" rx="3" fill="#f3ddb3"/>
        <rect x="228" y="114" width="11" height="6" rx="2" fill="#ffe678"/>
      </svg>`
    }
  ];

  const NOTEBOOKS = [
    {
      id: 'notebook-tide',
      title: 'Tidewater Field Notebook',
      jp: '潮騒ノート',
      price: 650,
      color: '#2e6982',
      accent: '#7ec4cf',
      band: '#d8b26a',
      desc: 'Dot-grid 120gsm cotton paper bound in water-resistant indigo linen.'
    },
    {
      id: 'notebook-sakura',
      title: 'Sakura Sketch Journal',
      jp: '花見スケッチ',
      price: 780,
      color: '#b8687a',
      accent: '#f5d2da',
      band: '#52403d',
      desc: 'Cold-press cream leaves ideal for watercolor washes & coastal notes.'
    }
  ];

  function audio() { return refs.audio || window.ShiokazeAudio || null; }
  function toast(msg) { if (refs.toast) refs.toast(msg); else if (window.ShiokazeUI && window.ShiokazeUI.toast) window.ShiokazeUI.toast(msg); }
  function state() { return refs.state || { yen: 0, ownedPostcards: [], ownedNotebooks: [], coffeesBrewed: 0, toastsMade: 0, carryingBag: false, heldDrink: null }; }
  function save() { if (refs.save) refs.save(); }
  function syncHud() { if (refs.syncHud) refs.syncHud(); }
  function syncProps() { if (refs.syncProps) refs.syncProps(); }
  function setPaused(val) { if (refs.setPaused) refs.setPaused(val); if (refs.onModalChange) refs.onModalChange(val); }

  function addCleanup(fn) {
    activeCleanup.push(fn);
  }

  function runCleanup() {
    while (activeCleanup.length) {
      const fn = activeCleanup.pop();
      try { fn(); } catch (_) {}
    }
  }

  function bindListener(target, type, handler, opts) {
    target.addEventListener(type, handler, opts);
    addCleanup(() => target.removeEventListener(type, handler, opts));
  }

  function ensureHost() {
    if (!modalHost) {
      modalHost = document.getElementById('modalHost');
      if (!modalHost) {
        modalHost = document.createElement('div');
        modalHost.id = 'modalHost';
        document.body.appendChild(modalHost);
      }
    }
    return modalHost;
  }

  function closeModal() {
    runCleanup();
    if (modalHost) {
      modalHost.innerHTML = '';
      modalHost.classList.remove('open');
    }
    setPaused(false);
  }

  function openShell(innerHtml, extraClass = '') {
    runCleanup();
    const host = ensureHost();
    host.innerHTML = `
      <div class="sk-modal-backdrop" id="skModalBackdrop">
        <div class="sk-modal-card ${extraClass}" role="dialog" aria-modal="true">
          ${innerHtml}
        </div>
      </div>
    `;
    host.classList.add('open');
    setPaused(true);

    const backdrop = host.querySelector('#skModalBackdrop');
    if (backdrop) {
      bindListener(backdrop, 'click', (e) => {
        if (e.target === backdrop) closeModal();
      });
    }
    bindListener(window, 'keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
    return host;
  }

  function spend(amount) {
    if (typeof refs.spendYen === 'function') return refs.spendYen(amount);
    const s = state();
    if ((s.yen || 0) < amount) {
      toast('Not enough Yen.');
      return false;
    }
    s.yen -= amount;
    const a = audio();
    if (a && a.playCoin) a.playCoin();
    save();
    syncHud();
    return true;
  }

  function openCafeMenu() {
    const s = state();
    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">喫茶なぎさ · KISSATEN NAGISA</div>
          <h2>Coastal Coffeehouse</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-balance-strip">
        <span>Balance: <strong>¥${(s.yen || 0).toLocaleString()}</strong></span>
        <span>Brewed: ${s.coffeesBrewed || 0} · Toasts: ${s.toastsMade || 0}</span>
      </div>
      <div class="sk-menu-grid">
        <button class="sk-menu-item" id="menuCoffeeBtn">
          <div class="sk-menu-emoji">☕</div>
          <div class="sk-menu-copy">
            <h3>House Blend Pour-Over</h3>
            <p>Hand-drip filter coffee brewed to order. Carried in hand.</p>
          </div>
          <span class="sk-price">¥450</span>
        </button>
        <button class="sk-menu-item" id="menuToastBtn">
          <div class="sk-menu-emoji">🍞</div>
          <div class="sk-menu-copy">
            <h3>Thick Buttered Toast</h3>
            <p>Golden shokupan slice with whipped Hokkaido butter.</p>
          </div>
          <span class="sk-price">¥380</span>
        </button>
      </div>
      <p class="sk-modal-foot">Order directly from Kenji-san to craft your seaside break by touch.</p>
    `, 'sk-washi');

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);
    bindListener(host.querySelector('#menuCoffeeBtn'), 'click', () => {
      if ((state().yen || 0) < 450) { toast('Need ¥450 for Blend Coffee.'); return; }
      openPourOverGame();
    });
    bindListener(host.querySelector('#menuToastBtn'), 'click', () => {
      if ((state().yen || 0) < 380) { toast('Need ¥380 for Thick Toast.'); return; }
      openToastGame();
    });
  }

  function openPourOverGame() {
    let step = 0; // 0: filter, 1: grounds, 2: pour, 3: done
    let progress = 0;
    let pouring = false;
    let lastPourSfx = 0;

    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">KISSATEN NAGISA · ¥450</div>
          <h2>Pour-Over Coffee</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-step-pills" id="coffeeSteps">
        <span class="active" data-step="0">1. Filter</span>
        <span data-step="1">2. Grounds</span>
        <span data-step="2">3. Pour</span>
      </div>
      <div class="sk-brew-stage" id="brewStage">
        <div class="sk-steam-wrap" id="steamWrap">
          <span></span><span></span><span></span>
        </div>
        <div class="sk-kettle" id="kettleEl" aria-hidden="true">
          <div class="sk-kettle-body"></div>
          <div class="sk-kettle-spout"></div>
        </div>
        <div class="sk-water-stream" id="waterStream"></div>
        <div class="sk-dripper">
          <div class="sk-filter" id="filterEl"></div>
          <div class="sk-grounds" id="groundsEl"></div>
        </div>
        <div class="sk-mug">
          <div class="sk-coffee-fill" id="coffeeFill"></div>
          <div class="sk-mug-handle"></div>
        </div>
      </div>
      <div class="sk-progress-track">
        <div class="sk-progress-fill" id="brewProgress"></div>
      </div>
      <div class="sk-status-line" id="brewStatus">Tap the button below to fold a paper filter into the dripper.</div>
      <div class="sk-action-row">
        <button class="sk-ghost-btn" id="brewBackBtn">Menu</button>
        <button class="sk-primary-btn" id="brewActionBtn">Place Paper Filter</button>
      </div>
    `, 'sk-washi');

    const stage = host.querySelector('#brewStage');
    const statusEl = host.querySelector('#brewStatus');
    const btn = host.querySelector('#brewActionBtn');
    const fillBar = host.querySelector('#brewProgress');
    const coffeeFill = host.querySelector('#coffeeFill');
    const steps = host.querySelectorAll('#coffeeSteps span');

    function updateSteps() {
      steps.forEach((el, idx) => {
        el.classList.toggle('active', idx === step);
        el.classList.toggle('done', idx < step);
      });
    }

    function finishCoffee() {
      step = 3;
      pouring = false;
      stage.classList.remove('pouring');
      stage.classList.add('done');
      updateSteps();
      if (!spend(450)) { closeModal(); return; }
      const s = state();
      s.coffeesBrewed = (s.coffeesBrewed || 0) + 1;
      s.heldDrink = 'coffee';
      const a = audio();
      if (a && a.playDing) a.playDing();
      save();
      syncProps();
      syncHud();
      toast('Fresh Blend Coffee ready!');
      statusEl.textContent = 'Rich & aromatic! Carrying your hot Kissaten mug.';
      btn.textContent = 'Take Coffee & Leave';
    }

    const timer = window.setInterval(() => {
      if (step !== 2 || !pouring) return;
      progress = Math.min(100, progress + 2.4);
      fillBar.style.width = `${progress}%`;
      coffeeFill.style.height = `${Math.max(10, progress * 0.85)}%`;
      const now = performance.now();
      if (now - lastPourSfx > 240) {
        lastPourSfx = now;
        const a = audio();
        if (a && a.playPour) a.playPour();
      }
      if (progress >= 100) finishCoffee();
    }, 45);
    addCleanup(() => window.clearInterval(timer));

    const kettleEl = host.querySelector('#kettleEl');
    const waterStreamEl = host.querySelector('#waterStream');
    let stageDragging = false;
    function updateKettleByPointer(clientX) {
      if (!stage || !kettleEl) return;
      const r = stage.getBoundingClientRect();
      const rel = Math.max(-0.5, Math.min(0.5, (clientX - r.left) / Math.max(1, r.width) - 0.5));
      const tx = -54 + rel * 46;
      const tilt = -26 + rel * 10;
      kettleEl.style.transform = `translate(${tx.toFixed(1)}px, 6px) rotate(${tilt.toFixed(1)}deg)`;
      if (waterStreamEl) waterStreamEl.style.transform = `translateX(${(rel * 24).toFixed(1)}px)`;
    }
    const stopPour = () => {
      if (!pouring && !stageDragging) return;
      pouring = false;
      stageDragging = false;
      stage.classList.remove('pouring');
      if (kettleEl) kettleEl.style.transform = '';
      if (waterStreamEl) waterStreamEl.style.transform = '';
      if (step === 2 && progress < 100) {
        statusEl.textContent = `${Math.round(progress)}% brewed — swirl on the kettle or hold button to pour.`;
      }
    };
    bindListener(window, 'pointerup', stopPour);
    bindListener(window, 'pointercancel', stopPour);
    bindListener(window, 'blur', stopPour);

    bindListener(stage, 'pointerdown', (e) => {
      if (step !== 2) return;
      e.preventDefault();
      stageDragging = true;
      pouring = true;
      stage.classList.add('pouring');
      updateKettleByPointer(e.clientX);
      statusEl.textContent = 'Swirling hot water over the grounds…';
    });
    bindListener(stage, 'pointermove', (e) => {
      if (!stageDragging || step !== 2) return;
      updateKettleByPointer(e.clientX);
      progress = Math.min(100, progress + 0.55); // Gentle bonus for hand-swirl motion!
      fillBar.style.width = `${progress}%`;
      coffeeFill.style.height = `${Math.max(10, progress * 0.85)}%`;
      if (progress >= 100) finishCoffee();
    });

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);
    bindListener(host.querySelector('#brewBackBtn'), 'click', openCafeMenu);

    bindListener(btn, 'click', () => {
      if (step === 0) {
        step = 1;
        stage.classList.add('has-filter');
        updateSteps();
        const a = audio(); if (a && a.playPour) a.playPour();
        statusEl.textContent = 'Paper filter seated! Now add freshly ground Nagisa beans.';
        btn.textContent = 'Add Coffee Grounds';
      } else if (step === 1) {
        step = 2;
        stage.classList.add('has-grounds');
        updateSteps();
        const a = audio(); if (a && a.playPour) a.playPour();
        statusEl.textContent = 'Drag across the kettle above to swirl & pour, or hold the button!';
        btn.textContent = 'Hold / Swirl to Pour';
      } else if (step === 3) {
        closeModal();
      }
    });

    bindListener(btn, 'pointerdown', (e) => {
      if (step !== 2) return;
      e.preventDefault();
      pouring = true;
      stage.classList.add('pouring');
      statusEl.textContent = 'Blooming and extracting… keep pouring!';
    });
  }

  function openToastGame() {
    let step = 0; // 0: insert, 1: toasting, 2: butter, 3: done
    let heat = 0;
    let heatDir = 1;
    let butterCount = 0;
    const pats = [false, false, false, false, false, false, false, false, false];
    let dragging = false;

    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">KISSATEN NAGISA · ¥380</div>
          <h2>Thick Buttered Toast</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-step-pills" id="toastSteps">
        <span class="active">1. Slice</span>
        <span>2. Toast</span>
        <span>3. Butter</span>
      </div>
      <div class="sk-toast-stage" id="toastStage">
        <div class="sk-toaster-body" id="toasterBody">
          <div class="sk-toast-slice" id="toastSlice">
            <div class="sk-butter-grid" id="butterGrid">
              ${pats.map((_, i) => `<button type="button" class="sk-butter-cell" data-cell="${i}" aria-label="Spread butter"></button>`).join('')}
            </div>
          </div>
          <div class="sk-toaster-front"><span>NAGISA</span></div>
        </div>
      </div>
      <div class="sk-heat-track" id="heatTrack">
        <div class="sk-golden-zone"></div>
        <div class="sk-heat-needle" id="heatNeedle"></div>
      </div>
      <div class="sk-status-line" id="toastStatus">Drop the thick shokupan slice into the retro toaster.</div>
      <div class="sk-action-row">
        <button class="sk-ghost-btn" id="toastBackBtn">Menu</button>
        <button class="sk-primary-btn" id="toastActionBtn">Put Slice in Toaster</button>
      </div>
    `, 'sk-washi');

    const stage = host.querySelector('#toastStage');
    const slice = host.querySelector('#toastSlice');
    const needle = host.querySelector('#heatNeedle');
    const statusEl = host.querySelector('#toastStatus');
    const btn = host.querySelector('#toastActionBtn');
    const butterGrid = host.querySelector('#butterGrid');
    const steps = host.querySelectorAll('#toastSteps span');

    function updateSteps() {
      steps.forEach((el, idx) => {
        el.classList.toggle('active', idx === step);
        el.classList.toggle('done', idx < step);
      });
    }

    const timer = window.setInterval(() => {
      if (step !== 1) return;
      heat += heatDir * 1.9;
      if (heat >= 100) { heat = 100; heatDir = -1; }
      if (heat <= 0) { heat = 0; heatDir = 1; }
      needle.style.left = `${heat}%`;
      const brown = Math.min(1, heat / 92);
      slice.style.setProperty('--toast-brown', brown.toFixed(2));
    }, 30);
    addCleanup(() => window.clearInterval(timer));

    function spreadCell(el) {
      if (step !== 2 || !el || !el.dataset || el.dataset.cell === undefined) return;
      const idx = Number(el.dataset.cell);
      if (pats[idx]) return;
      pats[idx] = true;
      el.classList.add('melted');
      butterCount++;
      const a = audio(); if (a && a.playPour) a.playPour();
      statusEl.textContent = `Spreading warm butter… (${butterCount}/${pats.length})`;
      if (butterCount >= 6) {
        step = 3;
        updateSteps();
        slice.classList.add('all-buttered');
        if (!spend(380)) { closeModal(); return; }
        const s = state();
        s.toastsMade = (s.toastsMade || 0) + 1;
        if (!s.heldDrink) s.heldDrink = 'toast';
        const a2 = audio(); if (a2 && a2.playDing) a2.playDing();
        save();
        syncProps();
        syncHud();
        toast('Warm Thick Toast ready!');
        statusEl.textContent = 'Crisp outside, pillowy inside. Enjoy by the harbour!';
        btn.style.display = '';
        btn.textContent = 'Enjoy & Close';
      }
    }

    const onPtrUp = () => { dragging = false; };
    bindListener(window, 'pointerup', onPtrUp);
    bindListener(window, 'pointercancel', onPtrUp);

    bindListener(butterGrid, 'pointerdown', (e) => {
      if (step !== 2) return;
      e.preventDefault();
      dragging = true;
      spreadCell(e.target.closest('.sk-butter-cell'));
    });
    bindListener(butterGrid, 'pointermove', (e) => {
      if (!dragging || step !== 2) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (hit) spreadCell(hit.closest('.sk-butter-cell'));
    });

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);
    bindListener(host.querySelector('#toastBackBtn'), 'click', openCafeMenu);

    bindListener(btn, 'click', () => {
      if (step === 0) {
        step = 1;
        stage.classList.add('toasting');
        updateSteps();
        statusEl.textContent = 'Tap "Pop Toast!" when the needle hits the golden zone.';
        btn.textContent = 'Pop Toast!';
      } else if (step === 1) {
        const golden = heat >= 56 && heat <= 86;
        step = 2;
        stage.classList.remove('toasting');
        stage.classList.add('popped');
        updateSteps();
        const a = audio(); if (a && a.playDing) a.playDing();
        slice.style.setProperty('--toast-brown', golden ? '0.68' : (heat < 56 ? '0.32' : '0.84'));
        statusEl.textContent = golden
          ? 'Perfect golden crust! Tap or drag across the slice to melt butter.'
          : 'Popped! Tap or drag across the slice to spread butter.';
        btn.style.display = 'none';
      } else if (step === 3) {
        closeModal();
      }
    });
  }

  function openShopModal() {
    const s = state();
    const ownedCards = s.ownedPostcards || [];
    const ownedBooks = s.ownedNotebooks || [];

    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">文房具うみべ · BUNBOUGU UMIBE</div>
          <h2>Seaside Stationery Shop</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-balance-strip">
        <span>Balance: <strong>¥${(s.yen || 0).toLocaleString()}</strong></span>
        <span>${s.carryingBag ? '🛍 Carrying paper bag' : 'Pick a souvenir to carry'}</span>
      </div>
      <div class="sk-shop-section">
        <h3>Postcards <span>(Tap to rotate in 3D)</span></h3>
        <div class="sk-postcard-grid">
          ${POSTCARDS.map((p) => {
            const owned = ownedCards.includes(p.id);
            return `<button type="button" class="sk-card-tile ${owned ? 'owned' : ''}" data-card="${p.id}">
              <div class="sk-card-thumb">${p.art}</div>
              <div class="sk-card-meta">
                <strong>${p.title}</strong>
                <span>${owned ? 'Owned' : `¥${p.price}`}</span>
              </div>
            </button>`;
          }).join('')}
        </div>
      </div>
      <div class="sk-shop-section">
        <h3>Hand-Bound Notebooks</h3>
        <div class="sk-notebook-grid">
          ${NOTEBOOKS.map((nb) => {
            const owned = ownedBooks.includes(nb.id);
            return `<div class="sk-nb-card ${owned ? 'owned' : ''}">
              <div class="sk-nb-cover" style="background:${nb.color}">
                <span class="sk-nb-band" style="background:${nb.band}"></span>
                <span class="sk-nb-foil" style="color:${nb.accent}">${nb.jp}</span>
              </div>
              <div class="sk-nb-copy">
                <strong>${nb.title}</strong>
                <p>${nb.desc}</p>
                <button type="button" class="sk-small-buy" data-nb="${nb.id}" ${owned ? 'disabled' : ''}>
                  ${owned ? 'Owned ✓' : `Buy ¥${nb.price}`}
                </button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    `, 'sk-washi sk-shop-modal');

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);

    host.querySelectorAll('[data-card]').forEach((el) => {
      bindListener(el, 'click', () => openPostcardInspector(el.dataset.card));
    });

    host.querySelectorAll('[data-nb]').forEach((el) => {
      bindListener(el, 'click', () => {
        const nb = NOTEBOOKS.find((n) => n.id === el.dataset.nb);
        if (!nb) return;
        const st = state();
        if (st.ownedNotebooks.includes(nb.id)) return;
        if (!spend(nb.price)) return;
        st.ownedNotebooks.push(nb.id);
        st.carryingBag = true;
        save();
        syncProps();
        syncHud();
        toast(`Picked up ${nb.title}!`);
        openShopModal();
      });
    });
  }

  function openPostcardInspector(cardId) {
    const card = POSTCARDS.find((c) => c.id === cardId);
    if (!card) return;
    const owned = (state().ownedPostcards || []).includes(card.id);

    let rotX = 6;
    let rotY = -8;
    let flipped = false;
    let dragging = false;
    let startX = 0;
    let startY = 0;

    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">${card.jp} · 3D POSTCARD</div>
          <h2>${card.title}</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-3d-stage" id="pcStage">
        <div class="sk-3d-card" id="pcCard">
          <div class="sk-3d-face sk-3d-front">
            ${card.art}
            <div class="sk-pc-caption">${card.title}</div>
          </div>
          <div class="sk-3d-face sk-3d-back">
            <div class="sk-back-top">
              <span class="sk-postal-jp">郵便はがき · SHIOKAZE POST</span>
              <div class="sk-stamp-box">¥84</div>
            </div>
            <div class="sk-back-body">
              <div class="sk-back-note">
                <p>${card.note}</p>
                <span class="sk-postmark">潮風 · 2026</span>
              </div>
              <div class="sk-back-lines">
                <span></span><span></span><span></span><span></span>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="sk-status-line">Drag anywhere on the card to tilt &amp; inspect in 3D.</div>
      <div class="sk-action-row">
        <button class="sk-ghost-btn" id="pcBackBtn">← Shop</button>
        <button class="sk-ghost-btn" id="pcFlipBtn">Flip Front / Back</button>
        <button class="sk-primary-btn" id="pcBuyBtn" ${owned ? 'disabled' : ''}>
          ${owned ? 'Owned ✓' : `Buy ¥${card.price}`}
        </button>
      </div>
    `, 'sk-washi');

    const stage = host.querySelector('#pcStage');
    const cardEl = host.querySelector('#pcCard');

    function applyTransform() {
      cardEl.style.transform = `rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg)`;
    }
    applyTransform();

    bindListener(stage, 'pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      cardEl.classList.add('dragging');
    });

    bindListener(window, 'pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      startX = e.clientX;
      startY = e.clientY;
      rotY += dx * 0.55;
      rotX = Math.max(-42, Math.min(42, rotX - dy * 0.45));
      applyTransform();
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      cardEl.classList.remove('dragging');
    };
    bindListener(window, 'pointerup', endDrag);
    bindListener(window, 'pointercancel', endDrag);

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);
    bindListener(host.querySelector('#pcBackBtn'), 'click', openShopModal);
    bindListener(host.querySelector('#pcFlipBtn'), 'click', () => {
      flipped = !flipped;
      rotY = flipped ? 180 : 0;
      rotX = 4;
      applyTransform();
    });

    bindListener(host.querySelector('#pcBuyBtn'), 'click', () => {
      const st = state();
      if (st.ownedPostcards.includes(card.id)) return;
      if (!spend(card.price)) return;
      st.ownedPostcards.push(card.id);
      st.carryingBag = true;
      save();
      syncProps();
      syncHud();
      toast(`Added "${card.title}" to your stationery bag!`);
      openPostcardInspector(card.id);
    });
  }

  function openHarbourMenu() {
    const s = state();
    const owned = Array.isArray(s.ownedHarbourItems) ? s.ownedHarbourItems : (s.ownedHarbourItems = []);
    const items = [
      { id: 'matcha', emoji: '🍵', title: 'Uji Sea-Salt Matcha', desc: 'Whisked ceremonial matcha with a cool harbour breeze.', price: 420, drink: 'tea' },
      { id: 'melonpan', emoji: '🥯', title: 'Warm Melonpan', desc: 'Crisp cookie-crust sweet bun fresh from Mina-san’s oven.', price: 260, drink: 'toast' },
      { id: 'taiyaki', emoji: '🐟', title: 'Seaside Taiyaki', desc: 'Fish-shaped pastry filled with sweet azuki red bean paste.', price: 300, drink: 'toast' }
    ];

    const host = openShell(`
      <div class="sk-modal-head">
        <div>
          <div class="sk-kicker">みなと茶屋 · MINATO CHAYA</div>
          <h2>Harbour Matcha &amp; Bakery</h2>
        </div>
        <button class="sk-icon-close" id="skCloseBtn" aria-label="Close">×</button>
      </div>
      <div class="sk-balance-strip">
        <span>Balance: <strong>¥${(s.yen || 0).toLocaleString()}</strong></span>
        <span>${s.harbourStamp ? '✓ Harbour Stamp collected' : 'Free stamp available!'}</span>
      </div>
      <div class="sk-menu-grid">
        ${items.map((it) => `
          <button class="sk-menu-item" data-hb-item="${it.id}">
            <div class="sk-menu-emoji">${it.emoji}</div>
            <div class="sk-menu-copy">
              <h3>${it.title}</h3>
              <p>${it.desc}${owned.includes(it.id) ? ' · Tried ✓' : ''}</p>
            </div>
            <span class="sk-price">¥${it.price}</span>
          </button>
        `).join('')}
      </div>
      <div class="sk-action-row" style="margin-top:12px">
        <button class="sk-ghost-btn" id="hbCloseBtn">Close</button>
        <button class="sk-primary-btn" id="hbStampBtn" ${s.harbourStamp ? 'disabled' : ''}>
          ${s.harbourStamp ? 'Pass Stamped ✓' : 'Stamp Travel Pass (Free)'}
        </button>
      </div>
    `, 'sk-washi');

    bindListener(host.querySelector('#skCloseBtn'), 'click', closeModal);
    bindListener(host.querySelector('#hbCloseBtn'), 'click', closeModal);

    host.querySelectorAll('[data-hb-item]').forEach((el) => {
      bindListener(el, 'click', () => {
        const it = items.find((x) => x.id === el.dataset.hbItem);
        if (!it || !spend(it.price)) return;
        const st = state();
        if (!Array.isArray(st.ownedHarbourItems)) st.ownedHarbourItems = [];
        if (!st.ownedHarbourItems.includes(it.id)) st.ownedHarbourItems.push(it.id);
        st.heldDrink = it.drink;
        const a = audio(); if (a && a.playDing) a.playDing();
        save();
        syncProps();
        syncHud();
        toast(`Enjoy your ${it.title} by the harbour!`);
        openHarbourMenu();
      });
    });

    const stampBtn = host.querySelector('#hbStampBtn');
    if (stampBtn) {
      bindListener(stampBtn, 'click', () => {
        const st = state();
        if (st.harbourStamp) return;
        st.harbourStamp = true;
        const a = audio(); if (a && a.playDing) a.playDing();
        save();
        syncHud();
        toast('Stamped! Minato Chaya Harbour Stamp added to your pass.');
        openHarbourMenu();
      });
    }
  }

  function init(config = {}) {
    refs = config || {};
    ensureHost();
  }

  return { init, openCafeMenu, openPourOverGame, openToastGame, openShopModal, openPostcardInspector, openHarbourMenu, closeModal, POSTCARDS };
})();
