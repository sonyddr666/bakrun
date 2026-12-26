/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Sistema de Itens, Inventário, Stash e Modelos 3D
   (js/bj-items.js)
   Registra BJ.module('items') e expõe API em BJ.items.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const PLUG_ITEM_IDS = new Set([
    'plugue_comum',
    'plugue_raro',
    'plugue_lendario',
    'plugue_2pinos',
    'plugue_20a'
  ]);

  const CATEGORY_LABELS = {
    ferramenta: 'Ferramenta',
    equipamento: 'Equipamento',
    consumivel: 'Consumível',
    plugue: 'Plugue',
    adaptador: 'Adaptador',
    componente: 'Componente',
    historia: 'História',
    chave: 'Chave'
  };

  const RARITY_LABELS = {
    comum: 'Comum',
    incomum: 'Incomum',
    raro: 'Raro',
    lendario: 'Lendário'
  };

  // Estado interno efêmero (não serializado diretamente)
  const pickups = [];
  const lures = [];
  let staminaBuffTimer = 0;
  let staminaBuffNotified = false;
  let detectorCooldown = 0;
  let selectedDetailSlot = null;
  let activeInvTab = 'mochila'; // 'mochila' | 'plugues'
  let hotbarEl = null;
  let styleInjected = false;
  let keyHookInstalled = false;
  let lastLampRefState = null;

  // Caches de geometria/material Three.js (reuso + proteção contra dispose)
  const geoCache = {};
  const matCache = {};
  let mapCanvasTex = null;

  // ── Helpers de dados e estado ──
  function itemDef(id) {
    return (BJ.data && BJ.data.itemById && BJ.data.itemById[id]) || null;
  }

  function isPlugItem(id) {
    return PLUG_ITEM_IDS.has(id);
  }

  function ensureInventoryArray() {
    const size = Math.max(1, Number(BJ.state.invSize) || 6);
    BJ.state.invSize = size;
    if (!Array.isArray(BJ.state.inventory)) BJ.state.inventory = [];
    while (BJ.state.inventory.length < size) BJ.state.inventory.push(null);
    if (BJ.state.inventory.length > size) {
      // Não descarta itens se encolher por algum motivo; apenas garante tamanho mínimo
      BJ.state.invSize = BJ.state.inventory.length;
    }
    if (!BJ.state.stash || typeof BJ.state.stash !== 'object') BJ.state.stash = {};
    if (!BJ.state.plugs || typeof BJ.state.plugs !== 'object') BJ.state.plugs = {};
    if (!Array.isArray(BJ.state.tapes)) BJ.state.tapes = [];
    if (!Array.isArray(BJ.state.notes)) BJ.state.notes = [];
    return BJ.state.inventory;
  }

  function plugItemIdFor(plug) {
    if (!plug) return 'plugue_comum';
    if (plug.rarity === 'lendario' || plug.worldId === 'M24') return 'plugue_lendario';
    if (plug.rarity === 'raro') return 'plugue_raro';
    if (plug.pins === 2) return 'plugue_2pinos';
    if (plug.amp === 20) return 'plugue_20a';
    return 'plugue_comum';
  }

  function plugMatchesItem(plug, itemId) {
    if (!plug) return false;
    switch (itemId) {
      case 'plugue_lendario': return plug.rarity === 'lendario' || plug.worldId === 'M24';
      case 'plugue_raro': return plug.rarity === 'raro';
      case 'plugue_2pinos': return plug.pins === 2;
      case 'plugue_20a': return plug.amp === 20 && plug.rarity !== 'lendario';
      case 'plugue_comum': return plug.pins === 3 && plug.amp === 10 && plug.rarity !== 'raro' && plug.rarity !== 'lendario';
      default: return false;
    }
  }

  function pickWorldForPlug(itemId) {
    const worlds = (BJ.data && BJ.data.worlds) || [];
    if (!worlds.length) return { id: 'M01', amp: 10, volt: 127 };
    if (itemId === 'plugue_lendario') {
      return (BJ.data.worldById && BJ.data.worldById.M24) || worlds[worlds.length - 1];
    }
    let pool;
    if (itemId === 'plugue_20a') {
      pool = worlds.filter(w => w.amp === 20 && w.id !== 'M24');
    } else if (itemId === 'plugue_raro') {
      pool = worlds.filter(w => w.id !== 'M01' && w.id !== 'M24');
    } else {
      pool = worlds.filter(w => w.amp === 10 && w.id !== 'M24');
    }
    if (!pool.length) pool = worlds;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function unlockNextTape() {
    const tapes = (BJ.data && BJ.data.tapes) || [];
    ensureInventoryArray();
    for (let i = 0; i < tapes.length; i++) {
      if (!BJ.state.tapes.includes(tapes[i].id)) {
        BJ.state.tapes.push(tapes[i].id);
        return tapes[i];
      }
    }
    return null;
  }

  function recordRunLoot(entry) {
    if (BJ.state.mode === 'world' && BJ.state.currentWorld) {
      if (!Array.isArray(BJ.state.currentWorld.runLoot)) {
        BJ.state.currentWorld.runLoot = [];
      }
      BJ.state.currentWorld.runLoot.push(entry);
    }
  }

  function safeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ── Som do detector de zumbido ──
  function playDetectorBeep(prox01) {
    try {
      if (typeof audioCtx === 'undefined' || !audioCtx) return;
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => { });
      const vol = BJ.clamp((BJ.state && BJ.state.settings ? BJ.state.settings.volume : 0.8), 0, 1);
      if (vol <= 0.01) return;
      const dest = (typeof masterGainNode !== 'undefined' && masterGainNode) ? masterGainNode : audioCtx.destination;
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = 'sine';
      const freq = 420 + prox01 * 560;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, t + 0.06);
      const amp = (0.035 + prox01 * 0.065) * vol;
      g.gain.setValueAtTime(amp, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.075);
    } catch (_) { }
  }

  // ── API Principal de Inventário e Plugues ──
  function givePlug(opts) {
    ensureInventoryArray();
    const o = opts || {};
    const requestedWorld = o.worldId && BJ.data && BJ.data.worldById && BJ.data.worldById[o.worldId];
    const rarity = o.rarity || (requestedWorld && requestedWorld.id === 'M24' ? 'lendario' : 'comum');
    const inferredType = rarity === 'lendario'
      ? 'plugue_lendario'
      : rarity === 'raro'
        ? 'plugue_raro'
        : o.pins === 2
          ? 'plugue_2pinos'
          : o.amp === 20
            ? 'plugue_20a'
            : 'plugue_comum';
    const w = requestedWorld || pickWorldForPlug(inferredType);
    const uid = o.uid || BJ.uid('plug');
    const validDist = (o.distance === 'D1' || o.distance === 'D2' || o.distance === 'D3') ? o.distance : 'D1';

    const plug = {
      uid,
      worldId: w.id,
      seed: (typeof o.seed === 'number' && isFinite(o.seed)) ? (o.seed | 0) : (1 + Math.floor(Math.random() * 999999)),
      pins: o.pins === 2 ? 2 : 3,
      amp: o.amp === 20 ? 20 : (o.amp === 10 ? 10 : (w.amp === 20 ? 20 : 10)),
      volt: o.volt === 220 ? 220 : (o.volt === 127 ? 127 : (w.volt === 220 ? 220 : 127)),
      distance: validDist,
      variant: o.variant !== undefined ? o.variant : null,
      rarity,
      burned: !!o.burned
    };

    BJ.state.plugs[uid] = plug;
    if (!o.silent) {
      BJ.state.stats.itemsFound = (BJ.state.stats.itemsFound || 0) + 1;
    }
    if (!o.noLoot) {
      recordRunLoot({ id: plugItemIdFor(plug), uid, qty: 1 });
    }
    BJ.emit('inventoryChanged');
    refreshInventoryModal();
    return plug;
  }

  function give(id, qty) {
    ensureInventoryArray();
    const amount = Math.max(0, Math.floor(qty === undefined ? 1 : qty));
    if (amount <= 0) return 0;

    const def = itemDef(id);
    if (!def) {
      console.warn('[BJ.items] item desconhecido:', id);
      return 0;
    }

    // Plugues não ocupam slots de inventário; viram entradas em BJ.state.plugs
    if (isPlugItem(id)) {
      const variants = (BJ.data && BJ.data.variants) || [];
      for (let i = 0; i < amount; i++) {
        const w = pickWorldForPlug(id);
        let pins = 3;
        let amp = w.amp || 10;
        let volt = w.volt || 127;
        let distance = 'D1';
        let variant = null;
        let rarity = 'comum';

        if (id === 'plugue_2pinos') {
          pins = 2;
          amp = 10;
        } else if (id === 'plugue_20a') {
          amp = 20;
          rarity = 'incomum';
          distance = Math.random() < 0.45 ? 'D2' : 'D1';
        } else if (id === 'plugue_raro') {
          rarity = 'raro';
          distance = Math.random() < 0.55 ? 'D2' : 'D3';
          if (variants.length && Math.random() < 0.75) {
            variant = variants[Math.floor(Math.random() * variants.length)].id;
          }
        } else if (id === 'plugue_lendario') {
          rarity = 'lendario';
          amp = 20;
          volt = 220;
          distance = 'D3';
          if (variants.length && Math.random() < 0.5) {
            variant = variants[Math.floor(Math.random() * variants.length)].id;
          }
        } else {
          // plugue_comum
          amp = 10;
          distance = Math.random() < 0.2 ? 'D2' : 'D1';
          if (variants.length && Math.random() < 0.2) {
            variant = variants[Math.floor(Math.random() * variants.length)].id;
          }
        }

        const plug = givePlug({
          worldId: w.id,
          pins,
          amp,
          volt,
          distance,
          variant,
          rarity,
          burned: false
        });
        BJ.toast(`Plugue obtido: ${w.name} (${plug.pins}P · ${plug.amp}A · ${plug.volt}V)`, rarity === 'lendario' ? 'warn' : 'ok', 3600);
      }
      BJ.emit('itemPicked', { id, qty: amount });
      return amount;
    }

    // Fitas VHS também desbloqueiam em state.tapes
    if (id === 'fita_vhs') {
      const unlocked = unlockNextTape();
      if (unlocked) {
        BJ.toast(`Fita desbloqueada: ${unlocked.title}`, 'ok', 4200);
      }
    }

    const inv = BJ.state.inventory;
    const maxStack = Math.max(1, def.stack || 1);
    let remaining = amount;

    // 1) Empilhar em slots existentes
    for (let i = 0; i < inv.length && remaining > 0; i++) {
      const s = inv[i];
      if (s && s.id === id && s.qty < maxStack) {
        const space = maxStack - s.qty;
        const add = Math.min(space, remaining);
        s.qty += add;
        remaining -= add;
      }
    }

    // 2) Usar slots vazios
    for (let i = 0; i < inv.length && remaining > 0; i++) {
      if (!inv[i]) {
        const add = Math.min(maxStack, remaining);
        inv[i] = { id, qty: add };
        remaining -= add;
      }
    }

    const added = amount - remaining;
    if (added > 0) {
      BJ.state.stats.itemsFound = (BJ.state.stats.itemsFound || 0) + added;
      recordRunLoot({ id, qty: added });
      BJ.emit('itemPicked', { id, qty: added });
      BJ.emit('inventoryChanged');
      refreshInventoryModal();
    } else if (id === 'fita_vhs') {
      // Mesmo com inventário cheio, atualiza UI se fita foi desbloqueada
      BJ.emit('inventoryChanged');
      refreshInventoryModal();
    }
    return added;
  }

  function count(id) {
    ensureInventoryArray();
    if (isPlugItem(id)) {
      const plugs = BJ.state.plugs || {};
      let n = 0;
      for (const uid in plugs) {
        if (Object.prototype.hasOwnProperty.call(plugs, uid) && plugMatchesItem(plugs[uid], id)) n++;
      }
      return n;
    }
    let total = 0;
    const inv = BJ.state.inventory;
    for (let i = 0; i < inv.length; i++) {
      if (inv[i] && inv[i].id === id) total += inv[i].qty;
    }
    return total;
  }

  function has(id) {
    return count(id) > 0;
  }

  function take(id, qty) {
    ensureInventoryArray();
    const need = Math.max(1, Math.floor(qty === undefined ? 1 : qty));
    if (count(id) < need) return false;

    if (isPlugItem(id)) {
      const plugs = BJ.state.plugs;
      let rem = need;
      for (const uid of Object.keys(plugs)) {
        if (rem <= 0) break;
        if (plugMatchesItem(plugs[uid], id)) {
          delete plugs[uid];
          rem--;
        }
      }
      BJ.emit('inventoryChanged');
      refreshInventoryModal();
      return true;
    }

    const inv = BJ.state.inventory;
    let remaining = need;
    for (let i = inv.length - 1; i >= 0 && remaining > 0; i--) {
      const s = inv[i];
      if (!s || s.id !== id) continue;
      const takeNow = Math.min(s.qty, remaining);
      s.qty -= takeNow;
      remaining -= takeNow;
      if (s.qty <= 0) inv[i] = null;
    }
    BJ.emit('inventoryChanged');
    refreshInventoryModal();
    return true;
  }

  function consumeSlot(slotIdx, qty = 1) {
    const inv = ensureInventoryArray();
    const s = inv[slotIdx];
    if (!s || s.qty < qty) return false;
    s.qty -= qty;
    if (s.qty <= 0) inv[slotIdx] = null;
    return true;
  }

  function shockImmune() {
    return has('luvas') || has('botas');
  }

  function hasTransformador() {
    return has('transformador');
  }

  function applyHeadlampVisuals() {
    if (typeof lanternaRef === 'undefined' || !lanternaRef) return;
    const on = !!BJ.state.headlampEquipped;
    if (on) {
      lanternaRef.distance = 30;
      lanternaRef.angle = Math.PI / 4.2;
      if (typeof lanternaAtiva !== 'undefined' && lanternaAtiva && typeof bateriaNivel !== 'undefined' && bateriaNivel > 0) {
        lanternaRef.intensity = bateriaNivel < 0.2 ? lanternaRef.intensity : 2.35;
      }
    } else {
      lanternaRef.distance = 18;
      lanternaRef.angle = Math.PI / 6;
      if (typeof lanternaAtiva !== 'undefined' && lanternaAtiva && typeof bateriaNivel !== 'undefined' && bateriaNivel >= 0.2) {
        lanternaRef.intensity = 1.8;
      }
    }
    lastLampRefState = on;
  }

  // ── Lâmpada isca arremessável ──
  function throwLure() {
    if (typeof THREE === 'undefined') return null;
    const parent = (BJ.state.mode === 'regua' ? BJ.reguaRoot : BJ.worldRoot) || (typeof scene !== 'undefined' ? scene : null);
    if (!parent) return null;

    const grp = new THREE.Group();
    const bulbModel = model('lampada_isca');
    bulbModel.scale.setScalar(1.1);
    grp.add(bulbModel);

    // Brilho quente leve
    const light = new THREE.PointLight(0xffcf70, 2.2, 12, 2);
    light.position.set(0, 0.15, 0);
    grp.add(light);

    const startPos = new THREE.Vector3();
    const dir = new THREE.Vector3(0, 0, -1);
    if (typeof camera !== 'undefined' && camera) {
      camera.getWorldPosition(startPos);
      camera.getWorldDirection(dir);
    } else {
      startPos.set(0, 1.5, 0);
    }

    const originOffset = (parent === BJ.reguaRoot) ? BJ.REGUA_ORIGIN : null;
    startPos.addScaledVector(dir, 0.7);
    startPos.y -= 0.15;
    if (originOffset) {
      grp.position.set(startPos.x - originOffset.x, startPos.y - originOffset.y, startPos.z - originOffset.z);
    } else {
      grp.position.copy(startPos);
    }
    parent.add(grp);

    const vel = dir.clone().multiplyScalar(8.5);
    vel.y = Math.max(vel.y + 2.5, 2.2);
    const floorY = originOffset ? 0.16 : Math.max(0.16, (startPos.y - 1.5));

    const entry = {
      obj: grp,
      light,
      vel,
      life: 15,
      floorY,
      emittedAtRest: false
    };
    lures.push(entry);

    const worldPos = { x: startPos.x + dir.x * 5, y: floorY, z: startPos.z + dir.z * 5 };
    BJ.emit('lure', { pos: worldPos, duration: 15 });
    return entry;
  }

  // ── Uso de Itens ──
  function use(slot) {
    ensureInventoryArray();
    const idx = (typeof slot === 'number') ? slot : (BJ.state.selectedSlot || 0);
    const entry = BJ.state.inventory[idx];
    if (!entry) {
      BJ.toast('Nenhum item neste espaço.', 'warn', 1800);
      return false;
    }

    const def = itemDef(entry.id);
    if (!def) return false;
    const id = entry.id;
    let consumed = false;
    let used = true;

    switch (id) {
      case 'lanterna': {
        if (typeof lanternaAtiva !== 'undefined') {
          lanternaAtiva = !lanternaAtiva;
          if (typeof lanternaRef !== 'undefined' && lanternaRef) {
            lanternaRef.intensity = lanternaAtiva ? ((typeof bateriaNivel !== 'undefined' && bateriaNivel > 0) ? (BJ.state.headlampEquipped ? 2.35 : 1.8) : 0) : 0;
          }
          BJ.sfx('click');
          BJ.toast(`Lanterna ${lanternaAtiva ? 'ligada' : 'desligada'}.`, 'info', 2000);
        } else {
          BJ.toast('Lanterna pronta (tecla F).', 'info', 2000);
        }
        break;
      }

      case 'lanterna_cabeca': {
        BJ.state.headlampEquipped = !BJ.state.headlampEquipped;
        applyHeadlampVisuals();
        BJ.sfx('click');
        BJ.toast(
          BJ.state.headlampEquipped
            ? 'Lanterna de cabeça equipada! (+alcance, menor dreno)'
            : 'Lanterna de cabeça guardada.',
          BJ.state.headlampEquipped ? 'ok' : 'info',
          2800
        );
        break;
      }

      case 'pilhas': {
        if (typeof bateriaNivel !== 'undefined' && bateriaNivel >= 0.999) {
          BJ.toast('Bateria já está carregada (100%).', 'warn', 2200);
          used = false;
          break;
        }
        if (typeof bateriaNivel !== 'undefined') {
          bateriaNivel = Math.min(1.0, bateriaNivel + 0.5);
          BJ.toast(`Bateria recarregada: ${Math.round(bateriaNivel * 100)}%.`, 'ok', 2500);
        } else {
          BJ.toast('Pilhas utilizadas (+50% bateria).', 'ok', 2500);
        }
        BJ.sfx('pickup');
        consumed = true;
        break;
      }

      case 'cafe': {
        if (typeof sanidade !== 'undefined') sanidade = Math.min(100, sanidade + 35);
        if (typeof stressLevel !== 'undefined') stressLevel = 0;
        BJ.sfx('coffee');
        BJ.toast('Café da Dona Neusa! +35 sanidade e stress zerado.', 'ok', 3000);
        consumed = true;
        break;
      }

      case 'agua_amendoas': {
        if (typeof sanidade !== 'undefined') sanidade = Math.min(100, sanidade + 25);
        if (typeof colapsoProgress !== 'undefined') colapsoProgress = Math.max(0, colapsoProgress - 0.45);
        if (typeof stressLevel !== 'undefined') stressLevel = Math.max(0, stressLevel - 0.3);
        BJ.sfx('coffee');
        BJ.toast('Água de amêndoas: +25 sanidade e colapso reduzido.', 'ok', 3000);
        consumed = true;
        break;
      }

      case 'pao_de_queijo': {
        window.mvStamina = 100;
        staminaBuffTimer = 20;
        staminaBuffNotified = false;
        BJ.sfx('pickup');
        BJ.toast('Pão de queijo quentinho! Fôlego cheio e sem dreno por 20 s.', 'ok', 3200);
        consumed = true;
        break;
      }

      case 'lampada_isca': {
        throwLure();
        BJ.sfx('click');
        BJ.toast('Lâmpada isca arremessada (15 s)!', 'ok', 2600);
        consumed = true;
        break;
      }

      case 'fita_isolante': {
        if ((BJ.state.heat || 0) > 0) {
          const oldHeat = BJ.state.heat;
          BJ.state.heat = Math.max(0, oldHeat - 15);
          BJ.emit('heatChanged', BJ.state.heat);
          BJ.sfx('pickup');
          BJ.toast(`Fita isolante aplicada! Calor: ${Math.round(oldHeat)}% → ${Math.round(BJ.state.heat)}%.`, 'ok', 2800);
          consumed = true;
          break;
        }
        const burnedUid = Object.keys(BJ.state.plugs || {}).find(u => BJ.state.plugs[u] && BJ.state.plugs[u].burned);
        if (burnedUid) {
          BJ.state.plugs[burnedUid].burned = false;
          const bw = BJ.data.worldById && BJ.data.worldById[BJ.state.plugs[burnedUid].worldId];
          BJ.sfx('pickup');
          BJ.toast(`Plugue reparado: ${bw ? bw.name : burnedUid}!`, 'ok', 3000);
          consumed = true;
          break;
        }
        BJ.toast('Nada para isolar ou reparar agora (calor 0%, nenhum plugue queimado).', 'info', 2800);
        used = false;
        break;
      }

      case 'chave_teste': {
        BJ.emit('testProbe');
        let mimicDist = null;
        try {
          if (BJ.entities && typeof BJ.entities.list === 'function') {
            const list = BJ.entities.list() || [];
            const camPos = (typeof camera !== 'undefined' && camera) ? camera.position : null;
            for (const ent of list) {
              if (!ent) continue;
              const isMimic = ent.id === 'E04' || ent.type === 'E04' || ent.behavior === 'mimicDoor';
              if (isMimic && ent.mesh && camPos) {
                const d = ent.mesh.position.distanceTo(camPos);
                if (mimicDist === null || d < mimicDist) mimicDist = d;
              }
            }
          } else if (BJ.entities && typeof BJ.entities.nearest === 'function') {
            const near = BJ.entities.nearest();
            if (near && (near.id === 'E04' || near.type === 'E04' || (near.entity && near.entity.id === 'E04'))) {
              mimicDist = near.dist != null ? near.dist : near.distance;
            }
          }
        } catch (_) { }
        if (mimicDist !== null && mimicDist <= 16) {
          BJ.sfx('zap');
          BJ.toast(`ALERTA! Neon acendeu — Cara de Tomada a ${mimicDist.toFixed(1)} m!`, 'danger', 3400);
        } else {
          BJ.sfx('click');
          BJ.toast('Chave de teste: nenhuma Cara de Tomada detectada por perto.', 'info', 2600);
        }
        break;
      }

      case 'detector_zumbido': {
        let near = null;
        try {
          if (BJ.entities && typeof BJ.entities.nearest === 'function') {
            near = BJ.entities.nearest();
          }
        } catch (_) { }
        if (near) {
          const dist = near.dist != null ? near.dist : (near.distance != null ? near.distance : null);
          const name = near.name || (near.entity && near.entity.name) || 'Anomalia';
          const prox = dist != null ? BJ.clamp(1 - dist / 35, 0.1, 1) : 0.5;
          playDetectorBeep(prox);
          BJ.toast(
            dist != null
              ? `Detector 60 Hz: ${name} a ${dist.toFixed(1)} m!`
              : `Detector 60 Hz: ${name} detectada nas proximidades!`,
            prox > 0.6 ? 'danger' : 'warn',
            3000
          );
        } else {
          BJ.sfx('click');
          BJ.toast('Detector 60 Hz: sinal limpo no raio imediato.', 'info', 2400);
        }
        break;
      }

      case 'medidor_co2': {
        const co2Val = (typeof co2Nivel === 'number') ? co2Nivel : 0.041;
        const sanVal = (typeof sanidade === 'number') ? Math.round(sanidade) : 100;
        const strVal = (typeof stressLevel === 'number') ? Math.round(stressLevel * 100) : 0;
        const ppm = Math.round(co2Val * 10000);
        BJ.sfx('click');
        BJ.toast(`CO2: ${co2Val.toFixed(4)}% (~${ppm} ppm) · Sanidade: ${sanVal}% · Stress: ${strVal}%`, co2Val > 0.15 ? 'warn' : 'info', 3800);
        break;
      }

      case 'multimetro': {
        const cw = BJ.state.currentWorld;
        const wDef = cw && BJ.data.worldById && BJ.data.worldById[cw.worldId];
        const watts = Math.round(BJ.state.watts || 0);
        const maxW = Math.round(BJ.state.maxWatts || 1270);
        const heat = Math.round(BJ.state.heat || 0);
        BJ.sfx('click');
        if (wDef) {
          BJ.toast(`Multímetro: ${wDef.volt}V / ${wDef.amp}A · Carga ${watts}/${maxW}W · Calor ${heat}%`, 'info', 3600);
        } else {
          BJ.toast(`Multímetro Régua: Carga ${watts}/${maxW}W · Calor ${heat}%`, 'info', 3400);
        }
        break;
      }

      case 'mapa_papel': {
        BJ.ui.open('map');
        break;
      }

      case 'fita_vhs': {
        const unlocked = unlockNextTape();
        if (unlocked) {
          BJ.toast(`Fita desbloqueada: ${unlocked.title}`, 'ok', 3400);
          consumed = true;
        }
        BJ.sfx('tape');
        BJ.ui.open('vhs');
        break;
      }

      case 'ordem_servico': {
        BJ.ui.open('orders');
        break;
      }

      case 'filmadora_vhs': {
        if (BJ.entities && typeof BJ.entities.photo === 'function') {
          BJ.entities.photo();
        } else {
          BJ.toast('Filmadora pronta (tecla P para fotografar).', 'info', 2200);
        }
        break;
      }

      case 'walkie_talkie': {
        const activeOrder = BJ.state.orders && BJ.state.orders.active;
        BJ.sfx('tape');
        if (activeOrder) {
          const od = (BJ.data.orders || []).find(o => o.id === activeOrder);
          BJ.toast(od ? `Rádio — Ordem ativa: ${od.title} (${od.worldId})` : `Rádio — Ordem ativa: ${activeOrder}`, 'info', 3600);
        } else {
          const msgs = [
            'Chiado... "Não ligue extensão em extensão..."',
            'Chiado... "Sem terra, sem volta."',
            'Chiado... "O café da Dona Neusa ajuda no CO2."'
          ];
          BJ.toast(`Rádio: ${msgs[Math.floor(Math.random() * msgs.length)]}`, 'info', 3400);
        }
        break;
      }

      default: {
        BJ.toast(`${def.name}: ${def.desc}`, 'info', 3200);
        used = false;
        break;
      }
    }

    if (consumed) consumeSlot(idx, 1);
    if (used) {
      BJ.emit('itemUsed', { id, slot: idx });
      BJ.emit('inventoryChanged');
      refreshInventoryModal();
    }
    return used;
  }

  function drop(slot) {
    ensureInventoryArray();
    const idx = (typeof slot === 'number') ? slot : (BJ.state.selectedSlot || 0);
    const entry = BJ.state.inventory[idx];
    if (!entry) return false;
    const id = entry.id;
    const def = itemDef(id);
    consumeSlot(idx, 1);

    if (BJ.state.mode === 'world' || BJ.state.mode === 'regua') {
      const parent = (BJ.state.mode === 'regua' ? BJ.reguaRoot : BJ.worldRoot);
      if (parent && typeof camera !== 'undefined' && camera) {
        const pos = new THREE.Vector3();
        const dir = new THREE.Vector3();
        camera.getWorldPosition(pos);
        camera.getWorldDirection(dir);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.set(0, 0, -1);
        dir.normalize();
        const dropPos = new THREE.Vector3(pos.x + dir.x * 1.9, Math.max(0.45, pos.y - 1.1), pos.z + dir.z * 1.9);
        if (BJ.state.mode === 'regua' && BJ.REGUA_ORIGIN) {
          dropPos.sub(BJ.REGUA_ORIGIN);
        }
        spawnPickup(id, dropPos, parent, { qty: 1 });
      }
    }

    BJ.sfx('click');
    BJ.toast(`Largou: ${def ? def.name : id}.`, 'info', 2000);
    BJ.emit('inventoryChanged');
    refreshInventoryModal();
    return true;
  }

  function stashPut(slot, qty) {
    ensureInventoryArray();
    if (BJ.state.mode !== 'regua') {
      BJ.toast('O armário (stash) só pode ser acessado na Régua.', 'warn', 2600);
      return false;
    }
    const idx = (typeof slot === 'number') ? slot : (BJ.state.selectedSlot || 0);
    const entry = BJ.state.inventory[idx];
    if (!entry) return false;
    const moveQty = Math.min(entry.qty, Math.max(1, qty === undefined ? entry.qty : qty));
    const id = entry.id;
    BJ.state.stash[id] = (BJ.state.stash[id] || 0) + moveQty;
    consumeSlot(idx, moveQty);
    BJ.sfx('pickup');
    const def = itemDef(id);
    BJ.toast(`Guardado no armário: ${def ? def.name : id} ×${moveQty}.`, 'ok', 2200);
    BJ.emit('inventoryChanged');
    refreshInventoryModal();
    return true;
  }

  function stashTake(id, qty) {
    ensureInventoryArray();
    if (BJ.state.mode !== 'regua') {
      BJ.toast('O armário (stash) só pode ser acessado na Régua.', 'warn', 2600);
      return 0;
    }
    const avail = BJ.state.stash[id] || 0;
    if (avail <= 0) return 0;
    const req = Math.min(avail, Math.max(1, qty === undefined ? 1 : qty));
    const added = give(id, req);
    if (added > 0) {
      BJ.state.stash[id] = avail - added;
      if (BJ.state.stash[id] <= 0) delete BJ.state.stash[id];
      BJ.sfx('pickup');
      const def = itemDef(id);
      BJ.toast(`Retirado do armário: ${def ? def.name : id} ×${added}.`, 'ok', 2200);
    } else {
      BJ.sfx('error');
      BJ.toast('Inventário cheio!', 'warn', 2200);
    }
    BJ.emit('inventoryChanged');
    refreshInventoryModal();
    return added;
  }

  // ── Cache de Geometrias e Materiais 3D (Three.js r128 BufferGeometry) ──
  function getGeo(key, factory) {
    if (!geoCache[key]) {
      geoCache[key] = factory();
    }
    return geoCache[key];
  }

  function getMat(key, factory) {
    if (!matCache[key]) {
      matCache[key] = factory();
    }
    return matCache[key];
  }

  function stdMat(key, color, rough = 0.6, metal = 0.1, extra = {}) {
    return getMat(key, () => new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: rough,
      metalness: metal
    }, extra)));
  }

  function makePart(geo, mat, pos, rot, scale) {
    const m = new THREE.Mesh(geo, mat);
    m.userData.bjSharedGeo = true;
    m.userData.bjSharedMat = true;
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    return m;
  }

  function getMapTexture() {
    if (mapCanvasTex) return mapCanvasTex;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5dbb8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#3a4f7a';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, 104, 104);
    ctx.beginPath();
    ctx.moveTo(12, 64); ctx.lineTo(116, 64);
    ctx.moveTo(64, 12); ctx.lineTo(64, 116);
    ctx.stroke();
    ctx.strokeStyle = '#b34b2a';
    ctx.beginPath(); ctx.arc(92, 34, 16, 0, Math.PI * 2); ctx.stroke();
    mapCanvasTex = new THREE.CanvasTexture(c);
    return mapCanvasTex;
  }

  // ── Modelos 3D Procedurais dos 35 Itens ──
  function model(id) {
    if (typeof THREE === 'undefined') return null;
    const g = new THREE.Group();
    g.name = `item_${id}`;

    // Geometrias comuns
    const box = (k, w, h, d) => getGeo(k, () => new THREE.BoxBufferGeometry(w, h, d));
    const cyl = (k, rt, rb, h, seg = 12) => getGeo(k, () => new THREE.CylinderBufferGeometry(rt, rb, h, seg));
    const sph = (k, r, ws = 12, hs = 10) => getGeo(k, () => new THREE.SphereBufferGeometry(r, ws, hs));
    const tor = (k, r, t, rs = 8, ts = 18, arc = Math.PI * 2) => getGeo(k, () => new THREE.TorusBufferGeometry(r, t, rs, ts, arc));
    const cone = (k, r, h, seg = 12) => getGeo(k, () => new THREE.ConeBufferGeometry(r, h, seg));

    // Materiais comuns
    const mMetal = stdMat('metal', 0x8f9499, 0.35, 0.85);
    const mDarkMetal = stdMat('dmetal', 0x3b3e42, 0.45, 0.8);
    const mBlack = stdMat('black', 0x1e1e20, 0.8, 0.1);
    const mRubber = stdMat('rubber', 0x2a2a2d, 0.9, 0.05);
    const mIvory = stdMat('ivory', 0xe2d8b8, 0.55, 0.05);
    const mBrass = stdMat('brass', 0xc9a038, 0.32, 0.88);
    const mCopper = stdMat('copper', 0xb86d3b, 0.35, 0.85);
    const mRed = stdMat('red', 0xb82c26, 0.55, 0.1);
    const mYellow = stdMat('yellow', 0xe3b930, 0.48, 0.08);
    const mBlue = stdMat('blue', 0x2d6cb8, 0.5, 0.12);
    const mGreen = stdMat('green', 0x35b86a, 0.45, 0.1);
    const mBrown = stdMat('brown', 0x6b4528, 0.8, 0.05);
    const mWood = stdMat('wood', 0x8c6239, 0.78, 0.05);
    const mPorcelain = stdMat('porc', 0xf0ede6, 0.25, 0.08);
    const mGold = stdMat('gold', 0xe6be53, 0.7, 0.12);
    const mGlass = getMat('glass', () => new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.42, roughness: 0.15, metalness: 0.1 }));
    const mBulbGlow = getMat('bulbglow', () => new THREE.MeshBasicMaterial({ color: 0xffe08a }));
    const mOrangeGlow = getMat('orgglow', () => new THREE.MeshBasicMaterial({ color: 0xff7722 }));
    const mGreenGlow = getMat('grnglow', () => new THREE.MeshBasicMaterial({ color: 0x58ff9a }));
    const mRedGlow = getMat('redglow', () => new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    const mBlueGlow = getMat('bluglow', () => new THREE.MeshBasicMaterial({ color: 0x5ce6ff }));

    const addPlugPins = (pinMat, radius, len, zPos) => {
      const pGeo = getGeo(`pin_${radius}_${len}`, () => new THREE.CylinderBufferGeometry(radius, radius, len, 10));
      g.add(makePart(pGeo, pinMat, [-0.075, 0.03, zPos], [Math.PI / 2, 0, 0]));
      g.add(makePart(pGeo, pinMat, [0.075, 0.03, zPos], [Math.PI / 2, 0, 0]));
      g.add(makePart(pGeo, pinMat, [0, -0.045, zPos], [Math.PI / 2, 0, 0]));
    };

    switch (id) {
      case 'lanterna':
        g.add(makePart(cyl('fl_body', 0.048, 0.052, 0.34, 12), mMetal, [0, 0, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('fl_head', 0.09, 0.05, 0.12, 14), mMetal, [0, 0, -0.21], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('fl_lens', 0.076, 0.076, 0.02, 14), mBulbGlow, [0, 0, -0.27], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('fl_tape', 0.055, 0.055, 0.07, 12), mBlack, [0, 0, 0.04], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('fl_sw', 0.025, 0.02, 0.05), mRed, [0, 0.052, -0.06]));
        break;

      case 'lanterna_cabeca':
        g.add(makePart(tor('hl_strap', 0.16, 0.018, 6, 22), mRubber, [0, 0, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('hl_lamp', 0.12, 0.075, 0.07), mYellow, [0, 0, -0.165]));
        g.add(makePart(cyl('hl_lens', 0.028, 0.028, 0.02, 12), mBulbGlow, [0, 0, -0.205], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('hl_bat', 0.11, 0.065, 0.05), mBlack, [0, 0, 0.165]));
        break;

      case 'multimetro':
        g.add(makePart(box('mm_body', 0.22, 0.32, 0.07), mYellow));
        g.add(makePart(box('mm_lcd', 0.16, 0.08, 0.012), mGreenGlow, [0, 0.095, 0.036]));
        g.add(makePart(cyl('mm_dial', 0.065, 0.065, 0.025, 16), mBlack, [0, -0.02, 0.038], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('mm_ptr', 0.015, 0.09, 0.015), mIvory, [0, -0.02, 0.055], [0, 0, 0.4]));
        g.add(makePart(cyl('mm_p1', 0.01, 0.01, 0.18, 8), mRed, [-0.14, -0.05, 0.01], [0, 0, 0.15]));
        g.add(makePart(cyl('mm_p2', 0.01, 0.01, 0.18, 8), mBlack, [0.14, -0.05, 0.01], [0, 0, -0.15]));
        break;

      case 'chave_teste':
        g.add(makePart(cyl('ct_handle', 0.032, 0.032, 0.2, 10), mGlass, [0, 0.09, 0]));
        g.add(makePart(cyl('ct_neon', 0.012, 0.012, 0.08, 8), mOrangeGlow, [0, 0.08, 0]));
        g.add(makePart(cyl('ct_cap', 0.033, 0.033, 0.03, 10), mMetal, [0, 0.2, 0]));
        g.add(makePart(cyl('ct_shaft', 0.01, 0.01, 0.22, 8), mMetal, [0, -0.12, 0]));
        g.add(makePart(box('ct_clip', 0.012, 0.1, 0.015), mMetal, [0.036, 0.12, 0]));
        break;

      case 'alicate':
        g.add(makePart(box('al_jaw1', 0.04, 0.15, 0.03), mMetal, [-0.025, 0.12, 0], [0, 0, -0.16]));
        g.add(makePart(box('al_jaw2', 0.04, 0.15, 0.03), mMetal, [0.025, 0.12, 0], [0, 0, 0.16]));
        g.add(makePart(cyl('al_piv', 0.025, 0.025, 0.042, 10), mDarkMetal, [0, 0.04, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('al_h1', 0.024, 0.02, 0.26, 8), mRed, [-0.055, -0.1, 0], [0, 0, -0.22]));
        g.add(makePart(cyl('al_h2', 0.024, 0.02, 0.26, 8), mRed, [0.055, -0.1, 0], [0, 0, 0.22]));
        break;

      case 'fita_isolante':
        g.add(makePart(tor('fi_roll', 0.11, 0.048, 10, 20), mBlack, [0, 0, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(tor('fi_core', 0.068, 0.012, 6, 18), mIvory, [0, 0, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('fi_tail', 0.16, 0.06, 0.008), mBlack, [0.16, 0, 0.09], [0, 0.35, 0]));
        break;

      case 'luvas':
        for (const side of [-1, 1]) {
          g.add(makePart(box('lv_palm', 0.12, 0.15, 0.045), mYellow, [side * 0.095, 0.02, 0], [0, 0, side * -0.08]));
          g.add(makePart(cyl('lv_cuff', 0.062, 0.072, 0.12, 10), mYellow, [side * 0.105, -0.11, 0]));
          g.add(makePart(cyl('lv_th', 0.022, 0.026, 0.08, 8), mYellow, [side * 0.03, 0.04, 0], [0, 0, side * 0.7]));
        }
        break;

      case 'botas':
        for (const side of [-1, 1]) {
          const x = side * 0.11;
          g.add(makePart(box('bt_sole', 0.13, 0.04, 0.28), mBlack, [x, -0.1, 0.03]));
          g.add(makePart(box('bt_foot', 0.115, 0.09, 0.24), mBrown, [x, -0.04, 0.02]));
          g.add(makePart(cyl('bt_shaft', 0.062, 0.068, 0.2, 10), mBrown, [x, 0.08, -0.04]));
        }
        break;

      case 'plugue_comum':
        g.add(makePart(box('pc_body', 0.26, 0.18, 0.2), mIvory));
        addPlugPins(mBrass, 0.018, 0.14, -0.16);
        g.add(makePart(cyl('pc_cord', 0.03, 0.03, 0.22, 8), mBlack, [0, 0, 0.2], [Math.PI / 2, 0, 0]));
        break;

      case 'plugue_raro':
        g.add(makePart(cyl('pr_body', 0.14, 0.16, 0.2, 6), mBlack, [0, 0, 0], [Math.PI / 2, 0, 0]));
        g.add(makePart(tor('pr_vein', 0.135, 0.012, 6, 16), mOrangeGlow, [0, 0, 0]));
        addPlugPins(mBrass, 0.02, 0.15, -0.17);
        g.add(makePart(cyl('pr_cord', 0.032, 0.032, 0.24, 8), mRed, [0, 0, 0.21], [Math.PI / 2, 0, 0]));
        break;

      case 'plugue_lendario':
        g.add(makePart(box('pl_body', 0.28, 0.2, 0.22), mPorcelain));
        addPlugPins(mCopper, 0.024, 0.16, -0.18);
        g.add(makePart(sph('pl_sp1', 0.028, 8, 6), mBlueGlow, [0.16, 0.09, -0.05]));
        g.add(makePart(sph('pl_sp2', 0.022, 8, 6), mBlueGlow, [-0.15, -0.08, -0.08]));
        g.add(makePart(tor('pl_arc', 0.19, 0.01, 6, 18), mBlueGlow, [0, 0, -0.08], [0.4, 0.2, 0]));
        g.add(makePart(cyl('pl_root1', 0.025, 0.008, 0.26, 6), mBrown, [0.03, 0, 0.22], [Math.PI / 2, 0.35, 0]));
        g.add(makePart(cyl('pl_root2', 0.02, 0.006, 0.24, 6), mBrown, [-0.04, -0.02, 0.21], [Math.PI / 2, -0.45, 0]));
        break;

      case 'plugue_2pinos':
        g.add(makePart(box('p2_body', 0.22, 0.14, 0.18), mIvory));
        g.add(makePart(box('p2_tape', 0.23, 0.06, 0.12), mBlack, [0, 0, 0.02]));
        g.add(makePart(box('p2_pin1', 0.016, 0.045, 0.14), mMetal, [-0.06, 0, -0.15]));
        g.add(makePart(box('p2_pin2', 0.016, 0.045, 0.14), mMetal, [0.06, 0, -0.15]));
        break;

      case 'plugue_20a':
        g.add(makePart(box('p20_body', 0.3, 0.22, 0.24), mRed));
        addPlugPins(mBrass, 0.028, 0.16, -0.19);
        g.add(makePart(cyl('p20_s1', 0.018, 0.018, 0.02, 8), mMetal, [-0.09, 0.06, 0.12], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('p20_s2', 0.018, 0.018, 0.02, 8), mMetal, [0.09, -0.06, 0.12], [Math.PI / 2, 0, 0]));
        break;

      case 'benjamim_t':
        g.add(makePart(box('bj_bar', 0.38, 0.16, 0.14), mIvory, [0, 0, 0]));
        g.add(makePart(box('bj_stem', 0.16, 0.16, 0.22), mIvory, [0, 0, 0.14]));
        g.add(makePart(box('bj_scorch', 0.12, 0.09, 0.02), mDarkMetal, [0.1, 0.02, -0.072]));
        g.add(makePart(sph('bj_sp', 0.025, 8, 6), mBlueGlow, [-0.19, 0.06, 0]));
        addPlugPins(mBrass, 0.017, 0.1, 0.28);
        break;

      case 'adaptador_10_20':
        g.add(makePart(box('ad_body', 0.24, 0.18, 0.16), mIvory));
        g.add(makePart(box('ad_tape', 0.25, 0.08, 0.17), mBlack, [0, -0.02, 0]));
        addPlugPins(mBrass, 0.026, 0.12, -0.13);
        break;

      case 'transformador':
        g.add(makePart(box('tr_box', 0.32, 0.26, 0.24), mDarkMetal));
        g.add(makePart(tor('tr_handle', 0.09, 0.018, 6, 14, Math.PI), mBlack, [0, 0.13, 0]));
        for (let i = -2; i <= 2; i++) {
          g.add(makePart(box('tr_gr', 0.22, 0.014, 0.02), mMetal, [0, i * 0.036, 0.125]));
        }
        g.add(makePart(box('tr_sw', 0.04, 0.05, 0.04), mRed, [0.09, 0.14, 0.05]));
        break;

      case 'fusivel_rolha':
        g.add(makePart(cyl('fr_body', 0.085, 0.07, 0.2, 12), mPorcelain));
        g.add(makePart(cyl('fr_cap', 0.068, 0.062, 0.08, 12), mBrass, [0, -0.13, 0]));
        g.add(makePart(cyl('fr_win', 0.065, 0.065, 0.03, 12), mGlass, [0, 0.11, 0]));
        g.add(makePart(tor('fr_fil', 0.03, 0.008, 6, 12), mOrangeGlow, [0, 0.11, 0], [Math.PI / 2, 0, 0]));
        break;

      case 'disjuntor':
        g.add(makePart(box('dj_body', 0.14, 0.34, 0.22), mBlack));
        g.add(makePart(box('dj_front', 0.13, 0.14, 0.05), mDarkMetal, [0, 0, 0.12]));
        g.add(makePart(box('dj_lever', 0.06, 0.035, 0.1), mRed, [0, 0.02, 0.16], [-0.45, 0, 0]));
        g.add(makePart(cyl('dj_t1', 0.025, 0.025, 0.04, 8), mCopper, [0, 0.18, 0]));
        g.add(makePart(cyl('dj_t2', 0.025, 0.025, 0.04, 8), mCopper, [0, -0.18, 0]));
        break;

      case 'dr':
        g.add(makePart(box('dr_body', 0.24, 0.34, 0.2), mPorcelain));
        g.add(makePart(box('dr_lever', 0.1, 0.04, 0.1), mBlue, [-0.03, 0.03, 0.13], [-0.35, 0, 0]));
        g.add(makePart(cyl('dr_test', 0.022, 0.022, 0.04, 10), mYellow, [0.065, 0.08, 0.11], [Math.PI / 2, 0, 0]));
        g.add(makePart(sph('dr_led', 0.024, 8, 6), mGreenGlow, [0.065, -0.07, 0.11]));
        break;

      case 'rolo_cabo':
        for (let i = -1; i <= 1; i++) {
          g.add(makePart(tor('rc_coil', 0.15, 0.036, 8, 22), mBlack, [0, i * 0.055, 0], [Math.PI / 2, 0, 0]));
        }
        g.add(makePart(cyl('rc_tip1', 0.018, 0.018, 0.12, 8), mCopper, [0.16, 0.05, 0.08], [0.2, 0, 0.7]));
        g.add(makePart(cyl('rc_tip2', 0.018, 0.018, 0.1, 8), mCopper, [-0.15, -0.05, 0.08], [-0.2, 0, -0.7]));
        break;

      case 'pilhas':
        for (let i = -1; i <= 1; i++) {
          const x = i * 0.095;
          g.add(makePart(cyl('pi_body', 0.046, 0.046, 0.2, 12), mBlack, [x, 0, i === 0 ? 0.03 : -0.02]));
          g.add(makePart(cyl('pi_band', 0.048, 0.048, 0.06, 12), mCopper, [x, 0.05, i === 0 ? 0.03 : -0.02]));
          g.add(makePart(cyl('pi_nub', 0.02, 0.02, 0.025, 10), mBrass, [x, 0.11, i === 0 ? 0.03 : -0.02]));
        }
        break;

      case 'lampada_isca':
        g.add(makePart(sph('li_bulb', 0.12, 14, 12), mBulbGlow, [0, 0.06, 0]));
        g.add(makePart(cyl('li_neck', 0.062, 0.085, 0.1, 12), mGlass, [0, -0.06, 0]));
        g.add(makePart(cyl('li_base', 0.055, 0.05, 0.09, 12), mBrass, [0, -0.14, 0]));
        break;

      case 'filmadora_vhs':
        g.add(makePart(box('fv_body', 0.16, 0.18, 0.34), mBlack));
        g.add(makePart(cyl('fv_lens', 0.068, 0.056, 0.14, 14), mDarkMetal, [0, 0.01, -0.22], [Math.PI / 2, 0, 0]));
        g.add(makePart(cyl('fv_gl', 0.054, 0.054, 0.02, 12), mBlueGlow, [0, 0.01, -0.295], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('fv_handle', 0.04, 0.05, 0.2), mDarkMetal, [0, 0.12, 0.02]));
        g.add(makePart(sph('fv_rec', 0.018, 8, 6), mRedGlow, [0.06, 0.06, -0.17]));
        break;

      case 'fita_vhs':
        g.add(makePart(box('vh_body', 0.34, 0.06, 0.22), mBlack));
        g.add(makePart(box('vh_lbl', 0.22, 0.008, 0.09), mIvory, [0, 0.032, 0.03]));
        g.add(makePart(cyl('vh_r1', 0.035, 0.035, 0.012, 12), mDarkMetal, [-0.09, 0.032, -0.05]));
        g.add(makePart(cyl('vh_r2', 0.035, 0.035, 0.012, 12), mDarkMetal, [0.09, 0.032, -0.05]));
        break;

      case 'walkie_talkie':
        g.add(makePart(box('wt_body', 0.16, 0.3, 0.09), mYellow));
        g.add(makePart(cyl('wt_ant', 0.014, 0.02, 0.18, 8), mBlack, [-0.05, 0.24, 0]));
        g.add(makePart(box('wt_gr', 0.11, 0.08, 0.015), mBlack, [0, 0.04, 0.048]));
        g.add(makePart(sph('wt_led', 0.016, 8, 6), mGreenGlow, [0.05, 0.12, 0.048]));
        break;

      case 'medidor_co2':
        g.add(makePart(box('co_body', 0.18, 0.28, 0.08), mDarkMetal));
        g.add(makePart(box('co_scr', 0.13, 0.08, 0.015), mOrangeGlow, [0, 0.06, 0.045]));
        g.add(makePart(box('co_gr', 0.12, 0.08, 0.012), mBlack, [0, -0.07, 0.045]));
        g.add(makePart(tor('co_strap', 0.055, 0.008, 6, 12), mBlack, [0, -0.18, 0]));
        break;

      case 'detector_zumbido':
        g.add(makePart(box('dz_box', 0.22, 0.18, 0.16), mWood));
        g.add(makePart(cyl('dz_ant', 0.008, 0.012, 0.28, 6), mMetal, [0.07, 0.22, 0]));
        g.add(makePart(cyl('dz_spk', 0.052, 0.052, 0.015, 12), mBlack, [-0.045, 0, 0.082], [Math.PI / 2, 0, 0]));
        g.add(makePart(box('dz_dial', 0.075, 0.06, 0.015), mIvory, [0.055, 0.02, 0.082]));
        break;

      case 'cafe':
        g.add(makePart(cyl('cf_thermos', 0.075, 0.08, 0.28, 12), mRed, [-0.06, 0, 0]));
        g.add(makePart(cyl('cf_cap', 0.078, 0.076, 0.06, 12), mIvory, [-0.06, 0.16, 0]));
        g.add(makePart(cyl('cf_glass', 0.048, 0.04, 0.12, 12), mGlass, [0.1, -0.08, 0]));
        g.add(makePart(cyl('cf_liq', 0.04, 0.036, 0.08, 10), mBrown, [0.1, -0.095, 0]));
        break;

      case 'pao_de_queijo':
        g.add(makePart(box('pq_bag', 0.26, 0.16, 0.16), mWood, [0, -0.05, 0]));
        g.add(makePart(sph('pq_1', 0.062, 10, 8), mGold, [-0.065, 0.05, 0.02]));
        g.add(makePart(sph('pq_2', 0.06, 10, 8), mGold, [0.06, 0.045, -0.01]));
        g.add(makePart(sph('pq_3', 0.058, 10, 8), mGold, [0, 0.08, -0.025]));
        break;

      case 'ordem_servico':
        g.add(makePart(box('os_board', 0.26, 0.34, 0.022), mWood));
        g.add(makePart(box('os_paper', 0.22, 0.28, 0.01), mIvory, [0, -0.01, 0.014]));
        g.add(makePart(box('os_clip', 0.1, 0.04, 0.035), mMetal, [0, 0.155, 0.018]));
        g.add(makePart(box('os_stamp', 0.07, 0.035, 0.008), mRed, [0.04, -0.07, 0.022]));
        g.add(makePart(cyl('os_pen', 0.01, 0.01, 0.2, 6), mBlue, [0.15, 0, 0.02], [0, 0, 0.12]));
        break;

      case 'cracha':
        g.add(makePart(box('cr_card', 0.16, 0.22, 0.015), mIvory));
        g.add(makePart(box('cr_photo', 0.065, 0.08, 0.01), mBlue, [-0.035, 0.035, 0.012]));
        g.add(makePart(tor('cr_cord', 0.12, 0.01, 6, 18), mBlue, [0, 0.19, 0]));
        break;

      case 'mapa_papel': {
        const mMap = getMat('maptex', () => new THREE.MeshStandardMaterial({ map: getMapTexture(), roughness: 0.9 }));
        g.add(makePart(box('mp_sheet', 0.34, 0.022, 0.26), mMap, [0, 0, 0], [0.25, 0, 0]));
        break;
      }

      case 'senha_fila':
        g.add(makePart(box('sf_ticket', 0.22, 0.14, 0.012), mRed));
        g.add(makePart(box('sf_center', 0.16, 0.09, 0.016), mIvory));
        break;

      case 'chave_mestra':
        g.add(makePart(tor('km_ring', 0.085, 0.012, 6, 18), mMetal, [0, 0.08, 0]));
        g.add(makePart(cyl('km_main', 0.018, 0.018, 0.26, 8), mBrass, [0, -0.07, 0]));
        g.add(makePart(box('km_teeth', 0.06, 0.05, 0.016), mBrass, [0.035, -0.17, 0]));
        g.add(makePart(cyl('km_s1', 0.012, 0.012, 0.18, 6), mMetal, [-0.05, -0.05, 0.02], [0, 0, -0.25]));
        g.add(makePart(cyl('km_s2', 0.012, 0.012, 0.18, 6), mMetal, [0.05, -0.05, -0.02], [0, 0, 0.25]));
        break;

      case 'agua_amendoas':
        g.add(makePart(cyl('aa_bottle', 0.072, 0.072, 0.26, 12), mGlass, [0, -0.02, 0]));
        g.add(makePart(cyl('aa_liq', 0.062, 0.062, 0.19, 10), mBlueGlow, [0, -0.04, 0]));
        g.add(makePart(cyl('aa_cap', 0.038, 0.038, 0.045, 10), mBlue, [0, 0.135, 0]));
        g.add(makePart(cyl('aa_lbl', 0.075, 0.075, 0.07, 12), mIvory, [0, -0.01, 0]));
        break;

      default:
        g.add(makePart(box('def_box', 0.22, 0.22, 0.22), mYellow));
        break;
    }

    return g;
  }

  // ── Spawn de Pickups no Mundo / Régua ──
  function spawnPickup(id, pos, root, extraData) {
    if (typeof THREE === 'undefined') return null;
    const parent = root || BJ.worldRoot || (typeof scene !== 'undefined' ? scene : null);
    if (!parent) return null;

    const extra = extraData || {};
    const def = itemDef(id);
    const label = extra.label || (extra.plug && BJ.data.worldById[extra.plug.worldId]
      ? `Plugue: ${BJ.data.worldById[extra.plug.worldId].name}`
      : (def ? def.name : id));

    const container = new THREE.Group();
    container.name = `pickup_${id}`;
    const itemMesh = model(id);
    if (itemMesh) {
      itemMesh.scale.setScalar(extra.scale || 1.15);
      container.add(itemMesh);
    }

    // Anel sutil de brilho (leve, sem PointLight extra por pickup)
    const ringColor = (id === 'plugue_lendario') ? 0x5ce6ff
      : (id === 'plugue_raro') ? 0xffb347
        : (id === 'plugue_20a') ? 0xff5252
          : (id === 'plugue_2pinos') ? 0xff7722
            : 0xe6b85c;
    const ringGeo = getGeo('pickup_ring', () => new THREE.RingBufferGeometry(0.24, 0.31, 20));
    const ringMat = getMat(`pickup_ring_${ringColor}`, () => new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.42
    }));
    const ring = makePart(ringGeo, ringMat, [0, -0.22, 0], [-Math.PI / 2, 0, 0]);
    container.add(ring);

    const p = pos || { x: 0, y: 0.55, z: 0 };
    container.position.set(p.x || 0, (p.y != null ? p.y : 0.55), p.z || 0);
    parent.add(container);

    const rec = {
      obj: container,
      inner: itemMesh || container,
      baseY: container.position.y,
      phase: Math.random() * Math.PI * 2
    };
    pickups.push(rec);

    BJ.interactive(container, {
      label,
      verb: 'PEGAR',
      range: 3.6,
      onUse() {
        let ok = false;
        if (typeof extra.onPick === 'function') {
          const res = extra.onPick(id, extra);
          ok = res !== false;
        } else if (extra.plug && isPlugItem(id)) {
          const plug = givePlug(extra.plug);
          const wn = BJ.data.worldById[plug.worldId];
          BJ.toast(`Plugue obtido: ${wn ? wn.name : plug.worldId} (${plug.pins}P · ${plug.amp}A · ${plug.volt}V)`, plug.rarity === 'lendario' ? 'warn' : 'ok', 3400);
          BJ.emit('itemPicked', { id, uid: plug.uid });
          ok = true;
        } else {
          const qty = extra.qty || 1;
          const added = give(id, qty);
          ok = added > 0;
          if (ok && !isPlugItem(id)) {
            BJ.toast(`Pegou: ${def ? def.name : id}${added > 1 ? ` ×${added}` : ''}`, 'ok', 2400);
          } else if (!ok) {
            BJ.sfx('error');
            BJ.toast('Inventário cheio! Libere espaço [I].', 'warn', 2600);
            return;
          }
        }
        if (!ok) return;
        BJ.sfx('pickup');
        BJ.removeInteractive(container);
        if (container.parent) container.parent.remove(container);
        const i = pickups.indexOf(rec);
        if (i !== -1) pickups.splice(i, 1);
        BJ.disposeTree(container);
      }
    });

    return container;
  }

  // ── Estilos CSS do módulo (sem editar benjamim.css) ──
  function injectStyles() {
    if (styleInjected || document.getElementById('bj-items-style')) return;
    styleInjected = true;
    const st = document.createElement('style');
    st.id = 'bj-items-style';
    st.textContent = `
      .bj-inv-tabs { display:flex; gap:6px; margin-bottom:10px; border-bottom:1px solid rgba(110,94,46,0.45); padding-bottom:8px; flex-wrap:wrap; align-items:center; }
      .bj-inv-pill { font-size:10px; padding:3px 7px; border:1px solid #4a3f1f; background:#19150b; color:#cfc5a2; margin-left:auto; }
      .bj-inv-pill.on { border-color:#2f9959; color:#58ff9a; background:#0d2416; }
      .bj-inv-layout { display:grid; grid-template-columns:1.25fr 1fr; gap:14px; align-items:start; }
      .bj-inv-grid { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; }
      .bj-inv-cell { background:rgba(28,24,14,0.92); border:2px solid #3f361b; padding:7px; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:4px; min-height:92px; position:relative; transition:border-color 0.12s; }
      .bj-inv-cell:hover { border-color:#9e823e; }
      .bj-inv-cell.selected { border-color:var(--bj-amber); box-shadow:0 0 12px rgba(230,184,92,0.35); }
      .bj-inv-cell img { width:48px; height:48px; object-fit:cover; border-radius:3px; background:#14110a; }
      .bj-inv-cell .name { font-size:9px; text-align:center; color:var(--bj-ivory); line-height:1.15; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .bj-inv-cell .qty { position:absolute; top:3px; right:5px; font-size:10px; font-weight:bold; color:var(--bj-amber); }
      .bj-inv-cell .num { position:absolute; top:3px; left:5px; font-size:9px; color:var(--bj-amber-dim); }
      .bj-inv-detail { background:rgba(18,15,9,0.95); border:1px solid var(--bj-border); padding:12px; display:flex; flex-direction:column; gap:8px; min-height:220px; }
      .bj-inv-detail-img { width:96px; height:96px; object-fit:cover; border:1px solid var(--bj-border); background:#14110a; align-self:center; border-radius:4px; }
      .bj-inv-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
      .bj-inv-section { margin-top:14px; border-top:1px solid rgba(110,94,46,0.5); padding-top:10px; }
      .bj-inv-section h3 { margin:0 0 8px; font-size:12px; color:var(--bj-amber); letter-spacing:1px; text-transform:uppercase; }
      .bj-stash-list { display:grid; grid-template-columns:repeat(auto-fill, minmax(175px,1fr)); gap:8px; }
      .bj-stash-card { display:flex; align-items:center; gap:8px; background:rgba(24,20,12,0.9); border:1px solid #493f21; padding:6px 8px; }
      .bj-stash-card img { width:34px; height:34px; object-fit:cover; border-radius:2px; flex-shrink:0; }
      .bj-stash-card .info { flex:1; min-width:0; font-size:10px; }
      .bj-stash-card .info b { display:block; color:var(--bj-ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .bj-plug-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px,1fr)); gap:8px; }
      .bj-plug-card { display:flex; gap:9px; background:rgba(24,20,12,0.92); border:1px solid #4f4422; padding:8px; align-items:flex-start; }
      .bj-plug-card.burned { border-color:#8e2d2d; background:rgba(36,12,12,0.85); }
      .bj-plug-card.raro { border-color:#c99238; }
      .bj-plug-card.lendario { border-color:#44c4e8; }
      .bj-plug-card img { width:44px; height:44px; object-fit:cover; border-radius:3px; flex-shrink:0; }
      .bj-plug-meta { font-size:10px; color:#b7ad88; line-height:1.4; flex:1; min-width:0; }
      .bj-plug-meta b { color:var(--bj-ivory); font-size:11px; display:block; }
      .bj-badge { display:inline-block; font-size:9px; padding:1px 5px; margin:2px 2px 0 0; border:1px solid #594b25; color:#d8cfa8; background:#1c170b; }
      .bj-badge.bad { border-color:#9e2f2f; color:#ff6b6b; background:#2b0d0d; }
      .bj-badge.good { border-color:#2f9959; color:#58ff9a; background:#0d2416; }
      .bj-badge.cyan { border-color:#3a9cb5; color:#5ce6ff; background:#0b2129; }
      .bj-slot .bj-slot-badge { position:absolute; top:1px; right:3px; font-size:8px; color:#58ff9a; font-weight:bold; }
      @media (max-width:720px) {
        .bj-inv-layout { grid-template-columns:1fr; }
        .bj-inv-grid { grid-template-columns:repeat(3, minmax(0,1fr)); }
      }
    `;
    document.head.appendChild(st);
  }

  // ── Hotbar HUD (#bj-hotbar) ──
  function ensureHotbar() {
    if (hotbarEl) return hotbarEl;
    hotbarEl = document.getElementById('bj-hotbar');
    if (!hotbarEl) {
      hotbarEl = document.createElement('div');
      hotbarEl.id = 'bj-hotbar';
      document.body.appendChild(hotbarEl);
    }
    return hotbarEl;
  }

  function renderHotbar() {
    const el = ensureHotbar();
    if (!BJ.state.started || BJ.state.mode === 'menu') {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'flex';
    const inv = ensureInventoryArray();
    const sel = BJ.clamp(BJ.state.selectedSlot || 0, 0, inv.length - 1);
    BJ.state.selectedSlot = sel;
    el.innerHTML = '';

    for (let i = 0; i < inv.length; i++) {
      const entry = inv[i];
      const slotDiv = document.createElement('div');
      slotDiv.className = 'bj-slot' + (i === sel ? ' selected' : '');
      const num = document.createElement('span');
      num.className = 'bj-slot-num';
      num.textContent = String(i + 1);
      slotDiv.appendChild(num);

      if (entry) {
        const def = itemDef(entry.id);
        slotDiv.title = `${def ? def.name : entry.id} ×${entry.qty} (clique para selecionar, duplo clique ou [G] para usar)`;
        const img = document.createElement('img');
        img.src = BJ.icon(entry.id);
        img.alt = def ? def.name : entry.id;
        slotDiv.appendChild(img);

        if (entry.qty > 1) {
          const q = document.createElement('span');
          q.className = 'bj-slot-qty';
          q.textContent = String(entry.qty);
          slotDiv.appendChild(q);
        }
        if (entry.id === 'lanterna_cabeca' && BJ.state.headlampEquipped) {
          const b = document.createElement('span');
          b.className = 'bj-slot-badge';
          b.textContent = 'ON';
          slotDiv.appendChild(b);
        }
      } else {
        slotDiv.title = `Espaço ${i + 1} (vazio)`;
      }

      slotDiv.addEventListener('click', () => {
        BJ.state.selectedSlot = i;
        BJ.sfx('click');
        renderHotbar();
      });
      slotDiv.addEventListener('dblclick', () => {
        BJ.state.selectedSlot = i;
        if (inv[i]) use(i);
      });

      el.appendChild(slotDiv);
    }
  }

  // ── Painel Modal 'inventory' ──
  function renderInventoryPanel(container) {
    ensureInventoryArray();
    const inv = BJ.state.inventory;
    const inRegua = BJ.state.mode === 'regua';
    const plugsList = Object.values(BJ.state.plugs || {});
    const usedSlots = inv.filter(Boolean).length;

    if (selectedDetailSlot === null || selectedDetailSlot >= inv.length) {
      selectedDetailSlot = BJ.clamp(BJ.state.selectedSlot || 0, 0, inv.length - 1);
    }
    const selEntry = inv[selectedDetailSlot];
    const selDef = selEntry ? itemDef(selEntry.id) : null;

    const headHtml = `
      <div class="bj-panel-head">
        <h2>CAIXA DE FERRAMENTAS — INVENTÁRIO (${usedSlots}/${inv.length})</h2>
        <button class="bj-btn" data-act="close">Fechar [ESC]</button>
      </div>
      <div class="bj-inv-tabs">
        <button class="bj-btn ${activeInvTab === 'mochila' ? 'green' : ''}" data-tab="mochila">Mochila${inRegua ? ' & Armário' : ''}</button>
        <button class="bj-btn ${activeInvTab === 'plugues' ? 'green' : ''}" data-tab="plugues">Plugues (${plugsList.length})</button>
        <span class="bj-inv-pill ${shockImmune() ? 'on' : ''}">CHOQUE: ${shockImmune() ? 'IMUNE' : 'VULNERÁVEL'}</span>
        <span class="bj-inv-pill ${hasTransformador() ? 'on' : ''}" style="margin-left:0;">TRAFO: ${hasTransformador() ? 'OK' : 'NÃO'}</span>
      </div>
    `;

    let bodyHtml = '';

    if (activeInvTab === 'mochila') {
      const cells = inv.map((entry, idx) => {
        const def = entry ? itemDef(entry.id) : null;
        return `
          <div class="bj-inv-cell ${idx === selectedDetailSlot ? 'selected' : ''}" data-slot="${idx}">
            <span class="num">${idx + 1}</span>
            ${entry ? `
              ${entry.qty > 1 ? `<span class="qty">×${entry.qty}</span>` : ''}
              <img src="${BJ.icon(entry.id)}" alt="${safeHtml(def ? def.name : entry.id)}">
              <span class="name">${safeHtml(def ? def.name : entry.id)}</span>
            ` : `<span class="name" style="margin-top:26px;color:#5c5338;">vazio</span>`}
          </div>
        `;
      }).join('');

      const detailHtml = selEntry && selDef ? `
        <img class="bj-inv-detail-img" src="${BJ.icon(selEntry.id)}" alt="${safeHtml(selDef.name)}">
        <div style="text-align:center;">
          <b style="color:var(--bj-amber);font-size:13px;">${safeHtml(selDef.name)}</b>
          <div style="margin-top:3px;">
            <span class="bj-badge">${safeHtml(CATEGORY_LABELS[selDef.category] || selDef.category)}</span>
            <span class="bj-badge">×${selEntry.qty}/${selDef.stack || 1}</span>
            <span class="bj-badge">R$ ${selDef.value || 0}</span>
          </div>
        </div>
        <p style="font-size:11px;color:#cfc7aa;line-height:1.45;margin:4px 0;">${safeHtml(selDef.desc)}</p>
        ${selEntry.id === 'lanterna_cabeca' ? `<div style="font-size:10px;color:${BJ.state.headlampEquipped ? 'var(--bj-green)' : '#9e9065'};">Status: ${BJ.state.headlampEquipped ? 'EQUIPADA (alcance maior, menor dreno)' : 'Guardada'}</div>` : ''}
        <div class="bj-inv-actions">
          <button class="bj-btn green" data-act="use" data-slot="${selectedDetailSlot}">Usar [G]</button>
          <button class="bj-btn danger" data-act="drop" data-slot="${selectedDetailSlot}">Largar [X]</button>
          ${inRegua ? `<button class="bj-btn" data-act="stash-put" data-slot="${selectedDetailSlot}">Guardar</button>` : ''}
        </div>
      ` : `
        <div style="text-align:center;color:#7a7052;margin:auto;padding:24px 8px;font-size:11px;">
          Selecione um espaço para ver os detalhes do item.<br><br>
          Créditos: <b style="color:var(--bj-amber);">R$ ${BJ.state.credits || 0}</b>
        </div>
      `;

      bodyHtml += `
        <div class="bj-inv-layout">
          <div class="bj-inv-grid">${cells}</div>
          <div class="bj-inv-detail">${detailHtml}</div>
        </div>
      `;

      if (inRegua) {
        const stashKeys = Object.keys(BJ.state.stash || {}).filter(k => (BJ.state.stash[k] || 0) > 0);
        const stashHtml = stashKeys.length
          ? stashKeys.map(k => {
              const d = itemDef(k);
              const q = BJ.state.stash[k];
              return `
                <div class="bj-stash-card">
                  <img src="${BJ.icon(k)}" alt="${safeHtml(d ? d.name : k)}">
                  <div class="info">
                    <b>${safeHtml(d ? d.name : k)}</b>
                    <span>Qtd: ${q}</span>
                  </div>
                  <button class="bj-btn" style="padding:4px 8px;font-size:9px;" data-act="stash-take" data-id="${safeHtml(k)}">Retirar</button>
                </div>
              `;
            }).join('')
          : `<div style="font-size:11px;color:#7a7052;">Armário vazio. Guarde itens aqui antes de entrar em um mundo.</div>`;

        bodyHtml += `
          <div class="bj-inv-section">
            <h3>Armário (Stash)</h3>
            <div class="bj-stash-list">${stashHtml}</div>
          </div>
        `;
      }
    } else {
      bodyHtml += renderPlugsSectionHtml(plugsList);
    }

    // Se estiver na Régua e na aba mochila, exibe resumo rápido de plugues logo abaixo também
    if (inRegua && activeInvTab === 'mochila') {
      bodyHtml += `
        <div class="bj-inv-section">
          <h3>Plugues (${plugsList.length})</h3>
          ${renderPlugsSectionHtml(plugsList)}
        </div>
      `;
    }

    container.innerHTML = headHtml + bodyHtml;

    // Bindings de eventos
    const closeBtn = container.querySelector('[data-act="close"]');
    if (closeBtn) closeBtn.addEventListener('click', () => BJ.ui.close());

    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeInvTab = btn.dataset.tab;
        BJ.sfx('click');
        renderInventoryPanel(container);
      });
    });

    container.querySelectorAll('[data-slot].bj-inv-cell').forEach(cell => {
      cell.addEventListener('click', () => {
        const s = parseInt(cell.dataset.slot, 10);
        selectedDetailSlot = s;
        BJ.state.selectedSlot = s;
        BJ.sfx('click');
        renderHotbar();
        renderInventoryPanel(container);
      });
    });

    const useBtn = container.querySelector('[data-act="use"]');
    if (useBtn) useBtn.addEventListener('click', () => use(parseInt(useBtn.dataset.slot, 10)));

    const dropBtn = container.querySelector('[data-act="drop"]');
    if (dropBtn) dropBtn.addEventListener('click', () => drop(parseInt(dropBtn.dataset.slot, 10)));

    const putBtn = container.querySelector('[data-act="stash-put"]');
    if (putBtn) putBtn.addEventListener('click', () => stashPut(parseInt(putBtn.dataset.slot, 10)));

    container.querySelectorAll('[data-act="stash-take"]').forEach(btn => {
      btn.addEventListener('click', () => stashTake(btn.dataset.id, 1));
    });

    container.querySelectorAll('[data-act="repair-plug"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const uid = btn.dataset.uid;
        if (BJ.state.plugs[uid] && BJ.state.plugs[uid].burned && take('fita_isolante', 1)) {
          BJ.state.plugs[uid].burned = false;
          BJ.sfx('pickup');
          BJ.toast('Plugue reparado com fita isolante!', 'ok', 2400);
          renderInventoryPanel(container);
        } else {
          BJ.sfx('error');
          BJ.toast('Precisa de 1 Fita Isolante no inventário.', 'warn', 2400);
        }
      });
    });
  }

  function renderPlugsSectionHtml(plugsList) {
    if (!plugsList.length) {
      return `<div style="font-size:11px;color:#7a7052;">Nenhum plugue coletado ainda.</div>`;
    }
    const canRepair = has('fita_isolante');
    const cards = plugsList.map(p => {
      const w = BJ.data && BJ.data.worldById && BJ.data.worldById[p.worldId];
      const vObj = p.variant && BJ.data && BJ.data.variants ? BJ.data.variants.find(v => v.id === p.variant) : null;
      const dObj = BJ.data && BJ.data.distances ? BJ.data.distances[p.distance] : null;
      const iconId = plugItemIdFor(p);
      const cls = ['bj-plug-card'];
      if (p.burned) cls.push('burned');
      else if (p.rarity === 'lendario') cls.push('lendario');
      else if (p.rarity === 'raro') cls.push('raro');

      return `
        <div class="${cls.join(' ')}">
          <img src="${BJ.icon(iconId)}" alt="${safeHtml(p.worldId)}">
          <div class="bj-plug-meta">
            <b>${safeHtml(p.worldId)} — ${safeHtml(w ? w.name : 'Desconhecido')}</b>
            <div>
              <span class="bj-badge ${p.pins === 2 ? 'bad' : 'good'}">${p.pins} pinos${p.pins === 2 ? ' (sem terra)' : ''}</span>
              <span class="bj-badge ${p.amp === 20 ? 'bad' : ''}">${p.amp} A</span>
              <span class="bj-badge ${p.volt === 220 ? 'cyan' : ''}">${p.volt} V</span>
            </div>
            <div>
              <span class="bj-badge">${safeHtml(dObj ? dObj.id : (p.distance || 'D1'))}</span>
              <span class="bj-badge">${safeHtml(RARITY_LABELS[p.rarity] || p.rarity || 'Comum')}</span>
              ${vObj ? `<span class="bj-badge cyan">${safeHtml(vObj.name)}</span>` : ''}
              ${p.burned ? `<span class="bj-badge bad">QUEIMADO</span>` : `<span class="bj-badge good">OK</span>`}
            </div>
            <div style="font-size:9px;color:#7f775c;margin-top:2px;">Semente: ${safeHtml(p.seed)}</div>
            ${p.burned ? `<button class="bj-btn" style="margin-top:5px;padding:3px 7px;font-size:9px;" data-act="repair-plug" data-uid="${safeHtml(p.uid)}" ${canRepair ? '' : 'disabled'}>Reparar (1 fita)</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
    return `<div class="bj-plug-grid">${cards}</div>`;
  }

  function refreshInventoryModal() {
    if (BJ.modal === 'inventory') {
      const el = document.getElementById('bj-modal-content');
      if (el) renderInventoryPanel(el);
    }
  }

  // ── Loop periódico (pickups, iscas, buff de fôlego, lanterna cabeça, detector) ──
  function onUpdate(dt, t) {
    // 1) Animação dos pickups
    for (let i = pickups.length - 1; i >= 0; i--) {
      const p = pickups[i];
      if (!p.obj || !p.obj.parent) {
        pickups.splice(i, 1);
        continue;
      }
      p.inner.rotation.y += dt * 1.45;
      p.obj.position.y = p.baseY + Math.sin(t * 2.4 + p.phase) * 0.08;
    }

    // 2) Lâmpadas isca arremessadas
    for (let i = lures.length - 1; i >= 0; i--) {
      const l = lures[i];
      l.life -= dt;
      if (!l.obj || !l.obj.parent || l.life <= 0) {
        if (l.obj && l.obj.parent) l.obj.parent.remove(l.obj);
        if (l.obj) BJ.disposeTree(l.obj);
        lures.splice(i, 1);
        continue;
      }
      if (l.obj.position.y > l.floorY || l.vel.y > 0) {
        l.vel.y -= 18 * dt;
        l.obj.position.addScaledVector(l.vel, dt);
        l.obj.rotation.x += dt * 5;
        l.obj.rotation.z += dt * 3;
        if (l.obj.position.y <= l.floorY) {
          l.obj.position.y = l.floorY;
          l.vel.multiplyScalar(0.28);
          l.vel.y = Math.abs(l.vel.y) > 0.6 ? Math.abs(l.vel.y) * 0.4 : 0;
          if (!l.emittedAtRest && l.vel.lengthSq() < 0.08) {
            l.emittedAtRest = true;
            const wp = new THREE.Vector3();
            l.obj.getWorldPosition(wp);
            BJ.emit('lure', { pos: { x: wp.x, y: wp.y, z: wp.z }, duration: l.life });
          }
        }
      }
      if (l.light) {
        const fade = l.life < 2.5 ? l.life / 2.5 : 1;
        l.light.intensity = (2.0 + Math.sin(t * 16) * 0.25) * fade;
      }
    }

    // 3) Buff do Pão de Queijo (sem gasto de fôlego por 20 s)
    if (staminaBuffTimer > 0) {
      staminaBuffTimer = Math.max(0, staminaBuffTimer - dt);
      window.mvStamina = 100;
      if (staminaBuffTimer <= 0 && !staminaBuffNotified) {
        staminaBuffNotified = true;
        BJ.toast('Efeito do pão de queijo terminou.', 'info', 2000);
      }
    }

    // 4) Lanterna de cabeça (melhor alcance e menor dreno de bateria)
    if (typeof lanternaRef !== 'undefined' && lanternaRef) {
      const wantOn = !!BJ.state.headlampEquipped;
      if (wantOn !== lastLampRefState) {
        applyHeadlampVisuals();
      }
      if (wantOn && typeof lanternaAtiva !== 'undefined' && lanternaAtiva && typeof bateriaNivel !== 'undefined' && bateriaNivel > 0) {
        // Compensa ~45% do dreno padrão do HTML base (1/120 por s)
        bateriaNivel = Math.min(1.0, bateriaNivel + dt * (0.45 / 120));
        if (bateriaNivel >= 0.2 && lanternaRef.intensity < 2.3) {
          lanternaRef.intensity = 2.35;
        }
      }
    }

    // 5) Detector de zumbido (bipe periódico em mundo)
    if (BJ.state.started && BJ.state.mode === 'world' && !BJ.modal && has('detector_zumbido')) {
      detectorCooldown -= dt;
      if (detectorCooldown <= 0) {
        let dist = null;
        try {
          if (BJ.entities && typeof BJ.entities.nearest === 'function') {
            const near = BJ.entities.nearest();
            if (near) {
              dist = near.dist != null ? near.dist : (near.distance != null ? near.distance : null);
            }
          }
        } catch (_) { }
        if (dist !== null && dist <= 35) {
          const prox = BJ.clamp(1 - dist / 35, 0, 1);
          playDetectorBeep(prox);
          detectorCooldown = BJ.lerp(2.1, 0.22, prox);
        } else {
          detectorCooldown = 1.0;
        }
      }
    }
  }

  // ── Registro de teclas 7 e 8 quando mochila expandida ──
  function installExtraKeys() {
    if (keyHookInstalled) return;
    keyHookInstalled = true;
    window.addEventListener('keydown', (e) => {
      if (BJ.modal || !BJ.state.started || BJ.state.mode === 'menu') return;
      if (typeof modoDevAtivo !== 'undefined' && modoDevAtivo) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Digit7' || e.code === 'Digit8') {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        if (idx < (BJ.state.invSize || 6)) {
          BJ.state.selectedSlot = idx;
          BJ.emit('inventoryChanged');
          BJ.sfx('click');
        }
      }
    });
  }

  // ── Módulo BJ.items ──
  BJ.module('items', {
    init() {
      injectStyles();
      ensureInventoryArray();
      ensureHotbar();
      installExtraKeys();

      BJ.ui.register('inventory', {
        render(el) {
          renderInventoryPanel(el);
        }
      });

      const refreshAll = () => {
        ensureInventoryArray();
        if (BJ.state.headlampEquipped && !has('lanterna_cabeca')) {
          BJ.state.headlampEquipped = false;
          applyHeadlampVisuals();
        }
        renderHotbar();
        refreshInventoryModal();
      };

      BJ.on('inventoryChanged', refreshAll);
      BJ.on('boot', refreshAll);
      BJ.on('newgame', () => {
        staminaBuffTimer = 0;
        applyHeadlampVisuals();
        refreshAll();
      });
      BJ.on('loaded', () => {
        staminaBuffTimer = 0;
        applyHeadlampVisuals();
        refreshAll();
      });
      BJ.on('enterRegua', refreshAll);
      BJ.on('enterWorld', refreshAll);
      BJ.on('leaveWorld', refreshAll);
      BJ.on('upgradeBought', (ev) => {
        if (ev && ev.id === 'mochila') {
          BJ.state.invSize = Math.max(BJ.state.invSize || 6, 8);
          ensureInventoryArray();
          refreshAll();
        }
      });

      BJ.onUpdate(onUpdate);

      Object.assign(BJ.items, {
        give,
        givePlug,
        take,
        has,
        count,
        use,
        drop,
        stashPut,
        stashTake,
        shockImmune,
        hasTransformador,
        model,
        spawnPickup,
        renderHotbar
      });
    }
  });
})();
