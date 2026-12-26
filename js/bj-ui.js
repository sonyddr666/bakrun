/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Interface, Menus, Painéis Modais e HUD (js/bj-ui.js)
   Estética CRT/VHS âmbar & verde consistente com css/benjamim.css.
   Dono exclusivo: js/bj-ui.js
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const DATA = window.BJ_DATA || {};
  const FLAG_META = {
    verde: { label: 'BANDEIRA VERDE', color: '#58ff9a', desc: 'Energia estável.' },
    amarela: { label: 'BANDEIRA AMARELA', color: '#e6b85c', desc: 'Mais entidades ativas.' },
    vermelha: { label: 'BANDEIRA VERMELHA', color: '#ff4d4d', desc: 'Menos energia, mais prêmio.' }
  };

  const NPC_PROFILES = {
    'Benjamim': { emoji: '🧑‍🔧', role: 'Técnico novato', slug: 'P01' },
    'Dona Neusa': { emoji: '👵', role: 'Zeladora do café', slug: 'P03' },
    'Porteiro de Porcelana': { emoji: '🗿', role: 'Guardião da Régua', slug: 'P04' },
    'Velho Terra': { emoji: '🧓', role: 'Guia do retorno', slug: 'P05' },
    'Pilha': { emoji: '🔋', role: 'Ajudante de carga', slug: 'P06' },
    'Camelô de Adaptador': { emoji: '🧳', role: 'Mercador', slug: 'P07' },
    'Moça do Guichê': { emoji: '👩‍💼', role: 'Registros e ordens', slug: 'P08' },
    'Técnico Anterior': { emoji: '📼', role: 'Desaparecido', slug: 'P09' }
  };

  const ENTITY_EMOJI = {
    E01: '📟', E02: '🕸️', E03: '〰️', E04: '🔌', E05: '💡',
    E06: '🧹', E07: '📺', E08: '🧍', E09: '👤', E10: '⚡',
    E11: '🚶', E12: '📋', E13: '🪆', E14: '⏱️', E15: '🦥',
    E16: '📺', E17: '📻', E18: '🔦', E19: '🧨', E20: '🌑'
  };

  const SHOP_ALWAYS = ['cafe', 'pilhas', 'fita_isolante', 'lampada_isca', 'pao_de_queijo'];
  const SHOP_ROTATING = [
    'benjamim_t', 'adaptador_10_20', 'transformador', 'dr', 'disjuntor',
    'fusivel_rolha', 'rolo_cabo', 'lanterna_cabeca', 'multimetro', 'chave_teste',
    'alicate', 'luvas', 'botas', 'filmadora_vhs', 'mapa_papel',
    'detector_zumbido', 'medidor_co2', 'walkie_talkie', 'senha_fila', 'agua_amendoas', 'fita_vhs'
  ];

  let hudEl = null;
  let loadingEl = null;
  let mobileBarEl = null;
  let hudTimer = 0;
  let typewriterTimer = null;
  let activeCatalogFilter = 'all';
  let activeCatalogQuery = '';
  let activeShopTab = 'buy';
  let activeVhsTab = 'tapes';
  let activeVhsId = null;

  // ── Helpers gerais ──
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isMobileDevice() {
    try { return typeof isMobile !== 'undefined' && !!isMobile; } catch (_) { return false; }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
  }

  function worldName(worldId) {
    const w = DATA.worldById && DATA.worldById[worldId];
    return w ? w.name : worldId;
  }

  function variantInfo(variantId) {
    if (!variantId) return null;
    return (DATA.variants || []).find(v => v.id === variantId) || { id: variantId, name: variantId, desc: '' };
  }

  function distanceInfo(distId) {
    return (DATA.distances && DATA.distances[distId]) || { id: distId || 'D1', name: distId || 'Perto', heatMult: 1, rewardMult: 1 };
  }

  function itemCount(itemId) {
    try {
      if (BJ.items && typeof BJ.items.count === 'function') {
        const c = BJ.items.count(itemId);
        if (typeof c === 'number') return c;
      }
    } catch (_) { }
    let total = 0;
    const inv = BJ.state.inventory || [];
    for (let i = 0; i < inv.length; i++) {
      const slot = inv[i];
      if (slot && slot.id === itemId) total += (slot.qty || 1);
    }
    const st = BJ.state.stash || {};
    if (st[itemId]) total += st[itemId];
    return total;
  }

  function hasItem(itemId, qty = 1) {
    return itemCount(itemId) >= qty;
  }

  function giveItem(itemId, qty = 1) {
    try {
      if (BJ.items && typeof BJ.items.give === 'function') {
        const r = BJ.items.give(itemId, qty);
        if (r !== undefined) return r;
      }
    } catch (_) { }
    // Fallback direto no estado
    const def = DATA.itemById && DATA.itemById[itemId];
    const maxStack = (def && def.stack) || 5;
    let rem = qty;
    const inv = BJ.state.inventory;
    for (let i = 0; i < inv.length && rem > 0; i++) {
      if (inv[i] && inv[i].id === itemId && inv[i].qty < maxStack) {
        const add = Math.min(rem, maxStack - inv[i].qty);
        inv[i].qty += add;
        rem -= add;
      }
    }
    for (let i = 0; i < inv.length && rem > 0; i++) {
      if (!inv[i]) {
        const add = Math.min(rem, maxStack);
        inv[i] = { id: itemId, qty: add };
        rem -= add;
      }
    }
    if (rem > 0) {
      BJ.state.stash[itemId] = (BJ.state.stash[itemId] || 0) + rem;
    }
    BJ.emit('inventoryChanged');
    return true;
  }

  function takeItem(itemId, qty = 1) {
    try {
      if (BJ.items && typeof BJ.items.take === 'function') {
        const r = BJ.items.take(itemId, qty);
        if (r !== undefined) return r;
      }
    } catch (_) { }
    if (!hasItem(itemId, qty)) return false;
    let rem = qty;
    const inv = BJ.state.inventory;
    for (let i = 0; i < inv.length && rem > 0; i++) {
      if (inv[i] && inv[i].id === itemId) {
        const sub = Math.min(rem, inv[i].qty || 1);
        inv[i].qty = (inv[i].qty || 1) - sub;
        rem -= sub;
        if (inv[i].qty <= 0) inv[i] = null;
      }
    }
    if (rem > 0 && BJ.state.stash && BJ.state.stash[itemId]) {
      const sub = Math.min(rem, BJ.state.stash[itemId]);
      BJ.state.stash[itemId] -= sub;
      if (BJ.state.stash[itemId] <= 0) delete BJ.state.stash[itemId];
    }
    BJ.emit('inventoryChanged');
    return true;
  }

  function estimatePlugWatts(plug) {
    if (!plug) return 0;
    const w = DATA.worldById && DATA.worldById[plug.worldId];
    let base = (w && w.watts) || 200;
    const d = distanceInfo(plug.distance);
    return Math.round(base * (d.heatMult > 1 ? 1 + (d.heatMult - 1) * 0.35 : 1));
  }

  function checkCanPlug(uid, idx) {
    try {
      if (BJ.energy && typeof BJ.energy.canPlug === 'function') {
        const r = BJ.energy.canPlug(uid, idx);
        if (r && typeof r === 'object') return r;
      }
    } catch (_) { }
    const plug = BJ.state.plugs && BJ.state.plugs[uid];
    const sock = BJ.state.sockets && BJ.state.sockets[idx];
    if (!plug || !sock) return { ok: false, reason: 'Plugue ou tomada inválidos.' };
    if (plug.burned) return { ok: false, reason: 'Plugue queimado. Repare com Fita Isolante.' };
    if (sock.burned) return { ok: false, reason: 'Tomada carbonizada.' };
    if (sock.plugs && sock.plugs.includes(uid)) return { ok: false, reason: 'Já está plugado aqui.' };
    const maxSlots = (idx === 5 && hasItem('benjamim_t', 1)) ? 2 : 1;
    if ((sock.plugs || []).length >= maxSlots) {
      return { ok: false, reason: idx === 5 ? 'Precisa de Benjamim em T para 2º plugue.' : 'Tomada ocupada.' };
    }
    let warn = null;
    if (plug.amp === 20 && sock.amp < 20) {
      if (hasItem('adaptador_10_20', 1)) warn = 'Usará Adaptador 10A→20A (+calor).';
      else return { ok: false, reason: 'Exige tomada 20 A ou Adaptador 10A→20A.' };
    }
    const watts = estimatePlugWatts(plug);
    const maxW = BJ.state.maxWatts || 1270;
    if ((BJ.state.watts || 0) + watts > maxW) {
      return { ok: false, reason: `Carga excede ${maxW} W (precisa +${watts} W).` };
    }
    if (plug.pins === 2) warn = (warn ? warn + ' ' : '') + '2 pinos: porta de retorno oculta!';
    return { ok: true, reason: warn || 'Pronto para plugar.', warning: !!warn };
  }

  function findPlugSocket(uid) {
    const socks = BJ.state.sockets || [];
    for (let i = 0; i < socks.length; i++) {
      if (socks[i] && socks[i].plugs && socks[i].plugs.includes(uid)) return i;
    }
    return -1;
  }

  function panelHeader(title, subtitle, extraRight = '') {
    return `
      <div class="bj-panel-head">
        <div>
          <h2>${esc(title)}</h2>
          ${subtitle ? `<div class="bj-panel-sub">${esc(subtitle)}</div>` : ''}
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${extraRight}
          <button class="bj-btn" data-bj-close="1">FECHAR [ESC]</button>
        </div>
      </div>
    `;
  }

  function bindClose(el) {
    el.querySelectorAll('[data-bj-close]').forEach(btn => {
      btn.addEventListener('click', () => BJ.ui.close());
    });
  }

  function assetImageUrl(key) {
    const a = window.BJ_ASSETS;
    if (!a || !a.images) return null;
    const slug = a.images[key];
    return slug ? BJ.img(slug) : null;
  }

  // ── Estilos complementares UI (sem editar benjamim.css) ──
  function injectStyles() {
    if (document.getElementById('bj-ui-styles')) return;
    const st = document.createElement('style');
    st.id = 'bj-ui-styles';
    st.textContent = `
      .bj-panel-sub { font-size: 10px; color: #a79c77; margin-top: 2px; letter-spacing: 0.5px; }
      .bj-tabs { display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap; }
      .bj-tab { background: #19150b; color: #a79c77; border: 1px solid #4d4222; padding: 6px 12px; font-family: var(--bj-font); font-size: 11px; cursor: pointer; text-transform: uppercase; letter-spacing: 1px; }
      .bj-tab.active, .bj-tab:hover { background: #2d2613; color: var(--bj-amber); border-color: var(--bj-amber); }
      .bj-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)); gap: 10px; }
      .bj-card { background: rgba(24,20,11,0.92); border: 1px solid #4d4222; padding: 10px; display: flex; flex-direction: column; gap: 6px; }
      .bj-card.ok { border-color: #2f9959; }
      .bj-card.warn { border-color: var(--bj-amber); }
      .bj-card.bad { border-color: #8f2d2d; opacity: 0.8; }
      .bj-card.locked { background: rgba(12,11,8,0.92); border-style: dashed; opacity: 0.72; }
      .bj-card-title { color: var(--bj-amber); font-size: 12px; font-weight: bold; display: flex; justify-content: space-between; gap: 6px; align-items: center; }
      .bj-card-meta { color: #9c916e; font-size: 10px; }
      .bj-card-desc { color: var(--bj-ivory); font-size: 10.5px; line-height: 1.4; }
      .bj-badge { display: inline-block; font-size: 9px; padding: 2px 5px; border: 1px solid #6e5e2e; color: var(--bj-amber); background: rgba(0,0,0,0.45); letter-spacing: 0.5px; }
      .bj-badge.green { border-color: #2f9959; color: var(--bj-green); }
      .bj-badge.red { border-color: #9e2f2f; color: var(--bj-red); }
      .bj-badge.cyan { border-color: #2f7d99; color: var(--bj-cyan); }
      .bj-row-ctrl { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px dashed rgba(110,94,46,0.35); font-size: 12px; }
      .bj-row-ctrl label { color: var(--bj-ivory); flex: 1; }
      .bj-row-ctrl input[type="range"] { width: 170px; accent-color: var(--bj-amber); }
      .bj-row-ctrl .bj-val { width: 48px; text-align: right; color: var(--bj-amber); font-size: 11px; }
      .bj-toggle { width: 44px; height: 22px; background: #262012; border: 1px solid #6e5e2e; position: relative; cursor: pointer; display: inline-block; }
      .bj-toggle.on { background: #143622; border-color: var(--bj-green); }
      .bj-toggle::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; background: #8f7438; transition: transform 0.15s; }
      .bj-toggle.on::after { transform: translateX(22px); background: var(--bj-green); }

      /* U13 Catálogo polaroid */
      .bj-cat-img { height: 96px; background: #0c0b08; border: 1px solid #3f361b; display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; }
      .bj-cat-img img { width: 100%; height: 100%; object-fit: cover; }
      .bj-cat-emoji { font-size: 38px; line-height: 1; user-select: none; }
      .bj-cat-sil { font-size: 38px; filter: brightness(0) contrast(1.4) drop-shadow(0 0 6px rgba(230,184,92,0.22)); opacity: 0.55; user-select: none; }
      .bj-cat-detail { margin-top: 12px; padding: 12px; border: 1px solid var(--bj-amber); background: rgba(34,29,16,0.92); display: grid; grid-template-columns: 160px 1fr; gap: 14px; }
      @media (max-width: 600px) { .bj-cat-detail { grid-template-columns: 1fr; } }
      .bj-polaroid { background: #dfd5b7; color: #1b170e; padding: 8px 8px 22px; text-align: center; box-shadow: 0 6px 18px rgba(0,0,0,0.7); transform: rotate(-1.5deg); }
      .bj-polaroid .bj-cat-img { height: 118px; border-color: #9e916f; }
      .bj-polaroid small { display: block; margin-top: 6px; font-weight: bold; font-size: 10px; letter-spacing: 0.5px; }

      /* U05 Mapa elétrico & Minimapa */
      .bj-map-svg { width: 100%; height: auto; background: #080b07; border: 1px solid #35523b; display: block; }
      .bj-map-socket { cursor: pointer; }
      .bj-map-socket:hover rect { stroke: #fff; }
      .bj-minimap-wrap { display: flex; flex-direction: column; align-items: center; gap: 8px; }
      .bj-minimap-wrap canvas { border: 2px solid var(--bj-border); background: #070906; image-rendering: pixelated; max-width: 100%; }

      /* VHS TV de tubo */
      .bj-tv-layout { display: grid; grid-template-columns: 240px 1fr; gap: 14px; }
      @media (max-width: 680px) { .bj-tv-layout { grid-template-columns: 1fr; } }
      .bj-tv-list { display: flex; flex-direction: column; gap: 5px; max-height: 360px; overflow-y: auto; }
      .bj-tv-item { text-align: left; padding: 7px 9px; background: #17140b; border: 1px solid #443a1d; color: var(--bj-ivory); font-family: var(--bj-font); font-size: 10.5px; cursor: pointer; }
      .bj-tv-item.active { border-color: var(--bj-green); color: var(--bj-green); background: #0c1f14; }
      .bj-tv-item.locked { opacity: 0.45; cursor: not-allowed; }
      .bj-tv-screen { background: radial-gradient(circle at center, #0e1c14 0%, #050806 100%); border: 6px solid #2b261b; border-radius: 12px; padding: 18px; min-height: 220px; position: relative; box-shadow: inset 0 0 32px rgba(0,0,0,0.9), 0 0 18px rgba(88,255,154,0.12); overflow: hidden; }
      .bj-tv-screen::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, rgba(0,0,0,0.18) 0px, rgba(0,0,0,0.18) 1px, transparent 1px, transparent 3px); pointer-events: none; }
      .bj-tv-text { color: var(--bj-green); font-size: 13px; line-height: 1.65; white-space: pre-wrap; text-shadow: 0 0 6px rgba(88,255,154,0.45); position: relative; z-index: 1; }
      .bj-note-card { background: #dfd3b0; color: #241e12; padding: 12px; border: 1px solid #96865d; box-shadow: 0 4px 12px rgba(0,0,0,0.6); font-family: 'Courier New', monospace; }
      .bj-note-card h4 { margin: 0 0 6px; font-size: 12px; border-bottom: 1px solid #9c8c64; padding-bottom: 3px; }
      .bj-note-card p { margin: 0; font-size: 12px; line-height: 1.45; }

      /* Diálogo NPC */
      .bj-dialog-box { display: grid; grid-template-columns: 110px 1fr; gap: 16px; align-items: start; }
      @media (max-width: 560px) { .bj-dialog-box { grid-template-columns: 1fr; } }
      .bj-dialog-portrait { width: 108px; height: 108px; border: 2px solid var(--bj-amber-dim); background: radial-gradient(circle, #2a2413 0%, #0d0b06 100%); display: flex; align-items: center; justify-content: center; font-size: 50px; overflow: hidden; }
      .bj-dialog-portrait img { width: 100%; height: 100%; object-fit: cover; }
      .bj-dialog-text { font-size: 13px; line-height: 1.6; color: var(--bj-ivory); margin: 6px 0 14px; min-height: 54px; }
      .bj-dialog-choices { display: flex; flex-wrap: wrap; gap: 8px; }

      /* Plugue -> Tomada loading animation (U12) */
      @keyframes bjPlugSlide {
        0% { transform: translateX(-64px); }
        45% { transform: translateX(-6px); }
        55% { transform: translateX(0px); }
        80% { transform: translateX(0px); }
        100% { transform: translateX(-64px); }
      }
      @keyframes bjSparkPulse {
        0%, 48%, 100% { opacity: 0; transform: scale(0.5); }
        54%, 64% { opacity: 1; transform: scale(1.2); }
      }
      .bj-load-plug { animation: bjPlugSlide 2s ease-in-out infinite; transform-origin: center; }
      .bj-load-spark { animation: bjSparkPulse 2s ease-in-out infinite; transform-origin: 182px 60px; }

      /* Menu inicial & créditos */
      #menu-inicial.bj-menu-active {
        background: radial-gradient(circle at 65% 50%, rgba(44,36,16,0.92) 0%, rgba(8,7,4,0.98) 72%);
        align-items: center;
        justify-content: center;
        padding: 24px;
        box-sizing: border-box;
      }
      .bj-menu-wrap {
        display: flex;
        flex-direction: column;
        align-items: center;
        z-index: 2;
        max-width: 96vw;
      }
      .bj-menu-foot {
        margin-top: 22px;
        font-size: 10px;
        color: #6b6142;
        letter-spacing: 1px;
        text-align: center;
      }
      .bj-stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; margin: 14px 0; }
      .bj-stat { border: 1px solid var(--bj-border); background: rgba(20,17,10,0.9); padding: 10px; text-align: center; }
      .bj-stat strong { display: block; color: var(--bj-amber); font-size: 20px; margin-bottom: 2px; }
      .bj-stat span { color: #a79c77; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; }
      .bj-credits-sec { margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px dashed rgba(110,94,46,0.35); font-size: 11.5px; line-height: 1.55; }
      .bj-credits-sec h3 { color: var(--bj-amber); font-size: 12px; margin: 0 0 5px; letter-spacing: 1px; text-transform: uppercase; }
      .bj-credits-sec a { color: var(--bj-cyan); }
      .bj-search { background: #120f08; border: 1px solid var(--bj-border); color: var(--bj-ivory); padding: 5px 8px; font-family: var(--bj-font); font-size: 11px; min-width: 170px; }
      .bj-shop-row { display: flex; align-items: center; gap: 10px; }
      .bj-shop-icon { width: 42px; height: 42px; object-fit: cover; border: 1px solid #4d4222; background: #15120a; flex-shrink: 0; }
      body.bj-no-flicker #vhs-overlay { animation: none !important; }
      #bj-hud .bj-hud-flag { font-size: 9px; padding: 1px 5px; border: 1px solid currentColor; }
      #bj-hud .bj-hud-row { display: flex; justify-content: space-between; gap: 8px; }
      #bj-hud .bj-hud-timer { margin-top: 5px; padding: 3px 6px; border: 1px solid var(--bj-amber); color: var(--bj-amber); font-weight: bold; text-align: center; background: rgba(36,24,6,0.7); }
      #bj-hud .bj-hud-timer.urgent { border-color: var(--bj-red); color: var(--bj-red); background: rgba(45,8,8,0.85); }
      #bj-hud .bj-hud-alerts { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    `;
    document.head.appendChild(st);
  }

  // ── Aplicação das Configurações ──
  function applySettings() {
    const s = BJ.state.settings || {};
    document.body.classList.toggle('bj-comfort', !!s.comfort);
    document.body.classList.toggle('bj-no-flicker', s.flicker === false || !!s.comfort);

    try {
      if (typeof camera !== 'undefined' && camera && typeof s.fov === 'number') {
        camera.fov = BJ.clamp(s.fov, 55, 105);
        camera.updateProjectionMatrix();
      }
    } catch (_) { }

    try {
      if (typeof controls !== 'undefined' && controls && 'pointerSpeed' in controls && typeof s.sensitivity === 'number') {
        controls.pointerSpeed = BJ.clamp(s.sensitivity, 0.2, 2.5);
      }
    } catch (_) { }

    try {
      const vol = BJ.clamp(typeof s.volume === 'number' ? s.volume : 0.8, 0, 1);
      if (typeof masterGainNode !== 'undefined' && masterGainNode && typeof audioCtx !== 'undefined' && audioCtx) {
        masterGainNode.gain.setValueAtTime(vol, audioCtx.currentTime);
      }
    } catch (_) { }

    try {
      const vhs = s.comfort ? Math.min(s.vhs || 0, 0.06) : BJ.clamp(typeof s.vhs === 'number' ? s.vhs : 0.15, 0, 1);
      const ov = document.getElementById('vhs-overlay');
      if (ov) ov.style.opacity = String(vhs);
      if (typeof vhsPass !== 'undefined' && vhsPass && vhsPass.uniforms && vhsPass.uniforms.intensity) {
        vhsPass.uniforms.intensity.value = vhs;
      }
    } catch (_) { }

    BJ.emit('settingsChanged', s);
  }

  // ── Controle de visibilidade de HUDs (mv-hud / bj-hud / mobile) ──
  function syncBodyClasses() {
    const mode = BJ.state.mode;
    const cw = BJ.state.currentWorld;
    document.body.classList.toggle('bj-mode-menu', mode === 'menu');
    document.body.classList.toggle('bj-mode-regua', mode === 'regua');
    const inM01 = mode === 'world' && cw && cw.worldId === 'M01';
    document.body.classList.toggle('bj-hide-mv', !inM01);

    if (hudEl) hudEl.style.display = (BJ.state.started && mode !== 'menu') ? 'block' : 'none';
    if (mobileBarEl) mobileBarEl.style.display = (isMobileDevice() && BJ.state.started && mode !== 'menu') ? 'flex' : 'none';
  }

  // ── Menu Inicial (#menu-inicial) ──
  function setupMainMenu() {
    const menu = document.getElementById('menu-inicial');
    if (!menu) return;

    const btnJogar = document.getElementById('btn-jogar');
    const btnDev = document.getElementById('btn-dev');

    // Esconde os elementos originais do base mas PRESERVA #btn-jogar e #btn-dev no DOM
    Array.from(menu.children).forEach(ch => {
      if (ch.id === 'bj-menu-ui') return;
      if (ch.classList && ch.classList.contains('botoes-iniciais')) {
        // Esconde os botões originais preservando-os no DOM para .click()
        if (btnJogar) btnJogar.style.display = 'none';
        if (btnDev) btnDev.style.display = 'none';
        ch.style.display = 'none';
      } else {
        ch.style.display = 'none';
      }
    });

    const bgSlug = assetImageUrl('U09') || assetImageUrl('H17');
    if (bgSlug) {
      menu.style.backgroundImage = `linear-gradient(90deg, rgba(10,9,5,0.92), rgba(10,9,5,0.68)), url('${bgSlug}')`;
      menu.style.backgroundSize = 'cover';
      menu.style.backgroundPosition = 'center';
    }
    menu.classList.add('bj-menu-active');

    let wrap = document.getElementById('bj-menu-ui');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'bj-menu-ui';
      wrap.className = 'bj-menu-wrap';
      menu.appendChild(wrap);
    }

    wrap.innerHTML = `
      <h1 class="bj-logo">BEN<span class="bj-j">J</span>AMIM</h1>
      <p class="bj-tagline">Você vive dentro de uma extensão de tomada.</p>
      <div class="bj-menu-buttons">
        <button class="bj-btn green" id="bj-btn-continuar" style="display:none;">Continuar</button>
        <button class="bj-btn" id="bj-btn-novo">Novo Jogo</button>
        <button class="bj-btn" id="bj-btn-opcoes">Opções</button>
        <button class="bj-btn" id="bj-btn-catalogo">Catálogo</button>
        <button class="bj-btn" id="bj-btn-creditos">Créditos &amp; Licenças</button>
        <button class="bj-btn" id="bj-btn-dev" style="opacity:0.78;font-size:11px;">Modo Dev</button>
      </div>
      <div class="bj-menu-foot">127 V · MÁX. 1.270 W · SEM TERRA, SEM VOLTA</div>
    `;

    const refreshContinue = () => {
      const btn = wrap.querySelector('#bj-btn-continuar');
      if (btn) btn.style.display = BJ.hasSave() ? 'block' : 'none';
    };
    refreshContinue();

    const enterGame = (isContinue) => {
      if (isContinue) {
        if (!BJ.load()) {
          BJ.toast('Não foi possível carregar o save.', 'warn');
          return;
        }
      } else {
        BJ.newGame();
        if (!hasItem('lanterna', 1)) giveItem('lanterna', 1);
        BJ.save();
      }
      applySettings();
      syncBodyClasses();
      if (btnJogar) btnJogar.click();
      setTimeout(() => {
        try {
          if (BJ.worlds && typeof BJ.worlds.goRegua === 'function') BJ.worlds.goRegua();
        } catch (err) { console.error('[BJ.ui] goRegua error:', err); }
        syncBodyClasses();
        updateHud();
      }, 20);
    };

    wrap.querySelector('#bj-btn-continuar').addEventListener('click', () => enterGame(true));
    wrap.querySelector('#bj-btn-novo').addEventListener('click', () => enterGame(false));
    wrap.querySelector('#bj-btn-opcoes').addEventListener('click', () => BJ.ui.open('options'));
    wrap.querySelector('#bj-btn-catalogo').addEventListener('click', () => BJ.ui.open('catalog'));
    wrap.querySelector('#bj-btn-creditos').addEventListener('click', () => BJ.ui.open('credits'));
    wrap.querySelector('#bj-btn-dev').addEventListener('click', () => {
      if (btnDev) btnDev.click();
    });

    // Sincroniza quando volta para o menu principal pelo botão #btn-menu
    const btnMenu = document.getElementById('btn-menu');
    if (btnMenu) {
      btnMenu.addEventListener('click', () => {
        BJ.state.mode = 'menu';
        BJ.state.started = false;
        refreshContinue();
        syncBodyClasses();
      });
    }
    BJ.on('loaded', refreshContinue);
    BJ.on('newgame', refreshContinue);
  }

  // ── Menu de Pausa (#tela-pausa) ──
  function setupPauseMenu() {
    const pause = document.getElementById('tela-pausa');
    if (!pause) return;
    const h1 = pause.querySelector('h1');
    if (h1) h1.textContent = 'PAUSADO';

    const row = pause.querySelector('.botoes-iniciais');
    if (!row) return;

    const mvSave = document.getElementById('mv-pause-save');
    const mvLoad = document.getElementById('mv-pause-load');
    if (mvSave) mvSave.style.display = 'none';
    if (mvLoad) mvLoad.style.display = 'none';

    if (!document.getElementById('bj-pause-save')) {
      const bSave = document.createElement('button');
      bSave.id = 'bj-pause-save';
      bSave.className = 'bj-btn green';
      bSave.textContent = 'Salvar';
      bSave.addEventListener('click', (e) => {
        e.stopPropagation();
        const ok = BJ.save();
        BJ.toast(ok ? 'Progresso salvo.' : 'Falha ao salvar.', ok ? 'ok' : 'danger');
      });

      const bOpt = document.createElement('button');
      bOpt.id = 'bj-pause-options';
      bOpt.className = 'bj-btn';
      bOpt.textContent = 'Opções';
      bOpt.addEventListener('click', (e) => {
        e.stopPropagation();
        pause.style.display = 'none';
        BJ.ui.open('options');
      });

      const bRegua = document.createElement('button');
      bRegua.id = 'bj-pause-regua';
      bRegua.className = 'bj-btn danger';
      bRegua.textContent = 'Voltar à Régua';
      bRegua.style.display = 'none';
      bRegua.addEventListener('click', (e) => {
        e.stopPropagation();
        pause.style.display = 'none';
        BJ.ui.open('confirm', {
          title: 'BOTÃO VERMELHO (REMOTO)',
          text: 'Desligar tudo e voltar imediatamente para a Régua?\nTodo o loot coletado nesta expedição e não guardado será perdido.',
          confirmLabel: 'ACIONAR BOTÃO VERMELHO',
          danger: true,
          onConfirm: () => {
            try {
              if (BJ.worlds && typeof BJ.worlds.leave === 'function') {
                const r = BJ.worlds.leave('redButton');
                if (r === undefined && BJ.worlds.goRegua) BJ.worlds.goRegua();
              } else if (BJ.worlds && typeof BJ.worlds.goRegua === 'function') {
                BJ.worlds.goRegua();
              }
            } catch (_) {
              if (BJ.worlds && BJ.worlds.goRegua) BJ.worlds.goRegua();
            }
            BJ.toast('Botão vermelho acionado! Retorno de emergência.', 'warn');
          }
        });
      });

      row.append(bSave, bOpt, bRegua);
    }

    const syncPause = () => {
      const bRegua = document.getElementById('bj-pause-regua');
      if (bRegua) bRegua.style.display = BJ.state.mode === 'world' ? 'inline-block' : 'none';
    };
    BJ.on('enterWorld', syncPause);
    BJ.on('enterRegua', syncPause);
    BJ.on('leaveWorld', syncPause);
    if (window.MutationObserver) {
      new MutationObserver(syncPause).observe(pause, { attributes: true, attributeFilter: ['style'] });
    }
  }

  // ── HUD Superior Direito (#bj-hud) ──
  function ensureHudDOM() {
    hudEl = document.getElementById('bj-hud');
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.id = 'bj-hud';
      document.body.appendChild(hudEl);
    }
  }

  function computeCompassText(cw) {
    if (!cw || !cw.plugUid) return null;
    const plug = BJ.state.plugs && BJ.state.plugs[cw.plugUid];
    if (!plug || plug.pins !== 3) return null;
    let map = null;
    try {
      if (BJ.worlds && typeof BJ.worlds.mapData === 'function') map = BJ.worlds.mapData();
    } catch (_) { }
    if (!map || !map.door || !map.player) {
      return '⏣ TERRA ATIVO · Porta marcada em verde';
    }
    const dp = map.door;
    const pp = map.player;
    const doorX = typeof dp.x === 'number' ? dp.x : (typeof dp.col === 'number' ? dp.col : 0);
    const doorZ = typeof dp.z === 'number' ? dp.z : (typeof dp.row === 'number' ? dp.row : 0);
    const playX = typeof pp.x === 'number' ? pp.x : (typeof pp.col === 'number' ? pp.col : 0);
    const playZ = typeof pp.z === 'number' ? pp.z : (typeof pp.row === 'number' ? pp.row : 0);
    const dx = doorX - playX;
    const dz = doorZ - playZ;
    const usingGrid = typeof dp.x !== 'number' && typeof dp.col === 'number';
    const dist = Math.hypot(dx, dz) * (usingGrid ? (map.cellSize || 12) : 1);
    let yaw = 0;
    try {
      if (typeof map.player.yaw === 'number') yaw = map.player.yaw;
      else if (typeof camera !== 'undefined' && camera) yaw = camera.rotation.y;
    } catch (_) { }
    // Direção do jogador: (-sin(yaw), -cos(yaw)) no Three.js
    const targetAng = Math.atan2(-dx, -dz);
    let rel = targetAng - yaw;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const deg = (rel * 180) / Math.PI;
    let arrow = '▲';
    if (deg > -22.5 && deg <= 22.5) arrow = '▲';
    else if (deg > 22.5 && deg <= 67.5) arrow = '↖';
    else if (deg > 67.5 && deg <= 112.5) arrow = '◀';
    else if (deg > 112.5 && deg <= 157.5) arrow = '↙';
    else if (deg > 157.5 || deg <= -157.5) arrow = '▼';
    else if (deg > -157.5 && deg <= -112.5) arrow = '↘';
    else if (deg > -112.5 && deg <= -67.5) arrow = '▶';
    else arrow = '↗';
    return `⏣ TERRA ${arrow} ${Math.round(dist)} m`;
  }

  function updateHud() {
    if (!hudEl) ensureHudDOM();
    syncBodyClasses();
    if (!BJ.state.started || BJ.state.mode === 'menu') return;

    const flag = FLAG_META[BJ.state.flag] || FLAG_META.verde;
    const credits = BJ.state.credits || 0;

    if (BJ.state.mode === 'regua') {
      const ordersDone = (BJ.state.orders && BJ.state.orders.done) ? BJ.state.orders.done.length : 0;
      const ordersTotal = (DATA.orders || []).length;
      const activeId = BJ.state.orders && BJ.state.orders.active;
      const activeObj = activeId ? (DATA.orders || []).find(o => o.id === activeId) : null;
      const plugsCount = Object.keys(BJ.state.plugs || {}).length;
      const watts = Math.round(BJ.state.watts || 0);
      const maxW = Math.round(BJ.state.maxWatts || 1270);
      const heat = Math.round(BJ.state.heat || 0);

      hudEl.innerHTML = `
        <div class="bj-hud-title">
          <span>A RÉGUA</span>
          <span class="bj-hud-flag" style="color:${flag.color}">${esc(flag.label.replace('BANDEIRA ', ''))}</span>
        </div>
        <div class="bj-hud-row"><span>DIA ${BJ.state.day || 1}</span><span class="bj-hud-credits">⚡ ${credits} CR</span></div>
        <div class="bj-hud-row"><span>CARGA: ${watts}/${maxW} W</span><span>CALOR: ${heat}%</span></div>
        <div class="bj-hud-row"><span>ORDENS: ${ordersDone}/${ordersTotal}</span><span>PLUGUES: ${plugsCount}</span></div>
        ${activeObj ? `<div class="bj-hud-obj">OS ATIVA: ${esc(activeObj.title)} (${esc(activeObj.worldId)})</div>` : `<div class="bj-hud-sub" style="margin-top:4px;">Sem ordem ativa [J]</div>`}
      `;
    } else {
      const cw = BJ.state.currentWorld || {};
      const wDef = (DATA.worldById && DATA.worldById[cw.worldId]) || { name: cw.worldId || 'Mundo Desconhecido', objective: null };
      const vInf = variantInfo(cw.variant);
      const dist = cw.distance || 'D1';
      const layer = cw.layer || 1;
      const obj = cw.objective || { done: 0, total: (wDef.objective && wDef.objective.params && wDef.objective.params.count) || 1 };
      const objLabel = (wDef.objective && wDef.objective.label) || 'Explorar';
      const plug = cw.plugUid && BJ.state.plugs ? BJ.state.plugs[cw.plugUid] : null;
      const volt = (plug && plug.volt) || wDef.volt || 127;
      const timeLeft = typeof cw.timeLeft === 'number' ? cw.timeLeft : (typeof cw.escapeTimer === 'number' ? cw.escapeTimer : null);
      const compass = computeCompassText(cw);

      const badges = [];
      if (cw.fusedWith) badges.push(`<span class="bj-badge red">FUSÃO +${esc(cw.fusedWith)}</span>`);
      if (volt === 220) badges.push(`<span class="bj-badge warn">220 V</span>`);
      if (plug && plug.pins === 2) badges.push(`<span class="bj-badge red">SEM TERRA</span>`);

      hudEl.innerHTML = `
        <div class="bj-hud-title">
          <span>${esc(wDef.name)}</span>
          <span class="bj-hud-credits">${credits} CR</span>
        </div>
        <div class="bj-hud-sub">${esc(cw.worldId || '?')} · ${vInf ? esc(vInf.name) : 'Base'} · ${esc(dist)} · C${layer}</div>
        ${badges.length ? `<div class="bj-hud-alerts">${badges.join('')}</div>` : ''}
        <div class="bj-hud-obj">${esc(objLabel)} (${obj.done || 0}/${obj.total || 1})</div>
        ${timeLeft !== null ? `<div class="bj-hud-timer ${timeLeft < 30 ? 'urgent' : ''}">⏱ FUGA: ${formatTime(timeLeft)}</div>` : ''}
        ${compass ? `<div class="bj-compass">${esc(compass)}</div>` : ''}
      `;
    }
  }

  // ── Loading Screen (#bj-loading, estilo U12) ──
  function ensureLoadingDOM() {
    loadingEl = document.getElementById('bj-loading');
    if (!loadingEl) {
      loadingEl = document.createElement('div');
      loadingEl.id = 'bj-loading';
      document.body.appendChild(loadingEl);
    }
  }

  function showLoading(info = {}) {
    ensureLoadingDOM();
    const title = info.worldName || (info.worldId ? worldName(info.worldId) : (info.title || 'CONECTANDO...'));
    const subParts = [];
    if (info.worldId) subParts.push(info.worldId);
    if (info.variant) {
      const v = variantInfo(info.variant);
      subParts.push(v ? v.name : info.variant);
    }
    if (info.distance) subParts.push(info.distance);
    if (info.volt) subParts.push(`${info.volt} V`);
    if (info.amp) subParts.push(`${info.amp} A`);
    const sub = subParts.length ? subParts.join(' · ') : (info.subtitle || 'Aguarde a estabilização da rede...');
    const hint = info.text || info.hint || (info.noGround ? 'ATENÇÃO: Plugue de 2 pinos — porta de retorno oculta!' : 'Esticando o fio até a tomada de destino...');

    loadingEl.innerHTML = `
      <svg width="260" height="120" viewBox="0 0 260 120" aria-hidden="true">
        <defs>
          <filter id="bjGlow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        </defs>
        <!-- Tomada brasileira (rebaixo hexagonal 3 furos) -->
        <g transform="translate(182,60)">
          <polygon points="-28,-20 0,-32 28,-20 28,20 0,32 -28,20" fill="#1e1a10" stroke="#8f7438" stroke-width="3"/>
          <circle cx="-13" cy="0" r="5" fill="#080705" stroke="#e6b85c" stroke-width="1.5"/>
          <circle cx="0" cy="7" r="5" fill="#080705" stroke="#58ff9a" stroke-width="1.5"/>
          <circle cx="13" cy="0" r="5" fill="#080705" stroke="#e6b85c" stroke-width="1.5"/>
        </g>
        <!-- Faísca no encaixe -->
        <g class="bj-load-spark" filter="url(#bjGlow)">
          <line x1="176" y1="42" x2="170" y2="30" stroke="#5ce6ff" stroke-width="2"/>
          <line x1="184" y1="80" x2="190" y2="92" stroke="#5ce6ff" stroke-width="2"/>
          <line x1="162" y1="60" x2="148" y2="54" stroke="#e6b85c" stroke-width="2"/>
        </g>
        <!-- Plugue aproximando -->
        <g class="bj-load-plug">
          <rect x="20" y="54" width="66" height="12" fill="#242014" stroke="#554a28" stroke-width="1"/>
          <rect x="86" y="38" width="42" height="44" rx="5" fill="#d8cea9" stroke="#8f7438" stroke-width="2"/>
          <line x1="128" y1="48" x2="152" y2="48" stroke="#c8a256" stroke-width="4" stroke-linecap="round"/>
          <line x1="128" y1="60" x2="155" y2="60" stroke="#58ff9a" stroke-width="4" stroke-linecap="round"/>
          <line x1="128" y1="72" x2="152" y2="72" stroke="#c8a256" stroke-width="4" stroke-linecap="round"/>
        </g>
      </svg>
      <h2 style="margin:8px 0 4px;letter-spacing:3px;color:var(--bj-amber);font-size:18px;text-transform:uppercase;">${esc(title)}</h2>
      <div style="color:#b5aa84;font-size:11px;letter-spacing:1.5px;margin-bottom:8px;">${esc(sub)}</div>
      <div style="color:${info.noGround ? 'var(--bj-red)' : 'var(--bj-green)'};font-size:10px;max-width:85vw;text-align:center;">${esc(hint)}</div>
    `;
    loadingEl.classList.add('open');
  }

  function hideLoading() {
    if (loadingEl) loadingEl.classList.remove('open');
  }

  // ── Barra extra mobile (#bj-mobile-bar) ──
  function setupMobileBar() {
    if (document.getElementById('bj-mobile-bar')) {
      mobileBarEl = document.getElementById('bj-mobile-bar');
      return;
    }
    mobileBarEl = document.createElement('div');
    mobileBarEl.id = 'bj-mobile-bar';
    mobileBarEl.innerHTML = `
      <button class="bj-btn" id="bj-mob-inv" title="Inventário">🎒</button>
      <button class="bj-btn" id="bj-mob-photo" title="Fotografar">📷</button>
      <button class="bj-btn" id="bj-mob-use" title="Usar slot">✋</button>
    `;
    document.body.appendChild(mobileBarEl);
    mobileBarEl.querySelector('#bj-mob-inv').addEventListener('click', (e) => {
      e.stopPropagation();
      BJ.ui.open('inventory');
    });
    mobileBarEl.querySelector('#bj-mob-photo').addEventListener('click', (e) => {
      e.stopPropagation();
      if (BJ.entities && typeof BJ.entities.photo === 'function') BJ.entities.photo();
    });
    mobileBarEl.querySelector('#bj-mob-use').addEventListener('click', (e) => {
      e.stopPropagation();
      if (BJ.items && typeof BJ.items.use === 'function') BJ.items.use(BJ.state.selectedSlot || 0);
    });
  }

  // ── Diálogo helper público ──
  function dialog(npcName, text, options = []) {
    BJ.ui.open('dialog', { npcName, text, options });
  }

  // ── Registro dos 13 Painéis ──
  function registerPanels() {

    // 1. OPTIONS
    BJ.ui.register('options', {
      render(el) {
        const s = BJ.state.settings || {};
        el.innerHTML = `
          ${panelHeader('OPÇÕES', 'Ajustes aplicados em tempo real e salvos no navegador.')}
          <div class="bj-row-ctrl">
            <label for="bj-opt-sens">Sensibilidade do mouse</label>
            <input id="bj-opt-sens" type="range" min="0.2" max="2.5" step="0.1" value="${s.sensitivity ?? 1}">
            <span class="bj-val" id="bj-opt-sens-v">${Number(s.sensitivity ?? 1).toFixed(1)}</span>
          </div>
          <div class="bj-row-ctrl">
            <label for="bj-opt-vol">Volume</label>
            <input id="bj-opt-vol" type="range" min="0" max="1" step="0.05" value="${s.volume ?? 0.8}">
            <span class="bj-val" id="bj-opt-vol-v">${Math.round((s.volume ?? 0.8) * 100)}%</span>
          </div>
          <div class="bj-row-ctrl">
            <label for="bj-opt-fov">Campo de visão (FOV)</label>
            <input id="bj-opt-fov" type="range" min="55" max="105" step="1" value="${s.fov ?? 75}">
            <span class="bj-val" id="bj-opt-fov-v">${Math.round(s.fov ?? 75)}°</span>
          </div>
          <div class="bj-row-ctrl">
            <label for="bj-opt-vhs">Intensidade VHS / scanlines</label>
            <input id="bj-opt-vhs" type="range" min="0" max="1" step="0.02" value="${s.vhs ?? 0.15}">
            <span class="bj-val" id="bj-opt-vhs-v">${Math.round((s.vhs ?? 0.15) * 100)}%</span>
          </div>
          <div class="bj-row-ctrl">
            <label>Modo conforto (reduz flicker e tremores)</label>
            <div class="bj-toggle ${s.comfort ? 'on' : ''}" id="bj-opt-comfort" role="switch" aria-checked="${!!s.comfort}" tabindex="0"></div>
          </div>
          <div class="bj-row-ctrl">
            <label>Oscilação das lâmpadas (flicker)</label>
            <div class="bj-toggle ${s.flicker !== false ? 'on' : ''}" id="bj-opt-flicker" role="switch" aria-checked="${s.flicker !== false}" tabindex="0"></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px;">
            <button class="bj-btn green" id="bj-opt-save">Salvar ajustes</button>
          </div>
        `;
        bindClose(el);

        const bindRange = (id, key, fmt) => {
          const inp = el.querySelector(id);
          const lbl = el.querySelector(id + '-v');
          inp.addEventListener('input', () => {
            const val = parseFloat(inp.value);
            BJ.state.settings[key] = val;
            lbl.textContent = fmt(val);
            applySettings();
          });
        };
        bindRange('#bj-opt-sens', 'sensitivity', v => v.toFixed(1));
        bindRange('#bj-opt-vol', 'volume', v => Math.round(v * 100) + '%');
        bindRange('#bj-opt-fov', 'fov', v => Math.round(v) + '°');
        bindRange('#bj-opt-vhs', 'vhs', v => Math.round(v * 100) + '%');

        const bindToggle = (id, key) => {
          const tg = el.querySelector(id);
          const flip = () => {
            const next = !BJ.state.settings[key];
            BJ.state.settings[key] = next;
            tg.classList.toggle('on', next);
            tg.setAttribute('aria-checked', String(next));
            applySettings();
            BJ.sfx('click');
          };
          tg.addEventListener('click', flip);
          tg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
        };
        bindToggle('#bj-opt-comfort', 'comfort');
        bindToggle('#bj-opt-flicker', 'flicker');

        el.querySelector('#bj-opt-save').addEventListener('click', () => {
          applySettings();
          BJ.save();
          BJ.toast('Ajustes salvos.', 'ok');
        });
      }
    });

    // 2. CATALOG (U13 fichas das 20 entidades)
    BJ.ui.register('catalog', {
      render(el, data) {
        let selectedId = (data && data.id) || null;
        const draw = () => {
          const ents = DATA.entities || [];
          const cat = BJ.state.catalog || {};
          const photoCount = ents.filter(e => cat[e.id] && cat[e.id].photos > 0).length;
          const q = activeCatalogQuery.trim().toLowerCase();

          const filtered = ents.filter(e => {
            const isDone = !!(cat[e.id] && cat[e.id].photos > 0);
            if (activeCatalogFilter === 'done' && !isDone) return false;
            if (activeCatalogFilter === 'missing' && isDone) return false;
            if (q) {
              const hay = isDone ? `${e.id} ${e.name} ${e.rule} ${e.defense}`.toLowerCase() : `${e.id} nao catalogada`.toLowerCase();
              if (!hay.includes(q)) return false;
            }
            return true;
          });

          const selEnt = selectedId ? ents.find(e => e.id === selectedId) : null;
          const selRec = selEnt ? cat[selEnt.id] : null;
          const selDone = !!(selRec && selRec.photos > 0);

          const imgHtml = (e, unlocked) => {
            if (!unlocked) return `<span class="bj-cat-sil">${ENTITY_EMOJI[e.id] || '？'}</span>`;
            const url = assetImageUrl(e.id);
            const em = ENTITY_EMOJI[e.id] || '👁';
            if (url) return `<img src="${url}" alt="${esc(e.name)}" data-fb-emoji="${em}">`;
            return `<span class="bj-cat-emoji">${em}</span>`;
          };

          el.innerHTML = `
            ${panelHeader('CATÁLOGO DE ANOMALIAS', `Arquivo U13 — ${photoCount}/${ents.length} catalogadas · Use [P] para fotografar.`)}
            <div class="bj-tabs" style="align-items:center;justify-content:space-between;">
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button class="bj-tab ${activeCatalogFilter === 'all' ? 'active' : ''}" data-cf="all">Todas (${ents.length})</button>
                <button class="bj-tab ${activeCatalogFilter === 'done' ? 'active' : ''}" data-cf="done">Catalogadas (${photoCount})</button>
                <button class="bj-tab ${activeCatalogFilter === 'missing' ? 'active' : ''}" data-cf="missing">Faltando (${ents.length - photoCount})</button>
              </div>
              <input class="bj-search" id="bj-cat-q" placeholder="Filtrar..." value="${esc(activeCatalogQuery)}">
            </div>
            ${selEnt && selDone ? `
              <div class="bj-cat-detail">
                <div class="bj-polaroid">
                  <div class="bj-cat-img">${imgHtml(selEnt, true)}</div>
                  <small>${esc(selEnt.id)} · ${esc(selEnt.name)}</small>
                </div>
                <div>
                  <div class="bj-card-title" style="font-size:15px;">${esc(selEnt.name)} <span class="bj-badge green">${selRec.photos} FOTO(S)</span></div>
                  <p class="bj-card-desc"><strong>Regra:</strong> ${esc(selEnt.rule)}</p>
                  <p class="bj-card-desc" style="color:var(--bj-green);"><strong>Defesa:</strong> ${esc(selEnt.defense)}</p>
                  <p class="bj-card-desc" style="color:#d68a5c;"><strong>Longe (D3) vira:</strong> ${esc(selEnt.far)}</p>
                  <button class="bj-btn" id="bj-cat-unselect" style="margin-top:6px;">Recolher ficha</button>
                </div>
              </div>
            ` : ''}
            <div class="bj-grid" style="margin-top:12px;">
              ${filtered.map(e => {
                const rec = cat[e.id] || {};
                const done = (rec.photos || 0) > 0;
                return `
                  <div class="bj-card ${done ? 'ok' : 'locked'}" ${done ? `data-ce="${e.id}" style="cursor:pointer;"` : ''}>
                    <div class="bj-cat-img">${imgHtml(e, done)}</div>
                    <div class="bj-card-title">
                      <span>${done ? esc(e.name) : 'Não catalogada'}</span>
                      <span class="bj-badge ${done ? 'green' : ''}">${esc(e.id)}</span>
                    </div>
                    ${done ? `
                      <div class="bj-card-desc"><strong>Regra:</strong> ${esc(e.rule)}</div>
                      <div class="bj-card-desc" style="color:var(--bj-green);"><strong>Defesa:</strong> ${esc(e.defense)}</div>
                      <div class="bj-card-desc" style="color:#d68a5c;"><strong>Longe:</strong> ${esc(e.far)}</div>
                      <div class="bj-card-meta">Fotos registradas: ${rec.photos}</div>
                    ` : `
                      <div class="bj-card-meta">Fotografe com a Filmadora VHS [P] para liberar a ficha e a fraqueza.</div>
                    `}
                  </div>
                `;
              }).join('') || `<div class="bj-card-meta">Nenhuma entrada corresponde ao filtro.</div>`}
            </div>
          `;
          bindClose(el);
          el.querySelectorAll('img[data-fb-emoji]').forEach(im => {
            im.addEventListener('error', () => {
              const sp = document.createElement('span');
              sp.className = 'bj-cat-emoji';
              sp.textContent = im.dataset.fbEmoji || '👁';
              im.replaceWith(sp);
            }, { once: true });
          });
          el.querySelectorAll('[data-cf]').forEach(b => b.addEventListener('click', () => {
            activeCatalogFilter = b.dataset.cf;
            draw();
          }));
          const qInp = el.querySelector('#bj-cat-q');
          if (qInp) qInp.addEventListener('input', () => {
            activeCatalogQuery = qInp.value;
            const pos = qInp.selectionStart;
            draw();
            const n = el.querySelector('#bj-cat-q');
            if (n) { n.focus(); n.setSelectionRange(pos, pos); }
          });
          el.querySelectorAll('[data-ce]').forEach(c => c.addEventListener('click', () => {
            selectedId = c.dataset.ce;
            draw();
          }));
          const unsel = el.querySelector('#bj-cat-unselect');
          if (unsel) unsel.addEventListener('click', () => { selectedId = null; draw(); });
        };
        draw();
      }
    });

    // 3. MAP (U05 diagrama elétrico na Régua / minimapa <canvas> no mundo)
    BJ.ui.register('map', {
      render(el) {
        if (BJ.state.mode === 'world') {
          const cw = BJ.state.currentWorld || {};
          const wDef = (DATA.worldById && DATA.worldById[cw.worldId]) || { name: cw.worldId || 'Mundo' };
          const plug = cw.plugUid && BJ.state.plugs ? BJ.state.plugs[cw.plugUid] : null;
          let map = null;
          try { if (BJ.worlds && typeof BJ.worlds.mapData === 'function') map = BJ.worlds.mapData(); } catch (_) { }

          el.innerHTML = `
            ${panelHeader(`MAPA — ${wDef.name}`, `${cw.worldId || '?'} · ${cw.distance || 'D1'} · Camada ${cw.layer || 1}`)}
            <div class="bj-minimap-wrap">
              ${map ? `<canvas id="bj-minimap" width="440" height="440"></canvas>` : `
                <div class="bj-card warn" style="max-width:460px;text-align:center;">
                  <div class="bj-card-title" style="justify-content:center;">SINAL DE MAPA INDISPONÍVEL</div>
                  <div class="bj-card-desc">A extensão não está transmitindo planta para este ponto.${hasItem('mapa_papel') ? '' : ' Leve um Mapa de Papel para leituras locais.'}</div>
                </div>
              `}
              <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;font-size:10px;color:#a79c77;">
                <span><b style="color:var(--bj-amber);">▲</b> Você</span>
                <span><b style="color:#426b4a;">■</b> Visitado</span>
                <span><b style="color:var(--bj-green);">●</b> Porta de terra ${plug && plug.pins === 2 ? '(OCULTA — 2 pinos)' : ''}</span>
              </div>
            </div>
          `;
          bindClose(el);
          if (map) {
            const cv = el.querySelector('#bj-minimap');
            const ctx = cv.getContext('2d');
            const grid = map.grid || map.cells || [];
            const rows = map.rows || grid.length || 0;
            const cols = map.cols || (rows && Array.isArray(grid[0]) ? grid[0].length : 0);
            ctx.fillStyle = '#050806';
            ctx.fillRect(0, 0, cv.width, cv.height);

            if (rows > 0 && cols > 0) {
              const cwPx = cv.width / cols;
              const chPx = cv.height / rows;
              const showAll = hasItem('mapa_papel', 1) || !!map.revealAll;
              const isVisited = (r, c) => {
                if (!map.visited) return false;
                if (typeof map.visited === 'function') return map.visited(r, c);
                if (Array.isArray(map.visited)) {
                  if (Array.isArray(map.visited[r])) return !!map.visited[r][c];
                  return !!map.visited[r * cols + c];
                }
                return !!map.visited[`${r},${c}`] || !!map.visited[`${c},${r}`];
              };
              const cellVal = (r, c) => Array.isArray(grid[r]) ? grid[r][c] : grid[r * cols + c];
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                  const v = cellVal(r, c);
                  const vis = isVisited(r, c);
                  if (!vis && !showAll) continue;
                  const open = (v === 0 || v === false || v === 'floor' || v === '.');
                  ctx.fillStyle = vis ? (open ? '#2d4732' : '#0f1610') : (open ? '#1b241d' : '#090c0a');
                  ctx.fillRect(c * cwPx, r * chPx, Math.ceil(cwPx), Math.ceil(chPx));
                  if (!open && vis) {
                    ctx.strokeStyle = '#4c664e';
                    ctx.strokeRect(c * cwPx, r * chPx, cwPx, chPx);
                  }
                }
              }

              const toPx = (pt) => {
                if (typeof pt.col === 'number' && typeof pt.row === 'number') {
                  return [pt.col * cwPx + cwPx / 2, pt.row * chPx + chPx / 2];
                }
                const half = (map.mapSize || (cols * (map.cellSize || 12) / 2));
                if (Math.abs(pt.x) <= half * 1.5 && (map.mapSize || map.cellSize)) {
                  const nx = (pt.x + half) / (half * 2);
                  const nz = (pt.z + half) / (half * 2);
                  return [nx * cv.width, nz * cv.height];
                }
                return [(pt.x / cols) * cv.width, (pt.z / rows) * cv.height];
              };

              // Porta de terra (somente se marcada / 3 pinos)
              const doorMarked = map.door && (map.door.marked !== false) && (!plug || plug.pins === 3);
              if (doorMarked) {
                const [dx, dy] = toPx(map.door);
                ctx.fillStyle = '#58ff9a';
                ctx.beginPath(); ctx.arc(dx, dy, 6, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#d8ffe8'; ctx.lineWidth = 2; ctx.stroke();
              }

              // Jogador
              if (map.player) {
                const [px, py] = toPx(map.player);
                const yaw = typeof map.player.yaw === 'number' ? map.player.yaw : (typeof camera !== 'undefined' && camera ? camera.rotation.y : 0);
                ctx.save();
                ctx.translate(px, py);
                ctx.rotate(-yaw);
                ctx.fillStyle = '#e6b85c';
                ctx.beginPath();
                ctx.moveTo(0, -8); ctx.lineTo(5, 6); ctx.lineTo(-5, 6);
                ctx.closePath(); ctx.fill();
                ctx.restore();
              }
            } else {
              ctx.fillStyle = '#a79c77';
              ctx.font = '12px monospace';
              ctx.textAlign = 'center';
              ctx.fillText('Aguardando dados do labirinto...', cv.width / 2, cv.height / 2);
            }
          }
          return;
        }

        // Diagrama elétrico U05 da Régua
        const socks = BJ.state.sockets || [];
        const watts = Math.round(BJ.state.watts || 0);
        const maxW = Math.round(BJ.state.maxWatts || 1270);
        const heat = Math.round(BJ.state.heat || 0);
        const pctW = BJ.clamp((watts / maxW) * 100, 0, 100);
        const flag = FLAG_META[BJ.state.flag] || FLAG_META.verde;

        const sockSvg = socks.map((s, i) => {
          const x = 135 + i * 108;
          const y = 135;
          const isBurned = !!s.burned;
          const hasPlug = s.plugs && s.plugs.length > 0;
          const isFusion = s.plugs && s.plugs.length > 1;
          const stroke = isBurned ? '#ff4d4d' : (hasPlug ? '#58ff9a' : (s.amp === 20 ? '#e6a040' : '#8f7438'));
          const fill = isBurned ? '#290d0d' : (hasPlug ? '#102617' : '#1b180e');
          const lbl = isBurned ? 'QUEIMADA' : (isFusion ? 'FUSÃO x2' : (hasPlug ? (BJ.state.plugs[s.plugs[0]]?.worldId || 'LIGADA') : 'LIVRE'));
          return `
            <g class="bj-map-socket" data-sock="${i}">
              <line x1="${x + 42}" y1="88" x2="${x + 42}" y2="${y}" stroke="${hasPlug ? '#58ff9a' : '#6e5e2e'}" stroke-width="${hasPlug ? 4 : 2}"/>
              <rect x="${x}" y="${y}" width="84" height="92" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>
              <text x="${x + 42}" y="${y + 18}" text-anchor="middle" fill="#e6b85c" font-size="11" font-weight="bold">TOMADA ${i + 1}</text>
              <text x="${x + 42}" y="${y + 32}" text-anchor="middle" fill="${s.amp === 20 ? '#ff9d42' : '#b7ad88'}" font-size="9">${s.amp} A${i === 5 ? ' · T' : ''}</text>
              <circle cx="${x + 28}" cy="${y + 52}" r="4.5" fill="#080705" stroke="${stroke}" stroke-width="1.5"/>
              <circle cx="${x + 42}" cy="${y + 60}" r="4.5" fill="#080705" stroke="#58ff9a" stroke-width="1.5"/>
              <circle cx="${x + 56}" cy="${y + 52}" r="4.5" fill="#080705" stroke="${stroke}" stroke-width="1.5"/>
              <text x="${x + 42}" y="${y + 82}" text-anchor="middle" fill="${isBurned ? '#ff4d4d' : (hasPlug ? '#58ff9a' : '#9c916e')}" font-size="9" font-weight="bold">${esc(lbl)}</text>
            </g>
          `;
        }).join('');

        el.innerHTML = `
          ${panelHeader('DIAGRAMA ELÉTRICO — A RÉGUA', `U05 · ${flag.label} · Clique numa tomada para gerenciar plugues.`)}
          <svg class="bj-map-svg" viewBox="0 0 800 340">
            <!-- Parede / Tomada-Mãe -->
            <rect x="20" y="34" width="90" height="72" rx="4" fill="#1b160d" stroke="#e6b85c" stroke-width="2"/>
            <text x="65" y="56" text-anchor="middle" fill="#e6b85c" font-size="10" font-weight="bold">TOMADA-MÃE</text>
            <text x="65" y="72" text-anchor="middle" fill="#58ff9a" font-size="11">${watts}/${maxW} W</text>
            <text x="65" y="88" text-anchor="middle" fill="${heat > 75 ? '#ff4d4d' : '#b7ad88'}" font-size="9">CALOR ${heat}%</text>
            <!-- Barramento principal -->
            <line x1="110" y1="70" x2="735" y2="70" stroke="#c8a256" stroke-width="5"/>
            <line x1="110" y1="88" x2="735" y2="88" stroke="#58ff9a" stroke-width="2" stroke-dasharray="6,4"/>
            <!-- Tomadas 1..6 -->
            ${sockSvg}
            <!-- Serviços da Régua -->
            <g transform="translate(30,262)">
              <rect width="128" height="46" rx="4" fill="#1f180e" stroke="#e6b85c"/>
              <text x="64" y="21" text-anchor="middle" fill="#e6b85c" font-size="10" font-weight="bold">☕ CAFÉ</text>
              <text x="64" y="35" text-anchor="middle" fill="#a79c77" font-size="8.5">Dona Neusa</text>
            </g>
            <g transform="translate(174,262)">
              <rect width="128" height="46" rx="4" fill="#151b12" stroke="#58ff9a"/>
              <text x="64" y="21" text-anchor="middle" fill="#58ff9a" font-size="10" font-weight="bold">🔧 BANCADA</text>
              <text x="64" y="35" text-anchor="middle" fill="#a79c77" font-size="8.5">Upgrades</text>
            </g>
            <g transform="translate(318,262)">
              <rect width="136" height="46" rx="4" fill="${BJ.state.breakerTripped ? '#380f0f' : '#1b1812'}" stroke="${BJ.state.breakerTripped ? '#ff4d4d' : '#8f7438'}"/>
              <text x="68" y="21" text-anchor="middle" fill="${BJ.state.breakerTripped ? '#ff4d4d' : '#e6b85c'}" font-size="10" font-weight="bold">🎚 DISJUNTOR</text>
              <text x="68" y="35" text-anchor="middle" fill="#a79c77" font-size="8.5">${BJ.state.breakerTripped ? 'CAÍDO — REARME!' : 'Armado'}</text>
            </g>
            <g transform="translate(470,262)">
              <rect width="136" height="46" rx="4" fill="#12171d" stroke="#5ce6ff"/>
              <text x="68" y="21" text-anchor="middle" fill="#5ce6ff" font-size="10" font-weight="bold">📺 TV VHS</text>
              <text x="68" y="35" text-anchor="middle" fill="#a79c77" font-size="8.5">${(BJ.state.tapes || []).length} fitas · ${(BJ.state.notes || []).length} notas</text>
            </g>
            <g transform="translate(622,262)">
              <rect width="146" height="46" rx="4" fill="#2b0c0c" stroke="#ff4d4d" stroke-width="2"/>
              <text x="73" y="21" text-anchor="middle" fill="#ff4d4d" font-size="10" font-weight="bold">⛔ BOTÃO VERMELHO</text>
              <text x="73" y="35" text-anchor="middle" fill="#d8a2a2" font-size="8.5">Desligar tudo</text>
            </g>
            <!-- Barra de carga -->
            <rect x="20" y="12" width="750" height="8" fill="#18150c" stroke="#4d4222"/>
            <rect x="20" y="12" width="${Math.round(7.5 * pctW)}" height="8" fill="${pctW > 85 ? '#ff4d4d' : (pctW > 60 ? '#e6b85c' : '#58ff9a')}"/>
          </svg>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;justify-content:center;">
            <button class="bj-btn" data-go-p="orders">Ordens [J]</button>
            <button class="bj-btn" data-go-p="shop">Camelô</button>
            <button class="bj-btn" data-go-p="upgrades">Upgrades</button>
            <button class="bj-btn" data-go-p="vhs">Fitas &amp; Notas [N]</button>
            <button class="bj-btn" data-go-p="catalog">Catálogo [K]</button>
          </div>
        `;
        bindClose(el);
        el.querySelectorAll('[data-sock]').forEach(g => g.addEventListener('click', () => {
          BJ.ui.open('socket', { idx: parseInt(g.dataset.sock, 10) });
        }));
        el.querySelectorAll('[data-go-p]').forEach(b => b.addEventListener('click', () => {
          BJ.ui.open(b.dataset.goP);
        }));
      }
    });

    // 4. ORDERS (Quadro de ordens de serviço)
    BJ.ui.register('orders', {
      render(el) {
        const draw = () => {
          const all = DATA.orders || [];
          const activeId = BJ.state.orders && BJ.state.orders.active;
          const doneList = (BJ.state.orders && BJ.state.orders.done) || [];
          const activeOrder = all.find(o => o.id === activeId);
          const available = all.filter(o => !doneList.includes(o.id) && o.id !== activeId);
          const completed = all.filter(o => doneList.includes(o.id));

          el.innerHTML = `
            ${panelHeader('ORDENS DE SERVIÇO', `Moça do Guichê — ${completed.length}/${all.length} concluídas`)}
            ${activeOrder ? `
              <div class="bj-card ok" style="margin-bottom:12px;">
                <div class="bj-card-title">
                  <span>OS ATIVA: ${esc(activeOrder.id)} — ${esc(activeOrder.title)}</span>
                  <span class="bj-badge green">+${activeOrder.reward} CR</span>
                </div>
                <div class="bj-card-meta">Destino: ${esc(activeOrder.worldId)} · ${esc(worldName(activeOrder.worldId))}</div>
                <div class="bj-card-desc">${esc(activeOrder.desc)}</div>
              </div>
            ` : `<div class="bj-card warn" style="margin-bottom:12px;"><div class="bj-card-desc">Nenhuma ordem de serviço ativa. Escolha uma abaixo para receber o bônus ao voltar vivo.</div></div>`}

            <h3 style="color:var(--bj-amber);font-size:12px;margin:10px 0 8px;letter-spacing:1px;">DISPONÍVEIS</h3>
            <div class="bj-grid">
              ${available.map(o => `
                <div class="bj-card">
                  <div class="bj-card-title">
                    <span>${esc(o.title)}</span>
                    <span class="bj-badge">+${o.reward} CR</span>
                  </div>
                  <div class="bj-card-meta">${esc(o.id)} · ${esc(o.worldId)} (${esc(worldName(o.worldId))})</div>
                  <div class="bj-card-desc">${esc(o.desc)}</div>
                  <button class="bj-btn green" data-acc="${esc(o.id)}">${activeOrder ? 'Trocar e Aceitar' : 'Aceitar'}</button>
                </div>
              `).join('') || `<div class="bj-card-meta">Todas as ordens foram concluídas!</div>`}
            </div>

            ${completed.length ? `
              <h3 style="color:var(--bj-green);font-size:12px;margin:14px 0 8px;letter-spacing:1px;">CONCLUÍDAS (${completed.length})</h3>
              <div class="bj-grid">
                ${completed.map(o => `
                  <div class="bj-card ok" style="opacity:0.78;">
                    <div class="bj-card-title"><span>✓ ${esc(o.title)}</span><span class="bj-badge green">${esc(o.id)}</span></div>
                    <div class="bj-card-meta">${esc(o.worldId)} · +${o.reward} CR pagos</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          `;
          bindClose(el);
          el.querySelectorAll('[data-acc]').forEach(btn => btn.addEventListener('click', () => {
            const id = btn.dataset.acc;
            if (!BJ.state.orders) BJ.state.orders = { active: null, done: [] };
            BJ.state.orders.active = id;
            BJ.emit('orderAccepted', { id });
            BJ.sfx('buy');
            BJ.save();
            BJ.toast(`Ordem ${id} aceita!`, 'ok');
            updateHud();
            draw();
          }));
        };
        draw();
      }
    });

    // 5. SHOP (Camelô de Adaptador)
    BJ.ui.register('shop', {
      render(el) {
        const buildDailyOffers = () => {
          const day = BJ.state.day || 1;
          const rand = BJ.rng(`shop-day-${day}`);
          const pool = SHOP_ROTATING.slice();
          // Embaralha deterministicamente conforme o dia
          for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [pool[i], pool[j]] = [pool[j], pool[i]];
          }
          const items = SHOP_ALWAYS.concat(pool.slice(0, 7));
          // Sempre garante adaptadores e benjamim a partir do dia 2 (ou 1o slot sempre útil)
          if (!items.includes('benjamim_t')) items.push('benjamim_t');
          if (!items.includes('adaptador_10_20')) items.push('adaptador_10_20');
          if (!items.includes('transformador')) items.push('transformador');
          if (!items.includes('dr')) items.push('dr');

          // 2 plugues aleatórios do dia
          const worlds = (DATA.worlds || []).slice(0, Math.min(24, 6 + day * 2));
          const plugOffers = [];
          for (let k = 0; k < 2; k++) {
            const w = worlds[Math.floor(rand() * worlds.length)] || DATA.worlds[0];
            const pins = rand() < 0.3 ? 2 : 3;
            const dist = rand() < 0.55 ? 'D1' : (rand() < 0.85 ? 'D2' : 'D3');
            const vList = DATA.variants || [];
            const variant = rand() < 0.45 && vList.length ? vList[Math.floor(rand() * vList.length)].id : null;
            const rarity = w.amp === 20 || dist === 'D3' ? 'raro' : 'comum';
            const price = Math.round((rarity === 'raro' ? 160 : 75) + (pins === 3 ? 25 : -15) + (variant ? 35 : 0));
            plugOffers.push({
              key: `dayplug_${day}_${k}`,
              price,
              plug: {
                worldId: w.id,
                seed: Math.floor(rand() * 1e8),
                pins, amp: w.amp, volt: w.volt, distance: dist, variant, rarity, burned: false
              }
            });
          }
          return { items, plugOffers };
        };

        const draw = () => {
          const { items, plugOffers } = buildDailyOffers();
          const day = BJ.state.day || 1;
          const invEntries = {};
          (BJ.state.inventory || []).forEach(s => { if (s) invEntries[s.id] = (invEntries[s.id] || 0) + (s.qty || 1); });
          Object.keys(BJ.state.stash || {}).forEach(k => { if (BJ.state.stash[k] > 0) invEntries[k] = (invEntries[k] || 0) + BJ.state.stash[k]; });
          const sellIds = Object.keys(invEntries).filter(k => DATA.itemById && DATA.itemById[k]);

          el.innerHTML = `
            ${panelHeader('CAMELÔ DE ADAPTADOR', `Estoque do Dia ${day} · Compra e venda de peças, fitas e plugues.`, `<span class="bj-badge" style="font-size:12px;padding:4px 8px;">⚡ ${BJ.state.credits || 0} CR</span>`)}
            <div class="bj-tabs">
              <button class="bj-tab ${activeShopTab === 'buy' ? 'active' : ''}" data-st="buy">Comprar</button>
              <button class="bj-tab ${activeShopTab === 'sell' ? 'active' : ''}" data-st="sell">Vender (${sellIds.length})</button>
            </div>
            ${activeShopTab === 'buy' ? `
              <div class="bj-grid">
                ${items.map(id => {
                  const it = DATA.itemById && DATA.itemById[id];
                  if (!it) return '';
                  const price = it.value || 40;
                  const can = (BJ.state.credits || 0) >= price;
                  return `
                    <div class="bj-card ${can ? '' : 'locked'}">
                      <div class="bj-shop-row">
                        <img class="bj-shop-icon" src="${BJ.icon(id)}" alt="">
                        <div style="flex:1;min-width:0;">
                          <div class="bj-card-title"><span>${esc(it.name)}</span></div>
                          <div class="bj-card-meta">Possui: ${itemCount(id)} · ${esc(it.category)}</div>
                        </div>
                      </div>
                      <div class="bj-card-desc">${esc(it.desc)}</div>
                      <button class="bj-btn green" data-buy="${esc(id)}" data-price="${price}" ${can ? '' : 'disabled'}>Comprar · ${price} CR</button>
                    </div>
                  `;
                }).join('')}
              </div>
              <h3 style="color:var(--bj-amber);font-size:12px;margin:14px 0 8px;letter-spacing:1px;">PLUGUES DO DIA (ESTQ. LIMITADO)</h3>
              <div class="bj-grid">
                ${plugOffers.map((po, idx) => {
                  const p = po.plug;
                  const ownedKey = `bought_${po.key}`;
                  const bought = !!(BJ.state.npc && BJ.state.npc[ownedKey]);
                  const v = variantInfo(p.variant);
                  const can = !bought && (BJ.state.credits || 0) >= po.price;
                  return `
                    <div class="bj-card ${bought ? 'ok' : (p.pins === 2 ? 'warn' : '')}">
                      <div class="bj-card-title"><span>🔌 ${esc(worldName(p.worldId))}</span><span class="bj-badge">${esc(p.worldId)}</span></div>
                      <div class="bj-card-meta">${p.pins} pinos · ${p.amp} A · ${p.volt} V · ${p.distance}${v ? ' · ' + esc(v.name) : ''}</div>
                      <button class="bj-btn green" data-buyp="${idx}" ${can ? '' : 'disabled'}>${bought ? 'Comprado' : `Comprar · ${po.price} CR`}</button>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `
              <div class="bj-grid">
                ${sellIds.map(id => {
                  const it = DATA.itemById[id];
                  const qty = invEntries[id];
                  const sellPrice = Math.max(5, Math.round((it.value || 20) * 0.6));
                  return `
                    <div class="bj-card">
                      <div class="bj-shop-row">
                        <img class="bj-shop-icon" src="${BJ.icon(id)}" alt="">
                        <div style="flex:1;">
                          <div class="bj-card-title"><span>${esc(it.name)}</span><span class="bj-badge">x${qty}</span></div>
                          <div class="bj-card-meta">Venda: ${sellPrice} CR cada</div>
                        </div>
                      </div>
                      <button class="bj-btn" data-sell="${esc(id)}" data-price="${sellPrice}">Vender 1 (+${sellPrice} CR)</button>
                    </div>
                  `;
                }).join('') || `<div class="bj-card-meta">Você não tem itens para vender no momento.</div>`}
              </div>
            `}
          `;
          bindClose(el);
          el.querySelectorAll('[data-st]').forEach(t => t.addEventListener('click', () => { activeShopTab = t.dataset.st; draw(); }));
          el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
            const id = b.dataset.buy;
            const price = parseInt(b.dataset.price, 10);
            if ((BJ.state.credits || 0) < price) { BJ.sfx('error'); return; }
            BJ.state.credits -= price;
            if (id === 'fita_vhs') {
              const locked = (DATA.tapes || []).filter(t => !(BJ.state.tapes || []).includes(t.id));
              if (locked.length) {
                if (!Array.isArray(BJ.state.tapes)) BJ.state.tapes = [];
                BJ.state.tapes.push(locked[0].id);
                BJ.toast(`Fita adquirida: ${locked[0].title}!`, 'ok');
              } else {
                giveItem('fita_vhs', 1);
                BJ.toast('Todas as fitas já desbloqueadas! Item adicionado.', 'info');
              }
            } else {
              giveItem(id, 1);
              BJ.toast(`Comprou ${DATA.itemById[id]?.name || id}!`, 'ok');
            }
            BJ.emit('creditsChanged');
            BJ.sfx('buy');
            BJ.save();
            updateHud();
            draw();
          }));
          el.querySelectorAll('[data-buyp]').forEach(b => b.addEventListener('click', () => {
            const po = plugOffers[parseInt(b.dataset.buyp, 10)];
            if (!po || (BJ.state.credits || 0) < po.price) { BJ.sfx('error'); return; }
            BJ.state.credits -= po.price;
            const uid = BJ.uid('plug');
            BJ.state.plugs[uid] = Object.assign({ uid }, po.plug);
            if (!BJ.state.npc) BJ.state.npc = {};
            BJ.state.npc[`bought_${po.key}`] = true;
            BJ.emit('creditsChanged');
            BJ.sfx('buy');
            BJ.save();
            BJ.toast(`Plugue de ${worldName(po.plug.worldId)} adicionado à sua coleção!`, 'ok');
            updateHud();
            draw();
          }));
          el.querySelectorAll('[data-sell]').forEach(b => b.addEventListener('click', () => {
            const id = b.dataset.sell;
            const price = parseInt(b.dataset.price, 10);
            if (!takeItem(id, 1)) { BJ.sfx('error'); return; }
            BJ.state.credits = (BJ.state.credits || 0) + price;
            BJ.emit('creditsChanged');
            BJ.sfx('buy');
            BJ.save();
            BJ.toast(`Vendeu 1x ${DATA.itemById[id]?.name || id} (+${price} CR).`, 'ok');
            updateHud();
            draw();
          }));
        };
        draw();
      }
    });

    // 6. UPGRADES (Bancada de upgrades)
    BJ.ui.register('upgrades', {
      render(el) {
        const draw = () => {
          const ups = DATA.upgrades || [];
          const owned = BJ.state.upgrades || {};
          el.innerHTML = `
            ${panelHeader('BANCADA DE UPGRADES', 'Melhorias da Régua e do equipamento — nunca aumenta a Tomada-Mãe.', `<span class="bj-badge" style="font-size:12px;padding:4px 8px;">⚡ ${BJ.state.credits || 0} CR</span>`)}
            <div class="bj-grid">
              ${ups.map(u => {
                const isDone = !!owned[u.id];
                const reqs = Object.entries(u.items || {});
                const hasReqs = reqs.every(([iid, q]) => hasItem(iid, q));
                const hasCreds = (BJ.state.credits || 0) >= u.cost;
                const can = !isDone && hasReqs && hasCreds;
                const reqHtml = reqs.map(([iid, q]) => {
                  const have = itemCount(iid);
                  const nm = (DATA.itemById && DATA.itemById[iid]?.name) || iid;
                  return `<span class="bj-badge ${have >= q ? 'green' : 'red'}">${esc(nm)}: ${have}/${q}</span>`;
                }).join(' ');
                return `
                  <div class="bj-card ${isDone ? 'ok' : (can ? 'warn' : '')}">
                    <div class="bj-card-title">
                      <span>${isDone ? '✓ ' : ''}${esc(u.name)}</span>
                      <span class="bj-badge ${hasCreds || isDone ? '' : 'red'}">${u.cost} CR</span>
                    </div>
                    <div class="bj-card-desc">${esc(u.desc)}</div>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;">${reqHtml}</div>
                    <button class="bj-btn green" data-upg="${esc(u.id)}" ${can ? '' : 'disabled'}>${isDone ? 'INSTALADO' : 'COMPRAR'}</button>
                  </div>
                `;
              }).join('')}
            </div>
          `;
          bindClose(el);
          el.querySelectorAll('[data-upg]').forEach(btn => btn.addEventListener('click', () => {
            const u = (DATA.upgrades || []).find(x => x.id === btn.dataset.upg);
            if (!u || BJ.state.upgrades[u.id]) return;
            if ((BJ.state.credits || 0) < u.cost) { BJ.sfx('error'); return; }
            const reqs = Object.entries(u.items || {});
            if (!reqs.every(([iid, q]) => hasItem(iid, q))) { BJ.sfx('error'); return; }
            BJ.state.credits -= u.cost;
            reqs.forEach(([iid, q]) => takeItem(iid, q));
            BJ.state.upgrades[u.id] = true;

            // Efeitos imediatos garantidos na UI/estado
            if (u.id === 'mochila' && (BJ.state.invSize || 6) < 8) {
              BJ.state.invSize = 8;
              while (BJ.state.inventory.length < 8) BJ.state.inventory.push(null);
              BJ.emit('inventoryChanged');
            }
            if (u.id === 'tomada20A' && BJ.state.sockets && BJ.state.sockets[4]) {
              BJ.state.sockets[4].amp = 20;
            }
            BJ.emit('upgradeBought', { id: u.id });
            BJ.emit('creditsChanged');
            BJ.sfx('buy');
            BJ.save();
            BJ.toast(`Upgrade "${u.name}" instalado!`, 'ok');
            updateHud();
            draw();
          }));
        };
        draw();
      }
    });

    // 7. VHS (TV de tubo: fitas + bilhetes)
    const renderVhs = (el, data) => {
      if (data && data.tab) activeVhsTab = data.tab;
      if (data && data.id) activeVhsId = data.id;

      const stopTyping = () => {
        if (typewriterTimer) { clearInterval(typewriterTimer); typewriterTimer = null; }
      };

      const draw = () => {
        stopTyping();
        const tapes = DATA.tapes || [];
        const notes = DATA.notes || [];
        const unlockedTapes = BJ.state.tapes || [];
        const unlockedNotes = BJ.state.notes || [];

        if (activeVhsTab === 'tapes') {
          const sel = tapes.find(t => t.id === activeVhsId && unlockedTapes.includes(t.id))
            || tapes.find(t => unlockedTapes.includes(t.id)) || null;
          if (sel) activeVhsId = sel.id;

          el.innerHTML = `
            ${panelHeader('TV DE TUBO — ARQUIVO VHS', `Fitas: ${unlockedTapes.length}/${tapes.length} · Bilhetes: ${unlockedNotes.length}/${notes.length}`)}
            <div class="bj-tabs">
              <button class="bj-tab active" data-vt="tapes">📼 Fitas VHS (${unlockedTapes.length})</button>
              <button class="bj-tab" data-vt="notes">📝 Bilhetes (${unlockedNotes.length})</button>
            </div>
            <div class="bj-tv-layout">
              <div class="bj-tv-list">
                ${tapes.map(t => {
                  const ok = unlockedTapes.includes(t.id);
                  return `<button class="bj-tv-item ${sel && sel.id === t.id ? 'active' : ''} ${ok ? '' : 'locked'}" ${ok ? `data-tid="${esc(t.id)}"` : 'disabled'}>${ok ? '▶ ' + esc(t.title) : '■ [FITA BLOQUEADA]'}</button>`;
                }).join('')}
              </div>
              <div class="bj-tv-screen">
                <div style="font-size:10px;color:#58ff9a;opacity:0.7;margin-bottom:8px;letter-spacing:2px;">${sel ? `PLAY ► ${esc(sel.id)} · SP 1994` : 'NO SIGNAL'}</div>
                <div class="bj-tv-text" id="bj-tv-out">${sel ? '' : 'Nenhuma fita VHS inserida.\nEncontre fitas nos mundos ou compre com o Camelô.'}</div>
              </div>
            </div>
          `;
          if (sel) {
            BJ.sfx('tape');
            const out = el.querySelector('#bj-tv-out');
            const full = `${sel.title}\n\n"${sel.text}"`;
            let i = 0;
            const step = BJ.state.settings.comfort ? full.length : 1;
            if (step >= full.length) {
              out.textContent = full;
            } else {
              typewriterTimer = setInterval(() => {
                i += 2;
                out.textContent = full.slice(0, i);
                if (i >= full.length) stopTyping();
              }, 26);
            }
          }
        } else {
          el.innerHTML = `
            ${panelHeader('BILHETES ENCONTRADOS', `Notas: ${unlockedNotes.length}/${notes.length}`)}
            <div class="bj-tabs">
              <button class="bj-tab" data-vt="tapes">📼 Fitas VHS (${unlockedTapes.length})</button>
              <button class="bj-tab active" data-vt="notes">📝 Bilhetes (${unlockedNotes.length})</button>
            </div>
            <div class="bj-grid">
              ${notes.map(n => {
                const ok = unlockedNotes.includes(n.id);
                if (!ok) {
                  return `<div class="bj-card locked"><div class="bj-card-title"><span>${esc(n.id)}</span></div><div class="bj-card-meta">Bilhete ainda não encontrado.</div></div>`;
                }
                return `
                  <div class="bj-note-card">
                    <h4>${esc(n.id)} — ${esc(n.title)}</h4>
                    <p>${esc(n.text)}</p>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }
        bindClose(el);
        el.querySelectorAll('[data-vt]').forEach(t => t.addEventListener('click', () => { activeVhsTab = t.dataset.vt; draw(); }));
        el.querySelectorAll('[data-tid]').forEach(t => t.addEventListener('click', () => { activeVhsId = t.dataset.tid; draw(); }));
      };
      draw();
    };

    BJ.ui.register('vhs', {
      render: renderVhs,
      onClose() { if (typewriterTimer) { clearInterval(typewriterTimer); typewriterTimer = null; } }
    });

    // 8. NOTES (atalho direto para aba de bilhetes)
    BJ.ui.register('notes', {
      render(el, data) {
        renderVhs(el, Object.assign({}, data, { tab: 'notes' }));
      },
      onClose() { if (typewriterTimer) { clearInterval(typewriterTimer); typewriterTimer = null; } }
    });

    // 9. SOCKET (Gerenciador de tomada idx)
    BJ.ui.register('socket', {
      render(el, data) {
        const idx = (data && typeof data.idx === 'number') ? data.idx : 0;
        const draw = () => {
          const sock = (BJ.state.sockets && BJ.state.sockets[idx]) || { amp: 10, plugs: [], burned: false };
          const allPlugs = Object.values(BJ.state.plugs || {});
          const pluggedHere = (sock.plugs || []).map(uid => BJ.state.plugs[uid]).filter(Boolean);

          el.innerHTML = `
            ${panelHeader(`TOMADA #${idx + 1}`, `${sock.amp} A${idx === 5 ? ' · Aceita Benjamim em T (2 plugues)' : ''} · ${sock.burned ? 'QUEIMADA' : 'Operacional'} · Rede: ${Math.round(BJ.state.watts || 0)}/${BJ.state.maxWatts || 1270} W`)}
            ${pluggedHere.length ? `
              <div class="bj-card ok" style="margin-bottom:12px;">
                <div class="bj-card-title"><span>PLUGADO NESTA TOMADA (${pluggedHere.length})</span></div>
                ${pluggedHere.map(p => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding-top:4px;border-top:1px dashed rgba(88,255,154,0.25);">
                    <span style="font-size:11px;"><strong>${esc(worldName(p.worldId))}</strong> (${esc(p.worldId)}) · ${p.pins}P · ${p.amp}A · ${p.volt}V · ${p.distance}</span>
                    <div style="display:flex;gap:6px;">
                      <button class="bj-btn green" data-enter="${esc(p.uid)}">ENTRAR</button>
                      <button class="bj-btn danger" data-unplug="${esc(p.uid)}">DESPLUGAR</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : ''}

            <h3 style="color:var(--bj-amber);font-size:12px;margin:8px 0;letter-spacing:1px;">SEUS PLUGUES (${allPlugs.length})</h3>
            <div class="bj-grid">
              ${allPlugs.map(p => {
                const v = variantInfo(p.variant);
                const where = findPlugSocket(p.uid);
                const here = where === idx;
                const check = checkCanPlug(p.uid, idx);
                const watts = estimatePlugWatts(p);
                const cardCls = here ? 'ok' : (p.burned || !check.ok ? 'bad' : (check.warning ? 'warn' : ''));
                return `
                  <div class="bj-card ${cardCls}">
                    <div class="bj-card-title">
                      <span>${esc(worldName(p.worldId))}</span>
                      <span class="bj-badge">${esc(p.worldId)}</span>
                    </div>
                    <div class="bj-card-meta">
                      ${p.pins === 3 ? '<span style="color:var(--bj-green);">3 pinos ✓</span>' : '<span style="color:var(--bj-red);">2 pinos ⚠</span>'}
                      · ${p.amp} A · ${p.volt} V · ${p.distance} · ~${watts} W
                    </div>
                    <div class="bj-card-meta">Variante: ${v ? esc(v.name) : 'Base'}${p.rarity ? ` · ${esc(p.rarity)}` : ''}</div>
                    <div class="bj-card-desc" style="font-size:10px;color:${here ? 'var(--bj-green)' : (check.ok ? (check.warning ? 'var(--bj-amber)' : 'var(--bj-green)') : 'var(--bj-red)')};">
                      ${here ? 'Plugado nesta tomada.' : (where >= 0 ? `Plugado na tomada #${where + 1}.` : esc(check.reason || (check.ok ? 'Compatível.' : 'Incompatível.')))}
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      ${here ? `
                        <button class="bj-btn green" data-enter="${esc(p.uid)}">ENTRAR</button>
                        <button class="bj-btn danger" data-unplug="${esc(p.uid)}">DESPLUGAR</button>
                      ` : (where >= 0 ? `
                        <button class="bj-btn danger" data-unplug-other="${esc(p.uid)}" data-other-idx="${where}">DESPLUGAR #${where + 1}</button>
                      ` : `
                        <button class="bj-btn" data-plug="${esc(p.uid)}" ${check.ok ? '' : 'disabled'}>PLUGAR</button>
                      `)}
                    </div>
                  </div>
                `;
              }).join('') || `<div class="bj-card-meta">Você não possui plugues ainda.</div>`}
            </div>
          `;
          bindClose(el);

          el.querySelectorAll('[data-plug]').forEach(b => b.addEventListener('click', () => {
            const uid = b.dataset.plug;
            let ok = false;
            try {
              if (BJ.energy && typeof BJ.energy.plug === 'function') {
                const r = BJ.energy.plug(uid, idx);
                if (r !== undefined) ok = !!r;
                else {
                  sock.plugs.push(uid);
                  BJ.state.watts = (BJ.state.watts || 0) + estimatePlugWatts(BJ.state.plugs[uid]);
                  BJ.emit('wattsChanged');
                  ok = true;
                }
              }
            } catch (err) { console.error('[BJ.ui] plug error:', err); }
            if (ok) {
              BJ.sfx('plug');
              BJ.toast('Plugue conectado!', 'ok');
              BJ.save();
            } else {
              BJ.sfx('error');
              BJ.toast('Não foi possível plugar.', 'warn');
            }
            updateHud();
            draw();
          }));

          const doUnplug = (uid, sIdx) => {
            try {
              if (BJ.energy && typeof BJ.energy.unplug === 'function') {
                const r = BJ.energy.unplug(sIdx, uid);
                if (r === undefined) {
                  const s = BJ.state.sockets[sIdx];
                  if (s) s.plugs = (s.plugs || []).filter(x => x !== uid);
                  BJ.state.watts = Math.max(0, (BJ.state.watts || 0) - estimatePlugWatts(BJ.state.plugs[uid]));
                  BJ.emit('wattsChanged');
                }
              }
            } catch (err) { console.error('[BJ.ui] unplug error:', err); }
            BJ.sfx('unplug');
            BJ.save();
            updateHud();
            draw();
          };

          el.querySelectorAll('[data-unplug]').forEach(b => b.addEventListener('click', () => doUnplug(b.dataset.unplug, idx)));
          el.querySelectorAll('[data-unplug-other]').forEach(b => b.addEventListener('click', () => doUnplug(b.dataset.unplugOther, parseInt(b.dataset.otherIdx, 10))));
          el.querySelectorAll('[data-enter]').forEach(b => b.addEventListener('click', () => {
            const uid = b.dataset.enter;
            BJ.ui.close();
            if (BJ.worlds && typeof BJ.worlds.enter === 'function') {
              BJ.worlds.enter(uid, idx);
            }
          }));
        };
        draw();
      }
    });

    // 10. DIALOG (Caixa de diálogo com NPC)
    BJ.ui.register('dialog', {
      render(el, data) {
        const name = (data && data.npcName) || 'Desconhecido';
        const text = (data && data.text) || '';
        const options = (data && Array.isArray(data.options) && data.options.length)
          ? data.options
          : [{ label: 'Fechar', close: true }];
        const prof = NPC_PROFILES[name] || { emoji: '💬', role: 'Morador da Régua', slug: null };
        const imgUrl = prof.slug ? assetImageUrl(prof.slug) : null;

        el.innerHTML = `
          ${panelHeader(name, prof.role)}
          <div class="bj-dialog-box">
            <div class="bj-dialog-portrait">
              ${imgUrl ? `<img src="${imgUrl}" alt="${esc(name)}" onerror="this.replaceWith(document.createTextNode('${prof.emoji}'))">` : prof.emoji}
            </div>
            <div>
              <div class="bj-dialog-text">${esc(text).replace(/\n/g, '<br>')}</div>
              <div class="bj-dialog-choices">
                ${options.map((opt, i) => `<button class="bj-btn ${opt.tone === 'green' ? 'green' : (opt.tone === 'danger' ? 'danger' : '')}" data-dopt="${i}">${esc(opt.label)}</button>`).join('')}
              </div>
            </div>
          </div>
        `;
        bindClose(el);
        el.querySelectorAll('[data-dopt]').forEach(btn => btn.addEventListener('click', () => {
          const opt = options[parseInt(btn.dataset.dopt, 10)];
          const shouldClose = opt && opt.close !== false;
          if (shouldClose) BJ.ui.close();
          if (opt && typeof opt.onClick === 'function') opt.onClick();
        }));
      }
    });

    // 11. CREDITS & LICENSES
    BJ.ui.register('credits', {
      render(el) {
        el.innerHTML = `
          ${panelHeader('CRÉDITOS & LICENÇAS', 'BENJAMIM — Extensão Multiuniversal')}
          <div class="bj-credits-sec">
            <h3>Sobre o jogo</h3>
            <p><strong>BENJAMIM</strong> é um jogo de exploração e terror liminar ambientado dentro de uma extensão de tomada brasileira (127 V / 220 V, máx. 1.270 W). Construído com Three.js e estética CRT/VHS.</p>
          </div>
          <div class="bj-credits-sec">
            <h3>Fundação SCP — CC BY-SA 3.0</h3>
            <p>Conteúdos eventualmente adaptados do universo SCP seguem a licença <strong>Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0)</strong>. Guia oficial: <a href="https://scp-wiki.wikidot.com/licensing-guide" target="_blank" rel="noopener">scp-wiki.wikidot.com/licensing-guide</a>.</p>
            <p style="color:var(--bj-amber);margin-top:4px;"><strong>Nota sobre SCP-173:</strong> A imagem antiga da SCP-173 (a escultura <em>Untitled 2004</em>, de Izumi Kato) <strong>não é usada</strong> neste projeto e está fora da licença CC BY-SA 3.0.</p>
          </div>
          <div class="bj-credits-sec">
            <h3>Wiki Backrooms — CC BY-SA 3.0</h3>
            <p>Conceitos comunitários das Backrooms são licenciados sob <strong>CC BY-SA 3.0</strong>, com licenças próprias para imagens. Guia oficial: <a href="https://backrooms-wiki.wikidot.com/licensing-guide" target="_blank" rel="noopener">backrooms-wiki.wikidot.com/licensing-guide</a>.</p>
          </div>
          <div class="bj-credits-sec" style="border-bottom:none;">
            <h3>Aviso sobre A24 e Kane Pixels</h3>
            <p>As imagens, filmagens, nomes e personagens criados pela <strong>A24</strong> e por <strong>Kane Pixels (Kane Parsons)</strong> pertencem aos seus respectivos autores e detentores de direitos. Este projeto utiliza identidade visual e entidades próprias baseadas na cultura elétrica brasileira.</p>
          </div>
        `;
        bindClose(el);
      }
    });

    // 12. CONFIRM
    BJ.ui.register('confirm', {
      render(el, data) {
        const title = (data && data.title) || 'CONFIRMAR';
        const text = (data && data.text) || 'Deseja continuar?';
        const confirmLabel = (data && data.confirmLabel) || 'Confirmar';
        const cancelLabel = (data && data.cancelLabel) || 'Cancelar';
        const isDanger = !!(data && data.danger);

        el.innerHTML = `
          ${panelHeader(title, '')}
          <p style="font-size:13px;line-height:1.6;margin:8px 0 18px;white-space:pre-line;">${esc(text)}</p>
          <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;">
            <button class="bj-btn" id="bj-cf-cancel">${esc(cancelLabel)}</button>
            <button class="bj-btn ${isDanger ? 'danger' : 'green'}" id="bj-cf-ok">${esc(confirmLabel)}</button>
          </div>
        `;
        bindClose(el);
        el.querySelector('#bj-cf-cancel').addEventListener('click', () => {
          BJ.ui.close();
          if (data && typeof data.onCancel === 'function') data.onCancel();
        });
        el.querySelector('#bj-cf-ok').addEventListener('click', () => {
          BJ.ui.close();
          if (data && typeof data.onConfirm === 'function') data.onConfirm();
        });
      }
    });

    // 13. ENDING (Final ao completar M24 Quadro de Força)
    BJ.ui.register('ending', {
      render(el) {
        const stats = BJ.state.stats || {};
        const catCount = Object.values(BJ.state.catalog || {}).filter(c => c && c.photos > 0).length;
        const worldsDone = Object.keys(BJ.state.worldsCompleted || {}).length;
        const totalWorlds = (DATA.worlds || []).length || 24;
        const flag = FLAG_META[BJ.state.flag] || FLAG_META.verde;

        el.innerHTML = `
          <div style="text-align:center;padding:8px 4px;">
            <div style="font-size:11px;letter-spacing:4px;color:var(--bj-green);margin-bottom:6px;">SISTEMA ESTABILIZADO</div>
            <h1 class="bj-logo" style="font-size:clamp(28px,6vw,52px);margin-bottom:6px;">QUADRO REARMADO</h1>
            <p style="color:#b7ad88;font-size:12px;max-width:560px;margin:8px auto 14px;line-height:1.55;">
              Você completou o Quadro de Força (M24) e descobriu o que mantinha a extensão viva atrás da parede. A luz parou de piscar — por enquanto.
            </p>
            <div class="bj-stat-grid">
              <div class="bj-stat"><strong>${formatTime(stats.playTime || 0)}</strong><span>Tempo</span></div>
              <div class="bj-stat"><strong>${catCount}/20</strong><span>Fotos no catálogo</span></div>
              <div class="bj-stat"><strong>${stats.deaths || 0}</strong><span>Mortes</span></div>
              <div class="bj-stat"><strong>${worldsDone}/${totalWorlds}</strong><span>Mundos</span></div>
              <div class="bj-stat"><strong>${BJ.state.credits || 0}</strong><span>Créditos</span></div>
              <div class="bj-stat"><strong style="color:${flag.color};font-size:14px;">${esc((BJ.state.flag || 'verde').toUpperCase())}</strong><span>Bandeira · Dia ${BJ.state.day || 1}</span></div>
            </div>
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;margin-top:16px;">
              <button class="bj-btn green" id="bj-end-keep">Continuar explorando</button>
              <button class="bj-btn" id="bj-end-new">Novo Jogo</button>
            </div>
          </div>
        `;
        el.querySelector('#bj-end-keep').addEventListener('click', () => {
          BJ.ui.close();
          if (BJ.worlds && typeof BJ.worlds.goRegua === 'function') BJ.worlds.goRegua();
        });
        el.querySelector('#bj-end-new').addEventListener('click', () => {
          BJ.ui.close();
          BJ.newGame();
          if (!hasItem('lanterna', 1)) giveItem('lanterna', 1);
          BJ.save();
          if (BJ.worlds && typeof BJ.worlds.goRegua === 'function') BJ.worlds.goRegua();
        });
      }
    });
  }

  // ── Exposição da API BJ.ui ──
  Object.assign(BJ.ui, {
    dialog,
    showLoading,
    hideLoading,
    updateHud
  });

  // ── Registro do módulo ──
  BJ.module('ui', {
    init() {
      injectStyles();
      ensureHudDOM();
      ensureLoadingDOM();
      setupMobileBar();
      registerPanels();
      setupMainMenu();
      setupPauseMenu();
      applySettings();
      syncBodyClasses();
      updateHud();

      const refreshEvents = [
        'boot', 'newgame', 'loaded', 'enterRegua', 'enterWorld', 'leaveWorld',
        'inventoryChanged', 'wattsChanged', 'heatChanged', 'breakerTrip', 'breakerReset',
        'orderAccepted', 'orderCompleted', 'objectiveProgress', 'upgradeBought',
        'creditsChanged', 'photo', 'catalogUnlocked'
      ];
      refreshEvents.forEach(ev => BJ.on(ev, () => {
        syncBodyClasses();
        updateHud();
      }));

      // Atualização leve contínua para bússola e timer de escape
      BJ.onUpdate((dt) => {
        if (!BJ.state.started || BJ.state.mode === 'menu') return;
        hudTimer += dt;
        if (hudTimer >= 0.2) {
          hudTimer = 0;
          updateHud();
        }
      });
    }
  });
})();
