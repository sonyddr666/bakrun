/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Catálogo de Props 3D (js/bj-props.js)
   68 props modulares dos 24 mundos (M01–M24).
   Compatível com Three.js r128 (somente BufferGeometry).
   Reutiliza geometrias, materiais e texturas via BJ.tex().
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const geoCache = {};
  const matCache = {};
  const canvasTexCache = {};
  const warnedUnknown = new Set();

  // ── Cache de Geometrias (BufferGeometry, r128) ──
  function cacheGeo(key, factory) {
    if (!geoCache[key]) geoCache[key] = factory();
    return geoCache[key];
  }
  const boxG = (w, h, d) => cacheGeo(`b:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
  const cylG = (rt, rb, h, seg = 10, open = false) => cacheGeo(`c:${rt}:${rb}:${h}:${seg}:${open ? 1 : 0}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open));
  const sphG = (r, ws = 10, hs = 8) => cacheGeo(`s:${r}:${ws}:${hs}`, () => new THREE.SphereGeometry(r, ws, hs));
  const coneG = (r, h, seg = 8) => cacheGeo(`k:${r}:${h}:${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  const torG = (r, t, rs = 8, ts = 14, arc = Math.PI * 2) => cacheGeo(`t:${r}:${t}:${rs}:${ts}:${arc}`, () => new THREE.TorusGeometry(r, t, rs, ts, arc));
  const plnG = (w, h) => cacheGeo(`p:${w}:${h}`, () => new THREE.PlaneGeometry(w, h));
  const rngG = (ri, ro, seg = 12) => cacheGeo(`r:${ri}:${ro}:${seg}`, () => new THREE.RingGeometry(ri, ro, seg));

  // ── Texturas via BJ.tex e micro-texturas procedurais ──
  function getTex(key, rx = 1, ry = 1) {
    if (window.BJ && typeof BJ.tex === 'function') {
      try { return BJ.tex(key, rx, ry); } catch (_) { }
    }
    return null;
  }

  function makeCanvasTex(key, w, h, drawFn, repeat) {
    if (canvasTexCache[key]) return canvasTexCache[key];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    if (repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(repeat[0], repeat[1]);
    }
    canvasTexCache[key] = t;
    return t;
  }

  function getHazardTex() {
    return makeCanvasTex('hazard', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#d4a61e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1d1c19';
      for (let i = -h; i < w + h; i += 32) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 16, 0);
        ctx.lineTo(i - h + 16, h);
        ctx.lineTo(i - h, h);
        ctx.closePath();
        ctx.fill();
      }
    }, [1, 1]);
  }

  function getAwningTex(colorA = '#a62d26', colorB = '#dfd6be') {
    return makeCanvasTex(`awning:${colorA}:${colorB}`, 128, 64, (ctx, w, h) => {
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = ((x / 16) % 2 === 0) ? colorA : colorB;
        ctx.fillRect(x, 0, 16, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(0, h - 10, w, 10);
    }, [2, 1]);
  }

  function getCrtScreenTex(mode) {
    return makeCanvasTex(`crt:${mode}`, 128, 96, (ctx, w, h) => {
      if (mode === 'green') {
        ctx.fillStyle = '#072b19';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#52ff9b';
        for (let y = 12; y < h - 12; y += 10) {
          ctx.fillRect(10, y, 40 + ((y * 17) % 62), 3);
        }
        ctx.fillStyle = '#c8ffe0';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('SENHA: 14', 12, 82);
      } else if (mode === 'blue') {
        ctx.fillStyle = '#0d3680';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#b8d8ff';
        for (let y = 14; y < h - 14; y += 12) {
          ctx.fillRect(12, y, 36 + ((y * 13) % 66), 4);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(12, 76, 48, 8);
      } else {
        ctx.fillStyle = '#14171a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
      }
    });
  }

  function getQueueTex(num = 'A042') {
    return makeCanvasTex(`queue:${num}`, 160, 80, (ctx, w, h) => {
      ctx.fillStyle = '#141414';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#ff3b24';
      ctx.font = 'bold 42px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), w / 2, h / 2 + 2);
    });
  }

  function getEcgTex() {
    return makeCanvasTex('ecg', 128, 96, (ctx, w, h) => {
      ctx.fillStyle = '#041a10';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(40,120,75,0.28)';
      for (let x = 0; x < w; x += 16) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.strokeStyle = '#4bff9e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 52);
      ctx.lineTo(28, 52);
      ctx.lineTo(36, 40);
      ctx.lineTo(44, 62);
      ctx.lineTo(54, 18);
      ctx.lineTo(64, 78);
      ctx.lineTo(74, 52);
      ctx.lineTo(98, 52);
      ctx.lineTo(106, 42);
      ctx.lineTo(116, 52);
      ctx.lineTo(w, 52);
      ctx.stroke();
    });
  }

  function getWetSignTex() {
    return makeCanvasTex('wet_sign', 128, 160, (ctx, w, h) => {
      ctx.fillStyle = '#e0b822';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1d1c19';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.beginPath();
      ctx.moveTo(64, 28);
      ctx.lineTo(98, 88);
      ctx.lineTo(30, 88);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#1d1c19';
      ctx.beginPath(); ctx.arc(64, 52, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(60, 60, 8, 14);
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PISO', 64, 118);
      ctx.fillText('MOLHADO', 64, 138);
    });
  }

  function getHvSignTex() {
    return makeCanvasTex('hv_sign', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e5bd20';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(64, 14);
      ctx.lineTo(114, 108);
      ctx.lineTo(14, 108);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.moveTo(70, 38);
      ctx.lineTo(48, 72);
      ctx.lineTo(64, 72);
      ctx.lineTo(54, 98);
      ctx.lineTo(80, 62);
      ctx.lineTo(64, 62);
      ctx.closePath();
      ctx.fill();
    });
  }

  function getPlateTex(label) {
    return makeCanvasTex(`plate:${label}`, 96, 64, (ctx, w, h) => {
      ctx.fillStyle = '#201e1a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#b8923a';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#f2d98d';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(label), w / 2, h / 2 + 2);
    });
  }

  function getWireMeshTex() {
    return makeCanvasTex('wire_mesh', 128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(180,190,196,0.75)';
      ctx.lineWidth = 2;
      for (let i = -h; i < w + h; i += 16) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
      }
    }, [3, 2]);
  }

  function getGroundSymbolTex() {
    return makeCanvasTex('ground_sym', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#1c5a2e';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d9e64c';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(64, 24); ctx.lineTo(64, 70);
      ctx.moveTo(30, 70); ctx.lineTo(98, 70);
      ctx.moveTo(42, 86); ctx.lineTo(86, 86);
      ctx.moveTo(54, 102); ctx.lineTo(74, 102);
      ctx.stroke();
    });
  }

  // ── Cache de Materiais ──
  function stdMat(key, cfg) {
    if (!matCache[key]) {
      const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.78, metalness: 0.08 }, cfg));
      m.userData = { bjSharedMat: true };
      matCache[key] = m;
    }
    return matCache[key];
  }

  function basicMat(key, cfg) {
    if (!matCache[key]) {
      const m = new THREE.MeshBasicMaterial(cfg);
      m.userData = { bjSharedMat: true };
      matCache[key] = m;
    }
    return matCache[key];
  }

  function M(name) {
    switch (name) {
      case 'ivory': return stdMat('ivory', { color: 0xd8d0b5, map: getTex('ivory_plastic', 1, 1), roughness: 0.62 });
      case 'whitePlastic': return stdMat('whitePlastic', { color: 0xe6e4dc, roughness: 0.45 });
      case 'metalDark': return stdMat('metalDark', { color: 0x3b4045, roughness: 0.48, metalness: 0.7 });
      case 'metalGray': return stdMat('metalGray', { color: 0x73797f, roughness: 0.42, metalness: 0.62 });
      case 'metalLight': return stdMat('metalLight', { color: 0xaab0b5, roughness: 0.34, metalness: 0.75 });
      case 'steelDoor': return stdMat('steelDoor', { color: 0x9aa0a4, map: getTex('steel_door', 1, 1.5), roughness: 0.55, metalness: 0.6 });
      case 'wood': return stdMat('wood', { color: 0x7a5130, map: getTex('wood_door', 1, 1), roughness: 0.85 });
      case 'woodDark': return stdMat('woodDark', { color: 0x4b2f1a, map: getTex('wood_door', 1, 1), roughness: 0.9 });
      case 'woodLight': return stdMat('woodLight', { color: 0xb08654, roughness: 0.88 });
      case 'concrete': return stdMat('concrete', { color: 0x828684, map: getTex('concrete', 1, 1), roughness: 0.95 });
      case 'rubber': return stdMat('rubber', { color: 0x1d1e20, map: getTex('cable_rubber', 1, 1), roughness: 0.92 });
      case 'copper': return stdMat('copper', { color: 0xc2703d, map: getTex('copper_braid', 1, 1), roughness: 0.38, metalness: 0.85 });
      case 'brass': return stdMat('brass', { color: 0xc49c3e, map: getTex('brass', 1, 1), roughness: 0.35, metalness: 0.88 });
      case 'porcelain': return stdMat('porcelain', { color: 0x734429, map: getTex('porcelain', 1, 1), roughness: 0.25, metalness: 0.12 });
      case 'poolTile': return stdMat('poolTile', { color: 0xdcf0f8, map: getTex('pool_tile', 2, 2), roughness: 0.28 });
      case 'cork': return stdMat('cork', { color: 0xa67a48, map: getTex('cork_board', 1, 1), roughness: 0.96 });
      case 'granilite': return stdMat('granilite', { color: 0x9b948b, map: getTex('granilite', 1, 1), roughness: 0.65 });
      case 'tvStatic': return basicMat('tvStatic', { map: getTex('tv_static', 1, 1) });
      case 'red': return stdMat('red', { color: 0xb82b24, roughness: 0.55 });
      case 'redEmit': return stdMat('redEmit', { color: 0xff3b28, emissive: 0xff2211, emissiveIntensity: 1.4, roughness: 0.3 });
      case 'green': return stdMat('green', { color: 0x26753b, roughness: 0.65 });
      case 'greenGround': return stdMat('greenGround', { color: 0x2b8f42, roughness: 0.58 });
      case 'greenEmit': return stdMat('greenEmit', { color: 0x4dff82, emissive: 0x1fbf4f, emissiveIntensity: 1.2 });
      case 'yellow': return stdMat('yellow', { color: 0xd9b326, roughness: 0.55 });
      case 'yellowEmit': return stdMat('yellowEmit', { color: 0xffe066, emissive: 0xffb822, emissiveIntensity: 1.2 });
      case 'orange': return stdMat('orange', { color: 0xe06d1b, roughness: 0.5 });
      case 'orangeEmit': return stdMat('orangeEmit', { color: 0xff942e, emissive: 0xff5a00, emissiveIntensity: 1.6 });
      case 'blue': return stdMat('blue', { color: 0x2d5fa3, roughness: 0.55 });
      case 'blueEmit': return stdMat('blueEmit', { color: 0x8cc8ff, emissive: 0x3b8eff, emissiveIntensity: 1.2 });
      case 'warmGlow': return basicMat('warmGlow', { color: 0xfff0b8 });
      case 'coldGlow': return basicMat('coldGlow', { color: 0xcceeff });
      case 'glass': return stdMat('glass', { color: 0x99cfe0, transparent: true, opacity: 0.38, roughness: 0.12, metalness: 0.2, depthWrite: false });
      case 'water': return stdMat('water', { color: 0x3fa8cc, transparent: true, opacity: 0.58, roughness: 0.08, metalness: 0.15, depthWrite: false });
      case 'sheet': return stdMat('sheet', { color: 0xd8dedb, roughness: 0.92 });
      case 'curtainGreen': return stdMat('curtainGreen', { color: 0x4e8a6b, roughness: 0.9, side: THREE.DoubleSide });
      case 'hazard': return stdMat('hazard', { map: getHazardTex(), roughness: 0.72 });
      case 'wireMesh': return stdMat('wireMesh', { map: getWireMeshTex(), transparent: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.65 });
      case 'wax': return stdMat('wax', { color: 0xe8dec0, roughness: 0.75 });
      case 'fabricDark': return stdMat('fabricDark', { color: 0x2a2f3a, roughness: 0.92 });
      case 'paper': return stdMat('paper', { color: 0xede6cf, roughness: 0.95 });
      case 'cardboard': return stdMat('cardboard', { color: 0x9c764c, roughness: 0.96 });
      case 'tape': return stdMat('tape', { color: 0xc9b279, roughness: 0.68 });
      case 'mannequin': return stdMat('mannequin', { color: 0xc7bba8, roughness: 0.52 });
      case 'earthWire': return stdMat('earthWire', { color: 0x62b832, roughness: 0.65 });
      case 'earthStripe': return stdMat('earthStripe', { color: 0xe6d42e, roughness: 0.6 });
      default: return stdMat('fallback', { color: 0x777777 });
    }
  }

  function colorMat(hex, roughness = 0.65, metalness = 0.08) {
    const k = `col:${hex}:${roughness}:${metalness}`;
    return stdMat(k, { color: hex, roughness, metalness });
  }

  // ── Helper para adicionar malhas marcando cache compartilhado ──
  function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.userData.bjSharedGeo = true;
    mesh.userData.bjSharedMat = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function mkGroup(name) {
    const g = new THREE.Group();
    g.name = `prop_${name}`;
    g.userData.bjProp = name;
    return g;
  }

  function addLightIfAllowed(g, opts, color, intensity, distance, x, y, z) {
    if (opts && opts.light === false) return null;
    const pl = new THREE.PointLight(color, intensity, distance, 1.8);
    pl.position.set(x, y, z);
    g.add(pl);
    g.userData.light = pl;
    return pl;
  }

  // ══════════════════════════════════════════════════════════════
  // CONSTRUTORES DOS 68 PROPS
  // ══════════════════════════════════════════════════════════════
  const BUILDERS = {
    // 1. PC 2003 com monitor de tubo, teclado e torre
    crt_pc(opts = {}) {
      const g = mkGroup('crt_pc');
      const active = !!opts.active;
      const mode = opts.screen === 'blue' ? 'blue' : 'green';
      // Mesa simples opcional
      if (opts.withDesk !== false) {
        add(g, boxG(1.15, 0.05, 0.65), M('ivory'), 0, 0.74, 0);
        add(g, boxG(0.05, 0.74, 0.56), M('metalDark'), -0.52, 0.37, 0);
        add(g, boxG(0.05, 0.74, 0.56), M('metalDark'), 0.52, 0.37, 0);
        add(g, boxG(1.04, 0.42, 0.03), M('metalGray'), 0, 0.45, -0.24);
      }
      const deskY = opts.withDesk !== false ? 0.765 : 0;
      // Torre bege
      add(g, boxG(0.2, 0.42, 0.44), M('ivory'), 0.38, deskY + 0.21, -0.04);
      add(g, boxG(0.16, 0.04, 0.01), M('metalDark'), 0.38, deskY + 0.34, 0.182);
      add(g, boxG(0.018, 0.018, 0.012), active ? M('greenEmit') : M('metalGray'), 0.44, deskY + 0.12, 0.183);
      // Monitor CRT
      add(g, boxG(0.32, 0.05, 0.26), M('ivory'), -0.08, deskY + 0.025, -0.06);
      add(g, boxG(0.42, 0.36, 0.2), M('ivory'), -0.08, deskY + 0.23, -0.02);
      add(g, boxG(0.32, 0.28, 0.24), M('ivory'), -0.08, deskY + 0.23, -0.2);
      const scrMat = active
        ? stdMat(`crtScr:${mode}`, { map: getCrtScreenTex(mode), emissiveMap: getCrtScreenTex(mode), emissive: mode === 'blue' ? 0x6baaff : 0x4dff99, emissiveIntensity: 1.25, roughness: 0.2 })
        : stdMat('crtScr:off', { map: getCrtScreenTex('off'), roughness: 0.18, metalness: 0.25 });
      const scr = add(g, plnG(0.34, 0.26), scrMat, -0.08, deskY + 0.235, 0.083);
      add(g, boxG(0.02, 0.02, 0.01), active ? M('greenEmit') : M('red'), 0.09, deskY + 0.08, 0.083);
      // Teclado e mouse
      add(g, boxG(0.44, 0.025, 0.15), M('ivory'), -0.08, deskY + 0.012, 0.2);
      add(g, boxG(0.4, 0.01, 0.11), M('metalLight'), -0.08, deskY + 0.028, 0.2);
      add(g, sphG(0.032, 8, 6), M('ivory'), 0.24, deskY + 0.018, 0.2);
      g.userData.screen = scr;
      g.userData.active = active;
      return g;
    },

    // 2. Cadeira de plástico branca de lan house/rodoviária
    plastic_chair() {
      const g = mkGroup('plastic_chair');
      const m = M('whitePlastic');
      add(g, boxG(0.44, 0.04, 0.42), m, 0, 0.44, 0);
      add(g, boxG(0.42, 0.38, 0.035), m, 0, 0.65, -0.2, -0.1);
      add(g, boxG(0.035, 0.04, 0.36), m, -0.22, 0.62, -0.02);
      add(g, boxG(0.035, 0.04, 0.36), m, 0.22, 0.62, -0.02);
      const legOffsets = [[-0.19, -0.18, 0.07, -0.06], [0.19, -0.18, 0.07, 0.06], [-0.19, 0.18, -0.07, -0.06], [0.19, 0.18, -0.07, 0.06]];
      legOffsets.forEach(([x, z, rx, rz]) => {
        add(g, cylG(0.022, 0.016, 0.46, 6), m, x, 0.22, z, rx, 0, rz);
      });
      return g;
    },

    // 3. Porta de aço de enrolar (animável via userData.shutter)
    steel_shutter(opts = {}) {
      const g = mkGroup('steel_shutter');
      const w = opts.width || 3.2;
      const h = opts.height || 2.8;
      // Trilhos e caixa do rolo
      add(g, boxG(0.14, h + 0.3, 0.18), M('metalDark'), -w / 2 - 0.06, (h + 0.3) / 2, 0);
      add(g, boxG(0.14, h + 0.3, 0.18), M('metalDark'), w / 2 + 0.06, (h + 0.3) / 2, 0);
      add(g, boxG(w + 0.28, 0.36, 0.34), M('metalDark'), 0, h + 0.18, 0);
      const shutter = new THREE.Group();
      shutter.position.set(0, h, 0);
      const panel = add(shutter, boxG(w, h, 0.06), M('steelDoor'), 0, -h / 2, 0);
      add(shutter, boxG(w, 0.08, 0.1), M('metalDark'), 0, -h + 0.04, 0);
      add(shutter, boxG(0.28, 0.06, 0.06), M('brass'), 0, -h + 0.28, 0.05);
      // Parte aberta inicial opcional (0 = fechada, 1 = aberta)
      const openAmt = typeof opts.open === 'number' ? opts.open : 0.35;
      shutter.scale.y = Math.max(0.08, 1 - openAmt);
      g.add(shutter);
      g.userData.shutter = shutter;
      g.userData.panel = panel;
      return g;
    },

    // 4. Manequim de vitrine sem rosto
    mannequin(opts = {}) {
      const g = mkGroup('mannequin');
      const m = opts.clothes ? colorMat(opts.clothes, 0.85) : M('mannequin');
      const skin = M('mannequin');
      add(g, cylG(0.26, 0.28, 0.04, 12), M('metalDark'), 0, 0.02, 0);
      // Pernas
      add(g, cylG(0.065, 0.045, 0.86, 8), skin, -0.1, 0.46, 0, -0.05, 0, 0);
      add(g, cylG(0.065, 0.045, 0.86, 8), skin, 0.1, 0.46, 0.08, 0.14, 0, 0);
      // Quadril e torso
      add(g, boxG(0.28, 0.16, 0.16), m, 0, 0.94, 0);
      add(g, cylG(0.18, 0.13, 0.52, 8), m, 0, 1.26, 0);
      // Pescoço e cabeça lisa sem rosto
      add(g, cylG(0.045, 0.055, 0.12, 8), skin, 0, 1.56, 0);
      add(g, sphG(0.115, 10, 10), skin, 0, 1.72, 0.01).scale.set(0.86, 1.12, 0.94);
      // Braços
      add(g, cylG(0.048, 0.036, 0.58, 8), skin, -0.23, 1.22, 0.04, 0.12, 0, 0.2);
      add(g, cylG(0.048, 0.036, 0.58, 8), skin, 0.23, 1.26, -0.06, -0.24, 0, -0.22);
      return g;
    },

    // 5. Borda de azulejo + água translúcida
    pool_basin(opts = {}) {
      const g = mkGroup('pool_basin');
      const w = opts.width || 3.4;
      const d = opts.depth || 2.8;
      const t = 0.22;
      add(g, boxG(w, 0.08, d), M('poolTile'), 0, 0.04, 0);
      add(g, boxG(w, 0.36, t), M('poolTile'), 0, 0.18, -d / 2 + t / 2);
      add(g, boxG(w, 0.36, t), M('poolTile'), 0, 0.18, d / 2 - t / 2);
      add(g, boxG(t, 0.36, d - t * 2), M('poolTile'), -w / 2 + t / 2, 0.18, 0);
      add(g, boxG(t, 0.36, d - t * 2), M('poolTile'), w / 2 - t / 2, 0.18, 0);
      const water = add(g, plnG(w - t * 2, d - t * 2), M('water'), 0, 0.28, 0, -Math.PI / 2);
      g.userData.water = water;
      return g;
    },

    // 6. Pilar de estacionamento com faixa amarela/preta
    parking_pillar(opts = {}) {
      const g = mkGroup('parking_pillar');
      const h = opts.height || 4.0;
      add(g, boxG(0.76, h, 0.76), M('concrete'), 0, h / 2, 0);
      add(g, boxG(0.785, 0.85, 0.785), M('hazard'), 0, 0.95, 0);
      add(g, boxG(0.82, 0.14, 0.82), M('metalDark'), 0, 0.07, 0);
      return g;
    },

    // 7. Carro popular anos 90 com faróis/pisca-alerta
    old_car(opts = {}) {
      const g = mkGroup('old_car');
      const bodyColor = opts.color || 0x8a9aa6;
      const bodyM = colorMat(bodyColor, 0.42, 0.32);
      // Chassi e cabine
      add(g, boxG(1.66, 0.56, 3.7), bodyM, 0, 0.58, 0);
      add(g, boxG(1.48, 0.54, 1.85), bodyM, 0, 1.12, -0.18);
      // Vidros
      add(g, boxG(1.5, 0.42, 1.72), M('glass'), 0, 1.12, -0.18);
      // Para-choques
      add(g, boxG(1.72, 0.18, 0.22), M('rubber'), 0, 0.38, 1.84);
      add(g, boxG(1.72, 0.18, 0.22), M('rubber'), 0, 0.38, -1.84);
      // Rodas
      [[-0.82, 1.16], [0.82, 1.16], [-0.82, -1.16], [0.82, -1.16]].forEach(([x, z]) => {
        add(g, cylG(0.32, 0.32, 0.2, 12), M('rubber'), x, 0.32, z, 0, 0, Math.PI / 2);
        add(g, cylG(0.18, 0.18, 0.22, 8), M('metalLight'), x, 0.32, z, 0, 0, Math.PI / 2);
      });
      // Faróis e pisca-alerta
      const h1 = add(g, boxG(0.32, 0.16, 0.06), opts.alarm ? M('yellowEmit') : M('warmGlow'), -0.52, 0.62, 1.86);
      const h2 = add(g, boxG(0.32, 0.16, 0.06), opts.alarm ? M('yellowEmit') : M('warmGlow'), 0.52, 0.62, 1.86);
      const t1 = add(g, boxG(0.28, 0.14, 0.06), M('redEmit'), -0.56, 0.64, -1.86);
      const t2 = add(g, boxG(0.28, 0.14, 0.06), M('redEmit'), 0.56, 0.64, -1.86);
      const b1 = add(g, boxG(0.14, 0.12, 0.07), M('orangeEmit'), -0.72, 0.62, 1.87);
      const b2 = add(g, boxG(0.14, 0.12, 0.07), M('orangeEmit'), 0.72, 0.62, 1.87);
      g.userData.headlights = [h1, h2];
      g.userData.blinkers = [b1, b2, t1, t2];
      return g;
    },

    // 8. Guichê de vidro antigo de repartição
    ticket_booth(opts = {}) {
      const g = mkGroup('ticket_booth');
      add(g, boxG(2.2, 0.96, 1.2), M('ivory'), 0, 0.48, 0);
      add(g, boxG(2.3, 0.06, 1.32), M('granilite'), 0, 0.99, 0.04);
      // Moldura e vidro
      add(g, boxG(0.1, 1.3, 0.1), M('metalDark'), -1.05, 1.67, 0.42);
      add(g, boxG(0.1, 1.3, 0.1), M('metalDark'), 1.05, 1.67, 0.42);
      add(g, boxG(2.2, 0.12, 0.14), M('metalDark'), 0, 2.34, 0.42);
      add(g, plnG(2.0, 1.25), M('glass'), 0, 1.66, 0.42);
      // Abertura de atendimento
      add(g, torG(0.16, 0.02, 6, 14), M('metalGray'), 0, 1.4, 0.44);
      // Plaquinha superior
      add(g, boxG(0.8, 0.24, 0.08), M('metalDark'), 0, 2.52, 0.42);
      add(g, plnG(0.72, 0.18), basicMat(`booth:${opts.number || '01'}`, { map: getPlateTex(opts.number || 'G-01') }), 0, 2.52, 0.465);
      return g;
    },

    // 9. Fileira de cadeiras de espera
    waiting_bench() {
      const g = mkGroup('waiting_bench');
      add(g, boxG(2.2, 0.08, 0.08), M('metalDark'), 0, 0.36, 0);
      add(g, boxG(0.08, 0.38, 0.42), M('metalDark'), -0.9, 0.19, 0);
      add(g, boxG(0.08, 0.38, 0.42), M('metalDark'), 0.9, 0.19, 0);
      for (let i = 0; i < 4; i++) {
        const x = -0.825 + i * 0.55;
        add(g, boxG(0.46, 0.05, 0.44), M('blue'), x, 0.44, 0);
        add(g, boxG(0.46, 0.42, 0.05), M('blue'), x, 0.67, -0.2, -0.1);
      }
      return g;
    },

    // 10. Painel digital de senha
    queue_display(opts = {}) {
      const g = mkGroup('queue_display');
      add(g, boxG(0.92, 0.48, 0.12), M('metalDark'), 0, 0, 0);
      const scrMat = stdMat(`qDisp:${opts.number || 'A042'}`, {
        map: getQueueTex(opts.number || 'A042'),
        emissiveMap: getQueueTex(opts.number || 'A042'),
        emissive: 0xff3322,
        emissiveIntensity: 1.2
      });
      const scr = add(g, plnG(0.82, 0.38), scrMat, 0, 0, 0.064);
      g.userData.screen = scr;
      return g;
    },

    // 11. Bebedouro de escola/repartição
    water_fountain() {
      const g = mkGroup('water_fountain');
      add(g, boxG(0.46, 0.88, 0.42), M('metalGray'), 0, 0.44, 0);
      add(g, boxG(0.5, 0.06, 0.46), M('metalLight'), 0, 0.9, 0);
      add(g, boxG(0.32, 0.06, 0.24), M('metalDark'), 0, 0.935, 0.04);
      add(g, cylG(0.018, 0.018, 0.14, 8), M('metalLight'), -0.12, 1.0, -0.06);
      add(g, cylG(0.018, 0.018, 0.12, 8), M('metalLight'), 0.12, 0.98, 0.08, 0.6, 0, 0);
      return g;
    },

    // 12. Sino elétrico vermelho de parede
    school_bell() {
      const g = mkGroup('school_bell');
      add(g, boxG(0.28, 0.28, 0.08), M('metalDark'), 0, 0, 0);
      add(g, cylG(0.11, 0.12, 0.07, 14), M('red'), 0, 0.04, 0.08, Math.PI / 2);
      add(g, sphG(0.11, 12, 8), M('red'), 0, 0.04, 0.11).scale.set(1, 1, 0.45);
      const hammer = add(g, boxG(0.025, 0.12, 0.025), M('metalLight'), 0, -0.1, 0.11);
      add(hammer, sphG(0.024, 8, 6), M('metalLight'), 0, -0.055, 0);
      g.userData.hammer = hammer;
      return g;
    },

    // 13. Maca/cama metálica de hospital com lençol
    hospital_bed(opts = {}) {
      const g = mkGroup('hospital_bed');
      add(g, boxG(0.96, 0.08, 2.04), M('metalGray'), 0, 0.62, 0);
      add(g, boxG(0.88, 0.18, 1.94), M('sheet'), 0, 0.74, 0);
      add(g, boxG(0.56, 0.1, 0.34), M('whitePlastic'), 0, 0.87, -0.7);
      // Grades e cabeceira
      add(g, boxG(0.96, 0.56, 0.05), M('metalLight'), 0, 0.84, -1.0);
      add(g, boxG(0.96, 0.38, 0.05), M('metalLight'), 0, 0.74, 1.0);
      add(g, boxG(0.04, 0.28, 1.1), M('metalLight'), -0.46, 0.86, 0);
      add(g, boxG(0.04, 0.28, 1.1), M('metalLight'), 0.46, 0.86, 0);
      // Pernas e rodízios
      [[-0.44, -0.94], [0.44, -0.94], [-0.44, 0.94], [0.44, 0.94]].forEach(([x, z]) => {
        add(g, cylG(0.028, 0.028, 0.54, 6), M('metalGray'), x, 0.34, z);
        add(g, cylG(0.055, 0.055, 0.04, 8), M('rubber'), x, 0.055, z, 0, 0, Math.PI / 2);
      });
      if (opts.curtain) {
        add(g, plnG(2.0, 1.9), M('curtainGreen'), 0.68, 1.1, 0, 0, Math.PI / 2);
      }
      return g;
    },

    // 14. Gerador portátil industrial com alavanca/medidor
    generator(opts = {}) {
      const g = mkGroup('generator');
      // Base e motor
      add(g, boxG(1.1, 0.08, 0.72), M('metalDark'), 0, 0.04, 0);
      add(g, boxG(0.82, 0.52, 0.54), M('red'), 0, 0.34, 0);
      add(g, boxG(0.76, 0.14, 0.5), M('metalDark'), 0, 0.67, 0);
      // Gaiola tubular amarela
      [[-0.52, -0.33], [0.52, -0.33], [-0.52, 0.33], [0.52, 0.33]].forEach(([x, z]) => {
        add(g, cylG(0.026, 0.026, 0.82, 6), M('yellow'), x, 0.44, z);
      });
      add(g, boxG(1.08, 0.05, 0.05), M('yellow'), 0, 0.84, -0.33);
      add(g, boxG(1.08, 0.05, 0.05), M('yellow'), 0, 0.84, 0.33);
      add(g, boxG(0.05, 0.05, 0.7), M('yellow'), -0.52, 0.84, 0);
      add(g, boxG(0.05, 0.05, 0.7), M('yellow'), 0.52, 0.84, 0);
      // Painel, medidor e luz piloto
      add(g, boxG(0.28, 0.3, 0.04), M('metalDark'), 0.42, 0.42, 0.04, 0, Math.PI / 2);
      add(g, sphG(0.032, 8, 6), opts.on ? M('greenEmit') : M('redEmit'), 0.45, 0.48, 0.06);
      const lever = new THREE.Group();
      lever.position.set(0.45, 0.36, -0.06);
      add(lever, boxG(0.04, 0.18, 0.04), M('metalLight'), 0, 0.08, 0);
      add(lever, boxG(0.07, 0.05, 0.07), M('red'), 0, 0.17, 0);
      lever.rotation.x = opts.on ? -0.5 : 0.5;
      g.add(lever);
      g.userData.lever = lever;
      return g;
    },

    // 15. Gôndola alta de supermercado com caixas sem marca
    market_shelf(opts = {}) {
      const g = mkGroup('market_shelf');
      const w = opts.width || 2.8;
      const h = opts.height || 2.3;
      add(g, boxG(w, h, 0.06), M('whitePlastic'), 0, h / 2, 0);
      const boxColors = [0xd64538, 0x3b72bf, 0xe0b42c, 0x3d9957, 0xd97d29, 0xdfd8c8];
      const levels = [0.22, 0.72, 1.22, 1.72, 2.15];
      levels.forEach((y, li) => {
        add(g, boxG(w, 0.04, 0.88), M('metalGray'), 0, y, 0);
        if (li < levels.length - 1) {
          for (let side of [-1, 1]) {
            for (let ix = -1.1; ix <= 1.15; ix += 0.38) {
              const ci = Math.abs(Math.round((ix + 2) * 3 + li * 5 + (side > 0 ? 1 : 0))) % boxColors.length;
              const bh = 0.24 + ((ci % 3) * 0.06);
              add(g, boxG(0.26, bh, 0.22), colorMat(boxColors[ci], 0.7), ix, y + 0.02 + bh / 2, side * 0.25);
            }
          }
        }
      });
      return g;
    },

    // 16. Freezer horizontal com vidro frio
    freezer() {
      const g = mkGroup('freezer');
      add(g, boxG(2.2, 0.86, 0.96), M('whitePlastic'), 0, 0.43, 0);
      add(g, boxG(2.02, 0.04, 0.78), M('coldGlow'), 0, 0.845, 0);
      add(g, boxG(2.12, 0.04, 0.86), M('glass'), 0, 0.9, 0);
      add(g, boxG(2.24, 0.08, 0.08), M('blue'), 0, 0.86, 0.48);
      add(g, boxG(2.24, 0.08, 0.08), M('blue'), 0, 0.86, -0.48);
      return g;
    },

    // 17. Porta de madeira de apartamento (opts.color para porta colorida do M21!)
    apt_door(opts = {}) {
      const g = mkGroup('apt_door');
      const doorMat = opts.color ? colorMat(opts.color, 0.62, 0.06) : M('wood');
      // Batente
      add(g, boxG(0.1, 2.25, 0.16), M('woodDark'), -0.52, 1.125, 0);
      add(g, boxG(0.1, 2.25, 0.16), M('woodDark'), 0.52, 1.125, 0);
      add(g, boxG(1.14, 0.12, 0.18), M('woodDark'), 0, 2.25, 0);
      // Folha
      const leaf = add(g, boxG(0.94, 2.18, 0.06), doorMat, 0, 1.09, 0);
      // Olho mágico e maçaneta
      add(g, cylG(0.025, 0.025, 0.08, 10), M('brass'), 0, 1.56, 0.01, Math.PI / 2);
      add(g, sphG(0.036, 8, 6), M('brass'), 0.34, 1.0, 0.06);
      // Capacho
      if (opts.mat !== false) {
        add(g, boxG(0.76, 0.02, 0.44), M('cork'), 0, 0.01, 0.32);
      }
      g.userData.leaf = leaf;
      return g;
    },

    // 18. Ônibus de rodoviária iluminado por dentro
    night_bus(opts = {}) {
      const g = mkGroup('night_bus');
      const bodyM = opts.color ? colorMat(opts.color, 0.45, 0.25) : M('ivory');
      // Carroceria
      add(g, boxG(2.55, 2.55, 9.2), bodyM, 0, 1.72, 0);
      add(g, boxG(2.58, 0.36, 9.22), M('blue'), 0, 1.05, 0);
      // Janelas laterais iluminadas (interior quente sem motorista)
      add(g, boxG(2.6, 0.92, 7.6), M('warmGlow'), 0, 2.18, -0.35);
      // Pilares das janelas
      for (let z = -3.8; z <= 3.1; z += 1.38) {
        add(g, boxG(2.63, 0.96, 0.14), bodyM, 0, 2.18, z);
      }
      // Para-brisa e letreiro
      add(g, boxG(2.26, 1.06, 0.08), M('glass'), 0, 2.1, 4.62);
      add(g, boxG(1.5, 0.24, 0.08), M('orangeEmit'), 0, 2.78, 4.62);
      // Faróis e lanternas
      add(g, boxG(0.36, 0.2, 0.08), M('warmGlow'), -0.86, 0.92, 4.62);
      add(g, boxG(0.36, 0.2, 0.08), M('warmGlow'), 0.86, 0.92, 4.62);
      add(g, boxG(0.32, 0.2, 0.08), M('redEmit'), -0.92, 1.02, -4.62);
      add(g, boxG(0.32, 0.2, 0.08), M('redEmit'), 0.92, 1.02, -4.62);
      // Rodas
      [[-1.24, 2.8], [1.24, 2.8], [-1.24, -2.5], [1.24, -2.5]].forEach(([x, z]) => {
        add(g, cylG(0.5, 0.5, 0.3, 14), M('rubber'), x, 0.5, z, 0, 0, Math.PI / 2);
        add(g, cylG(0.28, 0.28, 0.32, 8), M('metalLight'), x, 0.5, z, 0, 0, Math.PI / 2);
      });
      return g;
    },

    // 19. Turbina gigante de usina hidrelétrica
    turbine() {
      const g = mkGroup('turbine');
      add(g, cylG(2.1, 2.35, 1.1, 18), M('metalDark'), 0, 0.55, 0);
      add(g, cylG(1.65, 1.85, 2.4, 16), M('metalGray'), 0, 2.3, 0);
      add(g, torG(1.9, 0.22, 8, 20), M('copper'), 0, 1.5, 0, Math.PI / 2);
      add(g, torG(1.75, 0.16, 8, 20), M('yellow'), 0, 3.35, 0, Math.PI / 2);
      const rotor = new THREE.Group();
      rotor.position.set(0, 3.8, 0);
      add(rotor, cylG(0.6, 0.6, 1.2, 12), M('metalLight'), 0, 0, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(rotor, boxG(0.22, 0.9, 1.55), M('metalDark'), Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85, 0, -a, 0);
      }
      g.add(rotor);
      g.userData.rotor = rotor;
      return g;
    },

    // 20. Transformador industrial cinza com aletas
    transformer() {
      const g = mkGroup('transformer');
      add(g, boxG(2.2, 0.2, 1.6), M('concrete'), 0, 0.1, 0);
      add(g, boxG(1.7, 1.8, 1.15), M('metalGray'), 0, 1.1, 0);
      // Aletas laterais
      for (let x = -0.68; x <= 0.7; x += 0.22) {
        add(g, boxG(0.05, 1.45, 0.3), M('metalDark'), x, 1.1, 0.72);
        add(g, boxG(0.05, 1.45, 0.3), M('metalDark'), x, 1.1, -0.72);
      }
      // Tanque expansor superior e buchas de porcelana
      add(g, cylG(0.32, 0.32, 1.5, 12), M('metalGray'), 0, 2.45, -0.18, 0, 0, Math.PI / 2);
      [-0.5, 0, 0.5].forEach(x => {
        add(g, cylG(0.09, 0.13, 0.68, 10), M('porcelain'), x, 2.34, 0.26);
        add(g, cylG(0.16, 0.16, 0.06, 10), M('porcelain'), x, 2.25, 0.26);
        add(g, cylG(0.14, 0.14, 0.06, 10), M('porcelain'), x, 2.44, 0.26);
      });
      return g;
    },

    // 21. Isolador de porcelana marrom em discos empilhados
    porcelain_insulator(opts = {}) {
      const g = mkGroup('porcelain_insulator');
      add(g, boxG(0.65, 0.16, 0.65), M('metalDark'), 0, 0.08, 0);
      add(g, cylG(0.08, 0.11, 1.6, 10), M('metalGray'), 0, 0.96, 0);
      for (let i = 0; i < 6; i++) {
        add(g, cylG(0.24 - i * 0.012, 0.28 - i * 0.012, 0.11, 14), M('porcelain'), 0, 0.42 + i * 0.21, 0);
      }
      add(g, cylG(0.05, 0.05, 0.22, 8), M('brass'), 0, 1.82, 0);
      const lever = new THREE.Group();
      lever.position.set(0, 1.85, 0);
      add(lever, boxG(0.06, 0.06, 0.68), M('copper'), 0, 0, 0.34);
      lever.rotation.x = opts.open ? -0.75 : 0;
      g.add(lever);
      g.userData.lever = lever;
      return g;
    },

    // 22. Grade de arame de subestação
    wire_fence(opts = {}) {
      const g = mkGroup('wire_fence');
      const w = opts.width || 3.6;
      const h = opts.height || 2.4;
      add(g, cylG(0.05, 0.05, h + 0.3, 8), M('metalGray'), -w / 2, (h + 0.3) / 2, 0);
      add(g, cylG(0.05, 0.05, h + 0.3, 8), M('metalGray'), 0, (h + 0.3) / 2, 0);
      add(g, cylG(0.05, 0.05, h + 0.3, 8), M('metalGray'), w / 2, (h + 0.3) / 2, 0);
      add(g, boxG(w, 0.05, 0.05), M('metalGray'), 0, h, 0);
      add(g, plnG(w, h), M('wireMesh'), 0, h / 2, 0);
      // Fio superior inclinado
      add(g, boxG(w, 0.025, 0.025), M('metalLight'), 0, h + 0.22, 0.14);
      return g;
    },

    // 23. Barraca de feira com lona listrada (+ tacho se opts.fire)
    market_stall(opts = {}) {
      const g = mkGroup('market_stall');
      const awningM = stdMat(`awning:${opts.stripe || 'red'}`, {
        map: getAwningTex(opts.stripe === 'blue' ? '#265c9e' : opts.stripe === 'green' ? '#2b7d45' : '#a62d26'),
        side: THREE.DoubleSide,
        roughness: 0.85
      });
      // Pés e balcão
      [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]].forEach(([x, z]) => {
        add(g, boxG(0.07, 2.3, 0.07), M('woodLight'), x, 1.15, z);
      });
      add(g, boxG(2.75, 0.06, 1.45), M('wood'), 0, 0.92, 0);
      add(g, boxG(2.75, 0.88, 0.06), M('woodLight'), 0, 0.44, 0.68);
      // Lona listrada inclinada
      add(g, plnG(3.1, 1.95), awningM, 0, 2.35, 0, -Math.PI / 2 + 0.18);
      if (opts.fire) {
        add(g, cylG(0.36, 0.28, 0.24, 12), M('metalDark'), 0, 1.07, 0.12);
        const flame = new THREE.Group();
        flame.position.set(0, 1.24, 0.12);
        add(flame, coneG(0.24, 0.56, 7), M('orangeEmit'), 0, 0.22, 0);
        add(flame, coneG(0.14, 0.34, 6), M('yellowEmit'), 0, 0.14, 0);
        g.add(flame);
        g.userData.flame = flame;
      } else {
        // Caixotes de feira sobre o balcão
        add(g, boxG(0.62, 0.22, 0.42), M('woodLight'), -0.6, 1.06, 0.12);
        add(g, boxG(0.62, 0.22, 0.42), M('woodLight'), 0.6, 1.06, 0.12);
      }
      return g;
    },

    // 24. Estante de fitas VHS coloridas
    vhs_shelf() {
      const g = mkGroup('vhs_shelf');
      add(g, boxG(1.8, 2.1, 0.36), M('woodDark'), 0, 1.05, 0);
      const cols = [0x1c1c20, 0x2c4b8f, 0x9e2929, 0xd4a62a, 0x2d7a47, 0x6b3a82];
      for (let r = 0; r < 4; r++) {
        const y = 0.26 + r * 0.48;
        add(g, boxG(1.74, 0.04, 0.38), M('wood'), 0, y, 0.02);
        for (let i = 0; i < 12; i++) {
          const x = -0.76 + i * 0.138;
          const ci = (r * 5 + i) % cols.length;
          add(g, boxG(0.095, 0.26, 0.22), colorMat(cols[ci], 0.55), x, y + 0.15, 0.08);
        }
      }
      return g;
    },

    // 25. TV de tubo sobre rack de madeira
    crt_tv() {
      const g = mkGroup('crt_tv');
      add(g, boxG(1.06, 0.66, 0.56), M('wood'), 0, 0.33, 0);
      add(g, boxG(0.96, 0.06, 0.5), M('woodDark'), 0, 0.22, 0.03);
      add(g, boxG(0.76, 0.62, 0.52), M('rubber'), 0, 0.97, -0.02);
      const scr = add(g, plnG(0.58, 0.46), M('tvStatic'), -0.04, 0.99, 0.244);
      add(g, boxG(0.08, 0.42, 0.02), M('metalDark'), 0.3, 0.98, 0.242);
      // Antena em V
      add(g, cylG(0.008, 0.01, 0.52, 6), M('metalLight'), -0.1, 1.48, -0.04, 0, 0, 0.45);
      add(g, cylG(0.008, 0.01, 0.52, 6), M('metalLight'), 0.1, 1.48, -0.04, 0, 0, -0.45);
      g.userData.screen = scr;
      return g;
    },

    // 26. Tubo colorido desbotado de parquinho
    play_tube(opts = {}) {
      const g = mkGroup('play_tube');
      const len = opts.length || 3.2;
      const col = opts.color || 0xc25b4a;
      const bodyM = stdMat(`playTube:${col}`, { color: col, roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide });
      add(g, cylG(0.62, 0.62, len, 14, true), bodyM, 0, 1.15, 0, 0, 0, Math.PI / 2);
      [-len * 0.45, 0, len * 0.45].forEach(x => {
        add(g, torG(0.64, 0.06, 8, 16), M('yellow'), x, 1.15, 0, 0, Math.PI / 2);
      });
      add(g, cylG(0.08, 0.08, 0.62, 8), M('metalDark'), -len * 0.36, 0.31, 0);
      add(g, cylG(0.08, 0.08, 0.62, 8), M('metalDark'), len * 0.36, 0.31, 0);
      return g;
    },

    // 27. Piscina de bolinhas coloridas
    ball_pit(opts = {}) {
      const g = mkGroup('ball_pit');
      const w = opts.width || 2.8;
      add(g, boxG(w, 0.08, w), M('rubber'), 0, 0.04, 0);
      add(g, boxG(w, 0.62, 0.18), M('blue'), 0, 0.31, -w / 2 + 0.09);
      add(g, boxG(w, 0.62, 0.18), M('blue'), 0, 0.31, w / 2 - 0.09);
      add(g, boxG(0.18, 0.62, w - 0.36), M('red'), -w / 2 + 0.09, 0.31, 0);
      add(g, boxG(0.18, 0.62, w - 0.36), M('red'), w / 2 - 0.09, 0.31, 0);
      const bCols = [0xc93b2b, 0x2b6ec9, 0xd4b226, 0x2fa354, 0xc95ba8];
      for (let ix = -1.0; ix <= 1.01; ix += 0.36) {
        for (let iz = -1.0; iz <= 1.01; iz += 0.36) {
          const ci = Math.abs(Math.round((ix + 2) * 7 + (iz + 2) * 3)) % bCols.length;
          const oy = 0.24 + ((ci % 2) * 0.08);
          add(g, sphG(0.14, 7, 6), colorMat(bCols[ci], 0.45), ix, oy, iz);
        }
      }
      return g;
    },

    // 28. Telefone de disco antigo em mesa
    rotary_phone(opts = {}) {
      const g = mkGroup('rotary_phone');
      const baseY = opts.withTable !== false ? 0.78 : 0;
      if (opts.withTable !== false) {
        add(g, boxG(0.76, 0.05, 0.56), M('wood'), 0, 0.755, 0);
        [[-0.32, -0.22], [0.32, -0.22], [-0.32, 0.22], [0.32, 0.22]].forEach(([x, z]) => {
          add(g, boxG(0.05, 0.75, 0.05), M('woodDark'), x, 0.375, z);
        });
      }
      const pMat = opts.color ? colorMat(opts.color, 0.4) : M('red');
      add(g, boxG(0.24, 0.14, 0.22), pMat, 0, baseY + 0.07, 0);
      add(g, cylG(0.072, 0.072, 0.025, 14), M('ivory'), 0, baseY + 0.12, 0.085, 0.75, 0, 0);
      const handset = new THREE.Group();
      handset.position.set(0, baseY + 0.18, -0.02);
      add(handset, boxG(0.28, 0.045, 0.055), pMat, 0, 0, 0);
      add(handset, sphG(0.042, 8, 6), pMat, -0.14, -0.015, 0);
      add(handset, sphG(0.042, 8, 6), pMat, 0.14, -0.015, 0);
      g.add(handset);
      g.userData.handset = handset;
      return g;
    },

    // 29. Painel telefônico com centenas de furos/fios
    jack_panel() {
      const g = mkGroup('jack_panel');
      add(g, boxG(2.4, 2.5, 0.26), M('metalDark'), 0, 1.25, 0);
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 10; c++) {
          const x = -0.95 + c * 0.21;
          const y = 0.65 + r * 0.28;
          add(g, cylG(0.022, 0.022, 0.04, 6), (r + c) % 5 === 0 ? M('yellowEmit') : M('brass'), x, y, 0.14, Math.PI / 2);
        }
      }
      // Cabos pendurados
      [-0.7, -0.25, 0.25, 0.7].forEach((x, i) => {
        add(g, torG(0.26, 0.022, 6, 12, Math.PI), i % 2 === 0 ? M('rubber') : M('red'), x, 0.72 + (i % 2) * 0.24, 0.18, 0, 0, Math.PI);
      });
      return g;
    },

    // 30. Esteira de lâmpadas
    bulb_conveyor() {
      const g = mkGroup('bulb_conveyor');
      add(g, boxG(3.6, 0.14, 0.72), M('metalDark'), 0, 0.88, 0);
      add(g, boxG(3.52, 0.05, 0.62), M('rubber'), 0, 0.96, 0);
      [-1.5, 0, 1.5].forEach(x => {
        add(g, boxG(0.08, 0.85, 0.08), M('metalGray'), x, 0.425, -0.28);
        add(g, boxG(0.08, 0.85, 0.08), M('metalGray'), x, 0.425, 0.28);
      });
      const bulbs = [];
      for (let i = 0; i < 6; i++) {
        const x = -1.35 + i * 0.54;
        const b = add(g, sphG(0.09, 8, 8), i === 3 ? M('warmGlow') : M('glass'), x, 1.12, 0);
        add(b, cylG(0.036, 0.04, 0.06, 8), M('brass'), 0, -0.1, 0);
        bulbs.push(b);
      }
      g.userData.bulbs = bulbs;
      return g;
    },

    // 31. Bulbo incandescente gigante aceso (1 PointLight se opts.light !== false)
    giant_bulb(opts = {}) {
      const g = mkGroup('giant_bulb');
      add(g, cylG(0.75, 0.85, 0.3, 14), M('metalDark'), 0, 0.15, 0);
      add(g, cylG(0.55, 0.62, 0.9, 14), M('brass'), 0, 0.75, 0);
      add(g, sphG(1.15, 16, 14), M('warmGlow'), 0, 2.05, 0);
      add(g, torG(0.32, 0.04, 6, 12), M('orangeEmit'), 0, 2.0, 0);
      addLightIfAllowed(g, opts, 0xffd27a, 1.8, 16, 0, 2.2, 0);
      return g;
    },

    // 32. Poste de concreto com cruzeta e fios
    utility_pole(opts = {}) {
      const g = mkGroup('utility_pole');
      const h = opts.height || 6.5;
      add(g, cylG(0.14, 0.22, h, 8), M('concrete'), 0, h / 2, 0);
      add(g, boxG(2.4, 0.14, 0.14), M('wood'), 0, h - 0.65, 0);
      [-0.95, 0, 0.95].forEach(x => {
        add(g, cylG(0.06, 0.08, 0.22, 8), M('porcelain'), x, h - 0.48, 0);
        add(g, cylG(0.015, 0.015, 3.6, 6), M('rubber'), x, h - 0.38, 1.8, Math.PI / 2);
      });
      return g;
    },

    // 33. Transformador cilíndrico de poste
    pole_transformer(opts = {}) {
      const g = mkGroup('pole_transformer');
      add(g, cylG(0.42, 0.42, 1.15, 12), M('metalGray'), 0, 0.68, 0);
      add(g, cylG(0.46, 0.46, 0.08, 12), M('metalDark'), 0, 1.26, 0);
      [-0.18, 0, 0.18].forEach(x => add(g, cylG(0.045, 0.06, 0.28, 8), M('porcelain'), x, 1.44, 0));
      add(g, boxG(0.12, 0.45, 0.26), M('metalDark'), 0, 0.72, -0.46);
      const ind = add(g, sphG(0.06, 8, 6), opts.on ? M('greenEmit') : M('orangeEmit'), 0, 0.92, 0.44);
      const lever = new THREE.Group();
      lever.position.set(0.42, 0.68, 0);
      add(lever, boxG(0.05, 0.34, 0.05), M('yellow'), 0, 0.16, 0);
      lever.rotation.z = opts.on ? -0.4 : 0.4;
      g.add(lever);
      g.userData.indicator = ind;
      g.userData.lever = lever;
      return g;
    },

    // 34. Fogueira alta de festa junina (1 PointLight se opts.light !== false)
    bonfire(opts = {}) {
      const g = mkGroup('bonfire');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        add(g, cylG(0.09, 0.11, 1.35, 7), M('woodDark'), Math.cos(a) * 0.26, 0.52, Math.sin(a) * 0.26, Math.sin(a) * 0.48, 0, -Math.cos(a) * 0.48);
      }
      const flame = new THREE.Group();
      flame.position.set(0, 0.65, 0);
      add(flame, coneG(0.46, 1.45, 7), M('orangeEmit'), 0, 0.62, 0);
      add(flame, coneG(0.28, 0.92, 6), M('yellowEmit'), 0, 0.4, 0);
      g.add(flame);
      g.userData.flame = flame;
      addLightIfAllowed(g, opts, 0xff8c2e, 1.9, 15, 0, 1.5, 0);
      return g;
    },

    // 35. Cordão de bandeirinhas coloridas juninas
    bunting_flags(opts = {}) {
      const g = mkGroup('bunting_flags');
      const w = opts.width || 6.0;
      const cols = [0xd6362b, 0xe8c426, 0x2b6ec9, 0x2e9c4a, 0xe07524, 0xd44ea1];
      add(g, cylG(0.014, 0.014, w, 6), M('rubber'), 0, 0, 0, 0, 0, Math.PI / 2);
      const count = Math.max(6, Math.floor(w / 0.48));
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1) - 0.5;
        const x = t * (w - 0.3);
        const sag = -Math.sin((t + 0.5) * Math.PI) * 0.35;
        add(g, coneG(0.14, 0.3, 3), colorMat(cols[i % cols.length], 0.8), x, sag - 0.16, 0, 0, 0, Math.PI);
      }
      return g;
    },

    // 36. Disjuntor gigante com alavanca animável userData.lever
    giant_breaker(opts = {}) {
      const g = mkGroup('giant_breaker');
      add(g, boxG(1.3, 2.3, 0.62), M('metalDark'), 0, 1.15, 0);
      add(g, boxG(1.1, 2.0, 0.14), M('rubber'), 0, 1.15, 0.32);
      // Barramentos de cobre no topo
      [-0.36, 0, 0.36].forEach(x => add(g, boxG(0.14, 0.72, 0.08), M('copper'), x, 2.6, -0.04));
      // Plaquinha numérica
      const num = opts.index || opts.label || '1';
      add(g, plnG(0.46, 0.3), basicMat(`brkPlate:${num}`, { map: getPlateTex(num) }), 0, 1.92, 0.398);
      // Alavanca gigante animável
      const lever = new THREE.Group();
      lever.position.set(0, 1.18, 0.39);
      add(lever, boxG(0.18, 0.68, 0.14), M('metalGray'), 0, 0.32, 0.18);
      add(lever, boxG(0.72, 0.16, 0.18), opts.on ? M('greenEmit') : M('red'), 0, 0.64, 0.24);
      lever.rotation.x = opts.on ? -0.52 : 0.65;
      g.add(lever);
      g.userData.lever = lever;
      return g;
    },

    // 37. Chave de cabo/alavanca de parede
    breaker_lever(opts = {}) {
      const g = mkGroup('breaker_lever');
      add(g, boxG(0.42, 0.64, 0.22), M('metalGray'), 0, 0, 0);
      add(g, boxG(0.32, 0.52, 0.05), M('metalDark'), 0, 0, 0.12);
      const ind = add(g, sphG(0.036, 8, 6), opts.on ? M('greenEmit') : M('redEmit'), 0, 0.2, 0.16);
      const lever = new THREE.Group();
      lever.position.set(0, 0, 0.14);
      add(lever, boxG(0.06, 0.28, 0.06), M('metalLight'), 0, 0.13, 0.05);
      add(lever, boxG(0.22, 0.06, 0.06), M('red'), 0, 0.26, 0.08);
      lever.rotation.x = opts.on ? -0.6 : 0.6;
      g.add(lever);
      g.userData.lever = lever;
      g.userData.indicator = ind;
      return g;
    },

    // 38. Mini extensão de 3 tomadas no chão (portal para camada 2/3!)
    mini_regua(opts = {}) {
      const g = mkGroup('mini_regua');
      add(g, boxG(0.92, 0.11, 0.28), M('ivory'), 0, 0.055, 0);
      // 3 tomadas brasileiras (rebaixo + 3 furos em triângulo)
      [-0.24, 0.04, 0.32].forEach(x => {
        add(g, cylG(0.072, 0.072, 0.015, 6), M('metalLight'), x, 0.112, 0);
        add(g, cylG(0.014, 0.014, 0.02, 6), M('rubber'), x - 0.032, 0.118, -0.012);
        add(g, cylG(0.014, 0.014, 0.02, 6), M('rubber'), x + 0.032, 0.118, -0.012);
        add(g, cylG(0.014, 0.014, 0.02, 6), M('rubber'), x, 0.118, 0.025);
      });
      // Botão neon vermelho
      add(g, boxG(0.07, 0.04, 0.1), opts.off ? M('red') : M('redEmit'), -0.4, 0.115, 0);
      // Cabo preto saindo
      add(g, cylG(0.022, 0.022, 0.65, 8), M('rubber'), -0.78, 0.024, 0, 0, 0, Math.PI / 2);
      return g;
    },

    // 39. Porta de terra verde com fio verde e amarelo no chão (1 PointLight se opts.light !== false)
    ground_door(opts = {}) {
      const g = mkGroup('ground_door');
      // Batente e folha verde
      add(g, boxG(0.14, 2.55, 0.26), M('metalDark'), -0.72, 1.275, 0);
      add(g, boxG(0.14, 2.55, 0.26), M('metalDark'), 0.72, 1.275, 0);
      add(g, boxG(1.58, 0.18, 0.28), M('metalDark'), 0, 2.56, 0);
      const leaf = add(g, boxG(1.3, 2.46, 0.1), M('greenGround'), 0, 1.23, 0);
      add(g, plnG(0.62, 0.62), basicMat('groundSym', { map: getGroundSymbolTex() }), 0, 1.56, 0.058);
      add(g, boxG(0.08, 0.34, 0.08), M('brass'), 0.46, 1.1, 0.08);
      // Luz piloto verde
      add(g, sphG(0.09, 10, 8), M('greenEmit'), 0, 2.74, 0.12);
      // Fio verde e amarelo no chão apontando para a porta
      add(g, boxG(0.07, 0.03, 3.2), M('earthWire'), 0, 0.015, 1.65);
      for (let z = 0.35; z <= 3.0; z += 0.42) {
        add(g, boxG(0.075, 0.034, 0.14), M('earthStripe'), 0, 0.017, z);
      }
      addLightIfAllowed(g, opts, 0x3dff77, 1.4, 12, 0, 2.1, 0.85);
      g.userData.leaf = leaf;
      return g;
    },

    // 40. Bandeja aérea de cabos
    cable_tray(opts = {}) {
      const g = mkGroup('cable_tray');
      const len = opts.length || 3.6;
      add(g, boxG(len, 0.04, 0.68), M('metalGray'), 0, 0, 0);
      add(g, boxG(len, 0.14, 0.04), M('metalDark'), 0, 0.07, -0.32);
      add(g, boxG(len, 0.14, 0.04), M('metalDark'), 0, 0.07, 0.32);
      add(g, cylG(0.04, 0.04, len, 7), M('rubber'), 0, 0.06, -0.14, 0, 0, Math.PI / 2);
      add(g, cylG(0.035, 0.035, len, 7), M('blue'), 0, 0.055, 0.04, 0, 0, Math.PI / 2);
      add(g, cylG(0.032, 0.032, len, 7), M('red'), 0, 0.055, 0.18, 0, 0, Math.PI / 2);
      return g;
    },

    // 41. Bobina de madeira com cabo
    cable_coil() {
      const g = mkGroup('cable_coil');
      add(g, cylG(0.56, 0.56, 0.07, 14), M('woodLight'), 0, 0.56, -0.28, Math.PI / 2);
      add(g, cylG(0.56, 0.56, 0.07, 14), M('woodLight'), 0, 0.56, 0.28, Math.PI / 2);
      add(g, cylG(0.4, 0.4, 0.52, 14), M('rubber'), 0, 0.56, 0, Math.PI / 2);
      return g;
    },

    // 42. Mesa de escritório
    office_desk() {
      const g = mkGroup('office_desk');
      add(g, boxG(1.5, 0.06, 0.78), M('wood'), 0, 0.75, 0);
      add(g, boxG(0.42, 0.72, 0.72), M('metalGray'), 0.48, 0.36, 0);
      add(g, boxG(0.06, 0.72, 0.72), M('metalDark'), -0.68, 0.36, 0);
      add(g, boxG(0.28, 0.04, 0.34), M('paper'), -0.24, 0.795, 0.05, 0, 0.18, 0);
      return g;
    },

    // 43. Armário de aço
    steel_locker() {
      const g = mkGroup('steel_locker');
      add(g, boxG(0.84, 1.95, 0.52), M('metalGray'), 0, 0.975, 0);
      add(g, boxG(0.02, 1.9, 0.04), M('metalDark'), 0, 0.975, 0.26);
      [-0.22, 0.22].forEach(x => {
        add(g, boxG(0.22, 0.03, 0.02), M('metalDark'), x, 1.65, 0.268);
        add(g, boxG(0.22, 0.03, 0.02), M('metalDark'), x, 1.56, 0.268);
        add(g, boxG(0.03, 0.12, 0.04), M('metalLight'), x > 0 ? 0.09 : -0.09, 1.05, 0.27);
      });
      return g;
    },

    // 44. Mural de cortiça
    cork_notice() {
      const g = mkGroup('cork_notice');
      add(g, boxG(1.5, 1.05, 0.06), M('woodDark'), 0, 0, 0);
      add(g, plnG(1.38, 0.93), M('cork'), 0, 0, 0.034);
      const noteCols = [0xede6cf, 0xf2e088, 0xd4e8f0, 0xf0c9b8];
      [[-0.42, 0.2], [-0.08, 0.14], [0.34, 0.22], [-0.28, -0.22], [0.18, -0.18]].forEach(([x, y], i) => {
        add(g, plnG(0.22, 0.26), colorMat(noteCols[i % noteCols.length], 0.9), x, y, 0.04, 0, 0, (i - 2) * 0.08);
      });
      return g;
    },

    // 45. Tambor de fogo
    fire_barrel() {
      const g = mkGroup('fire_barrel');
      add(g, cylG(0.32, 0.32, 0.92, 12), M('metalDark'), 0, 0.46, 0);
      add(g, torG(0.33, 0.02, 6, 12), M('metalGray'), 0, 0.28, 0, Math.PI / 2);
      add(g, torG(0.33, 0.02, 6, 12), M('metalGray'), 0, 0.66, 0, Math.PI / 2);
      const flame = new THREE.Group();
      flame.position.set(0, 0.92, 0);
      add(flame, coneG(0.22, 0.48, 6), M('orangeEmit'), 0, 0.2, 0);
      add(flame, coneG(0.12, 0.28, 6), M('yellowEmit'), 0, 0.12, 0);
      g.add(flame);
      g.userData.flame = flame;
      return g;
    },

    // 46. Caixote de madeira
    wooden_crate() {
      const g = mkGroup('wooden_crate');
      add(g, boxG(0.76, 0.64, 0.76), M('woodLight'), 0, 0.32, 0);
      add(g, boxG(0.79, 0.06, 0.79), M('wood'), 0, 0.61, 0);
      add(g, boxG(0.79, 0.06, 0.79), M('wood'), 0, 0.03, 0);
      return g;
    },

    // 47. Placa de piso molhado
    wet_floor_sign() {
      const g = mkGroup('wet_floor_sign');
      const m = stdMat('wetSignFace', { map: getWetSignTex(), roughness: 0.55 });
      add(g, boxG(0.38, 0.62, 0.03), m, 0, 0.3, 0.1, -0.22);
      add(g, boxG(0.38, 0.62, 0.03), m, 0, 0.3, -0.1, 0.22);
      return g;
    },

    // 48. Placa de alta tensão
    high_voltage_sign() {
      const g = mkGroup('high_voltage_sign');
      add(g, cylG(0.025, 0.025, 1.5, 6), M('metalDark'), 0, 0.75, 0);
      add(g, boxG(0.46, 0.46, 0.04), stdMat('hvSignFace', { map: getHvSignTex(), roughness: 0.5 }), 0, 1.52, 0.02);
      return g;
    },

    // 49. Caixa de passagem elétrica
    junction_box() {
      const g = mkGroup('junction_box');
      add(g, boxG(0.48, 0.56, 0.2), M('metalGray'), 0, 0, 0);
      add(g, boxG(0.42, 0.5, 0.03), M('metalLight'), 0, 0, 0.105);
      add(g, cylG(0.035, 0.035, 0.6, 8), M('metalDark'), -0.12, 0.52, 0);
      add(g, cylG(0.035, 0.035, 0.6, 8), M('metalDark'), 0.12, -0.52, 0);
      return g;
    },

    // 50. Conjunto de tubos industriais
    pipe_cluster(opts = {}) {
      const g = mkGroup('pipe_cluster');
      const len = opts.length || 3.4;
      [-0.22, 0, 0.22].forEach((x, i) => {
        const mat = i === 1 ? M('copper') : M('metalGray');
        add(g, cylG(0.075, 0.075, len, 10), mat, x, 0.12 + (i % 2) * 0.08, 0, 0, 0, Math.PI / 2);
        add(g, cylG(0.11, 0.11, 0.08, 10), M('metalDark'), x, 0.12 + (i % 2) * 0.08, 0, 0, 0, Math.PI / 2);
      });
      return g;
    },

    // 51. Trecho parado de escada rolante
    escalator_stub() {
      const g = mkGroup('escalator_stub');
      for (let i = 0; i < 6; i++) {
        add(g, boxG(1.3, 0.22, 0.42), M('metalGray'), 0, 0.11 + i * 0.22, -i * 0.36);
      }
      add(g, boxG(0.16, 0.9, 2.5), M('metalLight'), -0.72, 1.05, -0.9, 0.55);
      add(g, boxG(0.16, 0.9, 2.5), M('metalLight'), 0.72, 1.05, -0.9, 0.55);
      add(g, boxG(0.18, 0.08, 2.5), M('rubber'), -0.72, 1.48, -0.9, 0.55);
      add(g, boxG(0.18, 0.08, 2.5), M('rubber'), 0.72, 1.48, -0.9, 0.55);
      return g;
    },

    // 52. Carrinho de supermercado
    shopping_cart(opts = {}) {
      const g = mkGroup('shopping_cart');
      const inner = new THREE.Group();
      add(inner, boxG(0.56, 0.04, 0.86), M('metalLight'), 0, 0.24, 0);
      add(inner, boxG(0.58, 0.44, 0.88), M('wireMesh'), 0, 0.68, 0);
      add(inner, boxG(0.58, 0.05, 0.05), M('red'), 0, 0.98, -0.48);
      [[-0.24, -0.34], [0.24, -0.34], [-0.24, 0.34], [0.24, 0.34]].forEach(([x, z]) => {
        add(inner, cylG(0.06, 0.06, 0.04, 8), M('rubber'), x, 0.06, z, 0, 0, Math.PI / 2);
      });
      if (opts.tipped) {
        inner.rotation.z = Math.PI / 2;
        inner.position.y = 0.28;
      }
      g.add(inner);
      return g;
    },

    // 53. Monitor cardíaco
    heart_monitor() {
      const g = mkGroup('heart_monitor');
      add(g, boxG(0.52, 0.06, 0.46), M('metalDark'), 0, 0.08, 0);
      add(g, cylG(0.032, 0.032, 1.08, 8), M('metalLight'), 0, 0.62, 0);
      add(g, boxG(0.46, 0.36, 0.28), M('ivory'), 0, 1.32, 0);
      const scrM = stdMat('ecgScreenMat', { map: getEcgTex(), emissiveMap: getEcgTex(), emissive: 0x3dff88, emissiveIntensity: 1.2 });
      const scr = add(g, plnG(0.36, 0.26), scrM, 0, 1.33, 0.145);
      g.userData.screen = scr;
      return g;
    },

    // 54. Cortina hospitalar / biombo
    curtain_divider() {
      const g = mkGroup('curtain_divider');
      [-0.95, 0, 0.95].forEach(x => add(g, cylG(0.025, 0.025, 2.0, 6), M('metalLight'), x, 1.0, 0));
      add(g, boxG(1.94, 0.04, 0.04), M('metalLight'), 0, 1.98, 0);
      add(g, plnG(1.88, 1.65), M('curtainGreen'), 0, 1.08, 0);
      return g;
    },

    // 55. Placa de plataforma de rodoviária
    bus_sign(opts = {}) {
      const g = mkGroup('bus_sign');
      add(g, cylG(0.045, 0.045, 2.8, 8), M('metalDark'), 0, 1.4, 0);
      add(g, boxG(0.86, 0.36, 0.08), M('blue'), 0, 2.65, 0);
      add(g, plnG(0.76, 0.28), basicMat(`busPlat:${opts.number || 'P3'}`, { map: getPlateTex(opts.number || 'P3') }), 0, 2.65, 0.045);
      return g;
    },

    // 56. Balcão de lanchonete de rodoviária com estufa acesa
    snackbar_counter() {
      const g = mkGroup('snackbar_counter');
      add(g, boxG(2.4, 0.95, 0.86), M('ivory'), 0, 0.475, 0);
      add(g, boxG(2.46, 0.06, 0.92), M('granilite'), 0, 0.98, 0);
      // Estufa de vidro quente
      add(g, boxG(0.92, 0.56, 0.54), M('glass'), -0.45, 1.29, 0.05);
      add(g, boxG(0.88, 0.04, 0.48), M('warmGlow'), -0.45, 1.54, 0.05);
      add(g, boxG(0.84, 0.04, 0.46), M('metalLight'), -0.45, 1.26, 0.05);
      add(g, boxG(0.84, 0.04, 0.46), M('metalLight'), -0.45, 1.05, 0.05);
      // Salgados estilizados
      [-0.68, -0.45, -0.22].forEach(x => add(g, sphG(0.065, 7, 6), M('orange'), x, 1.32, 0.05));
      return g;
    },

    // 57. Tambor de óleo
    oil_drum(opts = {}) {
      const g = mkGroup('oil_drum');
      const m = opts.color ? colorMat(opts.color, 0.62, 0.45) : M('blue');
      add(g, cylG(0.31, 0.31, 0.92, 12), m, 0, 0.46, 0);
      add(g, torG(0.32, 0.018, 6, 12), M('metalDark'), 0, 0.3, 0, Math.PI / 2);
      add(g, torG(0.32, 0.018, 6, 12), M('metalDark'), 0, 0.64, 0, Math.PI / 2);
      return g;
    },

    // 58. Lâmpada pendente de feira/porão
    hanging_lamp() {
      const g = mkGroup('hanging_lamp');
      add(g, cylG(0.012, 0.012, 1.1, 6), M('rubber'), 0, -0.55, 0);
      add(g, coneG(0.22, 0.16, 10), M('metalDark'), 0, -1.1, 0);
      add(g, sphG(0.085, 8, 8), M('warmGlow'), 0, -1.2, 0);
      return g;
    },

    // 59. Placa de rua/sinalização
    street_sign() {
      const g = mkGroup('street_sign');
      add(g, cylG(0.036, 0.036, 2.7, 8), M('metalGray'), 0, 1.35, 0);
      add(g, boxG(0.95, 0.26, 0.04), M('blue'), 0.24, 2.52, 0);
      return g;
    },

    // 60. Cone de segurança
    safety_cone() {
      const g = mkGroup('safety_cone');
      add(g, boxG(0.38, 0.04, 0.38), M('rubber'), 0, 0.02, 0);
      add(g, coneG(0.15, 0.68, 10), M('orange'), 0, 0.36, 0);
      add(g, cylG(0.075, 0.095, 0.1, 10), M('whitePlastic'), 0, 0.42, 0);
      return g;
    },

    // 61. Balde de tinta
    paint_bucket() {
      const g = mkGroup('paint_bucket');
      add(g, cylG(0.17, 0.14, 0.34, 12), M('whitePlastic'), 0, 0.17, 0);
      add(g, cylG(0.175, 0.175, 0.035, 12), M('yellow'), 0, 0.34, 0);
      return g;
    },

    // 62. Caixa de papelão
    cardboard_box(opts = {}) {
      const g = mkGroup('cardboard_box');
      const s = opts.scale || 1;
      add(g, boxG(0.56 * s, 0.44 * s, 0.48 * s), M('cardboard'), 0, 0.22 * s, 0);
      add(g, boxG(0.57 * s, 0.015 * s, 0.08 * s), M('tape'), 0, 0.442 * s, 0);
      return g;
    },

    // 63. Rádio portátil antigo
    old_radio_prop() {
      const g = mkGroup('old_radio_prop');
      add(g, boxG(0.36, 0.22, 0.14), M('metalDark'), 0, 0.11, 0);
      add(g, boxG(0.18, 0.14, 0.02), M('metalGray'), -0.07, 0.11, 0.072);
      add(g, boxG(0.12, 0.055, 0.02), M('greenEmit'), 0.1, 0.15, 0.072);
      add(g, cylG(0.008, 0.01, 0.48, 6), M('metalLight'), -0.12, 0.42, -0.03, 0, 0, 0.26);
      return g;
    },

    // 64. Banquinho simples
    stool() {
      const g = mkGroup('stool');
      add(g, cylG(0.2, 0.2, 0.045, 12), M('wood'), 0, 0.48, 0);
      [0, 1, 2, 3].forEach(i => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        add(g, cylG(0.022, 0.018, 0.48, 6), M('woodDark'), Math.cos(a) * 0.12, 0.24, Math.sin(a) * 0.12);
      });
      return g;
    },

    // 65. Banco de porcelana da Régua
    porcelain_bench() {
      const g = mkGroup('porcelain_bench');
      add(g, boxG(2.2, 0.12, 0.56), M('porcelain'), 0, 0.48, 0);
      add(g, cylG(0.16, 0.22, 0.44, 10), M('ivory'), -0.82, 0.22, 0);
      add(g, cylG(0.16, 0.22, 0.44, 10), M('ivory'), 0.82, 0.22, 0);
      return g;
    },

    // 66. Agrupamento de velas
    candle_cluster() {
      const g = mkGroup('candle_cluster');
      const flames = [];
      [[0, 0, 0.34], [-0.12, 0.08, 0.24], [0.14, 0.05, 0.18], [0.02, -0.13, 0.28]].forEach(([x, z, h]) => {
        add(g, cylG(0.036, 0.042, h, 8), M('wax'), x, h / 2, z);
        flames.push(add(g, coneG(0.022, 0.08, 6), M('orangeEmit'), x, h + 0.04, z));
      });
      g.userData.flames = flames;
      return g;
    },

    // 67. Par de tênis pendurado nos fios
    hanging_sneakers() {
      const g = mkGroup('hanging_sneakers');
      add(g, cylG(0.008, 0.008, 0.58, 6), M('whitePlastic'), -0.06, -0.26, 0, 0, 0, 0.18);
      add(g, cylG(0.008, 0.008, 0.54, 6), M('whitePlastic'), 0.06, -0.24, 0, 0, 0, -0.18);
      add(g, boxG(0.12, 0.1, 0.26), M('red'), -0.14, -0.54, 0.04);
      add(g, boxG(0.12, 0.1, 0.26), M('red'), 0.14, -0.5, -0.04);
      return g;
    },

    // 68. Barramento colossal de cobre
    copper_busbar(opts = {}) {
      const g = mkGroup('copper_busbar');
      const h = opts.height || 5.2;
      add(g, boxG(0.28, h, 0.1), M('copper'), 0, h / 2, 0);
      [0.9, 2.6, 4.3].forEach(y => {
        add(g, cylG(0.14, 0.16, 0.22, 10), M('porcelain'), 0, y, -0.16, Math.PI / 2);
      });
      return g;
    }
  };

  // ── Mapa de props por mundo (M01–M24, alinhado com BJ_DATA.worlds) ──
  const WORLD_PROPS = {
    M01: { decor: ['office_desk', 'cardboard_box', 'wet_floor_sign', 'cork_notice', 'stool'], objective: null, ambient: ['hanging_lamp'] },
    M02: { decor: ['cable_coil', 'junction_box', 'pipe_cluster', 'oil_drum', 'safety_cone'], objective: 'breaker_lever', ambient: ['cable_tray', 'hanging_lamp'] },
    M03: { decor: ['crt_pc', 'plastic_chair', 'cardboard_box', 'cork_notice'], objective: 'crt_pc', ambient: ['cable_tray'] },
    M04: { decor: ['mannequin', 'escalator_stub', 'plastic_chair', 'wet_floor_sign'], objective: 'steel_shutter', ambient: ['hanging_lamp'] },
    M05: { decor: ['pool_basin', 'wet_floor_sign', 'stool', 'paint_bucket'], objective: null, ambient: ['pipe_cluster'] },
    M06: { decor: ['parking_pillar', 'old_car', 'safety_cone', 'oil_drum', 'street_sign'], objective: 'old_car', ambient: ['cable_tray'] },
    M07: { decor: ['waiting_bench', 'queue_display', 'office_desk', 'steel_locker', 'cork_notice'], objective: 'ticket_booth', ambient: ['water_fountain'] },
    M08: { decor: ['steel_locker', 'water_fountain', 'school_bell', 'cork_notice', 'stool'], objective: null, ambient: ['cardboard_box'] },
    M09: { decor: ['hospital_bed', 'heart_monitor', 'curtain_divider', 'wet_floor_sign'], objective: 'generator', ambient: ['pipe_cluster'] },
    M10: { decor: ['freezer', 'shopping_cart', 'cardboard_box', 'wet_floor_sign'], objective: 'market_shelf', ambient: ['cable_tray'] },
    M11: { decor: ['apt_door', 'cork_notice', 'paint_bucket', 'safety_cone'], objective: 'apt_door', ambient: ['junction_box'] },
    M12: { decor: ['waiting_bench', 'bus_sign', 'snackbar_counter', 'plastic_chair'], objective: 'night_bus', ambient: ['street_sign'] },
    M13: { decor: ['turbine', 'pipe_cluster', 'oil_drum', 'safety_cone', 'high_voltage_sign'], objective: null, ambient: ['cable_tray'] },
    M14: { decor: ['transformer', 'wire_fence', 'high_voltage_sign', 'cable_coil'], objective: 'porcelain_insulator', ambient: ['utility_pole'] },
    M15: { decor: ['wooden_crate', 'fire_barrel', 'plastic_chair', 'stool'], objective: 'market_stall', ambient: ['hanging_lamp'] },
    M16: { decor: ['crt_tv', 'cardboard_box', 'stool', 'cork_notice'], objective: 'vhs_shelf', ambient: ['hanging_lamp'] },
    M17: { decor: ['play_tube', 'ball_pit', 'safety_cone', 'plastic_chair'], objective: null, ambient: ['bunting_flags'] },
    M18: { decor: ['jack_panel', 'old_radio_prop', 'office_desk', 'stool'], objective: 'rotary_phone', ambient: ['cable_tray'] },
    M19: { decor: ['bulb_conveyor', 'giant_bulb', 'wooden_crate', 'oil_drum'], objective: null, ambient: ['cable_tray', 'hanging_lamp'] },
    M20: { decor: ['copper_busbar', 'cable_coil', 'pipe_cluster', 'junction_box'], objective: null, ambient: ['cable_tray'] },
    M21: { decor: ['crt_tv', 'plastic_chair', 'old_radio_prop', 'stool'], objective: 'apt_door', ambient: ['hanging_lamp'] },
    M22: { decor: ['utility_pole', 'high_voltage_sign', 'wire_fence', 'cable_coil'], objective: 'pole_transformer', ambient: ['hanging_sneakers'] },
    M23: { decor: ['bonfire', 'wooden_crate', 'stool', 'fire_barrel', 'candle_cluster'], objective: null, ambient: ['bunting_flags', 'hanging_lamp'] },
    M24: { decor: ['copper_busbar', 'transformer', 'porcelain_insulator', 'high_voltage_sign', 'porcelain_bench'], objective: 'giant_breaker', ambient: ['cable_tray'] }
  };

  function make(name, opts) {
    const fn = BUILDERS[name];
    if (!fn) {
      if (!warnedUnknown.has(name)) {
        warnedUnknown.add(name);
        console.warn(`[BJ.props] Prop desconhecido: "${name}"`);
      }
      const g = mkGroup(name || 'desconhecido');
      add(g, boxG(0.6, 0.6, 0.6), M('hazard'), 0, 0.3, 0);
      return g;
    }
    return fn(opts || {});
  }

  function list() {
    return Object.keys(BUILDERS);
  }

  function forWorld(worldId) {
    const entry = WORLD_PROPS[worldId];
    if (!entry) {
      return { decor: ['cardboard_box', 'stool', 'wet_floor_sign'], objective: null, ambient: ['hanging_lamp'] };
    }
    return {
      decor: entry.decor.slice(),
      objective: entry.objective,
      ambient: entry.ambient.slice()
    };
  }

  BJ.module('props', { init() {} });
  Object.assign(BJ.props, { make, forWorld, list });
})();
