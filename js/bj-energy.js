/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Sistema de Energia, Calor, Tensão e Apagão (js/bj-energy.js)
   Controla bandeira do dia, cálculo de Watts, validação de plugues,
   taxa de calor/incêndio, sobretensão 220 V, recarga na Régua,
   choque em carpete molhado, apagão (60 s), painel 'breaker' e
   HUD analógico inferior direito (#bj-energy-hud).
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const FLAG_CONFIG = {
    verde: {
      flag: 'verde',
      label: 'VERDE',
      desc: 'Operação normal',
      maxWatts: 1270,
      entityMult: 1.0,
      rewardMult: 1.0,
      color: '#58ff9a'
    },
    amarela: {
      flag: 'amarela',
      label: 'AMARELA',
      desc: 'Mais entidades',
      maxWatts: 1270,
      entityMult: 1.4,
      rewardMult: 1.2,
      color: '#f4c542'
    },
    vermelha: {
      flag: 'vermelha',
      label: 'VERMELHA',
      desc: 'Menos energia, mais prêmio',
      maxWatts: 1020,
      entityMult: 1.2,
      rewardMult: 1.6,
      color: '#ff4d4d'
    }
  };

  const BLACKOUT_DURATION = 60;
  const RECHARGE_WATTS = 90;
  const RECHARGE_RATE = 0.08; // +0.08/s na Régua
  const BASE_BATTERY_DRAIN = 1 / 120; // index.html drena 1/120 por segundo
  const WET_SHOCK_INTERVAL = 2.5;
  const WET_SHOCK_DAMAGE = 8;
  const OVERVOLT_WARN_INTERVAL = 14;
  const BREAKER_SEQUENCES = [
    [3, 1, 4, 2],
    [2, 4, 1, 3],
    [4, 2, 3, 1],
    [1, 3, 2, 4],
    [3, 4, 2, 1]
  ];

  // Estado interno de sessão
  let surgeProtectionUsed = false;
  let blackoutTimer = 0;
  let blackoutWarned15 = false;
  let heatWarned80 = false;
  let wasCharging = false;
  let overvoltWarnTimer = 0;
  let wetShockTimer = 0;
  let lastHeatEmit = 0;
  let lastHudDraw = 0;
  let needleDisplay = 0;
  let breakerSeq = [3, 1, 4, 2];
  let breakerEngaged = [];
  let breakerPanelEl = null;

  // Referências do HUD
  let hudEl = null;
  let gaugeCanvas = null;
  let gaugeCtx = null;
  let wattsTextEl = null;
  let heatFillEl = null;
  let heatTextEl = null;
  let voltEl = null;
  let flagEl = null;
  let chargeEl = null;
  let blackoutEl = null;

  // ── Helpers seguros ──
  function hasItem(id) {
    try {
      if (BJ.items && typeof BJ.items.has === 'function') {
        const res = BJ.items.has(id);
        if (typeof res === 'boolean') return res;
      }
    } catch (_) { }
    const inv = (BJ.state && BJ.state.inventory) || [];
    for (let i = 0; i < inv.length; i++) {
      const slot = inv[i];
      if (!slot) continue;
      if (slot === id || (slot.id === id && (slot.qty == null || slot.qty > 0))) return true;
    }
    const stash = (BJ.state && BJ.state.stash) || {};
    return (stash[id] || 0) > 0;
  }

  function hasTransformador() {
    try {
      if (BJ.items && typeof BJ.items.hasTransformador === 'function') {
        const res = BJ.items.hasTransformador();
        if (typeof res === 'boolean') return res;
      }
    } catch (_) { }
    return hasItem('transformador');
  }

  function shockImmune() {
    try {
      if (BJ.items && typeof BJ.items.shockImmune === 'function') {
        const res = BJ.items.shockImmune();
        if (typeof res === 'boolean') return res;
      }
    } catch (_) { }
    const up = (BJ.state && BJ.state.upgrades) || {};
    return hasItem('botas') || hasItem('luvas') || !!up.slotDR;
  }

  function getWorldData(worldId) {
    const map = (window.BJ_DATA && window.BJ_DATA.worldById) || {};
    return map[worldId] || null;
  }

  function getPlugWatts(plugUid) {
    const plug = BJ.state && BJ.state.plugs && BJ.state.plugs[plugUid];
    if (!plug || plug.burned) return 0;
    const wd = getWorldData(plug.worldId);
    return wd && typeof wd.watts === 'number' ? wd.watts : 0;
  }

  function getCurrentVoltage() {
    if (BJ.state && BJ.state.mode === 'world' && BJ.state.currentWorld) {
      const cw = BJ.state.currentWorld;
      const plug = cw.plugUid && BJ.state.plugs ? BJ.state.plugs[cw.plugUid] : null;
      if (plug && (plug.volt === 220 || plug.volt === 127)) return plug.volt;
      const wd = getWorldData(cw.worldId);
      if (wd && (wd.volt === 220 || wd.volt === 127)) return wd.volt;
    }
    return 127;
  }

  function isSocket20A(socketIdx) {
    const sockets = (BJ.state && BJ.state.sockets) || [];
    const sock = sockets[socketIdx];
    const up = (BJ.state && BJ.state.upgrades) || {};
    if (socketIdx === 3) return true;
    if (socketIdx === 4 && up.tomada20A) return true;
    return !!(sock && sock.amp >= 20);
  }

  function isChargingOnRegua() {
    return !!(
      BJ.state &&
      BJ.state.mode === 'regua' &&
      !BJ.state.breakerTripped &&
      typeof bateriaNivel === 'number' &&
      bateriaNivel < 0.999
    );
  }

  // ── Bandeira do Dia ──
  function getFlagModifiers() {
    const d = new Date();
    const day = (BJ.state && BJ.state.day) || 1;
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}-${day}`;
    const h = BJ.hash(key);
    const flags = ['verde', 'amarela', 'vermelha'];
    const flag = flags[h % 3];
    if (BJ.state) BJ.state.flag = flag;
    return Object.assign({}, FLAG_CONFIG[flag]);
  }

  // ── Cálculo de Watts e Sobrecarga ──
  function computeSocketWatts(socket) {
    if (!socket || !Array.isArray(socket.plugs) || socket.plugs.length === 0) return 0;
    let sum = 0;
    let activeCount = 0;
    for (let i = 0; i < socket.plugs.length; i++) {
      const uid = socket.plugs[i];
      const w = getPlugWatts(uid);
      if (w > 0) {
        sum += w;
        activeCount++;
      }
    }
    // Fusão no benjamim (2 plugues na mesma tomada): dobra o consumo (×2)
    if (activeCount >= 2 || socket.plugs.length >= 2) {
      return sum * 2;
    }
    return sum;
  }

  function recalc(opts) {
    if (!BJ.state) return 0;
    const suppressTrip = !!(opts && opts.suppressTrip);
    const mod = getFlagModifiers();
    const sockets = BJ.state.sockets || [];
    let total = 0;

    for (let i = 0; i < sockets.length; i++) {
      total += computeSocketWatts(sockets[i]);
    }

    const charging = isChargingOnRegua();
    if (charging) {
      total += RECHARGE_WATTS;
    }

    BJ.state.watts = Math.round(total);
    BJ.state.maxWatts = mod.maxWatts;
    wasCharging = charging;

    BJ.emit('wattsChanged', {
      watts: BJ.state.watts,
      maxWatts: BJ.state.maxWatts,
      ratio: BJ.state.maxWatts > 0 ? BJ.state.watts / BJ.state.maxWatts : 0,
      charging,
      flag: mod.flag,
      breakerTripped: !!BJ.state.breakerTripped
    });

    if (!suppressTrip && BJ.state.watts > BJ.state.maxWatts && !BJ.state.breakerTripped) {
      const up = BJ.state.upgrades || {};
      if (up.filtroLinha && !surgeProtectionUsed) {
        surgeProtectionUsed = true;
        BJ.sfx('zap');
        BJ.toast('Filtro de Linha absorveu o surto elétrico! (Proteção usada nesta sessão)', 'warn', 4500);
      } else {
        trip();
      }
    }

    updateHud(true);
    return BJ.state.watts;
  }

  // ── Validação de Encaixe ──
  function canPlug(plugUid, socketIdx) {
    const out = { ok: false, reason: '', needsAdapter: false, willOverload: false, wattsAdd: 0 };
    if (!BJ.state) {
      out.reason = 'Estado indisponível.';
      return out;
    }

    const plug = BJ.state.plugs && BJ.state.plugs[plugUid];
    if (!plug) {
      out.reason = 'Plugue não encontrado.';
      return out;
    }
    if (plug.burned) {
      out.reason = 'Este plugue está queimado. Repare com Fita Isolante.';
      return out;
    }

    if (typeof socketIdx !== 'number' || socketIdx < 0 || socketIdx > 5) {
      out.reason = 'Tomada inválida (use 0–5).';
      return out;
    }

    const socket = BJ.state.sockets && BJ.state.sockets[socketIdx];
    if (!socket) {
      out.reason = 'Tomada indisponível.';
      return out;
    }
    if (socket.burned) {
      out.reason = 'Esta tomada está queimada.';
      return out;
    }

    const existing = Array.isArray(socket.plugs) ? socket.plugs : [];
    if (existing.indexOf(plugUid) !== -1) {
      out.reason = 'Este plugue já está conectado nesta tomada.';
      return out;
    }
    if (existing.length >= 2) {
      out.reason = 'Tomada cheia (máximo de 2 plugues no benjamim).';
      return out;
    }

    const notes = [];
    const worldWatts = getPlugWatts(plugUid);

    if (existing.length === 1) {
      const acceptsBenjamim = socketIdx === 5 || !!socket.benjamim || !!socket.hasBenjamim;
      if (!acceptsBenjamim) {
        out.reason = 'Esta tomada não aceita 2º plugue. Use a tomada 6 com Benjamim em T.';
        return out;
      }
      if (!hasItem('benjamim_t')) {
        out.reason = 'Você precisa de um Benjamim em T para fundir 2 mundos.';
        return out;
      }
      const existingWatts = getPlugWatts(existing[0]);
      out.wattsAdd = (existingWatts + worldWatts) * 2 - existingWatts;
      notes.push('Benjamim: funde os 2 mundos e dobra o consumo (×2)!');
    } else {
      out.wattsAdd = worldWatts;
    }

    // Checagem de amperagem (10 A vs 20 A)
    const s20 = isSocket20A(socketIdx);
    const plugAmp = plug.amp || (getWorldData(plug.worldId) && getWorldData(plug.worldId).amp) || 10;
    if (plugAmp >= 20 && !s20) {
      out.needsAdapter = true;
      if (!hasItem('adaptador_10_20')) {
        out.reason = 'Plugue 20 A exige tomada 20 A ou Adaptador 10A→20A.';
        return out;
      }
      notes.push('Usando Adaptador 10A→20A (+calor e +prêmio).');
    }

    // Previsão de sobrecarga
    const mod = getFlagModifiers();
    const maxW = mod.maxWatts;
    const baseW = BJ.state.watts || 0;
    out.willOverload = (baseW + out.wattsAdd) > maxW;
    if (out.willOverload) {
      notes.push(`Sobrecarga prevista (${baseW + out.wattsAdd} W / ${maxW} W)!`);
    }

    out.ok = true;
    out.reason = notes.length ? notes.join(' ') : 'Compatível.';
    return out;
  }

  // ── Taxa de Calor ──
  function heatRate() {
    if (!BJ.state || BJ.state.mode !== 'world' || !BJ.state.currentWorld) return 0;
    const cw = BJ.state.currentWorld;
    const maxW = Math.max(1, BJ.state.maxWatts || getFlagModifiers().maxWatts || 1270);
    const watts = Math.max(0, BJ.state.watts || 0);
    const loadRatio = watts / maxW;

    // Taxa base (% de calor por segundo)
    let rate = 0.35 + loadRatio * 1.15;

    // Distância do fio
    const distMap = { D1: 1.0, D2: 1.45, D3: 2.0 };
    const distKey = cw.distance || 'D1';
    rate *= (distMap[distKey] || 1.0);

    // Camada (extensão dentro de extensão)
    const layer = Math.max(1, cw.layer || 1);
    if (layer === 2) rate *= 1.35;
    else if (layer >= 3) rate *= 1.75;

    // Adaptador 10A→20A em uso
    let usedAdapter = !!cw.usedAdapter;
    if (!usedAdapter && cw.plugUid && BJ.state.plugs) {
      const plug = BJ.state.plugs[cw.plugUid];
      if (plug && plug.amp >= 20 && Array.isArray(BJ.state.sockets)) {
        for (let i = 0; i < BJ.state.sockets.length; i++) {
          const s = BJ.state.sockets[i];
          if (s && Array.isArray(s.plugs) && s.plugs.indexOf(cw.plugUid) !== -1 && !isSocket20A(i)) {
            usedAdapter = true;
            break;
          }
        }
      }
    }
    if (usedAdapter) rate *= 1.45;

    // Benjamim (mundos fundidos)
    if (cw.fusedWith) rate *= 1.4;

    // Upgrades de resfriamento
    const up = BJ.state.upgrades || {};
    if (up.caboGrosso) rate *= 0.75; // -25%
    if (up.ventilacao) rate *= 0.70; // -30%

    return Math.max(0, Number.isFinite(rate) ? rate : 0);
  }

  // ── Apagão / Disjuntor ──
  function isBlackout() {
    return !!(BJ.state && BJ.state.breakerTripped);
  }

  function startBlackout() {
    if (!BJ.state) return false;
    if (BJ.state.breakerTripped) return false;

    BJ.state.breakerTripped = true;
    blackoutTimer = BLACKOUT_DURATION;
    blackoutWarned15 = false;
    breakerEngaged = [];
    const seqIdx = Math.floor(Math.random() * BREAKER_SEQUENCES.length);
    breakerSeq = BREAKER_SEQUENCES[seqIdx].slice();

    BJ.sfx('breaker');
    BJ.sfx('alarm');
    BJ.toast('APAGÃO! Disjuntor caiu! Rearme o quadro em 60 s!', 'danger', 5500);
    BJ.emit('breakerTrip', { duration: BLACKOUT_DURATION, watts: BJ.state.watts, maxWatts: BJ.state.maxWatts });
    BJ.emit('blackoutStart', { duration: BLACKOUT_DURATION, sequence: breakerSeq.slice() });
    updateHud(true);
    return true;
  }

  function trip() {
    return startBlackout();
  }

  function endBlackout(opts) {
    if (!BJ.state) return false;
    const wasTripped = !!BJ.state.breakerTripped;
    BJ.state.breakerTripped = false;
    blackoutTimer = 0;
    blackoutWarned15 = false;
    breakerEngaged = [];

    BJ.sfx('plug');
    BJ.emit('breakerReset', { emergency: !!(opts && opts.emergency) });
    BJ.emit('blackoutEnd', { emergency: !!(opts && opts.emergency) });

    recalc({ suppressTrip: true });

    if (wasTripped && !(opts && opts.silent)) {
      if (opts && opts.emergency) {
        BJ.toast('Rearmamento de emergência acionado!', 'warn', 4200);
      } else if (BJ.state.watts > BJ.state.maxWatts) {
        BJ.toast('Quadro rearmado! ATENÇÃO: carga acima do limite — desplugue algo!', 'warn', 5000);
      } else {
        BJ.toast('Quadro rearmado! Energia restaurada.', 'ok', 3500);
      }
    }

    updateHud(true);
    return true;
  }

  function reset(opts) {
    return endBlackout(opts);
  }

  // ── Painel 'breaker' (mini-jogo de 4 alavancas) ──
  function renderBreakerPanel(el) {
    breakerPanelEl = el;
    const tripped = isBlackout();
    const engagedSet = new Set(breakerEngaged);
    const step = breakerEngaged.length;
    const voltageTarget = getCurrentVoltage();
    const voltagePct = tripped ? Math.round((step / 4) * 100) : 100;
    const currentVolt = Math.round((voltagePct / 100) * voltageTarget);

    let leversHtml = '';
    for (let id = 1; id <= 4; id++) {
      const on = !tripped || engagedSet.has(id);
      const orderHint = breakerSeq.indexOf(id) + 1;
      leversHtml += `
        <button type="button" class="bj-brk-lever" data-lever="${id}" ${(!tripped || engagedSet.has(id)) ? 'disabled' : ''} style="
          flex:1; min-width:86px; padding:14px 8px; cursor:${(!tripped || engagedSet.has(id)) ? 'default' : 'pointer'};
          background:${on ? 'rgba(20,54,32,0.9)' : 'rgba(42,16,16,0.9)'};
          border:2px solid ${on ? '#58ff9a' : '#ff4d4d'};
          color:#e8dfc2; font-family:var(--bj-font); display:flex; flex-direction:column; align-items:center; gap:10px;
          transition:transform 0.12s, border-color 0.15s, background 0.15s;
        ">
          <span style="width:14px;height:14px;border-radius:50%;background:${on ? '#58ff9a' : '#ff4d4d'};box-shadow:0 0 10px ${on ? '#58ff9a' : '#ff4d4d'};"></span>
          <span style="font-size:12px;font-weight:bold;letter-spacing:1px;">CHAVE ${id}</span>
          <div style="width:30px;height:62px;background:#14110b;border:1px solid #6e5e2e;position:relative;border-radius:3px;">
            <div style="
              position:absolute; left:3px; right:3px; height:22px; border-radius:2px;
              background:${on ? 'linear-gradient(#7dffb2,#259e54)' : 'linear-gradient(#ff7878,#a82323)'};
              top:${on ? '4px' : '34px'};
              box-shadow:0 2px 6px rgba(0,0,0,0.8);
              transition:top 0.15s;
            "></div>
          </div>
          <span style="font-size:10px;color:${on ? '#58ff9a' : '#e6b85c'};">${on ? 'LIGADA' : 'DESLIGADA'}</span>
          ${tripped ? `<span style="font-size:9px;color:#b7ad88;">ETIQUETA #${orderHint}</span>` : ''}
        </button>
      `;
    }

    el.innerHTML = `
      <div class="bj-panel-head">
        <h2>⚡ Quadro de Disjuntores</h2>
        <button class="bj-btn" id="bj-brk-close">Fechar [ESC]</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;padding:8px 10px;background:rgba(0,0,0,0.45);border:1px solid ${tripped ? '#ff4d4d' : '#58ff9a'};">
        <div>
          <div style="font-size:12px;font-weight:bold;color:${tripped ? '#ff4d4d' : '#58ff9a'};">
            ${tripped ? '⚠ APAGÃO ATIVO — DISJUNTOR DESARMADO' : '● QUADRO ENERGIZADO'}
          </div>
          <div style="font-size:10px;color:#b7ad88;margin-top:2px;">
            ${tripped
              ? `Ligue as 4 chaves na ordem do diagrama: <b style="color:#e6b85c;">${breakerSeq.join(' → ')}</b>`
              : `Carga atual: ${BJ.state.watts} W / ${BJ.state.maxWatts} W · Bandeira ${String(BJ.state.flag || 'verde').toUpperCase()}`
            }
          </div>
        </div>
        ${tripped ? `<div id="bj-brk-timer" style="font-size:18px;font-weight:bold;color:#ff4d4d;letter-spacing:1px;">${Math.ceil(blackoutTimer)}s</div>` : ''}
      </div>

      <div style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#b7ad88;margin-bottom:4px;">
          <span>BARRA DE TENSÃO</span>
          <span style="color:${voltagePct >= 100 ? '#58ff9a' : '#e6b85c'};">${currentVolt} V / ${voltageTarget} V (${voltagePct}%)</span>
        </div>
        <div style="height:14px;background:#120f08;border:1px solid #6e5e2e;position:relative;overflow:hidden;">
          <div style="
            height:100%; width:${voltagePct}%;
            background:linear-gradient(90deg, #ff4d4d 0%, #f4c542 55%, #58ff9a 100%);
            transition:width 0.2s ease-out;
          "></div>
        </div>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-bottom:14px;">
        ${leversHtml}
      </div>

      <div id="bj-brk-msg" style="min-height:18px;text-align:center;font-size:11px;color:#b7ad88;">
        ${tripped ? `Passo ${step + 1} de 4 — acione a chave correta para estabilizar a tensão.` : 'Sistema estável. Nenhuma intervenção necessária.'}
      </div>
    `;

    el.querySelector('#bj-brk-close').addEventListener('click', () => BJ.ui.close());

    if (tripped) {
      el.querySelectorAll('.bj-brk-lever').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = parseInt(btn.getAttribute('data-lever'), 10);
          const expected = breakerSeq[breakerEngaged.length];
          if (id === expected) {
            breakerEngaged.push(id);
            BJ.sfx('plug');
            if (breakerEngaged.length >= 4) {
              renderBreakerPanel(el);
              const msg = el.querySelector('#bj-brk-msg');
              if (msg) {
                msg.style.color = '#58ff9a';
                msg.textContent = '✓ Tensão estabilizada! Rearmando o quadro...';
              }
              setTimeout(() => {
                reset();
                if (BJ.modal === 'breaker') BJ.ui.close();
              }, 600);
            } else {
              renderBreakerPanel(el);
            }
          } else {
            breakerEngaged = [];
            blackoutTimer = Math.max(1, blackoutTimer - 3);
            BJ.sfx('zap');
            BJ.toast('Ordem errada! Curto nas chaves (-3s).', 'danger', 2400);
            renderBreakerPanel(el);
            const msg = el.querySelector('#bj-brk-msg');
            if (msg) {
              msg.style.color = '#ff4d4d';
              msg.textContent = `✕ CHAVE ${id} fora de ordem! As alavancas voltaram a cair.`;
            }
          }
        });
      });
    }
  }

  // ── HUD inferior direito (#bj-energy-hud) ──
  function ensureHud() {
    hudEl = document.getElementById('bj-energy-hud');
    if (!hudEl) {
      hudEl = document.createElement('div');
      hudEl.id = 'bj-energy-hud';
      document.body.appendChild(hudEl);
    }

    hudEl.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
        <canvas id="bj-energy-gauge" width="112" height="72" style="display:block;"></canvas>
        <div id="bj-energy-watts" style="font-size:10px;font-weight:bold;letter-spacing:0.5px;color:#e8dfc2;">0 / 1270 W</div>
      </div>
      <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
        <div style="width:12px;height:62px;background:#141008;border:1px solid #6e5e2e;border-radius:6px;position:relative;overflow:hidden;box-shadow:inset 0 0 6px #000;">
          <div id="bj-energy-heat-fill" style="position:absolute;left:0;right:0;bottom:0;height:0%;background:linear-gradient(to top,#b8460e,#ff8c1a,#ffe57a);transition:height 0.12s linear;"></div>
        </div>
        <div id="bj-energy-heat-text" style="font-size:9px;color:#e6b85c;">0%</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;min-width:84px;font-size:9.5px;line-height:1.2;">
        <div id="bj-energy-volt" style="font-weight:bold;color:#e8dfc2;border:1px solid rgba(110,94,46,0.6);padding:2px 5px;text-align:center;">127 V</div>
        <div id="bj-energy-flag" style="font-weight:bold;text-align:center;border:1px solid rgba(110,94,46,0.6);padding:2px 5px;">● VERDE</div>
        <div id="bj-energy-charge" style="display:none;color:#5ce6ff;font-size:9px;text-align:center;">⚡ +90W</div>
        <div id="bj-energy-blackout" style="display:none;color:#ff4d4d;font-weight:bold;text-align:center;border:1px solid #ff4d4d;background:rgba(60,8,8,0.85);padding:2px 4px;">APAGÃO 60s</div>
      </div>
    `;

    gaugeCanvas = hudEl.querySelector('#bj-energy-gauge');
    gaugeCtx = gaugeCanvas ? gaugeCanvas.getContext('2d') : null;
    wattsTextEl = hudEl.querySelector('#bj-energy-watts');
    heatFillEl = hudEl.querySelector('#bj-energy-heat-fill');
    heatTextEl = hudEl.querySelector('#bj-energy-heat-text');
    voltEl = hudEl.querySelector('#bj-energy-volt');
    flagEl = hudEl.querySelector('#bj-energy-flag');
    chargeEl = hudEl.querySelector('#bj-energy-charge');
    blackoutEl = hudEl.querySelector('#bj-energy-blackout');
  }

  function drawGauge(watts, maxWatts, tripped) {
    if (!gaugeCtx || !gaugeCanvas) return;
    const ctx = gaugeCtx;
    const w = gaugeCanvas.width;
    const h = gaugeCanvas.height;
    const cx = w / 2;
    const cy = h - 10;
    const r = 46;

    ctx.clearRect(0, 0, w, h);

    // Fundo dial
    ctx.fillStyle = '#120f08';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    // Zonas verde (0-60%), amarela (60-85%), vermelha (85-100%)
    const zones = [
      { a0: Math.PI, a1: Math.PI + Math.PI * 0.6, color: '#2ea85d' },
      { a0: Math.PI + Math.PI * 0.6, a1: Math.PI + Math.PI * 0.85, color: '#e6b830' },
      { a0: Math.PI + Math.PI * 0.85, a1: Math.PI * 2, color: '#e03e3e' }
    ];
    ctx.lineWidth = 7;
    for (let i = 0; i < zones.length; i++) {
      ctx.strokeStyle = zones[i].color;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, zones[i].a0, zones[i].a1, false);
      ctx.stroke();
    }

    // Marcações de escala
    ctx.strokeStyle = '#d9cfb0';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const ang = Math.PI + (i / 10) * Math.PI;
      const r0 = i % 2 === 0 ? r - 12 : r - 9;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
      ctx.lineTo(cx + Math.cos(ang) * (r + 1), cy + Math.sin(ang) * (r + 1));
      ctx.stroke();
    }

    // Ponteiro suave
    const targetRatio = tripped ? 0 : BJ.clamp(maxWatts > 0 ? watts / maxWatts : 0, 0, 1.08);
    needleDisplay = BJ.lerp(needleDisplay, targetRatio, 0.25);
    const jitter = (!tripped && targetRatio > 0.8 && !(BJ.state.settings && BJ.state.settings.comfort))
      ? (Math.random() - 0.5) * 0.03
      : 0;
    const angle = Math.PI + BJ.clamp(needleDisplay + jitter, 0, 1.08) * Math.PI;

    ctx.strokeStyle = tripped ? '#ff4d4d' : '#fff2c2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * (r - 6), cy + Math.sin(angle) * (r - 6));
    ctx.stroke();

    // Pino central
    ctx.fillStyle = '#e6b85c';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Rótulo W
    ctx.fillStyle = '#9e9065';
    ctx.font = 'bold 9px Courier New, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WATTS', cx, cy - 14);
  }

  function updateHud(force) {
    if (!hudEl || !BJ.state) return;
    const visible = BJ.state.started && (BJ.state.mode === 'regua' || BJ.state.mode === 'world');
    hudEl.style.display = visible ? 'flex' : 'none';
    if (!visible) return;

    const now = performance.now();
    if (!force && now - lastHudDraw < 80) return;
    lastHudDraw = now;

    const watts = BJ.state.watts || 0;
    const maxW = BJ.state.maxWatts || 1270;
    const heat = BJ.clamp(BJ.state.heat || 0, 0, 100);
    const tripped = !!BJ.state.breakerTripped;
    const volt = getCurrentVoltage();
    const flagMod = FLAG_CONFIG[BJ.state.flag] || FLAG_CONFIG.verde;

    drawGauge(watts, maxW, tripped);

    if (wattsTextEl) {
      wattsTextEl.textContent = `${watts} / ${maxW} W`;
      wattsTextEl.style.color = tripped ? '#ff4d4d' : (watts > maxW * 0.85 ? '#ff7d7d' : (watts > maxW * 0.6 ? '#f4c542' : '#e8dfc2'));
    }

    if (heatFillEl) {
      heatFillEl.style.height = `${heat.toFixed(1)}%`;
      if (heat >= 85) {
        heatFillEl.style.background = 'linear-gradient(to top,#ff4500,#ffd042,#ffffff)';
        heatFillEl.style.boxShadow = '0 0 10px rgba(255,220,140,0.9)';
      } else if (heat >= 55) {
        heatFillEl.style.background = 'linear-gradient(to top,#c9430a,#ff9d1c,#ffe88a)';
        heatFillEl.style.boxShadow = '0 0 5px rgba(255,140,26,0.5)';
      } else {
        heatFillEl.style.background = 'linear-gradient(to top,#8a3008,#e6731a,#ffb84d)';
        heatFillEl.style.boxShadow = 'none';
      }
    }
    if (heatTextEl) {
      heatTextEl.textContent = `${Math.round(heat)}%`;
      heatTextEl.style.color = heat >= 80 ? '#ffffff' : (heat >= 55 ? '#ffaa33' : '#e6b85c');
    }

    if (voltEl) {
      const danger220 = volt === 220 && !hasTransformador();
      voltEl.textContent = volt === 220 ? (danger220 ? '220 V ⚠' : '220 V') : '127 V';
      voltEl.style.color = danger220 ? '#ff6b4a' : (volt === 220 ? '#5ce6ff' : '#e8dfc2');
      voltEl.style.borderColor = danger220 ? '#ff4d4d' : 'rgba(110,94,46,0.6)';
    }

    if (flagEl) {
      flagEl.textContent = `● ${flagMod.label}`;
      flagEl.style.color = flagMod.color;
      flagEl.style.borderColor = flagMod.color;
    }

    if (chargeEl) {
      chargeEl.style.display = isChargingOnRegua() ? 'block' : 'none';
    }

    if (blackoutEl) {
      if (tripped) {
        blackoutEl.style.display = 'block';
        blackoutEl.textContent = `APAGÃO ${Math.ceil(Math.max(0, blackoutTimer))}s`;
      } else {
        blackoutEl.style.display = 'none';
      }
    }

    // Atualiza timer se o painel 'breaker' estiver aberto
    if (BJ.modal === 'breaker' && breakerPanelEl) {
      const tEl = breakerPanelEl.querySelector('#bj-brk-timer');
      if (tEl) tEl.textContent = `${Math.ceil(Math.max(0, blackoutTimer))}s`;
    }
  }

  // ── Loop Principal ──
  function onUpdate(dt, t) {
    if (!BJ.state || !BJ.state.started || BJ.state.mode === 'menu') {
      updateHud(false);
      return;
    }

    const mode = BJ.state.mode;
    const isDead = typeof deathActive !== 'undefined' && deathActive;
    const paused = !!BJ.modal || isDead;

    // Contagem regressiva do apagão (continua correndo mesmo com painel aberto para manter tensão)
    if (BJ.state.breakerTripped) {
      blackoutTimer -= dt;
      if (!blackoutWarned15 && blackoutTimer <= 15 && blackoutTimer > 0) {
        blackoutWarned15 = true;
        BJ.sfx('alarm');
        BJ.toast('15 segundos para o colapso do apagão!', 'danger', 3000);
      }
      if (blackoutTimer <= 0) {
        blackoutTimer = 0;
        const fine = Math.min(BJ.state.credits || 0, 50);
        if (fine > 0) {
          BJ.state.credits -= fine;
          BJ.emit('creditsChanged');
          BJ.toast(`Apagão atingiu 0s! Multa de emergência: -${fine} créditos.`, 'danger', 5000);
        } else {
          BJ.player.hurt(35, 'Apagão prolongado');
          BJ.toast('Apagão atingiu 0s! Descarga severa no retorno de emergência.', 'danger', 5000);
        }
        reset({ emergency: true });
      }
    }

    if (!paused && mode === 'world') {
      // 1) Calor
      const hr = heatRate();
      BJ.state.heat = BJ.clamp((BJ.state.heat || 0) + hr * dt, 0, 100);
      if (t - lastHeatEmit >= 0.2) {
        lastHeatEmit = t;
        BJ.emit('heatChanged', { heat: BJ.state.heat, rate: hr });
      }

      if (!heatWarned80 && BJ.state.heat >= 80 && BJ.state.heat < 100) {
        heatWarned80 = true;
        BJ.sfx('alarm');
        BJ.toast('PERIGO: calor em 80%! Volte pela porta de retorno antes que pegue fogo!', 'danger', 4500);
      } else if (heatWarned80 && BJ.state.heat < 65) {
        heatWarned80 = false;
      }

      if (BJ.state.heat >= 100) {
        const cw = BJ.state.currentWorld;
        if (cw && cw.plugUid && BJ.state.plugs && BJ.state.plugs[cw.plugUid]) {
          BJ.state.plugs[cw.plugUid].burned = true;
        }
        BJ.state.heat = 0;
        heatWarned80 = false;
        BJ.sfx('breaker');
        BJ.sfx('alarm');
        BJ.toast('INCÊNDIO! O ramo superaqueceu e queimou o plugue!', 'danger', 5500);
        BJ.emit('heatChanged', { heat: 0, rate: 0, fire: true });
        if (BJ.worlds && typeof BJ.worlds.leave === 'function') {
          BJ.worlds.leave('fire');
        }
        recalc({ suppressTrip: true });
      }

      // 2) Sobretensão 220 V sem Transformador
      const volt = getCurrentVoltage();
      if (volt === 220 && !hasTransformador()) {
        overvoltWarnTimer += dt;
        if (overvoltWarnTimer >= OVERVOLT_WARN_INTERVAL) {
          overvoltWarnTimer = 0;
          BJ.toast('Sobretensão 220 V! Sem Transformador, a lanterna drena 3× mais rápido.', 'warn', 3800);
        }
        if (typeof lanternaAtiva !== 'undefined' && lanternaAtiva && typeof bateriaNivel === 'number' && bateriaNivel > 0) {
          // index.html já drena 1× BASE_BATTERY_DRAIN; somamos +2× para totalizar 3×
          bateriaNivel = Math.max(0, bateriaNivel - dt * BASE_BATTERY_DRAIN * 2);
          if (bateriaNivel <= 0) {
            lanternaAtiva = false;
            if (typeof lanternaRef !== 'undefined' && lanternaRef) lanternaRef.intensity = 0;
            BJ.sfx('zap');
            BJ.toast('A bateria da lanterna queimou na sobretensão!', 'danger', 3200);
          } else if (!(BJ.state.settings && BJ.state.settings.comfort)) {
            if (Math.random() < dt * 0.04) {
              lanternaAtiva = false;
              if (typeof lanternaRef !== 'undefined' && lanternaRef) lanternaRef.intensity = 0;
              BJ.sfx('zap');
              BJ.toast('A lanterna apagou com um pico de 220 V!', 'warn', 2200);
            } else if (Math.random() < dt * 0.35 && typeof lanternaRef !== 'undefined' && lanternaRef) {
              lanternaRef.intensity = Math.random() < 0.5 ? 0.15 : 2.3;
            }
          }
        }
      } else {
        overvoltWarnTimer = 0;
      }

      // 3) Choque em carpete molhado
      const cw = BJ.state.currentWorld;
      if (cw && typeof camera !== 'undefined' && camera && !shockImmune()) {
        const wetByNoise = Math.sin(camera.position.x * 0.5) * Math.cos(camera.position.z * 0.5) > 0.85;
        const wetByWorld = cw.worldId === 'M05' || cw.worldId === 'M13' || cw.variant === 'V01';
        if (wetByNoise || wetByWorld) {
          wetShockTimer += dt;
          if (wetShockTimer >= WET_SHOCK_INTERVAL) {
            wetShockTimer = 0;
            BJ.sfx('zap');
            BJ.player.hurt(WET_SHOCK_DAMAGE, 'Choque elétrico');
            BJ.toast('Choque elétrico no piso molhado! Use Botas ou Luvas Isolantes.', 'danger', 2400);
          }
        } else {
          wetShockTimer = Math.max(0, wetShockTimer - dt * 0.5);
        }
      } else {
        wetShockTimer = 0;
      }
    } else if (!paused && mode === 'regua') {
      // Resfriamento rápido na Régua
      if ((BJ.state.heat || 0) > 0) {
        BJ.state.heat = Math.max(0, BJ.state.heat - 12 * dt);
        if (heatWarned80 && BJ.state.heat < 65) heatWarned80 = false;
        if (t - lastHeatEmit >= 0.25) {
          lastHeatEmit = t;
          BJ.emit('heatChanged', { heat: BJ.state.heat, rate: -12 });
        }
      }

      // Recarga da lanterna na Régua consumindo energia (+90 W)
      if (!BJ.state.breakerTripped && typeof bateriaNivel === 'number' && bateriaNivel < 1) {
        bateriaNivel = Math.min(1, bateriaNivel + RECHARGE_RATE * dt);
        if (!wasCharging) recalc();
      } else if (wasCharging) {
        recalc();
      }

      wetShockTimer = 0;
      overvoltWarnTimer = 0;
    }

    updateHud(false);
  }

  function plug(plugUid, socketIdx) {
    const check = canPlug(plugUid, socketIdx);
    if (!check || !check.ok) {
      if (check && check.reason) BJ.toast(check.reason, 'warn');
      return false;
    }
    const sockets = BJ.state.sockets || [];
    for (let i = 0; i < sockets.length; i++) {
      if (sockets[i] && Array.isArray(sockets[i].plugs)) {
        const idx = sockets[i].plugs.indexOf(plugUid);
        if (idx >= 0) sockets[i].plugs.splice(idx, 1);
      }
    }
    const sock = sockets[socketIdx];
    if (!sock) return false;
    if (!Array.isArray(sock.plugs)) sock.plugs = [];
    sock.plugs.push(plugUid);
    if (check.needsAdapter) {
      sock.usedAdapter = true;
      BJ.toast('Adaptador 10A→20A em uso: mais calor e mais prêmio!', 'warn', 3500);
    }
    if (sock.plugs.length >= 2) {
      BJ.toast('Benjamim ativo! Dois mundos fundidos — consumo em dobro!', 'warn', 3800);
    }
    recalc();
    if (BJ.regua && typeof BJ.regua.rebuildSockets === 'function') {
      try { BJ.regua.rebuildSockets(); } catch (_) { }
    }
    return true;
  }

  function unplug(socketIdx, plugUid) {
    const sock = (BJ.state.sockets || [])[socketIdx];
    if (!sock || !Array.isArray(sock.plugs)) return false;
    if (plugUid) {
      sock.plugs = sock.plugs.filter(x => x !== plugUid);
    } else {
      sock.plugs = [];
    }
    if (sock.plugs.length === 0) sock.usedAdapter = false;
    recalc({ suppressTrip: true });
    if (BJ.regua && typeof BJ.regua.rebuildSockets === 'function') {
      try { BJ.regua.rebuildSockets(); } catch (_) { }
    }
    return true;
  }

  function redButton() {
    BJ.state.watts = 0;
    BJ.state.heat = 0;
    heatWarned80 = false;
    BJ.state.breakerTripped = false;
    blackoutTimer = 0;
    (BJ.state.sockets || []).forEach(s => {
      if (!s) return;
      s.plugs = [];
      s.usedAdapter = false;
      s.burned = false;
    });
    BJ.emit('wattsChanged');
    BJ.emit('heatChanged');
    BJ.emit('breakerReset');
    BJ.emit('blackoutEnd');
    recalc({ suppressTrip: true });
    BJ.save();
    BJ.toast('Botão Vermelho acionado! Tudo foi desligado e os plugues recolhidos.', 'warn', 4200);
    return true;
  }

  // ── Registro da API e Módulo ──
  Object.assign(BJ.energy, {
    recalc,
    canPlug,
    plug,
    unplug,
    redButton,
    heatRate,
    trip,
    reset,
    getFlagModifiers,
    startBlackout,
    endBlackout,
    isBlackout
  });

  BJ.module('energy', {
    init() {
      ensureHud();
      BJ.ui.register('breaker', {
        render(el) {
          renderBreakerPanel(el);
        },
        onClose() {
          breakerPanelEl = null;
        }
      });

      getFlagModifiers();
      recalc({ suppressTrip: true });

      BJ.on('enterWorld', () => {
        overvoltWarnTimer = 0;
        wetShockTimer = 0;
        heatWarned80 = (BJ.state.heat || 0) >= 80;
        recalc({ suppressTrip: true });
      });
      BJ.on('leaveWorld', () => {
        overvoltWarnTimer = 0;
        wetShockTimer = 0;
        recalc({ suppressTrip: true });
      });
      BJ.on('enterRegua', () => {
        overvoltWarnTimer = 0;
        wetShockTimer = 0;
        recalc({ suppressTrip: true });
      });
      BJ.on('loaded', () => {
        surgeProtectionUsed = false;
        blackoutTimer = BJ.state.breakerTripped ? BLACKOUT_DURATION : 0;
        heatWarned80 = (BJ.state.heat || 0) >= 80;
        getFlagModifiers();
        recalc({ suppressTrip: true });
      });
      BJ.on('newgame', () => {
        surgeProtectionUsed = false;
        blackoutTimer = 0;
        heatWarned80 = false;
        overvoltWarnTimer = 0;
        wetShockTimer = 0;
        getFlagModifiers();
        recalc({ suppressTrip: true });
      });
      BJ.on('upgradeBought', () => {
        recalc({ suppressTrip: true });
      });

      BJ.onUpdate(onUpdate);
    }
  });
})();
