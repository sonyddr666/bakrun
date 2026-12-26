/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Gerenciador de Mundos, Variantes e Camadas (js/bj-worlds.js)
   Controla entrada/saída de mundos (M01–M24), variantes (V01–V30),
   distâncias (D1–D3), benjamim (fusão), objetivos, porta de terra,
   mini-régua, retorno seguro à Régua e neutralização do base.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const DATA = window.BJ_DATA || {};
  const FALLBACK_WORLD = {
    id: 'M01',
    name: 'Nível Amarelo',
    rule: 'Ensina a lanterna e a volta pela porta de terra.',
    residents: ['E03', 'E01'],
    amp: 10,
    volt: 127,
    watts: 180,
    objective: { type: 'collect', label: 'Coletar 3 pilhas de teste', params: { item: 'pilhas', count: 3 } },
    palette: { wall: 0xd6c865, floor: 0x6b612c, ceiling: 0xd4cfb6, fog: 0x2b2713, light: 0xfff0b0 },
    textures: { wall: 'wallpaper_yellow', floor: 'carpet', ceiling: 'ceiling_tile' },
    maze: { cellSize: 12, extraOpen: 0.2, doorChance: 0.22, mapSize: 96 }
  };

  // Estado interno do módulo
  const visitedCells = new Set();
  let earthDoorPos = null;
  let earthDoorCell = null;
  let earthMarked = false;
  let pendingBuild = null;
  let activeBuildToken = 0;
  let savedBaseEnv = null;
  let loadingEl = null;
  let loadingTimer = null;
  let isEntering = false;
  let lastEscapeWarn = 9999;
  let lastCellSize = 12;

  // Referências para animações de variantes
  let waterMesh = null;
  let snowPoints = null;
  let emberPoints = null;
  let xmasBulbs = [];
  let candleFlames = [];
  let sequenceState = null;
  let targetObjectiveItem = null;
  let activeWorldToken = 0;

  // ── Utilitários locais ──
  function getWorldDef(worldId) {
    return (BJ.data && BJ.data.worldById && BJ.data.worldById[worldId]) || FALLBACK_WORLD;
  }

  function getVariantDef(variantId) {
    if (!variantId || !BJ.data || !Array.isArray(BJ.data.variants)) return null;
    return BJ.data.variants.find(v => v.id === variantId) || null;
  }

  function getDistanceDef(distId) {
    const map = (BJ.data && BJ.data.distances) || {};
    return map[distId] || map.D1 || { id: 'D1', name: 'Perto (0–10 m)', heatMult: 1, deform: 0, rewardMult: 1 };
  }

  function getObjectiveTotal(world) {
    const obj = world && world.objective;
    if (!obj) return 1;
    if (obj.type === 'sequence') {
      return (obj.params && Array.isArray(obj.params.sequence)) ? obj.params.sequence.length : 4;
    }
    if (obj.type === 'escape') return 1;
    return (obj.params && obj.params.count) ? Math.max(1, obj.params.count) : 1;
  }

  function snapMapSize(v) {
    const n = Number(v) || 96;
    return BJ.clamp(Math.round(n / 24) * 24, 72, 288);
  }

  function setSlider(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = String(value);
  }

  function setColorInput(id, hexNum) {
    const el = document.getElementById(id);
    if (!el) return;
    const hex = '#' + (hexNum & 0xffffff).toString(16).padStart(6, '0');
    el.value = hex;
  }

  function getSafeCellSize() {
    const el = document.getElementById('cellSize');
    const v = el ? parseInt(el.value, 10) : lastCellSize;
    return (Number.isFinite(v) && v > 0) ? v : 12;
  }

  function getSafeMapSize() {
    return (typeof MAP_SIZE !== 'undefined' && MAP_SIZE > 0) ? MAP_SIZE : 96;
  }

  function getSafeRowsCols() {
    const cs = getSafeCellSize();
    const ms = getSafeMapSize();
    const r = (typeof gridRows !== 'undefined' && gridRows > 0) ? gridRows : Math.floor((2 * ms) / cs);
    const c = (typeof gridCols !== 'undefined' && gridCols > 0) ? gridCols : Math.floor((2 * ms) / cs);
    return { rows: Math.max(4, r), cols: Math.max(4, c), cellSize: cs, mapSize: ms };
  }

  function cellCenter(r, c, cellSize, mapSize) {
    return {
      x: c * cellSize - mapSize + cellSize / 2,
      z: r * cellSize - mapSize + cellSize / 2
    };
  }

  function worldToCell(x, z) {
    const { rows, cols, cellSize, mapSize } = getSafeRowsCols();
    const c = BJ.clamp(Math.floor((x + mapSize) / cellSize), 0, cols - 1);
    const r = BJ.clamp(Math.floor((z + mapSize) / cellSize), 0, rows - 1);
    return { r, c };
  }

  function makeTextSprite(text, bgColor = '#1c1810', fgColor = '#ffdd66', scale = 1.2) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = fgColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = fgColor;
    ctx.font = 'bold 72px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text), 128, 66);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale * 1.4, scale * 0.7, 1);
    return sp;
  }

  function lerpColorHex(hexA, hexB, t) {
    const a = new THREE.Color(hexA);
    const b = new THREE.Color(hexB);
    a.lerp(b, BJ.clamp(t, 0, 1));
    return a.getHex();
  }

  // ── Loading Screen (#bj-loading) ──
  function ensureLoadingStyles() {
    if (document.getElementById('bj-loading-styles')) return;
    const st = document.createElement('style');
    st.id = 'bj-loading-styles';
    st.textContent = `
      #bj-loading { gap: 18px; padding: 24px; text-align: center; }
      .bj-load-stage {
        position: relative; width: 260px; height: 110px;
        display: flex; align-items: center; justify-content: center; gap: 38px;
      }
      .bj-load-outlet {
        width: 72px; height: 72px; background: #d9cfb0; border: 3px solid #756842;
        border-radius: 8px; display: flex; align-items: center; justify-content: center;
        box-shadow: 0 0 24px rgba(230,184,92,0.2), inset 0 0 10px rgba(0,0,0,0.25);
        position: relative;
      }
      .bj-load-hex {
        width: 48px; height: 42px; background: #b9ae8b;
        clip-path: polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%);
        position: relative;
      }
      .bj-load-hex span {
        position: absolute; width: 9px; height: 9px; border-radius: 50%; background: #17140d;
      }
      .bj-load-hex .h1 { top: 13px; left: 9px; }
      .bj-load-hex .h2 { top: 13px; right: 9px; }
      .bj-load-hex .h3 { bottom: 7px; left: 50%; transform: translateX(-50%); }
      .bj-load-plug {
        width: 58px; height: 34px; background: #26221c; border: 2px solid #8f7438;
        border-radius: 6px; position: relative;
        animation: bjPlugInsert 0.95s ease-in-out infinite alternate;
      }
      .bj-load-plug::before, .bj-load-plug::after {
        content: ''; position: absolute; right: -18px; width: 18px; height: 4px;
        background: linear-gradient(90deg, #b8923a, #e6c66e); border-radius: 2px;
      }
      .bj-load-plug::before { top: 8px; }
      .bj-load-plug::after { bottom: 8px; }
      @keyframes bjPlugInsert {
        0% { transform: translateX(-28px); }
        100% { transform: translateX(18px); }
      }
      .bj-load-title { font-size: 20px; letter-spacing: 3px; color: #f4d27d; margin: 0; text-transform: uppercase; }
      .bj-load-meta { font-size: 12px; color: #b8ab83; letter-spacing: 1px; margin: 0; }
      .bj-load-sub { font-size: 10px; color: #58ff9a; letter-spacing: 1px; opacity: 0.9; }
    `;
    document.head.appendChild(st);
  }

  function ensureLoadingEl() {
    ensureLoadingStyles();
    if (!loadingEl) loadingEl = document.getElementById('bj-loading');
    if (!loadingEl) {
      loadingEl = document.createElement('div');
      loadingEl.id = 'bj-loading';
      document.body.appendChild(loadingEl);
    }
    return loadingEl;
  }

  function showLoading(world, info) {
    const el = ensureLoadingEl();
    const vDef = getVariantDef(info.variant);
    const dDef = getDistanceDef(info.distance);
    const fusedDef = info.fusedWith ? getWorldDef(info.fusedWith) : null;
    const title = fusedDef ? `${world.name} × ${fusedDef.name}` : world.name;
    const extraLine = [
      `${world.id}${info.layer > 1 ? ` · CAMADA ${info.layer}` : ''}`,
      `${world.volt} V / ${world.amp} A`,
      dDef.name,
      vDef ? `VARIANTE: ${vDef.name}` : 'PADRÃO'
    ].join(' · ');
    el.innerHTML = `
      <div class="bj-load-stage">
        <div class="bj-load-plug"></div>
        <div class="bj-load-outlet">
          <div class="bj-load-hex"><span class="h1"></span><span class="h2"></span><span class="h3"></span></div>
        </div>
      </div>
      <h2 class="bj-load-title">${title}</h2>
      <p class="bj-load-meta">${extraLine}</p>
      <p class="bj-load-sub">${world.objective ? world.objective.label : 'Conectando à extensão...'}</p>
    `;
    el.classList.add('open');
  }

  function hideLoading() {
    if (loadingEl) loadingEl.classList.remove('open');
    if (loadingTimer) { clearTimeout(loadingTimer); loadingTimer = null; }
  }

  // ── Salvar / Restaurar estado visual base ──
  function captureBaseEnv() {
    if (savedBaseEnv || typeof scene === 'undefined' || !scene) return;
    savedBaseEnv = {
      pixelRatio: (typeof renderer !== 'undefined' && renderer && renderer.getPixelRatio)
        ? renderer.getPixelRatio()
        : Math.min(window.devicePixelRatio || 1, 2),
      fogColor: scene.fog ? scene.fog.color.getHex() : 0x2b2713,
      fogDensity: scene.fog ? scene.fog.density : 0.018,
      bgColor: scene.background && scene.background.getHex ? scene.background.getHex() : 0x2b2713,
      ambColor: (typeof luzAmbienteRef !== 'undefined' && luzAmbienteRef) ? luzAmbienteRef.color.getHex() : 0xffffff,
      ambIntensity: (typeof luzAmbienteRef !== 'undefined' && luzAmbienteRef) ? luzAmbienteRef.intensity : 0.35,
      baseLight: (typeof baseLightIntensity !== 'undefined') ? baseLightIntensity : 1.0,
      cellSize: document.getElementById('cellSize')?.value || '12',
      extraOpen: document.getElementById('extraOpen')?.value || '0.18',
      doorChance: document.getElementById('doorChance')?.value || '0.25',
      chMapSize: document.getElementById('chMapSize')?.value || '144',
      chAnomTeto: document.getElementById('chAnomTeto')?.value || '8',
      chAnomFlut: document.getElementById('chAnomFlut')?.value || '5',
      chAnomParede: document.getElementById('chAnomParede')?.value || '6',
      fogSlider: document.getElementById('fogDensity')?.value || '0.018',
      luzAmbSlider: document.getElementById('luzAmb')?.value || '0.35'
    };
  }

  function restorePixelRatio() {
    if (typeof renderer === 'undefined' || !renderer || !renderer.setPixelRatio) return;
    const pr = (savedBaseEnv && savedBaseEnv.pixelRatio) || Math.min(window.devicePixelRatio || 1, 2);
    try { renderer.setPixelRatio(pr); } catch (_) { }
  }

  function resetVariantRefs() {
    waterMesh = null;
    snowPoints = null;
    emberPoints = null;
    xmasBulbs = [];
    candleFlames = [];
    sequenceState = null;
    targetObjectiveItem = null;
  }

  // ── Helper para desativar / esconder NODE 09 (MV) fora de M01 ──
  function syncMultiversalRoot(worldId) {
    if (typeof scene === 'undefined' || !scene) return;
    const mvObj = scene.getObjectByName('MULTIVERSAL_NODE_09_ROOT');
    if (worldId !== 'M01') {
      if (mvObj) {
        mvObj.position.y = -500;
        mvObj.visible = false;
      }
      if (typeof wallBoxes !== 'undefined' && Array.isArray(wallBoxes)) {
        for (let i = wallBoxes.length - 1; i >= 0; i--) {
          if (wallBoxes[i] && wallBoxes[i].mv === true) {
            wallBoxes.splice(i, 1);
          }
        }
      }
    } else if (mvObj) {
      mvObj.position.y = 0;
      mvObj.visible = true;
    }
  }

  // ── Neutralizar sistemas do base na Régua / Menu ──
  function neutralizeBaseSystems() {
    try {
      if (typeof stressLevel !== 'undefined') stressLevel = 0;
      if (typeof colapsoProgress !== 'undefined') colapsoProgress = 0;
      if (typeof colapsoForcado !== 'undefined') colapsoForcado = false;
      if (typeof tempoParado !== 'undefined') tempoParado = 0;
      if (typeof co2Nivel !== 'undefined') co2Nivel = 0.041;
      if (typeof proximoSpawnWireTime !== 'undefined') proximoSpawnWireTime = 999999999;
      if (typeof colapsoTimerNext !== 'undefined') colapsoTimerNext = 999999999;
      if (typeof faseAlarme !== 'undefined' && faseAlarme !== 'normal') faseAlarme = 'normal';
      if (typeof entidadesWire !== 'undefined' && Array.isArray(entidadesWire)) {
        for (let i = 0; i < entidadesWire.length; i++) {
          const w = entidadesWire[i];
          if (!w) continue;
          w.active = false;
          if (w.group) w.group.visible = false;
          if (w.gainNode && w.gainNode.gain) {
            try { w.gainNode.gain.value = 0; } catch (_) { }
          }
        }
      }
      if (typeof observador !== 'undefined' && observador) {
        observador.active = false;
        if (observador.group) observador.group.visible = false;
      }
    } catch (_) { }
  }

  // ── Helpers para gerar pickups / props com fallback ──
  function safeMakeProp(propType, opts = {}) {
    if (BJ.props && typeof BJ.props.make === 'function') {
      try {
        const res = BJ.props.make(propType, opts);
        if (res && res.isObject3D) return res;
      } catch (err) {
        console.warn(`[BJ.worlds] props.make('${propType}') failed:`, err);
      }
    }
    return null;
  }

  function makeFallbackBoxProp(color, w, h, d, emissive = 0x000000, emissiveIntensity = 0) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.72,
      metalness: 0.15,
      emissive,
      emissiveIntensity
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.y = h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return g;
  }

  function makeGroundDoorMesh(marked) {
    const prop = safeMakeProp('ground_door', { marked });
    if (prop) return prop;

    const g = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b3528, roughness: 0.6, metalness: 0.35 });
    const doorMat = new THREE.MeshStandardMaterial({
      color: marked ? 0x1b5e38 : 0x454137,
      roughness: 0.5,
      emissive: marked ? 0x11aa44 : 0x000000,
      emissiveIntensity: marked ? 0.45 : 0
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 3.0, 0.3), frameMat);
    frame.position.y = 1.5;
    g.add(frame);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.34), doorMat);
    panel.position.y = 1.32;
    g.add(panel);

    // 3 furos de tomada brasileira na porta
    const holeMat = new THREE.MeshBasicMaterial({ color: marked ? 0x58ff9a : 0x14120d });
    const offsets = [[-0.36, 1.55], [0.36, 1.55], [0, 1.15]];
    offsets.forEach(([ox, oy]) => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 12), holeMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(ox, oy, 0);
      g.add(hole);
    });

    if (marked) {
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x58ff9a })
      );
      beacon.position.set(0, 3.2, 0.15);
      g.add(beacon);

      const sign = makeTextSprite('TERRA', '#0a2414', '#58ff9a', 0.9);
      sign.position.set(0, 3.7, 0);
      g.add(sign);
    }

    return g;
  }

  function makeMiniReguaMesh(nextLayer) {
    const prop = safeMakeProp('mini_regua', { layer: nextLayer });
    if (prop) return prop;

    const g = new THREE.Group();
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.9, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x454037, roughness: 0.7 })
    );
    ped.position.y = 0.45;
    g.add(ped);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.22, 0.44),
      new THREE.MeshStandardMaterial({ color: 0xd9cfb0, roughness: 0.55 })
    );
    body.position.set(0, 1.02, 0);
    g.add(body);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffa833 })
    );
    led.position.set(-0.46, 1.15, 0.12);
    g.add(led);

    const label = makeTextSprite(`C${nextLayer}`, '#261d0e', '#ffbf4d', 0.65);
    label.position.set(0, 1.85, 0);
    g.add(label);

    return g;
  }

  function makeBreakerMesh(num) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.7, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x2c2b27, roughness: 0.55, metalness: 0.4 })
    );
    box.position.y = 1.35;
    g.add(box);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.0, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x403e39, roughness: 0.5, metalness: 0.35 })
    );
    plate.position.set(0, 1.35, 0.34);
    g.add(plate);

    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.85, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xff4d3b, emissive: 0x661108, emissiveIntensity: 0.5 })
    );
    lever.position.set(0, 1.45, 0.55);
    lever.rotation.x = -0.35;
    g.add(lever);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4d3b })
    );
    led.position.set(0, 2.25, 0.38);
    g.add(led);

    const numSprite = makeTextSprite(String(num), '#1b140d', '#ffcc55', 0.95);
    numSprite.position.set(0, 3.25, 0.15);
    g.add(numSprite);

    g.userData.lever = lever;
    g.userData.led = led;
    g.userData.numSprite = numSprite;
    return g;
  }

  function spawnWorldPickup(itemId, pos, meta = {}) {
    if (BJ.items && typeof BJ.items.spawnPickup === 'function') {
      try {
        const res = BJ.items.spawnPickup(itemId, pos, BJ.worldRoot, meta);
        if (res) return res;
      } catch (err) {
        console.warn(`[BJ.worlds] spawnPickup('${itemId}') failed:`, err);
      }
    }

    // Fallback visual clicável
    const itemDef = (BJ.data && BJ.data.itemById && BJ.data.itemById[itemId]) || { name: itemId };
    const colorMap = {
      pilhas: 0x44ccff,
      cafe: 0xc27a38,
      fita_isolante: 0x333333,
      fusivel_rolha: 0xe6dcc2,
      lampada_isca: 0xffe46e,
      ordem_servico: 0xe8d9a6,
      fita_vhs: 0x9b5de5,
      senha_fila: 0xf4d35e,
      pao_de_queijo: 0xe09f3e,
      plugue_comum: 0x58ff9a,
      plugue_2pinos: 0xff9f43,
      plugue_20a: 0xff5252,
      plugue_raro: 0xd9a441,
      plugue_lendario: 0xffc857
    };
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color: colorMap[itemId] || 0xf0c954,
        emissive: colorMap[itemId] || 0xf0c954,
        emissiveIntensity: 0.45,
        roughness: 0.3
      })
    );
    core.position.y = 0.55;
    g.add(core);
    g.position.set(pos.x, pos.y || 0, pos.z);
    BJ.worldRoot.add(g);

    BJ.interactive(g, {
      label: itemDef.name || itemId,
      verb: 'PEGAR',
      range: 3.4,
      onUse: () => {
        if (meta && meta.plug) {
          BJ.state.plugs[meta.plug.uid] = meta.plug;
          BJ.toast(`Plugue encontrado: ${getWorldDef(meta.plug.worldId).name}`, 'ok');
        } else if (meta && meta.tapeId) {
          if (!BJ.state.tapes.includes(meta.tapeId)) BJ.state.tapes.push(meta.tapeId);
          BJ.toast(`Fita VHS encontrada: ${meta.tapeId}`, 'ok');
        } else if (meta && meta.noteId) {
          if (!BJ.state.notes.includes(meta.noteId)) BJ.state.notes.push(meta.noteId);
          BJ.toast(`Bilhete encontrado: ${meta.noteId}`, 'ok');
        } else if (BJ.items && typeof BJ.items.give === 'function') {
          BJ.items.give(itemId, 1, meta);
        }
        if (BJ.state.currentWorld && Array.isArray(BJ.state.currentWorld.runLoot)) {
          BJ.state.currentWorld.runLoot.push(itemId);
        }
        BJ.sfx('pickup');
        BJ.emit('itemPicked', { id: itemId, meta });
        BJ.removeInteractive(g);
        if (g.parent) g.parent.remove(g);
      }
    });
    return g;
  }

  // ── Aplicar tema do mundo + Distância + Variante ──
  function applyThemeAndEffects(world, fusedWorld, distance, variant) {
    const { rows, cols, cellSize, mapSize } = getSafeRowsCols();
    const repeat = Math.max(2, Math.round((2 * mapSize) / 14));
    const wallTexKey = (world.textures && world.textures.wall) || 'wallpaper_yellow';
    const floorTexKey = (fusedWorld && fusedWorld.textures && fusedWorld.textures.floor) || (world.textures && world.textures.floor) || 'carpet';
    const ceilTexKey = (world.textures && world.textures.ceiling) || 'ceiling_tile';

    let wallColor = (world.palette && world.palette.wall !== undefined) ? world.palette.wall : 0xd6c865;
    let floorColor = (world.palette && world.palette.floor !== undefined) ? world.palette.floor : 0x6b612c;
    let ceilColor = (world.palette && world.palette.ceiling !== undefined) ? world.palette.ceiling : 0xd4cfb6;
    let fogColor = (world.palette && world.palette.fog !== undefined) ? world.palette.fog : 0x2b2713;
    let lightColor = (world.palette && world.palette.light !== undefined) ? world.palette.light : 0xfff0b0;
    let fogDensity = 0.021;
    let ambIntensity = 0.36;

    // Fusão (benjamim_t): mistura cores de ambos os mundos
    if (fusedWorld && fusedWorld.palette) {
      wallColor = lerpColorHex(wallColor, fusedWorld.palette.wall, 0.32);
      floorColor = lerpColorHex(floorColor, fusedWorld.palette.floor, 0.48);
      ceilColor = lerpColorHex(ceilColor, fusedWorld.palette.ceiling, 0.28);
      fogColor = lerpColorHex(fogColor, fusedWorld.palette.fog, 0.4);
      lightColor = lerpColorHex(lightColor, fusedWorld.palette.light, 0.35);
      fogDensity += 0.004;
    }

    // Distância D1 / D2 / D3
    const cWall = new THREE.Color(wallColor);
    const cFloor = new THREE.Color(floorColor);
    const cCeil = new THREE.Color(ceilColor);
    const cFog = new THREE.Color(fogColor);
    const cLight = new THREE.Color(lightColor);

    if (distance === 'D2') {
      cWall.offsetHSL(0.06, -0.05, -0.04);
      cFloor.offsetHSL(-0.05, 0.08, -0.05);
      cFog.offsetHSL(0.04, 0.05, -0.02);
      fogDensity *= 1.25;
      ambIntensity *= 0.92;
    } else if (distance === 'D3') {
      cWall.offsetHSL(0.14, 0.12, -0.1);
      cFloor.offsetHSL(-0.12, 0.15, -0.08);
      cCeil.offsetHSL(0.08, 0.08, -0.06);
      cFog.offsetHSL(0.08, 0.1, -0.03);
      fogDensity *= 1.55;
      ambIntensity *= 0.8;
    }

    let finalWallTex = wallTexKey;
    let finalFloorTex = floorTexKey;
    let finalCeilTex = ceilTexKey;

    // Variantes V01–V30
    if (variant) {
      switch (variant) {
        case 'V01': // Alagado
          cFog.lerp(new THREE.Color(0x0f2f3f), 0.45);
          cFloor.multiplyScalar(0.75);
          break;
        case 'V02': // Papelão
          cWall.lerp(new THREE.Color(0xb68f5c), 0.72);
          cFloor.lerp(new THREE.Color(0x9a7545), 0.72);
          cCeil.lerp(new THREE.Color(0xc5a273), 0.72);
          break;
        case 'V03': // Anos 1970
          cWall.lerp(new THREE.Color(0x7c502b), 0.5);
          cFloor.lerp(new THREE.Color(0x4b2f19), 0.5);
          cLight.lerp(new THREE.Color(0xffb866), 0.5);
          break;
        case 'V04': // Invertido
          {
            const tmpT = finalFloorTex; finalFloorTex = finalCeilTex; finalCeilTex = tmpT;
            const tmpC = cFloor.clone(); cFloor.copy(cCeil); cCeil.copy(tmpC);
          }
          break;
        case 'V05': // PS1
          if (typeof renderer !== 'undefined' && renderer && renderer.setPixelRatio) {
            try { renderer.setPixelRatio(0.6); } catch (_) { }
          }
          fogDensity *= 1.35;
          break;
        case 'V07': // Neve
          cWall.lerp(new THREE.Color(0xdcebf7), 0.65);
          cFloor.lerp(new THREE.Color(0xeef6ff), 0.8);
          cCeil.lerp(new THREE.Color(0xc7dced), 0.65);
          cFog.setHex(0xb8d4e8);
          cLight.setHex(0xd8eeff);
          fogDensity = Math.max(fogDensity, 0.032);
          ambIntensity = Math.max(ambIntensity, 0.55);
          break;
        case 'V08': // Natal
          cLight.lerp(new THREE.Color(0xffe1b3), 0.4);
          break;
        case 'V09': // Copa do Mundo
          cWall.lerp(new THREE.Color(0x2d8a4e), 0.48);
          cFloor.lerp(new THREE.Color(0xd6b82d), 0.42);
          cCeil.lerp(new THREE.Color(0x1f6e3c), 0.35);
          cFog.lerp(new THREE.Color(0x12381f), 0.55);
          cLight.setHex(0xffe97d);
          break;
        case 'V12': // Queimado
          cWall.multiplyScalar(0.28).lerp(new THREE.Color(0x24140e), 0.5);
          cFloor.multiplyScalar(0.22);
          cCeil.multiplyScalar(0.2);
          cFog.setHex(0x200c05);
          cLight.setHex(0xff6b2b);
          ambIntensity = 0.16;
          break;
        case 'V13': // Musgo
          cWall.lerp(new THREE.Color(0x3a6134), 0.62);
          cFloor.lerp(new THREE.Color(0x254020), 0.65);
          cCeil.lerp(new THREE.Color(0x41693c), 0.5);
          cFog.lerp(new THREE.Color(0x162913), 0.65);
          cLight.lerp(new THREE.Color(0x9be090), 0.55);
          break;
        case 'V14': // Areia
          cWall.lerp(new THREE.Color(0xcfb172), 0.55);
          cFloor.lerp(new THREE.Color(0xc4a05c), 0.78);
          cFog.lerp(new THREE.Color(0x6e5a33), 0.65);
          break;
        case 'V15': // Vermelho emergência
          cWall.setHex(0x8a1c1c);
          cFloor.setHex(0x3d0d0d);
          cCeil.setHex(0x541111);
          cFog.setHex(0x240404);
          cLight.setHex(0xff2e2e);
          ambIntensity = 0.25;
          fogDensity *= 1.2;
          break;
        case 'V16': // Azul sem sinal
          cWall.setHex(0x1c3f8a);
          cFloor.setHex(0x0d1f47);
          cCeil.setHex(0x142c61);
          cFog.setHex(0x061029);
          cLight.setHex(0x4da3ff);
          ambIntensity = 0.28;
          break;
        case 'V19': // Recém-Inaugurado
          cWall.offsetHSL(0, -0.05, 0.14);
          cFloor.offsetHSL(0, -0.05, 0.12);
          ambIntensity = 0.68;
          fogDensity *= 0.65;
          break;
        case 'V20': // Abandonado
          cWall.multiplyScalar(0.55);
          cFloor.multiplyScalar(0.5);
          ambIntensity = 0.2;
          fogDensity *= 1.3;
          break;
        case 'V22': // Desenho Técnico
          cWall.setHex(0x23529c);
          cFloor.setHex(0x163870);
          cCeil.setHex(0x1b4385);
          cFog.setHex(0x0e2752);
          cLight.setHex(0xe8f3ff);
          break;
        case 'V25': // Velas
          cWall.multiplyScalar(0.55);
          cFloor.multiplyScalar(0.5);
          cCeil.multiplyScalar(0.45);
          cFog.setHex(0x0e0703);
          cLight.setHex(0xff9b38);
          ambIntensity = 0.06;
          fogDensity = Math.max(fogDensity, 0.036);
          break;
        case 'V27': // Azulejo
          finalWallTex = 'pool_tile';
          finalFloorTex = 'pool_tile';
          finalCeilTex = 'pool_tile';
          break;
        case 'V28': // Céu Falso
          cCeil.lerp(new THREE.Color(0x6ec3ff), 0.72);
          break;
        case 'V29': // Neblina Densa
          fogDensity = 0.145;
          cFog.lerp(new THREE.Color(0x7c8287), 0.35);
          break;
        default: {
          // Outras variantes: deslocamento determinístico pelo id
          const h = (BJ.hash(variant) % 100) / 100;
          cWall.offsetHSL((h - 0.5) * 0.25, 0.05, (h - 0.5) * 0.08);
          cFloor.offsetHSL((0.5 - h) * 0.2, 0.05, 0);
          cFog.offsetHSL((h - 0.5) * 0.2, 0.04, 0);
          break;
        }
      }
    }

    // Aplicar nos materiais do base
    if (typeof matParede !== 'undefined' && matParede) {
      matParede.map = BJ.tex(finalWallTex, 2, 1);
      matParede.color.copy(cWall);
      matParede.needsUpdate = true;
    }
    if (typeof matChao !== 'undefined' && matChao) {
      matChao.map = BJ.tex(finalFloorTex, repeat, repeat);
      matChao.color.copy(cFloor);
      matChao.needsUpdate = true;
    }
    if (typeof matTeto !== 'undefined' && matTeto) {
      matTeto.map = BJ.tex(finalCeilTex, repeat, repeat);
      matTeto.color.copy(cCeil);
      matTeto.needsUpdate = true;
    }

    if (typeof scene !== 'undefined' && scene) {
      if (scene.fog) {
        scene.fog.color.copy(cFog);
        scene.fog.density = fogDensity;
      }
      if (scene.background && scene.background.copy) {
        scene.background.copy(cFog);
      }
    }
    if (typeof luzAmbienteRef !== 'undefined' && luzAmbienteRef) {
      luzAmbienteRef.color.copy(cLight);
      luzAmbienteRef.intensity = ambIntensity;
    }
    if (typeof poolDeLuzesReais !== 'undefined' && Array.isArray(poolDeLuzesReais)) {
      for (let i = 0; i < poolDeLuzesReais.length; i++) {
        if (poolDeLuzesReais[i] && poolDeLuzesReais[i].light) {
          poolDeLuzesReais[i].light.color.copy(cLight);
        }
      }
    }

    // Sincronizar sliders/inputs do painel dev para evitar overwrite no loop base
    setSlider('fogDensity', fogDensity.toFixed(3));
    setSlider('luzAmb', ambIntensity.toFixed(2));
    setColorInput('corParede', cWall.getHex());
    setColorInput('corChao', cFloor.getHex());
    setColorInput('corTeto', cCeil.getHex());
    setColorInput('fogColor', cFog.getHex());

    // Construir geometrias especiais das variantes dentro de BJ.worldRoot
    buildVariantObjects(variant, rows, cols, cellSize, mapSize);
  }

  function buildVariantObjects(variant, rows, cols, cellSize, mapSize) {
    if (!variant || !BJ.worldRoot) return;
    const span = 2 * mapSize + 12;
    const wallH = (typeof WALL_HEIGHT !== 'undefined') ? WALL_HEIGHT : 4.0;

    if (variant === 'V01') {
      // Alagado: plano d'água azulado translúcido em y=0.35
      const wGeo = new THREE.PlaneGeometry(span, span);
      const wMat = new THREE.MeshStandardMaterial({
        color: 0x267fa6,
        transparent: true,
        opacity: 0.48,
        roughness: 0.12,
        metalness: 0.35
      });
      waterMesh = new THREE.Mesh(wGeo, wMat);
      waterMesh.rotation.x = -Math.PI / 2;
      waterMesh.position.y = 0.35;
      BJ.worldRoot.add(waterMesh);
    } else if (variant === 'V07') {
      // Neve: partículas caindo
      const count = 420;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() * 2 - 1) * mapSize * 0.9;
        pos[i * 3 + 1] = Math.random() * wallH;
        pos[i * 3 + 2] = (Math.random() * 2 - 1) * mapSize * 0.9;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pMat = new THREE.PointsMaterial({ color: 0xeef8ff, size: 0.14, transparent: true, opacity: 0.85 });
      snowPoints = new THREE.Points(pGeo, pMat);
      BJ.worldRoot.add(snowPoints);
    } else if (variant === 'V08') {
      // Natal: pisca-pisca colorido no teto
      const colors = [0xff3b30, 0x34c759, 0xffcc00, 0x2f80ed];
      const bulbGeo = new THREE.SphereGeometry(0.11, 8, 8);
      for (let r = 0; r < rows; r += 2) {
        for (let c = 0; c < cols; c += 2) {
          const cc = cellCenter(r, c, cellSize, mapSize);
          for (let b = 0; b < 3; b++) {
            const col = colors[(r + c + b) % colors.length];
            const mat = new THREE.MeshBasicMaterial({ color: col });
            const bulb = new THREE.Mesh(bulbGeo, mat);
            bulb.userData.bjSharedGeo = true;
            bulb.userData.baseColor = col;
            bulb.userData.phase = (r * 3.1 + c * 1.7 + b * 2.2);
            bulb.position.set(cc.x + (b - 1) * 2.1, wallH - 0.18 - (b === 1 ? 0.18 : 0), cc.z);
            BJ.worldRoot.add(bulb);
            xmasBulbs.push(bulb);
          }
        }
      }
    } else if (variant === 'V09') {
      // Copa: bandeirinhas verde/amarelo no teto
      const gGeo = new THREE.PlaneGeometry(0.65, 0.55);
      const mGreen = new THREE.MeshBasicMaterial({ color: 0x1ca64c, side: THREE.DoubleSide });
      const mYellow = new THREE.MeshBasicMaterial({ color: 0xf7d117, side: THREE.DoubleSide });
      for (let r = 1; r < rows; r += 3) {
        for (let c = 1; c < cols; c += 3) {
          const cc = cellCenter(r, c, cellSize, mapSize);
          for (let k = -2; k <= 2; k++) {
            const flag = new THREE.Mesh(gGeo, (k + r + c) % 2 === 0 ? mGreen : mYellow);
            flag.userData.bjSharedGeo = true;
            flag.userData.bjSharedMat = true;
            flag.position.set(cc.x + k * 1.1, wallH - 0.45, cc.z);
            BJ.worldRoot.add(flag);
          }
        }
      }
    } else if (variant === 'V12') {
      // Queimado: brasas subindo
      const count = 260;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() * 2 - 1) * mapSize * 0.85;
        pos[i * 3 + 1] = Math.random() * wallH;
        pos[i * 3 + 2] = (Math.random() * 2 - 1) * mapSize * 0.85;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pMat = new THREE.PointsMaterial({ color: 0xff6e24, size: 0.13, transparent: true, opacity: 0.9 });
      emberPoints = new THREE.Points(pGeo, pMat);
      BJ.worldRoot.add(emberPoints);
    } else if (variant === 'V25') {
      // Velas: velas com chama quente espalhadas no labirinto
      const bodyGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.28, 8);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe6dac1, roughness: 0.8 });
      const flameGeo = new THREE.ConeGeometry(0.045, 0.14, 8);
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      let lightCount = 0;
      for (let r = 0; r < rows; r += 2) {
        for (let c = 0; c < cols; c += 2) {
          if ((r + c) % 4 !== 0) continue;
          const cc = cellCenter(r, c, cellSize, mapSize);
          const cg = new THREE.Group();
          const body = new THREE.Mesh(bodyGeo, bodyMat);
          body.userData.bjSharedGeo = true;
          body.userData.bjSharedMat = true;
          body.position.y = 0.14;
          cg.add(body);

          const flame = new THREE.Mesh(flameGeo, flameMat);
          flame.userData.bjSharedGeo = true;
          flame.userData.bjSharedMat = true;
          flame.position.y = 0.34;
          flame.userData.phase = r * 2.3 + c * 1.9;
          cg.add(flame);

          if (lightCount < 6) {
            const pl = new THREE.PointLight(0xff9933, 1.35, 11, 2);
            pl.position.set(0, 0.52, 0);
            cg.add(pl);
            flame.userData.pointLight = pl;
            lightCount++;
          }
          cg.position.set(cc.x + 1.2, 0, cc.z - 1.0);
          BJ.worldRoot.add(cg);
          candleFlames.push(flame);
        }
      }
    }
  }

  // ── Helper para aplicar deformações de distância/variante nos props ──
  function transformPropForVariant(obj, distance, variant, rng, onCeiling = false) {
    const wallH = (typeof WALL_HEIGHT !== 'undefined') ? WALL_HEIGHT : 4.0;
    if (variant === 'V10') obj.scale.multiplyScalar(0.6);
    if (variant === 'V11') obj.scale.multiplyScalar(1.45);
    if (variant === 'V24') obj.position.y += 0.35 + rng() * 0.7;

    if (distance === 'D2') {
      obj.rotation.x += (rng() - 0.5) * 0.24;
      obj.rotation.z += (rng() - 0.5) * 0.24;
      obj.scale.multiplyScalar(0.9 + rng() * 0.26);
    } else if (distance === 'D3') {
      obj.rotation.x += (rng() - 0.5) * 0.42;
      obj.rotation.z += (rng() - 0.5) * 0.42;
      obj.scale.multiplyScalar(0.75 + rng() * 0.55);
    }

    if (onCeiling) {
      obj.position.y = wallH - 0.1;
      obj.rotation.x = Math.PI + (rng() - 0.5) * 0.2;
    }
  }

  function makePlugDataForWorld(worldId, distance, layer, rng) {
    const w = getWorldDef(worldId);
    const amp = w.amp || 10;
    const volt = w.volt || 127;
    const pins = (amp === 20 || worldId === 'M24') ? 3 : (rng() < 0.25 ? 2 : 3);
    const rarity = worldId === 'M24' ? 'lendario' : (amp === 20 || volt === 220 ? 'raro' : 'comum');
    let variant = null;
    if (rng() < (layer > 1 ? 0.65 : 0.4) && BJ.data && Array.isArray(BJ.data.variants) && BJ.data.variants.length) {
      variant = BJ.data.variants[Math.floor(rng() * BJ.data.variants.length)].id;
    }
    const plugItemId = rarity === 'lendario'
      ? 'plugue_lendario'
      : (amp === 20 ? 'plugue_20a' : (pins === 2 ? 'plugue_2pinos' : (rarity === 'raro' ? 'plugue_raro' : 'plugue_comum')));
    return {
      itemId: plugItemId,
      plug: {
        uid: BJ.uid('plug'),
        worldId,
        seed: Math.floor(rng() * 0x7fffffff) || 12345,
        pins,
        amp,
        volt,
        distance: distance || 'D1',
        variant,
        rarity,
        burned: false
      }
    };
  }

  // ── Progressão M24 após 8 mundos concluídos ──
  function ensureM24PlugIfEligible() {
    const done = BJ.state.worldsCompleted ? Object.keys(BJ.state.worldsCompleted).length : 0;
    if (done < 8) return false;
    const hasM24 = Object.values(BJ.state.plugs || {}).some(p => p && p.worldId === 'M24');
    if (hasM24) return true;
    const uid = 'plug_m24_final';
    BJ.state.plugs[uid] = {
      uid,
      worldId: 'M24',
      seed: BJ.hash('M24_QUADRO_DE_FORCA'),
      pins: 3,
      amp: 20,
      volt: 220,
      distance: 'D3',
      variant: null,
      rarity: 'lendario',
      burned: false
    };
    BJ.save();
    BJ.toast('8 mundos concluídos! O Plugue Lendário do QUADRO DE FORÇA (M24) chegou à sua Régua!', 'ok', 6000);
    return true;
  }

  // ── Avançar objetivo atual ──
  function advanceObjective(amount = 1) {
    const cw = BJ.state.currentWorld;
    if (!cw || !cw.objective) return;
    cw.objective.done = Math.min(cw.objective.total, (cw.objective.done || 0) + amount);
    BJ.emit('objectiveProgress', { done: cw.objective.done, total: cw.objective.total });
    if (cw.objective.done >= cw.objective.total && !cw.returnReady) {
      cw.returnReady = true;
      BJ.sfx('buy');
      BJ.toast('Objetivo concluído! Encontre a Porta de Terra para voltar.', 'ok', 4500);
    }
  }

  // ── Popular todo o mundo após reconstruirMundo ──
  function setupBuiltWorld(ctx) {
    if (!BJ.worldRoot || !BJ.state.currentWorld) return;
    const { world, fusedWorld, distance, variant, layer, seed } = ctx;
    const cw = BJ.state.currentWorld;
    const rng = BJ.rng(seed ^ 0x5f3759df);

    // 1. Esconder/mostrar NODE 09 (MV)
    syncMultiversalRoot(world.id);

    // 2–4. Aplicar tema, distância e variante
    applyThemeAndEffects(world, fusedWorld, distance, variant);

    // Helper para sortear células livres
    const { rows, cols, cellSize, mapSize } = getSafeRowsCols();
    lastCellSize = cellSize;
    const spawnCR = Math.floor(rows / 2);
    const spawnCC = Math.floor(cols / 2);
    const used = new Set([`${spawnCR},${spawnCC}`]);

    function pickCell(minCenterDist = 1, maxCenterDist = 999) {
      for (let attempt = 0; attempt < 160; attempt++) {
        const r = Math.floor(rng() * rows);
        const c = Math.floor(rng() * cols);
        const key = `${r},${c}`;
        if (used.has(key)) continue;
        const d = Math.hypot(r - spawnCR, c - spawnCC);
        if (d < minCenterDist || d > maxCenterDist) continue;
        used.add(key);
        return { r, c, ...cellCenter(r, c, cellSize, mapSize) };
      }
      // Fallback sem restrição de distância
      const r = Math.floor(rng() * rows);
      const c = Math.floor(rng() * cols);
      used.add(`${r},${c}`);
      return { r, c, ...cellCenter(r, c, cellSize, mapSize) };
    }

    // 5. Popular props temáticos
    const propDefs = [];
    if (BJ.props && typeof BJ.props.forWorld === 'function') {
      try {
        const list = BJ.props.forWorld(world.id);
        if (Array.isArray(list)) list.forEach(p => propDefs.push(p));
      } catch (err) {
        console.warn('[BJ.worlds] props.forWorld failed:', err);
      }
      if (fusedWorld) {
        try {
          const fl = BJ.props.forWorld(fusedWorld.id);
          if (Array.isArray(fl)) fl.forEach(p => propDefs.push(p));
        } catch (_) { }
      }
      if (variant === 'V30' && BJ.data && Array.isArray(BJ.data.worlds)) {
        // Vazamento: mistura props de outro mundo aleatório
        const other = BJ.data.worlds[Math.floor(rng() * BJ.data.worlds.length)];
        if (other && other.id !== world.id) {
          try {
            const ol = BJ.props.forWorld(other.id);
            if (Array.isArray(ol)) ol.slice(0, 2).forEach(p => propDefs.push(p));
          } catch (_) { }
        }
      }
    }

    const basePropCount = (variant === 'V18') ? 32 : (distance === 'D3' ? 20 : 14);
    const propPalette = [world.palette.wall, world.palette.floor, 0x524b3c];
    for (let i = 0; i < basePropCount; i++) {
      const cell = pickCell(1.2);
      const ox = (rng() - 0.5) * (cellSize * 0.45);
      const oz = (rng() - 0.5) * (cellSize * 0.45);
      let mesh = null;
      if (propDefs.length > 0) {
        const entry = propDefs[variant === 'V18' ? 0 : (i % propDefs.length)];
        if (entry && entry.isObject3D) {
          mesh = entry.clone();
        } else {
          const pType = typeof entry === 'string' ? entry : (entry && (entry.type || entry.id));
          if (pType) mesh = safeMakeProp(pType, { worldId: world.id, rng });
        }
      }
      if (!mesh) {
        const col = propPalette[i % propPalette.length];
        mesh = makeFallbackBoxProp(col, 0.9 + rng() * 0.7, 0.7 + rng() * 1.1, 0.8 + rng() * 0.6);
      }
      mesh.position.set(cell.x + ox, 0, cell.z + oz);
      mesh.rotation.y = rng() * Math.PI * 2;
      const onCeil = (distance === 'D3' && i % 5 === 0);
      transformPropForVariant(mesh, distance, variant, rng, onCeil);
      BJ.worldRoot.add(mesh);
      if (!onCeil && variant !== 'V24') {
        BJ.addCollider(mesh, 'world');
      }
    }

    // 6. Construir o objetivo do mundo
    const obj = world.objective || { type: 'collect', label: 'Coletar itens', params: { item: 'pilhas', count: 3 } };
    const objParams = obj.params || {};
    targetObjectiveItem = null;

    if (obj.type === 'collect') {
      const itemId = objParams.item || 'pilhas';
      const count = objParams.count || 3;
      targetObjectiveItem = itemId;
      for (let i = 0; i < count; i++) {
        const c = pickCell(1.5);
        spawnWorldPickup(itemId, { x: c.x, y: 0, z: c.z }, { isObjective: true });
      }
    } else if (obj.type === 'activate') {
      const count = objParams.count || 3;
      const propType = objParams.prop || 'breaker_lever';
      const verb = propType === 'steel_shutter' ? 'FECHAR'
        : propType === 'porcelain_insulator' ? 'ISOLAR'
          : propType === 'market_stall' ? 'APAGAR'
            : (propType === 'generator' || propType === 'pole_transformer') ? 'LIGAR'
              : 'REARMAR';
      for (let i = 0; i < count; i++) {
        const c = pickCell(1.6);
        const mesh = safeMakeProp(propType, { index: i })
          || makeFallbackBoxProp(0x524b3d, 1.1, 1.8, 0.7, 0xff5522, 0.35);
        const ind = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xff4433 })
        );
        ind.position.set(0, 2.0, 0.35);
        mesh.add(ind);
        mesh.position.set(c.x, 0, c.z);
        mesh.rotation.y = rng() * Math.PI * 2;
        BJ.worldRoot.add(mesh);

        let activated = false;
        BJ.interactive(mesh, {
          label: `${world.name} — Alvo ${i + 1}`,
          verb,
          range: 3.6,
          enabled: () => !activated,
          onUse: () => {
            if (activated) return;
            activated = true;
            ind.material.color.setHex(0x58ff9a);
            BJ.sfx('breaker');
            BJ.toast(`${verb} concluído (${cw.objective.done + 1}/${cw.objective.total})`, 'ok');
            advanceObjective(1);
          }
        });
      }
    } else if (obj.type === 'find') {
      const propType = objParams.prop || 'crt_pc';
      const totalDecoys = 3;
      for (let i = 0; i <= totalDecoys; i++) {
        const isTrue = (i === 0);
        const c = pickCell(1.8);
        const mesh = safeMakeProp(propType, { isTarget: isTrue })
          || makeFallbackBoxProp(isTrue ? 0x2c6e49 : 0x5c5346, 1.3, 1.5, 1.0, isTrue ? 0x44ff88 : 0x000000, isTrue ? 0.55 : 0);
        if (isTrue) {
          const glow = new THREE.PointLight(0x58ff9a, 1.2, 8, 2);
          glow.position.set(0, 1.7, 0.6);
          mesh.add(glow);
        }
        mesh.position.set(c.x, 0, c.z);
        mesh.rotation.y = rng() * Math.PI * 2;
        BJ.worldRoot.add(mesh);

        let checked = false;
        BJ.interactive(mesh, {
          label: isTrue ? `${obj.label}` : 'Alvo falso / desligado',
          verb: 'INSPECIONAR',
          range: 3.6,
          enabled: () => !checked,
          onUse: () => {
            checked = true;
            if (isTrue) {
              BJ.sfx('buy');
              BJ.toast('Alvo correto encontrado!', 'ok');
              advanceObjective(1);
            } else {
              BJ.sfx('error');
              BJ.toast('Este não é o certo. Continue procurando.', 'warn');
            }
          }
        });
      }
    } else if (obj.type === 'deliver') {
      const itemId = objParams.item || 'senha_fila';
      const count = objParams.count || 1;
      const propType = objParams.prop || 'ticket_booth';
      // Garantir que itens suficientes existam no mapa
      for (let i = 0; i < count; i++) {
        const ci = pickCell(1.2);
        spawnWorldPickup(itemId, { x: ci.x, y: 0, z: ci.z }, { isObjective: true });
      }
      const cd = pickCell(2.0);
      const booth = safeMakeProp(propType, { worldId: world.id })
        || makeFallbackBoxProp(0x70624d, 2.0, 2.2, 1.1, 0xffd266, 0.25);
      const sign = makeTextSprite('ENTREGA', '#1f1a0d', '#ffcc55', 0.85);
      sign.position.set(0, 2.75, 0);
      booth.add(sign);
      booth.position.set(cd.x, 0, cd.z);
      BJ.worldRoot.add(booth);

      BJ.interactive(booth, {
        label: obj.label,
        verb: 'ENTREGAR',
        range: 3.8,
        enabled: () => cw.objective.done < cw.objective.total,
        onUse: () => {
          const itemDef = (BJ.data && BJ.data.itemById && BJ.data.itemById[itemId]) || { name: itemId };
          let delivered = 0;
          if (BJ.items && typeof BJ.items.has === 'function' && typeof BJ.items.take === 'function') {
            while (cw.objective.done + delivered < cw.objective.total && BJ.items.has(itemId)) {
              BJ.items.take(itemId, 1);
              delivered++;
            }
          } else if (Array.isArray(cw.runLoot)) {
            while (cw.objective.done + delivered < cw.objective.total) {
              const idx = cw.runLoot.indexOf(itemId);
              if (idx === -1) break;
              cw.runLoot.splice(idx, 1);
              delivered++;
            }
          }
          if (delivered > 0) {
            BJ.sfx('buy');
            BJ.toast(`Entregue ${delivered}x ${itemDef.name}!`, 'ok');
            advanceObjective(delivered);
          } else {
            BJ.sfx('error');
            BJ.toast(`Você precisa de: ${itemDef.name}`, 'warn');
          }
        }
      });
    } else if (obj.type === 'escape') {
      cw.returnReady = true;
      cw.escapeTimer = objParams.timeLimit || 180;
      lastEscapeWarn = cw.escapeTimer;
      BJ.toast(`FUJA! Tempo restante: ${Math.ceil(cw.escapeTimer)} s até a Porta de Terra!`, 'danger', 4500);
    } else if (obj.type === 'sequence') {
      // M24: 4 disjuntores gigantes numerados 1..4 na ordem [3,1,4,2]
      const expected = Array.isArray(objParams.sequence) ? objParams.sequence : [3, 1, 4, 2];
      sequenceState = { expected, progress: 0, levers: [], completed: false };
      const ctr = cellCenter(spawnCR, spawnCC, cellSize, mapSize);
      const baseZ = ctr.z - Math.min(cellSize * 0.42, 6);
      for (let num = 1; num <= 4; num++) {
        const bx = ctr.x + (num - 2.5) * 2.5;
        const bGroup = makeBreakerMesh(num);
        bGroup.position.set(bx, 0, baseZ);
        BJ.worldRoot.add(bGroup);

        const entry = { num, group: bGroup, pulled: false };
        sequenceState.levers.push(entry);

        BJ.interactive(bGroup, {
          label: `Disjuntor #${num}`,
          verb: 'PUXAR',
          range: 3.8,
          enabled: () => sequenceState && !sequenceState.completed && !entry.pulled,
          onUse: () => {
            if (!sequenceState || sequenceState.completed || entry.pulled) return;
            const nextExpected = sequenceState.expected[sequenceState.progress];
            if (num === nextExpected) {
              entry.pulled = true;
              bGroup.userData.lever.rotation.x = 0.45;
              bGroup.userData.lever.material.color.setHex(0x58ff9a);
              bGroup.userData.lever.material.emissive.setHex(0x116633);
              bGroup.userData.led.material.color.setHex(0x58ff9a);
              sequenceState.progress++;
              BJ.sfx('breaker');
              advanceObjective(1);
              BJ.toast(`Disjuntor #${num} rearmado! (${sequenceState.progress}/${sequenceState.expected.length})`, 'ok');
              if (sequenceState.progress >= sequenceState.expected.length) {
                sequenceState.completed = true;
                BJ.state.worldsCompleted['M24'] = true;
                BJ.save();
                BJ.sfx('buy');
                BJ.toast('QUADRO DE FORÇA ESTABILIZADO!', 'ok', 5000);
                setTimeout(() => {
                  try {
                    if (BJ.ui && typeof BJ.ui.open === 'function') BJ.ui.open('ending');
                  } catch (e) {
                    BJ.toast('FINAL ALCANÇADO! Parabéns, Benjamim!', 'ok', 7000);
                  }
                }, 450);
              }
            } else {
              // Erro: choque e reset
              BJ.sfx('zap');
              if (BJ.player && typeof BJ.player.hurt === 'function') {
                BJ.player.hurt(18, 'Curto no Quadro de Força');
              }
              sequenceState.progress = 0;
              cw.objective.done = 0;
              BJ.emit('objectiveProgress', { done: 0, total: cw.objective.total });
              sequenceState.levers.forEach(lv => {
                lv.pulled = false;
                lv.group.userData.lever.rotation.x = -0.35;
                lv.group.userData.lever.material.color.setHex(0xff4d3b);
                lv.group.userData.lever.material.emissive.setHex(0x661108);
                lv.group.userData.led.material.color.setHex(0xff4d3b);
              });
              BJ.toast('Ordem incorreta! Todos os disjuntores desarmaram!', 'danger', 4000);
            }
          }
        });
      }
    }

    // 7. Spawnar pickups extras: 1–2 plugues, 1 fita VHS, 1 bilhete, suprimentos
    const worldPool = (BJ.data && Array.isArray(BJ.data.worlds)) ? BJ.data.worlds.filter(w => w.id !== 'M24') : [FALLBACK_WORLD];
    const plugCount = rng() < 0.55 ? 2 : 1;
    for (let i = 0; i < plugCount; i++) {
      const targetW = worldPool[Math.floor(rng() * worldPool.length)];
      const nextDist = layer >= 3 ? 'D3' : (rng() < 0.35 ? 'D2' : 'D1');
      const generated = makePlugDataForWorld(targetW.id, nextDist, 1, rng);
      const cp = pickCell(1.5);
      spawnWorldPickup(generated.itemId, { x: cp.x, y: 0, z: cp.z }, { plug: generated.plug });
    }

    // Fita VHS (prioriza não coletadas, em ordem para revelar M24)
    if (BJ.data && Array.isArray(BJ.data.tapes) && BJ.data.tapes.length) {
      const owned = BJ.state.tapes || [];
      const nextTape = BJ.data.tapes.find(t => !owned.includes(t.id))
        || BJ.data.tapes[Math.floor(rng() * BJ.data.tapes.length)];
      if (nextTape) {
        const ct = pickCell(1.4);
        spawnWorldPickup('fita_vhs', { x: ct.x, y: 0, z: ct.z }, { tapeId: nextTape.id });
      }
    }

    // Bilhete
    if (BJ.data && Array.isArray(BJ.data.notes) && BJ.data.notes.length) {
      const ownedN = BJ.state.notes || [];
      const nextNote = BJ.data.notes.find(n => !ownedN.includes(n.id))
        || BJ.data.notes[Math.floor(rng() * BJ.data.notes.length)];
      if (nextNote) {
        const cn = pickCell(1.2);
        spawnWorldPickup('ordem_servico', { x: cn.x, y: 0, z: cn.z }, { noteId: nextNote.id });
      }
    }

    // Suprimentos: pilhas, café, fita isolante
    ['pilhas', 'cafe', 'fita_isolante'].forEach((supId) => {
      const cs2 = pickCell(1.0);
      spawnWorldPickup(supId, { x: cs2.x, y: 0, z: cs2.z });
    });

    // 8. Spawnar Porta de Terra longe do centro
    const minDoorDist = Math.max(2.2, Math.floor(rows * 0.3));
    const doorCell = pickCell(minDoorDist);
    earthDoorCell = { r: doorCell.r, c: doorCell.c };
    earthDoorPos = new THREE.Vector3(doorCell.x, 0, doorCell.z);
    earthMarked = !!cw.earthMarked;

    const doorObj = makeGroundDoorMesh(earthMarked);
    doorObj.position.set(doorCell.x, 0, doorCell.z);
    if (earthMarked) {
      const gl = new THREE.PointLight(0x58ff9a, 2.0, 15, 2);
      gl.position.set(0, 2.4, 0.8);
      doorObj.add(gl);
    }
    BJ.worldRoot.add(doorObj);

    BJ.interactive(doorObj, {
      label: earthMarked ? 'Porta de Terra (Sinal Verde)' : 'Porta de Terra (Sem Pino Terra)',
      verb: 'VOLTAR À RÉGUA',
      range: 4.0,
      onUse: () => leave('door')
    });

    // 9. Spawnar mini-régua para camada mais funda (se layer < 3)
    if (layer < 3) {
      const miniCell = pickCell(Math.max(1.8, Math.floor(rows * 0.22)));
      const miniObj = makeMiniReguaMesh(layer + 1);
      miniObj.position.set(miniCell.x, 0, miniCell.z);
      BJ.worldRoot.add(miniObj);
      BJ.interactive(miniObj, {
        label: `Mini-Régua → Camada ${layer + 1}`,
        verb: 'DESCER CAMADA',
        range: 3.6,
        onUse: () => enterLayer()
      });
    }

    // 10. Entidades do mundo
    if (BJ.entities && typeof BJ.entities.spawnFor === 'function') {
      try {
        BJ.entities.spawnFor(world, rng);
      } catch (err) {
        console.warn('[BJ.worlds] entities.spawnFor failed:', err);
      }
    }

    // 11. Teleportar jogador para o centro seguro
    const ctr = Math.floor(rows / 2) * cellSize - mapSize + cellSize / 2;
    BJ.player.teleport(ctr, 1.6, ctr, 0);
    visitedCells.clear();
    markVisited(Math.floor(rows / 2), Math.floor(cols / 2));

    // 12. Emitir enterWorld
    BJ.emit('enterWorld', cw);
  }

  // ── API: enter ──
  function enter(plugUid, socketIdx = 0, opts = {}) {
    if (isEntering && !opts.force) return false;

    let plug = BJ.state.plugs && BJ.state.plugs[plugUid];
    if (!plug && opts.worldId) {
      const wDef = getWorldDef(opts.worldId);
      plug = {
        uid: plugUid || BJ.uid('dbg_plug'),
        worldId: wDef.id,
        seed: opts.seed || BJ.hash(wDef.id + '_' + Date.now()),
        pins: opts.pins || 3,
        amp: opts.amp || wDef.amp,
        volt: opts.volt || wDef.volt,
        distance: opts.distance || 'D1',
        variant: opts.variant || null,
        rarity: 'comum',
        burned: false
      };
    }
    if (!plug) {
      BJ.toast('Plugue inválido ou não encontrado.', 'danger');
      return false;
    }

    const world = getWorldDef(plug.worldId);

    // Detectar benjamim (2 plugues na mesma tomada)
    let fusedWith = opts.fusedWith || null;
    const socket = BJ.state.sockets && BJ.state.sockets[socketIdx];
    if (!fusedWith && socket && Array.isArray(socket.plugs) && socket.plugs.length >= 2) {
      const otherUid = socket.plugs.find(u => u !== plugUid);
      const otherPlug = otherUid && BJ.state.plugs && BJ.state.plugs[otherUid];
      if (otherPlug && otherPlug.worldId && otherPlug.worldId !== world.id) {
        fusedWith = otherPlug.worldId;
      }
    }
    const fusedWorld = fusedWith ? getWorldDef(fusedWith) : null;

    const layer = BJ.clamp(opts.layer || 1, 1, 3);
    const distance = opts.distance || plug.distance || 'D1';
    const variant = (opts.variant !== undefined) ? opts.variant : (plug.variant || null);
    const baseSeed = opts.seed || plug.seed || BJ.hash(world.id);
    const seed = layer > 1 ? BJ.hash(`${baseSeed}_L${layer}`) : baseSeed;

    captureBaseEnv();
    restorePixelRatio();
    resetVariantRefs();
    BJ.clearWorldRoot();
    if (BJ.entities && typeof BJ.entities.clear === 'function') {
      try { BJ.entities.clear(); } catch (_) { }
    }

    isEntering = true;
    const myToken = ++activeWorldToken;

    const hasTerraHint = !!(BJ.state.npc && BJ.state.npc.terraHint);
    BJ.state.currentWorld = {
      worldId: world.id,
      plugUid: plug.uid || plugUid,
      socketIdx: typeof socketIdx === 'number' ? socketIdx : 0,
      seed,
      variant,
      distance,
      layer,
      fusedWith,
      runLoot: [],
      objective: { done: 0, total: getObjectiveTotal(world) },
      returnReady: world.objective && world.objective.type === 'escape',
      startTime: Date.now(),
      escapeTimer: (world.objective && world.objective.type === 'escape')
        ? ((world.objective.params && world.objective.params.timeLimit) || 180)
        : null,
      earthMarked: (plug.pins === 3) || hasTerraHint
    };
    BJ.state.mode = 'world';

    // Atualizar classes do body
    document.body.classList.remove('bj-mode-menu', 'bj-mode-regua');
    document.body.classList.add('bj-mode-world');
    document.body.classList.toggle('bj-hide-mv', world.id !== 'M01');

    // Mostrar loading animado
    showLoading(world, { variant, distance, layer, fusedWith });
    BJ.sfx('plug');

    // Ajustar sliders DOM do base conforme mundo e distância
    const mz = world.maze || { cellSize: 12, extraOpen: 0.2, doorChance: 0.22, mapSize: 96 };
    const distMapSize = snapMapSize(mz.mapSize || 96);
    setSlider('cellSize', BJ.clamp(mz.cellSize || 12, 8, 24));
    setSlider('extraOpen', BJ.clamp(mz.extraOpen || 0.2, 0, 0.5));
    setSlider('doorChance', BJ.clamp(mz.doorChance || 0.22, 0, 0.8));
    setSlider('chMapSize', distMapSize);
    lastCellSize = BJ.clamp(mz.cellSize || 12, 8, 24);

    if (distance === 'D3') {
      setSlider('chAnomTeto', 45);
      setSlider('chAnomFlut', 30);
      setSlider('chAnomParede', 35);
    } else if (distance === 'D2') {
      setSlider('chAnomTeto', 22);
      setSlider('chAnomFlut', 14);
      setSlider('chAnomParede', 18);
    } else {
      setSlider('chAnomTeto', 4);
      setSlider('chAnomFlut', 2);
      setSlider('chAnomParede', 4);
    }

    const buildToken = ++activeBuildToken;
    pendingBuild = {
      token: buildToken,
      world,
      fusedWorld,
      distance,
      variant,
      layer,
      seed,
      done: false
    };

    const delayMs = opts.fast ? 260 : 1080;

    // Construir labirinto determinístico com semente do plugue
    setTimeout(() => {
      if (myToken !== activeWorldToken) return;
      try {
        if (typeof reconstruirMundo === 'function') {
          BJ.withSeededRandom(seed, reconstruirMundo);
        } else {
          finalizePendingBuild();
        }
      } catch (err) {
        console.error('[BJ.worlds] reconstruirMundo error:', err);
        finalizePendingBuild();
      }
      // Fallback caso evento mazeRebuilt não dispare
      setTimeout(() => {
        if (pendingBuild && pendingBuild.token === buildToken && !pendingBuild.done) {
          finalizePendingBuild();
        }
      }, 120);
    }, 45);

    loadingTimer = setTimeout(() => {
      if (myToken !== activeWorldToken) return;
      hideLoading();
      isEntering = false;
      const lbl = world.objective ? world.objective.label : '';
      BJ.toast(`${world.name} (${world.id}${fusedWith ? ' × ' + fusedWith : ''}) — ${lbl}`, 'info', 4200);
      if (!BJ.modal && typeof isMobile !== 'undefined' && !isMobile && typeof controls !== 'undefined' && controls) {
        try { controls.lock(); } catch (_) { }
      }
    }, delayMs);

    return true;
  }

  function finalizePendingBuild() {
    if (!pendingBuild || pendingBuild.done) return;
    pendingBuild.done = true;
    const ctx = pendingBuild;
    pendingBuild = null;
    try {
      setupBuiltWorld(ctx);
    } catch (err) {
      console.error('[BJ.worlds] setupBuiltWorld error:', err);
    }
  }

  // ── API: enterLayer ──
  function enterLayer() {
    const cw = BJ.state.currentWorld;
    if (BJ.state.mode !== 'world' || !cw) return false;
    if (cw.layer >= 3) {
      BJ.toast('Camada máxima (3) atingida!', 'warn');
      return false;
    }
    const nextLayer = cw.layer + 1;
    const nextDist = cw.distance === 'D1' ? 'D2' : 'D3';
    BJ.state.heat = Math.min(100, (BJ.state.heat || 0) + 12);
    BJ.emit('heatChanged', BJ.state.heat);
    BJ.sfx('door');
    BJ.toast(`Descendo para Camada ${nextLayer} (${nextDist})...`, 'warn', 2400);
    return enter(cw.plugUid, cw.socketIdx, {
      worldId: cw.worldId,
      layer: nextLayer,
      distance: nextDist,
      variant: cw.variant,
      fusedWith: cw.fusedWith,
      seed: cw.seed,
      force: true
    });
  }

  // ── API: leave ──
  function leave(reason = 'door') {
    const cw = BJ.state.currentWorld;
    if (cw && (reason === 'door' || reason === 'exitAlt')) {
      const world = getWorldDef(cw.worldId);
      const completed = (reason === 'exitAlt')
        || (cw.objective && cw.objective.done >= cw.objective.total)
        || (world.objective && world.objective.type === 'escape');

      if (completed) {
        BJ.state.worldsCompleted[cw.worldId] = true;
        const dMult = getDistanceDef(cw.distance).rewardMult || 1.0;
        const lMult = 1 + ((cw.layer || 1) - 1) * 0.4;
        const fMult = cw.fusedWith ? 1.7 : 1.0;
        const flagMult = BJ.state.flag === 'vermelha' ? 1.35 : (BJ.state.flag === 'amarela' ? 1.15 : 1.0);
        const reward = Math.round((60 + (world.watts || 200) * 0.15) * dMult * lMult * fMult * flagMult);
        BJ.state.credits = (BJ.state.credits || 0) + reward;
        BJ.emit('creditsChanged', BJ.state.credits);
        BJ.sfx('buy');
        BJ.toast(`Saída segura! Recompensa: +${reward} créditos.`, 'ok', 4200);

        // Completar ordem ativa se corresponder a este mundo
        const activeOrder = BJ.state.orders && BJ.state.orders.active;
        const activeId = typeof activeOrder === 'string' ? activeOrder : (activeOrder && activeOrder.id);
        if (activeId && BJ.data && Array.isArray(BJ.data.orders)) {
          const orderDef = BJ.data.orders.find(o => o.id === activeId);
          if (orderDef && orderDef.worldId === cw.worldId) {
            BJ.state.credits += orderDef.reward;
            if (!Array.isArray(BJ.state.orders.done)) BJ.state.orders.done = [];
            if (!BJ.state.orders.done.includes(orderDef.id)) BJ.state.orders.done.push(orderDef.id);
            BJ.state.orders.active = null;
            BJ.emit('orderCompleted', { id: orderDef.id });
            BJ.emit('creditsChanged', BJ.state.credits);
            BJ.toast(`Ordem "${orderDef.title}" concluída! +${orderDef.reward} cr.`, 'ok', 4800);
          }
        }
      } else {
        BJ.toast('Você saiu antes de concluir o objetivo.', 'warn', 3200);
      }
    } else if (reason === 'redButton') {
      BJ.toast('Botão vermelho acionado! Retorno de emergência.', 'danger', 3800);
    } else if (reason === 'fire') {
      BJ.toast('Ramo superaqueceu e pegou fogo! Voltando à Régua.', 'danger', 4200);
    }

    BJ.emit('leaveWorld', { reason, worldId: cw ? cw.worldId : null });

    if (BJ.entities && typeof BJ.entities.clear === 'function') {
      try { BJ.entities.clear(); } catch (_) { }
    }
    restorePixelRatio();
    goRegua();
  }

  // ── API: goRegua ──
  function goRegua() {
    activeWorldToken++;
    isEntering = false;
    pendingBuild = null;
    hideLoading();
    resetVariantRefs();
    visitedCells.clear();
    earthDoorPos = null;
    earthDoorCell = null;
    earthMarked = false;

    BJ.clearWorldRoot();
    if (BJ.entities && typeof BJ.entities.clear === 'function') {
      try { BJ.entities.clear(); } catch (_) { }
    }
    restorePixelRatio();

    document.body.classList.remove('bj-mode-world', 'bj-mode-menu', 'bj-hide-mv');
    document.body.classList.add('bj-mode-regua');

    BJ.state.mode = 'regua';
    BJ.state.currentWorld = null;

    if (typeof sanidade !== 'undefined' && sanidade < 60) sanidade = 60;
    if (typeof deathActive !== 'undefined') deathActive = false;
    if (typeof victoryActive !== 'undefined') victoryActive = false;
    neutralizeBaseSystems();

    // Restaurar iluminação limpa da Régua
    if (typeof scene !== 'undefined' && scene) {
      if (scene.fog) {
        scene.fog.color.setHex(0x1b170f);
        scene.fog.density = 0.011;
      }
      if (scene.background && scene.background.setHex) {
        scene.background.setHex(0x14110b);
      }
    }
    if (typeof luzAmbienteRef !== 'undefined' && luzAmbienteRef) {
      luzAmbienteRef.color.setHex(0xf2e8cf);
      luzAmbienteRef.intensity = 0.55;
    }
    if (typeof poolDeLuzesReais !== 'undefined' && Array.isArray(poolDeLuzesReais)) {
      for (let i = 0; i < poolDeLuzesReais.length; i++) {
        if (poolDeLuzesReais[i] && poolDeLuzesReais[i].light) {
          poolDeLuzesReais[i].light.color.setHex(0xfff0cc);
        }
      }
    }
    setSlider('fogDensity', '0.011');
    setSlider('luzAmb', '0.55');
    setColorInput('fogColor', 0x1b170f);

    // Restaurar posição do jogador na frente da Régua
    const ox = (BJ.REGUA_ORIGIN && typeof BJ.REGUA_ORIGIN.x === 'number') ? BJ.REGUA_ORIGIN.x : -2000;
    const oz = (BJ.REGUA_ORIGIN && typeof BJ.REGUA_ORIGIN.z === 'number') ? BJ.REGUA_ORIGIN.z : -2000;
    BJ.player.teleport(ox, 1.6, oz + 22, 0);

    ensureM24PlugIfEligible();
    BJ.save();
    BJ.emit('enterRegua');
  }

  // ── API: mapData / getCurrent / markVisited ──
  function markVisited(r, c) {
    const { rows, cols } = getSafeRowsCols();
    if (r < 0 || r >= rows || c < 0 || c >= cols) return;
    visitedCells.add(`${r},${c}`);
  }

  function mapData() {
    const { rows, cols, cellSize, mapSize } = getSafeRowsCols();
    let playerCell = { r: Math.floor(rows / 2), c: Math.floor(cols / 2) };
    if (typeof camera !== 'undefined' && camera && camera.position) {
      playerCell = worldToCell(camera.position.x, camera.position.z);
    }
    return {
      grid: typeof gridRef !== 'undefined' ? gridRef : null,
      rows,
      cols,
      cellSize,
      mapSize,
      playerCell,
      visited: Array.from(visitedCells),
      earthDoorCell,
      earthMarked: !!earthMarked
    };
  }

  function getCurrent() {
    return BJ.state.currentWorld || null;
  }

  // ── Interceptar finalDoorPos no interagir base ──
  function installFinalDoorPatch() {
    if (typeof window.interagir !== 'function') return;
    const prevInteragir = window.interagir;
    window.interagir = function () {
      if (BJ.state.mode === 'world' && typeof finalDoorPos !== 'undefined' && finalDoorPos && typeof camera !== 'undefined' && camera) {
        const promptEl = document.getElementById('bj-prompt');
        const hoveringBJ = promptEl && promptEl.style.display === 'block';
        const isDead = (typeof deathActive !== 'undefined' && deathActive);
        if (!hoveringBJ && !isDead && camera.position.distanceTo(finalDoorPos) < 2.8) {
          leave('exitAlt');
          return;
        }
      }
      return prevInteragir.apply(this, arguments);
    };
  }

  // ── Registrar Módulo ──
  BJ.module('worlds', {
    init() {
      ensureLoadingEl();
      installFinalDoorPatch();

      BJ.on('mazeRebuilt', () => {
        if (pendingBuild && !pendingBuild.done) {
          finalizePendingBuild();
        } else if (BJ.state.mode === 'world' && BJ.state.currentWorld) {
          syncMultiversalRoot(BJ.state.currentWorld.worldId);
        }
      });

      BJ.on('itemPicked', (payload) => {
        const cw = BJ.state.currentWorld;
        if (!cw || BJ.state.mode !== 'world' || !targetObjectiveItem) return;
        if (payload && payload.id === targetObjectiveItem && cw.objective.done < cw.objective.total) {
          advanceObjective(1);
        }
      });

      BJ.onUpdate((dt, t) => {
        const mode = BJ.state.mode;

        if (mode === 'regua' || mode === 'menu') {
          neutralizeBaseSystems();
          return;
        }

        if (mode !== 'world') return;
        const cw = BJ.state.currentWorld;
        if (!cw) return;

        // Manter NODE 09 escondido fora de M01
        if (cw.worldId !== 'M01') {
          const mvObj = (typeof scene !== 'undefined' && scene) ? scene.getObjectByName('MULTIVERSAL_NODE_09_ROOT') : null;
          if (mvObj && mvObj.visible) {
            mvObj.position.y = -500;
            mvObj.visible = false;
          }
        }

        // Marcar célula visitada
        if (typeof camera !== 'undefined' && camera && camera.position) {
          const pc = worldToCell(camera.position.x, camera.position.z);
          markVisited(pc.r, pc.c);
        }

        // Escape timer
        if (typeof cw.escapeTimer === 'number' && !BJ.modal && !(typeof deathActive !== 'undefined' && deathActive)) {
          cw.escapeTimer = Math.max(0, cw.escapeTimer - dt);
          if (lastEscapeWarn > 60 && cw.escapeTimer <= 60) {
            lastEscapeWarn = 60;
            BJ.toast('60 segundos restantes para escapar!', 'warn');
            BJ.sfx('alarm');
          } else if (lastEscapeWarn > 30 && cw.escapeTimer <= 30) {
            lastEscapeWarn = 30;
            BJ.toast('30 segundos! Corra para a Porta de Terra!', 'danger');
            BJ.sfx('alarm');
          } else if (lastEscapeWarn > 10 && cw.escapeTimer <= 10) {
            lastEscapeWarn = 10;
            BJ.toast('10 segundos!', 'danger');
            BJ.sfx('alarm');
          }
          if (cw.escapeTimer <= 0) {
            cw.escapeTimer = null;
            BJ.player.die('Inundação / Pulso');
          }
        }

        // Animações leves de variantes
        if (waterMesh) {
          waterMesh.position.y = 0.35 + Math.sin(t * 1.4) * 0.025;
        }
        if (snowPoints && snowPoints.geometry) {
          const posAttr = snowPoints.geometry.attributes.position;
          const wallH = (typeof WALL_HEIGHT !== 'undefined') ? WALL_HEIGHT : 4.0;
          for (let i = 0; i < posAttr.count; i++) {
            let y = posAttr.getY(i) - dt * 0.85;
            if (y < 0.05) y = wallH;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
        }
        if (emberPoints && emberPoints.geometry) {
          const posAttr = emberPoints.geometry.attributes.position;
          const wallH = (typeof WALL_HEIGHT !== 'undefined') ? WALL_HEIGHT : 4.0;
          for (let i = 0; i < posAttr.count; i++) {
            let y = posAttr.getY(i) + dt * 0.65;
            if (y > wallH) y = 0.05;
            posAttr.setY(i, y);
          }
          posAttr.needsUpdate = true;
        }
        if (xmasBulbs.length) {
          for (let i = 0; i < xmasBulbs.length; i++) {
            const b = xmasBulbs[i];
            const on = Math.sin(t * 3.8 + (b.userData.phase || 0)) > -0.15;
            b.material.color.setHex(on ? b.userData.baseColor : 0x222018);
          }
        }
        if (candleFlames.length) {
          for (let i = 0; i < candleFlames.length; i++) {
            const f = candleFlames[i];
            const flick = 0.85 + Math.sin(t * 12 + (f.userData.phase || 0)) * 0.18;
            f.scale.set(flick, 0.9 + (flick - 0.85) * 1.1, flick);
            if (f.userData.pointLight) {
              f.userData.pointLight.intensity = 1.15 + (flick - 0.85) * 1.6;
            }
          }
        }
      });
    }
  });

  Object.assign(BJ.worlds, {
    enter,
    leave,
    goRegua,
    enterLayer,
    mapData,
    getCurrent,
    markVisited
  });
})();
