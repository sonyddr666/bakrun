/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Núcleo do Jogo (js/bj-core.js)
   Registra módulos, eventos, estado, save, RNG, utilitários,
   assets, cena/colisores, interação, painéis modais e loop.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const SAVE_KEY = 'benjamim_save_v1';
  const DATA = window.BJ_DATA || {};

  // ── Módulos e Eventos ──
  const modules = [];
  const listeners = {};
  const updaters = [];
  const failedUpdaters = new Set();

  function on(ev, fn) {
    if (!listeners[ev]) listeners[ev] = [];
    listeners[ev].push(fn);
  }
  function off(ev, fn) {
    if (!listeners[ev]) return;
    listeners[ev] = listeners[ev].filter(f => f !== fn);
  }
  function emit(ev, payload) {
    const list = listeners[ev];
    if (!list) return;
    for (let i = 0; i < list.length; i++) {
      try { list[i](payload); } catch (err) { console.error(`[BJ] event ${ev} error:`, err); }
    }
  }

  function stubNs(name) {
    return new Proxy({}, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop === 'string' && prop !== 'then' && prop !== 'toJSON') {
          return function () { console.warn(`[BJ] stub ${name}.${prop}() called before module loaded`); };
        }
        return undefined;
      }
    });
  }

  // ── Estado padrão ──
  function makeInitialState() {
    const d = new Date();
    const dayHash = hash(`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-1`);
    const flags = ['verde', 'amarela', 'vermelha'];
    const flag = flags[dayHash % 3];
    const startPlugUid = 'plug_start_m01';
    return {
      started: false,
      mode: 'menu', // 'menu' | 'regua' | 'world'
      day: 1,
      flag,
      credits: 120,
      inventory: [null, null, null, null, null, null],
      invSize: 6,
      stash: { cafe: 1, fita_isolante: 1 },
      selectedSlot: 0,
      sockets: [
        { amp: 10, plugs: [], burned: false },
        { amp: 10, plugs: [], burned: false },
        { amp: 10, plugs: [], burned: false },
        { amp: 20, plugs: [], burned: false },
        { amp: 10, plugs: [], burned: false },
        { amp: 10, plugs: [], burned: false }
      ],
      plugs: {
        [startPlugUid]: {
          uid: startPlugUid,
          worldId: 'M01',
          seed: 10101,
          pins: 3,
          amp: 10,
          volt: 127,
          distance: 'D1',
          variant: null,
          rarity: 'comum',
          burned: false
        }
      },
      currentWorld: null,
      watts: 0,
      maxWatts: 1270,
      heat: 0,
      breakerTripped: false,
      catalog: {},
      tapes: [],
      notes: ['N01'],
      upgrades: {},
      orders: { active: null, done: [] },
      worldsCompleted: {},
      stats: { deaths: 0, photos: 0, itemsFound: 0, playTime: 0 },
      settings: { comfort: false, flicker: true, sensitivity: 1, volume: 0.8, fov: 75, vhs: 0.15 },
      npc: {},
      tutorial: {}
    };
  }

  // ── Utilitários ──
  function hash(str) {
    let h = 2166136261 >>> 0;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function rng(seed) {
    let a = (typeof seed === 'string' ? hash(seed) : (seed >>> 0)) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function withSeededRandom(seed, fn) {
    const oldRand = Math.random;
    Math.random = rng(seed);
    try {
      return fn();
    } finally {
      Math.random = oldRand;
    }
  }

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let _uidSeq = 1;
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${(_uidSeq++).toString(36)}_${Math.floor(Math.random() * 1296).toString(36)}`;
  }

  // ── DOM base do Core ──
  let toastsEl, promptEl, modalBackdropEl, modalContentEl, deathEl, fpsEl;
  function ensureCoreDOM() {
    if (!document.getElementById('bj-toasts')) {
      toastsEl = document.createElement('div');
      toastsEl.id = 'bj-toasts';
      document.body.appendChild(toastsEl);
    } else toastsEl = document.getElementById('bj-toasts');

    if (!document.getElementById('bj-prompt')) {
      promptEl = document.createElement('div');
      promptEl.id = 'bj-prompt';
      document.body.appendChild(promptEl);
    } else promptEl = document.getElementById('bj-prompt');

    if (!document.getElementById('bj-modal-backdrop')) {
      modalBackdropEl = document.createElement('div');
      modalBackdropEl.id = 'bj-modal-backdrop';
      modalContentEl = document.createElement('div');
      modalContentEl.className = 'bj-panel';
      modalContentEl.id = 'bj-modal-content';
      modalBackdropEl.appendChild(modalContentEl);
      modalBackdropEl.addEventListener('click', (e) => {
        if (e.target === modalBackdropEl) BJ.ui.close();
      });
      document.body.appendChild(modalBackdropEl);
    } else {
      modalBackdropEl = document.getElementById('bj-modal-backdrop');
      modalContentEl = document.getElementById('bj-modal-content');
    }

    if (!document.getElementById('bj-death')) {
      deathEl = document.createElement('div');
      deathEl.id = 'bj-death';
      deathEl.innerHTML = '<h1>SINAL PERDIDO</h1><p id="bj-death-reason">A extensão foi desligada.</p><p id="bj-death-loss" style="font-size:11px;color:#d68a5c;"></p><button class="bj-btn" id="bj-death-btn">VOLTAR PARA A RÉGUA</button>';
      document.body.appendChild(deathEl);
      deathEl.querySelector('#bj-death-btn').addEventListener('click', () => {
        deathEl.classList.remove('open');
        if (typeof deathActive !== 'undefined') deathActive = false;
        if (BJ.worlds && typeof BJ.worlds.goRegua === 'function') BJ.worlds.goRegua();
        setTimeout(() => {
          try { if (typeof isMobile !== 'undefined' && !isMobile && typeof controls !== 'undefined' && controls) controls.lock(); } catch (_) { }
        }, 60);
      });
    } else deathEl = document.getElementById('bj-death');

    if (!document.getElementById('bj-fps')) {
      fpsEl = document.createElement('div');
      fpsEl.id = 'bj-fps';
      document.body.appendChild(fpsEl);
    } else fpsEl = document.getElementById('bj-fps');

    if (new URLSearchParams(location.search).get('debug') === '1') {
      fpsEl.style.display = 'block';
    }
  }

  function toast(text, tone = 'info', ms = 3200) {
    if (!toastsEl) ensureCoreDOM();
    const el = document.createElement('div');
    el.className = `bj-toast ${tone}`;
    el.textContent = text;
    toastsEl.appendChild(el);
    while (toastsEl.children.length > 5) toastsEl.removeChild(toastsEl.firstChild);
    setTimeout(() => { el.remove(); }, ms);
  }

  // ── Áudio WebAudio sintetizado ──
  function sfx(name) {
    try {
      if (typeof audioCtx === 'undefined' || !audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => { });
      const vol = clamp((BJ.state && BJ.state.settings ? BJ.state.settings.volume : 0.8), 0, 1);
      if (vol <= 0.001) return;
      const dest = (typeof masterGainNode !== 'undefined' && masterGainNode) ? masterGainNode : audioCtx.destination;
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.connect(g).connect(dest);

      switch (name) {
        case 'click':
          osc.type = 'square'; osc.frequency.setValueAtTime(760, t); osc.frequency.exponentialRampToValueAtTime(220, t + 0.045);
          g.gain.setValueAtTime(0.06 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
          osc.start(t); osc.stop(t + 0.055); break;
        case 'pickup':
          osc.type = 'triangle'; osc.frequency.setValueAtTime(420, t); osc.frequency.exponentialRampToValueAtTime(840, t + 0.12);
          g.gain.setValueAtTime(0.09 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
          osc.start(t); osc.stop(t + 0.16); break;
        case 'error':
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, t); osc.frequency.setValueAtTime(120, t + 0.09);
          g.gain.setValueAtTime(0.08 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
          osc.start(t); osc.stop(t + 0.2); break;
        case 'plug':
          osc.type = 'square'; osc.frequency.setValueAtTime(190, t); osc.frequency.exponentialRampToValueAtTime(65, t + 0.12);
          g.gain.setValueAtTime(0.14 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
          osc.start(t); osc.stop(t + 0.15); break;
        case 'unplug':
          osc.type = 'triangle'; osc.frequency.setValueAtTime(280, t); osc.frequency.exponentialRampToValueAtTime(110, t + 0.1);
          g.gain.setValueAtTime(0.09 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
          osc.start(t); osc.stop(t + 0.12); break;
        case 'zap':
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(1200, t); osc.frequency.exponentialRampToValueAtTime(80, t + 0.22);
          g.gain.setValueAtTime(0.12 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
          osc.start(t); osc.stop(t + 0.25); break;
        case 'breaker':
          osc.type = 'square'; osc.frequency.setValueAtTime(110, t); osc.frequency.exponentialRampToValueAtTime(36, t + 0.28);
          g.gain.setValueAtTime(0.2 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
          osc.start(t); osc.stop(t + 0.32); break;
        case 'buy':
          osc.type = 'sine'; osc.frequency.setValueAtTime(660, t); osc.frequency.setValueAtTime(990, t + 0.08);
          g.gain.setValueAtTime(0.08 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
          osc.start(t); osc.stop(t + 0.23); break;
        case 'photo':
          osc.type = 'triangle'; osc.frequency.setValueAtTime(1600, t); osc.frequency.exponentialRampToValueAtTime(300, t + 0.09);
          g.gain.setValueAtTime(0.11 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
          osc.start(t); osc.stop(t + 0.11); break;
        case 'door':
          osc.type = 'triangle'; osc.frequency.setValueAtTime(95, t); osc.frequency.linearRampToValueAtTime(140, t + 0.24);
          g.gain.setValueAtTime(0.08 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
          osc.start(t); osc.stop(t + 0.28); break;
        case 'hurt':
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(140, t); osc.frequency.exponentialRampToValueAtTime(48, t + 0.25);
          g.gain.setValueAtTime(0.15 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
          osc.start(t); osc.stop(t + 0.28); break;
        case 'coffee':
          osc.type = 'sine'; osc.frequency.setValueAtTime(340, t); osc.frequency.exponentialRampToValueAtTime(520, t + 0.16);
          g.gain.setValueAtTime(0.07 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
          osc.start(t); osc.stop(t + 0.21); break;
        case 'tape':
          osc.type = 'square'; osc.frequency.setValueAtTime(180, t); osc.frequency.setValueAtTime(210, t + 0.05);
          g.gain.setValueAtTime(0.05 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
          osc.start(t); osc.stop(t + 0.13); break;
        case 'alarm':
          osc.type = 'square'; osc.frequency.setValueAtTime(440, t); osc.frequency.setValueAtTime(660, t + 0.15);
          g.gain.setValueAtTime(0.08 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
          osc.start(t); osc.stop(t + 0.36); break;
        case 'page':
          osc.type = 'triangle'; osc.frequency.setValueAtTime(900, t); osc.frequency.exponentialRampToValueAtTime(400, t + 0.06);
          g.gain.setValueAtTime(0.05 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
          osc.start(t); osc.stop(t + 0.08); break;
        default:
          osc.type = 'sine'; osc.frequency.setValueAtTime(60, t);
          g.gain.setValueAtTime(0.04 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
          osc.start(t); osc.stop(t + 0.26); break;
      }
    } catch (_) { }
  }

  // ── Assets & Texturas ──
  const texCache = {};
  const texLoader = (typeof THREE !== 'undefined') ? new THREE.TextureLoader() : null;
  const FALLBACK_COLORS = {
    wallpaper_yellow: ['#c8b756', '#a89639'],
    carpet: ['#6b612c', '#534b20'],
    carpet_wet: ['#3b3818', '#22200d'],
    ceiling_tile: ['#d4cfb6', '#b5b198'],
    light_panel: ['#f5f7e8', '#d5e0cb'],
    ivory_plastic: ['#dfd6b8', '#c6ba96'],
    melted_plastic: ['#5c3d22', '#26170c'],
    pcb: ['#0e4722', '#c8a138'],
    brass: ['#b8923a', '#7c5d20'],
    porcelain: ['#7a5234', '#4d311c'],
    cable_rubber: ['#242424', '#141414'],
    copper_braid: ['#b36b3c', '#733e1c'],
    concrete: ['#6d706e', '#4c4f4d'],
    pool_tile: ['#d4ebf5', '#7cb8d6'],
    granilite: ['#9c948e', '#6f6660'],
    steel_door: ['#6b7175', '#42474a'],
    wood_door: ['#5c3a21', '#382010'],
    parking_floor: ['#3a3c3b', '#c4a82b'],
    cork_board: ['#9e7648', '#785630'],
    cable_web: ['#1f1f1f', '#882222'],
    decals: ['#2b2016', '#100c08'],
    tv_static: ['#888888', '#303030']
  };

  function makeFallbackTex(key, rx = 1, ry = 1) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const [a, b] = FALLBACK_COLORS[key] || ['#7a7254', '#524c38'];
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = b;
    if (key === 'wallpaper_yellow') {
      for (let x = 0; x < 128; x += 12) ctx.fillRect(x, 0, 2, 128);
    } else if (key === 'pool_tile') {
      for (let y = 0; y < 128; y += 16) for (let x = 0; x < 128; x += 16) ctx.strokeRect(x, y, 16, 16);
      ctx.strokeStyle = b; ctx.lineWidth = 2;
      for (let i = 0; i <= 128; i += 16) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke(); }
    } else if (key === 'pcb') {
      ctx.strokeStyle = b; ctx.lineWidth = 2;
      for (let i = 8; i < 128; i += 16) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(48, i); ctx.lineTo(64, i + 8); ctx.lineTo(128, i + 8); ctx.stroke();
      }
      ctx.fillStyle = '#111'; ctx.fillRect(30, 30, 28, 28); ctx.fillRect(80, 72, 24, 24);
    } else if (key === 'tv_static') {
      for (let i = 0; i < 1500; i++) {
        const v = Math.floor(Math.random() * 255);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
      }
    } else {
      for (let i = 0; i < 400; i++) {
        ctx.globalAlpha = 0.2;
        ctx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 6, 3 + Math.random() * 6);
      }
      ctx.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    return t;
  }

  function img(slug) {
    const base = (window.BJ_ASSETS && window.BJ_ASSETS.base) || 'assets/img/';
    return `${base}${slug}.jpg`;
  }

  function tex(key, rx = 1, ry = 1) {
    const cacheKey = `${key}:${rx}:${ry}`;
    if (texCache[cacheKey]) return texCache[cacheKey];
    const slug = window.BJ_ASSETS && window.BJ_ASSETS.textures && window.BJ_ASSETS.textures[key];
    let t;
    if (slug && texLoader) {
      try {
        t = texLoader.load(img(slug), undefined, undefined, () => {
          // fallback silencioso se imagem falhar
        });
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
      } catch (_) {
        t = makeFallbackTex(key, rx, ry);
      }
    } else {
      t = makeFallbackTex(key, rx, ry);
    }
    texCache[cacheKey] = t;
    return t;
  }

  const EMOJI_FALLBACK = {
    lanterna: '🔦', lanterna_cabeca: '⛑️', multimetro: '📟', chave_teste: '🪛',
    alicate: '🔧', fita_isolante: '📼', luvas: '🧤', botas: '🥾',
    plugue_comum: '🔌', plugue_raro: '✨', plugue_lendario: '⚡', plugue_2pinos: '⚠️',
    plugue_20a: '🔴', benjamim_t: '⏣', adaptador_10_20: '🔄', transformador: '📦',
    fusivel_rolha: '💡', disjuntor: '🎚️', dr: '🛡️', rolo_cabo: '🧵',
    pilhas: '🔋', lampada_isca: '💡', filmadora_vhs: '📹', fita_vhs: '📼',
    walkie_talkie: '📻', medidor_co2: '📊', detector_zumbido: '📡',
    cafe: '☕', pao_de_queijo: '🥐', ordem_servico: '📋', cracha: '🪪',
    mapa_papel: '🗺️', senha_fila: '🎫', chave_mestra: '🔑', agua_amendoas: '💧'
  };

  function icon(itemId) {
    const slug = window.BJ_ASSETS && window.BJ_ASSETS.items && window.BJ_ASSETS.items[itemId];
    if (slug) return img(slug);
    const em = EMOJI_FALLBACK[itemId] || '📦';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="6" fill="#231f12" stroke="#6e5e2e" stroke-width="2"/><text x="32" y="42" text-anchor="middle" font-size="30">${em}</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const cutoutCache = {};
  function cutout(slugOrUrl) {
    const url = slugOrUrl.includes('/') || slugOrUrl.includes('.') ? slugOrUrl : img(slugOrUrl);
    if (cutoutCache[url]) return cutoutCache[url];
    const p = new Promise((resolve) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        const c = document.createElement('canvas');
        c.width = image.width;
        c.height = image.height;
        const ctx = c.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const im = ctx.getImageData(0, 0, c.width, c.height);
        const d = im.data;
        const w = c.width, h = c.height;
        const visited = new Uint8Array(w * h);
        const q = [];
        const isBg = (idx) => {
          const r = d[idx], g = d[idx + 1], b = d[idx + 2];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const sat = mx === 0 ? 0 : (mx - mn) / mx;
          const lum = (r + g + b) / 3;
          return lum > 195 && sat < 0.14;
        };
        for (let x = 0; x < w; x++) { q.push(x, (h - 1) * w + x); }
        for (let y = 0; y < h; y++) { q.push(y * w, y * w + w - 1); }
        while (q.length) {
          const pos = q.pop();
          if (visited[pos]) continue;
          visited[pos] = 1;
          const idx = pos * 4;
          if (!isBg(idx)) continue;
          d[idx + 3] = 0;
          const x = pos % w, y = (pos / w) | 0;
          if (x > 0 && !visited[pos - 1]) q.push(pos - 1);
          if (x < w - 1 && !visited[pos + 1]) q.push(pos + 1);
          if (y > 0 && !visited[pos - w]) q.push(pos - w);
          if (y < h - 1 && !visited[pos + w]) q.push(pos + w);
        }
        ctx.putImageData(im, 0, 0);
        resolve(new THREE.CanvasTexture(c));
      };
      image.onerror = () => resolve(makeFallbackTex('ivory_plastic'));
      image.src = url;
    });
    cutoutCache[url] = p;
    return p;
  }

  // ── Cena, Colisores e Interação ──
  const REGUA_ORIGIN = (typeof THREE !== 'undefined') ? new THREE.Vector3(-2000, 0, -2000) : { x: -2000, y: 0, z: -2000 };
  const colliders = { regua: [], world: [] };
  const interactives = [];
  let hoveredEntry = null;

  function addCollider(meshOrBox3, owner = 'regua') {
    if (typeof wallBoxes === 'undefined') return null;
    let box;
    if (meshOrBox3 && meshOrBox3.isBox3) {
      box = meshOrBox3.clone();
    } else if (meshOrBox3 && meshOrBox3.isObject3D) {
      meshOrBox3.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(meshOrBox3);
    } else return null;
    const center = box.getCenter(new THREE.Vector3());
    const entry = { box, x: center.x, z: center.z, bj: owner };
    wallBoxes.push(entry);
    if (!colliders[owner]) colliders[owner] = [];
    colliders[owner].push(entry);
    return entry;
  }

  function clearColliders(owner) {
    if (typeof wallBoxes !== 'undefined') {
      for (let i = wallBoxes.length - 1; i >= 0; i--) {
        if (wallBoxes[i] && wallBoxes[i].bj === owner) wallBoxes.splice(i, 1);
      }
    }
    if (colliders[owner]) colliders[owner] = [];
  }

  function reattachReguaColliders() {
    if (typeof wallBoxes === 'undefined') return;
    const list = colliders.regua || [];
    for (let i = 0; i < list.length; i++) {
      if (wallBoxes.indexOf(list[i]) === -1) wallBoxes.push(list[i]);
    }
  }

  function disposeTree(root) {
    if (!root) return;
    root.traverse((o) => {
      if (o.geometry && o.geometry.dispose && !o.userData.bjSharedGeo) {
        try { o.geometry.dispose(); } catch (_) { }
      }
      if (o.material && !o.userData.bjSharedMat) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (m && m.dispose && !m.userData?.bjSharedMat) {
            try { m.dispose(); } catch (_) { }
          }
        });
      }
    });
  }

  function clearWorldRoot() {
    if (!BJ.worldRoot) return;
    // Remove interactives belonging to worldRoot
    for (let i = interactives.length - 1; i >= 0; i--) {
      let cur = interactives[i].obj;
      while (cur) {
        if (cur === BJ.worldRoot) { interactives.splice(i, 1); break; }
        cur = cur.parent;
      }
    }
    while (BJ.worldRoot.children.length > 0) {
      const ch = BJ.worldRoot.children[0];
      BJ.worldRoot.remove(ch);
      disposeTree(ch);
    }
    clearColliders('world');
  }

  function interactive(obj3d, opts) {
    if (!obj3d) return null;
    const entry = {
      obj: obj3d,
      label: (opts && opts.label) || 'Objeto',
      verb: (opts && opts.verb) || 'INTERAGIR',
      range: (opts && opts.range) || 3.4,
      onUse: (opts && opts.onUse) || (() => { }),
      enabled: (opts && opts.enabled) || (() => true)
    };
    obj3d.userData.bjInteractive = entry;
    interactives.push(entry);
    return entry;
  }

  function removeInteractive(obj3d) {
    for (let i = interactives.length - 1; i >= 0; i--) {
      if (interactives[i].obj === obj3d) interactives.splice(i, 1);
    }
    if (obj3d && obj3d.userData) delete obj3d.userData.bjInteractive;
  }

  // ── Hover por Raycast ──
  const _ray = (typeof THREE !== 'undefined') ? new THREE.Raycaster() : null;
  const _center = (typeof THREE !== 'undefined') ? new THREE.Vector2(0, 0) : null;
  const _tmpPos = (typeof THREE !== 'undefined') ? new THREE.Vector3() : null;

  function updateHover() {
    if (!_ray || typeof camera === 'undefined' || !camera || !promptEl) return;
    if (BJ.modal || !BJ.state.started || BJ.state.mode === 'menu' || (typeof modoDevAtivo !== 'undefined' && modoDevAtivo)) {
      hoveredEntry = null;
      promptEl.style.display = 'none';
      return;
    }
    const candidates = [];
    for (let i = 0; i < interactives.length; i++) {
      const e = interactives[i];
      if (!e.obj || !e.obj.parent) continue;
      try { if (!e.enabled()) continue; } catch (_) { continue; }
      e.obj.getWorldPosition(_tmpPos);
      if (_tmpPos.distanceTo(camera.position) <= Math.max(8, e.range + 2)) {
        candidates.push(e.obj);
      }
    }
    if (!candidates.length) {
      hoveredEntry = null;
      promptEl.style.display = 'none';
      return;
    }
    _ray.setFromCamera(_center, camera);
    const hits = _ray.intersectObjects(candidates, true);
    let found = null;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.distance > 8) break;
      let o = h.object;
      while (o) {
        if (o.userData && o.userData.bjInteractive) {
          if (h.distance <= o.userData.bjInteractive.range) {
            found = o.userData.bjInteractive;
          }
          break;
        }
        o = o.parent;
      }
      if (found) break;
    }
    hoveredEntry = found;
    if (found) {
      promptEl.innerHTML = `${found.label}<span class="bj-verb">[E] ${found.verb}</span>`;
      promptEl.style.display = 'block';
    } else {
      promptEl.style.display = 'none';
    }
  }

  // ── Save / Load ──
  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(BJ.state));
      return true;
    } catch (err) {
      console.error('[BJ] save failed:', err);
      return false;
    }
  }

  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (_) { return false; }
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      const base = makeInitialState();
      BJ.state = Object.assign(base, parsed);
      BJ.state.settings = Object.assign(base.settings, parsed.settings || {});
      BJ.state.stats = Object.assign(base.stats, parsed.stats || {});
      BJ.state.orders = Object.assign(base.orders, parsed.orders || {});
      BJ.state.currentWorld = null;
      BJ.state.mode = 'regua';
      BJ.state.started = true;
      emit('loaded', BJ.state);
      return true;
    } catch (err) {
      console.error('[BJ] load failed:', err);
      return false;
    }
  }

  function newGame() {
    BJ.state = makeInitialState();
    BJ.state.started = true;
    BJ.state.mode = 'regua';
    emit('newgame', BJ.state);
    save();
    return BJ.state;
  }

  // ── UI Modal Registry ──
  const uiRegistry = {};
  const uiApi = {
    register(id, def) { uiRegistry[id] = def; },
    open(id, data) {
      if (!modalBackdropEl) ensureCoreDOM();
      const def = uiRegistry[id];
      if (!def) { console.warn('[BJ] unknown modal:', id); return; }
      if (BJ.modal && uiRegistry[BJ.modal] && uiRegistry[BJ.modal].onClose) {
        try { uiRegistry[BJ.modal].onClose(); } catch (_) { }
      }
      BJ.modal = id;
      if (typeof moveForward !== 'undefined') moveForward = false;
      if (typeof moveBackward !== 'undefined') moveBackward = false;
      if (typeof moveLeft !== 'undefined') moveLeft = false;
      if (typeof moveRight !== 'undefined') moveRight = false;
      if (typeof sprinting !== 'undefined') sprinting = false;
      try { if (typeof controls !== 'undefined' && controls && controls.isLocked) controls.unlock(); } catch (_) { }
      modalContentEl.innerHTML = '';
      try { def.render(modalContentEl, data); } catch (err) { console.error(`[BJ] render modal ${id} error:`, err); }
      modalBackdropEl.classList.add('open');
      setTimeout(() => {
        if (typeof telaPausa !== 'undefined' && telaPausa) telaPausa.style.display = 'none';
      }, 0);
      sfx('click');
    },
    close() {
      if (!BJ.modal) return;
      const old = BJ.modal;
      BJ.modal = null;
      if (modalBackdropEl) modalBackdropEl.classList.remove('open');
      if (uiRegistry[old] && uiRegistry[old].onClose) {
        try { uiRegistry[old].onClose(); } catch (_) { }
      }
      sfx('click');
      setTimeout(() => {
        if (!BJ.modal && BJ.state.started && BJ.state.mode !== 'menu' && !(typeof modoDevAtivo !== 'undefined' && modoDevAtivo)) {
          try { if (typeof isMobile !== 'undefined' && !isMobile && typeof controls !== 'undefined' && controls) controls.lock(); } catch (_) { }
        }
      }, 40);
    },
    refresh() {
      if (!BJ.modal || !uiRegistry[BJ.modal] || !modalContentEl) return;
      // noop unless panel overrides
    }
  };

  // ── Player API ──
  const playerApi = {
    teleport(x, y, z, yaw) {
      if (typeof camera === 'undefined' || !camera) return;
      camera.position.set(x, y, z);
      if (typeof yaw === 'number') {
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = 0;
        camera.rotation.z = 0;
      }
      if (typeof velocity !== 'undefined' && velocity) velocity.set(0, 0, 0);
      if (typeof velocidadeY !== 'undefined') velocidadeY = 0;
      if (typeof andarAtual !== 'undefined') andarAtual = y > 4.15 ? 1 : 0;
    },
    hurt(amount, source = 'desconhecido') {
      if (typeof sanidade === 'undefined') return;
      if (BJ.items && typeof BJ.items.has === 'function' && BJ.items.has('dr') && sanidade - amount <= 0) {
        BJ.items.take('dr', 1);
        sanidade = 45;
        sfx('breaker');
        toast('DR salvou sua vida! O dispositivo foi consumido.', 'ok', 4200);
        return;
      }
      sanidade = Math.max(0, sanidade - amount);
      sfx('hurt');
      emit('playerHurt', { amount, source });
      if (sanidade <= 0 && BJ.state.mode === 'world') {
        playerApi.die(source);
      }
    },
    die(source = 'desconhecido') {
      if (!deathEl) ensureCoreDOM();
      if (typeof deathActive !== 'undefined') deathActive = true;
      BJ.state.stats.deaths = (BJ.state.stats.deaths || 0) + 1;
      const lostCount = (BJ.state.currentWorld && BJ.state.currentWorld.runLoot) ? BJ.state.currentWorld.runLoot.length : 0;
      if (BJ.state.currentWorld) {
        BJ.state.currentWorld.runLoot = [];
      }
      try { if (typeof controls !== 'undefined' && controls && controls.isLocked) controls.unlock(); } catch (_) { }
      setTimeout(() => {
        if (typeof telaPausa !== 'undefined' && telaPausa) telaPausa.style.display = 'none';
      }, 0);
      const rEl = deathEl.querySelector('#bj-death-reason');
      if (rEl) rEl.textContent = `Causa: ${source}`;
      const lEl = deathEl.querySelector('#bj-death-loss');
      if (lEl) lEl.textContent = lostCount ? `${lostCount} item(ns) não guardados se perderam.` : 'Retornando à segurança da Régua.';
      deathEl.classList.add('open');
      emit('playerDeath', { source });
      save();
    }
  };

  // ── Patch base functions (interagir, reconstruirMundo) ──
  function installPatches() {
    if (typeof window.interagir === 'function') {
      const prevInteragir = window.interagir;
      window.interagir = function () {
        if (hoveredEntry) {
          try { hoveredEntry.onUse(hoveredEntry.obj); } catch (err) { console.error('[BJ] onUse error:', err); }
          return;
        }
        return prevInteragir.apply(this, arguments);
      };
    }
    if (typeof window.reconstruirMundo === 'function') {
      const prevRebuild = window.reconstruirMundo;
      window.reconstruirMundo = function () {
        const res = prevRebuild.apply(this, arguments);
        setTimeout(() => {
          reattachReguaColliders();
          emit('mazeRebuilt');
        }, 0);
        return res;
      };
    }

    // Clique esquerdo com pointer lock também interage com objetos BJ
    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || BJ.modal || !BJ.state.started || BJ.state.mode === 'menu') return;
      if (typeof modoDevAtivo !== 'undefined' && modoDevAtivo) return;
      if (typeof controls !== 'undefined' && controls && controls.isLocked && hoveredEntry) {
        try { hoveredEntry.onUse(hoveredEntry.obj); } catch (err) { console.error('[BJ] click onUse error:', err); }
      }
    });
  }

  // ── Teclas globais BJ ──
  function installKeyHandlers() {
    window.addEventListener('keydown', (e) => {
      if (BJ.modal) {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          uiApi.close();
          return;
        }
        const tag = e.target && e.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }

      if (!BJ.state.started || BJ.state.mode === 'menu') return;
      if (typeof modoDevAtivo !== 'undefined' && modoDevAtivo) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      switch (e.code) {
        case 'KeyI': e.preventDefault(); uiApi.open('inventory'); break;
        case 'KeyK': e.preventDefault(); uiApi.open('catalog'); break;
        case 'KeyJ': e.preventDefault(); uiApi.open('orders'); break;
        case 'KeyM': e.preventDefault(); uiApi.open('map'); break;
        case 'KeyN': e.preventDefault(); uiApi.open('vhs'); break;
        case 'KeyP':
          e.preventDefault();
          if (BJ.entities && typeof BJ.entities.photo === 'function') BJ.entities.photo();
          break;
        case 'KeyG':
          e.preventDefault();
          if (BJ.items && typeof BJ.items.use === 'function') BJ.items.use(BJ.state.selectedSlot);
          break;
        case 'KeyX':
          e.preventDefault();
          if (BJ.items && typeof BJ.items.drop === 'function') BJ.items.drop(BJ.state.selectedSlot);
          break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6': {
          const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
          BJ.state.selectedSlot = idx;
          emit('inventoryChanged');
          sfx('click');
          break;
        }
      }
    }, true);
  }

  // ── Loop Principal ──
  let lastT = performance.now();
  let fpsFrames = 0, fpsLast = performance.now();
  function mainLoop() {
    requestAnimationFrame(mainLoop);
    const now = performance.now();
    const dt = Math.min((now - lastT) / 1000, 0.08);
    lastT = now;

    if (BJ.state.started && BJ.state.mode !== 'menu' && !BJ.modal) {
      BJ.state.stats.playTime = (BJ.state.stats.playTime || 0) + dt;
    }

    updateHover();

    for (let i = 0; i < updaters.length; i++) {
      const fn = updaters[i];
      if (failedUpdaters.has(fn)) continue;
      try {
        fn(dt, now / 1000);
      } catch (err) {
        failedUpdaters.add(fn);
        console.error('[BJ] updater failed (disabled):', err);
      }
    }

    // FPS counter (?debug=1)
    if (fpsEl && fpsEl.style.display === 'block') {
      fpsFrames++;
      if (now - fpsLast >= 500) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
        fpsEl.textContent = `FPS: ${fps} | MODE: ${BJ.state.mode}`;
        fpsFrames = 0;
        fpsLast = now;
      }
    }
  }

  // ── Objeto Global window.BJ ──
  const BJ = {
    state: makeInitialState(),
    data: DATA,
    modal: null,
    REGUA_ORIGIN,
    reguaRoot: null,
    worldRoot: null,
    _colliders: colliders,
    items: stubNs('items'),
    props: stubNs('props'),
    energy: stubNs('energy'),
    entities: stubNs('entities'),
    worlds: stubNs('worlds'),
    regua: stubNs('regua'),
    npcs: stubNs('npcs'),
    ui: uiApi,
    player: playerApi,
    debug: {
      regua() { return BJ.worlds.goRegua ? BJ.worlds.goRegua() : null; },
      enter(worldId, opts = {}) {
        const w = DATA.worldById && DATA.worldById[worldId];
        if (!w) { console.warn('[BJ.debug] unknown world:', worldId); return; }
        const id = 'dbg_' + worldId + '_' + (opts.variant || 'base') + '_' + (opts.distance || 'D1');
        BJ.state.plugs[id] = {
          uid: id, worldId, seed: opts.seed || hash(id),
          pins: opts.pins || 3, amp: opts.amp || w.amp, volt: opts.volt || w.volt,
          distance: opts.distance || 'D1', variant: opts.variant || null, rarity: 'comum', burned: false
        };
        if (BJ.worlds && BJ.worlds.enter) BJ.worlds.enter(id, opts.socketIdx || 0, opts);
      },
      give(id, qty = 1) { if (BJ.items && BJ.items.give) return BJ.items.give(id, qty); },
      credits(n) { BJ.state.credits += n; emit('creditsChanged'); return BJ.state.credits; },
      unlockAll() {
        (DATA.worlds || []).forEach(w => {
          const u = 'dbg_p_' + w.id;
          BJ.state.plugs[u] = { uid: u, worldId: w.id, seed: hash(w.id), pins: 3, amp: w.amp, volt: w.volt, distance: 'D1', variant: null, rarity: 'raro', burned: false };
        });
        toast('Todos os 24 plugues desbloqueados (debug).', 'ok');
      },
      screenshotMode() {
        document.body.classList.toggle('bj-hide-mv');
        const p = document.getElementById('bj-toasts');
        if (p) p.style.display = p.style.display === 'none' ? '' : 'none';
      }
    },
    module(name, def) {
      modules.push({ name, def });
    },
    on, off, emit,
    onUpdate(fn) { updaters.push(fn); },
    rng, hash, withSeededRandom, clamp, lerp, uid, toast, sfx,
    tex, img, icon, cutout,
    addCollider, clearColliders, clearWorldRoot, disposeTree,
    interactive, removeInteractive,
    save, load, hasSave, newGame
  };

  window.BJ = BJ;

  function boot() {
    ensureCoreDOM();
    if (typeof THREE !== 'undefined' && typeof scene !== 'undefined' && scene) {
      BJ.reguaRoot = new THREE.Group();
      BJ.reguaRoot.name = 'BJ_REGUA_ROOT';
      scene.add(BJ.reguaRoot);

      BJ.worldRoot = new THREE.Group();
      BJ.worldRoot.name = 'BJ_WORLD_ROOT';
      scene.add(BJ.worldRoot);
    }
    installPatches();
    installKeyHandlers();

    for (let i = 0; i < modules.length; i++) {
      const m = modules[i];
      try {
        if (m.def && typeof m.def.init === 'function') m.def.init();
      } catch (err) {
        console.error(`[BJ] module ${m.name}.init() error:`, err);
      }
    }

    document.body.classList.add('bj-mode-menu');
    emit('boot');
    mainLoop();
    console.log(`[BJ] Core booted with ${modules.length} module(s).`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    setTimeout(boot, 0);
  }
})();
