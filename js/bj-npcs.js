/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Personagens da Régua (js/bj-npcs.js)
   6 NPCs procedurais com animação idle e interação:
   Dona Neusa, Porteiro de Porcelana, Velho Terra,
   Camelô de Adaptador, Moça do Guichê e Pilha.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const npcEntries = [];
  let rootGroup = null;
  let pilhaEntry = null;
  let origin = null;

  // ── Helper de textura procedural ──
  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }

  function makeFloralApronTex() {
    return makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ede3d1';
      ctx.fillRect(0, 0, w, h);
      const cols = ['#d65656', '#e6a535', '#4c9e64', '#5579b8'];
      for (let i = 0; i < 38; i++) {
        ctx.fillStyle = cols[i % cols.length];
        const x = (i * 37) % w;
        const y = (i * 53) % h;
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  function makeBatteryLabelTex() {
    return makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#202226';
      ctx.fillRect(0, 0, w, h);
      // Faixa cobre no topo
      ctx.fillStyle = '#c47b35';
      ctx.fillRect(0, 0, w, 28);
      // Barra de carga pela metade no peito
      ctx.fillStyle = '#111417';
      ctx.fillRect(36, 48, 56, 52);
      ctx.strokeStyle = '#9aa3ad';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 48, 56, 52);
      ctx.fillStyle = '#38e86d';
      ctx.fillRect(42, 76, 44, 18);
      ctx.fillStyle = '#f2c138';
      ctx.fillRect(42, 62, 44, 10);
      // +
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('+', 64, 21);
    });
  }

  // ── Helper de diálogo com fallback para toast ──
  function say(speaker, text, buttons) {
    if (BJ.ui && typeof BJ.ui.dialog === 'function') {
      try {
        BJ.ui.dialog(speaker, text, buttons);
        return;
      } catch (_) {
        try {
          BJ.ui.dialog({ title: speaker, speaker, text, buttons });
          return;
        } catch (__) { }
      }
    }
    BJ.toast(`${speaker}: ${text}`, 'info', 4800);
    if (buttons && buttons.length && typeof buttons[0].onClick === 'function') {
      // Não dispara automaticamente para evitar fechar/abrir sem querer; só em casos explícitos
    }
  }

  // ── Helper seguro para dar item (funciona antes/depois de bj-items) ──
  function ensureItem(itemId, qty = 1) {
    if ('has' in BJ.items && BJ.items.has(itemId)) return false;
    if ('give' in BJ.items) {
      BJ.items.give(itemId, qty);
      return true;
    }
    // Fallback direto no inventário / stash
    const inv = BJ.state.inventory || [];
    for (let i = 0; i < inv.length; i++) {
      if (inv[i] && inv[i].id === itemId) return false;
    }
    if (BJ.state.stash && BJ.state.stash[itemId] > 0) return false;
    const emptyIdx = inv.indexOf(null);
    if (emptyIdx !== -1) {
      inv[emptyIdx] = { id: itemId, qty };
    } else {
      BJ.state.stash[itemId] = (BJ.state.stash[itemId] || 0) + qty;
    }
    BJ.emit('inventoryChanged');
    return true;
  }

  function giveItemAlways(itemId, qty = 1) {
    if ('give' in BJ.items) {
      BJ.items.give(itemId, qty);
      return;
    }
    const inv = BJ.state.inventory || [];
    const emptyIdx = inv.indexOf(null);
    if (emptyIdx !== -1) {
      inv[emptyIdx] = { id: itemId, qty };
    } else {
      BJ.state.stash[itemId] = (BJ.state.stash[itemId] || 0) + qty;
    }
    BJ.emit('inventoryChanged');
  }

  function ensurePlugM01() {
    const plugs = BJ.state.plugs || {};
    const hasM01 = Object.values(plugs).some(p => p && p.worldId === 'M01' && !p.burned);
    if (hasM01) return false;
    const uid = 'plug_start_m01';
    BJ.state.plugs[uid] = {
      uid,
      worldId: 'M01',
      seed: 10101,
      pins: 3,
      amp: 10,
      volt: 127,
      distance: 'D1',
      variant: null,
      rarity: 'comum',
      burned: false
    };
    BJ.emit('wattsChanged');
    return true;
  }

  // ── 1. Dona Neusa (P03 — atrás do balcão do café) ──
  function buildDonaNeusa() {
    const g = new THREE.Group();
    g.position.set(-8.0, 0, -12.0);
    g.rotation.y = Math.PI / 2; // olha para +X

    const skin = new THREE.MeshStandardMaterial({ color: 0xb88462, roughness: 0.78 });
    const dress = new THREE.MeshStandardMaterial({ color: 0x3b4d78, roughness: 0.85 });
    const apron = new THREE.MeshStandardMaterial({ map: makeFloralApronTex(), roughness: 0.9 });
    const scarf = new THREE.MeshStandardMaterial({ color: 0xb53a32, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.95, 12), dress);
    body.position.y = 0.82;
    g.add(body);

    const apronMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.78, 0.16), apron);
    apronMesh.position.set(0, 0.78, 0.28);
    g.add(apronMesh);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.48;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skin);
    headGroup.add(head);
    // Lenço no cabelo
    const scarfCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), scarf);
    scarfCap.position.y = 0.04;
    headGroup.add(scarfCap);
    // Olhos
    [-0.08, 0.08].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1e1612 }));
      eye.position.set(ex, 0.02, 0.21);
      headGroup.add(eye);
    });
    g.add(headGroup);

    // Braço com bule esmaltado
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x265985, roughness: 0.3, metalness: 0.25 }));
    pot.position.set(0.38, 1.08, 0.28);
    g.add(pot);

    // Molho de chaves na cintura
    const keys = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 6, 12), new THREE.MeshStandardMaterial({ color: 0xd1ad4b, metalness: 0.8, roughness: 0.3 }));
    keys.position.set(-0.34, 0.82, 0.15);
    g.add(keys);

    // Pés
    [-0.14, 0.14].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.4, 8), dress);
      leg.position.set(lx, 0.2, 0);
      g.add(leg);
    });

    const tips = [
      'Nunca pise no carpete molhado perto de fio desencapado! Se não tiver bota ou luva isolante, o choque dói.',
      'Quando o CO2 sobe e as paredes começam a piscar, um café forte segura a sanidade no lugar.',
      'Fique de olho no calor das tomadas: passou de 100%, o ramo pega fogo e queima o plugue.'
    ];

    BJ.interactive(g, {
      label: 'Dona Neusa',
      verb: 'CONVERSAR / CAFÉ',
      range: 4.5,
      onUse() {
        BJ.sfx('coffee');
        const today = BJ.state.day || 1;
        if (BJ.state.npc.neusaCoffeeDay !== today) {
          BJ.state.npc.neusaCoffeeDay = today;
          if (typeof sanidade === 'number') sanidade = Math.min(100, sanidade + 35);
          if (typeof stressLevel === 'number') stressLevel = 0;
          giveItemAlways('cafe', 1);
          BJ.save();
          BJ.toast('Dona Neusa serviu café fresco! +35 Sanidade e 1 Café no bolso.', 'ok', 4200);
          say(
            'Dona Neusa',
            'Toma aqui, Benjamim — cafezinho passado na hora (+35 sanidade e guardei um copo pro caminho). Lembra: nunca pisa no carpete molhado perto de fio vivo!',
            [{ label: 'Obrigado, Dona Neusa!', tone: 'green' }]
          );
        } else {
          const tip = tips[(today + Math.floor(Date.now() / 5000)) % tips.length];
          say(
            'Dona Neusa',
            `O café de hoje você já bebeu, menino — mas senta aí e respira. ${tip}`,
            [{ label: 'Vou me cuidar' }]
          );
        }
      }
    });

    return { id: 'dona_neusa', name: 'Dona Neusa', role: 'Zeladora do café', group: g, head: headGroup, baseY: 0, baseRotY: Math.PI / 2, phase: 0.4 };
  }

  // ── 2. Porteiro de Porcelana (P04 — perto das tomadas / chegada) ──
  function buildPorteiro() {
    const g = new THREE.Group();
    g.position.set(3.4, 0, 16.5);
    g.rotation.y = -Math.PI * 0.72;

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x5c6064, roughness: 0.85 });
    const porcMat = new THREE.MeshStandardMaterial({ color: 0x704326, roughness: 0.18, metalness: 0.12 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4ac48, roughness: 0.25, metalness: 0.85 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xc27b2b, roughness: 0.55 });

    // Casaco comprido de lona cinza (alto e magro)
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.55, 10), coatMat);
    coat.position.y = 1.0;
    g.add(coat);

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.32, 8), new THREE.MeshStandardMaterial({ color: 0x262624, roughness: 0.9 }));
    legs.position.y = 0.16;
    g.add(legs);

    // Cabeça de isolador de porcelana marrom em discos empilhados
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.98;
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.58, 12), porcMat);
    headGroup.add(core);
    [[-0.2, 0.3], [-0.04, 0.27], [0.12, 0.24], [0.26, 0.19]].forEach(([dy, rad]) => {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad, 0.085, 16), porcMat);
      disc.position.y = dy;
      headGroup.add(disc);
    });
    // Dois parafusos de latão como olhos
    [-0.085, 0.085].forEach(ex => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 10), brassMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(ex, 0.03, 0.22);
      headGroup.add(screw);
      const gleam = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe494 }));
      gleam.position.set(ex, 0.03, 0.26);
      headGroup.add(gleam);
    });
    g.add(headGroup);

    // Vara de manobra com gancho
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.7, 8), poleMat);
    staff.position.set(0.46, 1.35, 0.16);
    staff.rotation.z = -0.06;
    g.add(staff);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 6, 12, Math.PI * 1.25), brassMat);
    hook.position.set(0.55, 2.7, 0.16);
    g.add(hook);

    BJ.interactive(g, {
      label: 'Porteiro de Porcelana',
      verb: 'FALAR / TUTORIAL',
      range: 4.5,
      onUse() {
        BJ.sfx('hum');
        if (!BJ.state.tutorial.porteiroDone) {
          BJ.state.tutorial.porteiroDone = true;
          const gotPlug = ensurePlugM01();
          const gotFlash = ensureItem('lanterna', 1);
          const gotCam = ensureItem('filmadora_vhs', 1);
          if (BJ.regua && 'rebuildSockets' in BJ.regua) BJ.regua.rebuildSockets();
          BJ.save();
          const extras = [];
          if (gotPlug) extras.push('Plugue M01');
          if (gotFlash) extras.push('Lanterna');
          if (gotCam) extras.push('Filmadora VHS');
          const grantTxt = extras.length ? ` Confira seu kit inicial: ${extras.join(', ')}.` : ' Seu kit inicial (Plugue M01, Lanterna e Filmadora VHS) está em ordem.';
          BJ.toast('Tutorial concluído! Plugue M01, Lanterna e Filmadora VHS garantidos.', 'ok', 4500);
          say(
            'Porteiro de Porcelana',
            `Bem-vindo à Régua, Benjamim. A energia vem da Tomada-Mãe: 1.270 W no total. Pluge um mundo na parede direita e entre pela porta iluminada. Se o disjuntor cair, corra até o Quadro.${grantTxt}`,
            [{ label: 'Entendido!', tone: 'green' }]
          );
        } else {
          say(
            'Porteiro de Porcelana',
            'Tomada 4 aguenta 20 A. A Tomada 6 aceita Benjamim em T para fundir dois mundos. O Botão Vermelho puxa tudo de volta — mas o que ficou no bolso pode se perder.',
            [{ label: 'Valeu, Porteiro' }]
          );
        }
      }
    });

    return { id: 'porteiro', name: 'Porteiro de Porcelana', role: 'Guardião da Régua', group: g, head: headGroup, baseY: 0, baseRotY: -Math.PI * 0.72, phase: 1.2 };
  }

  // ── 3. Velho Terra (P05 — sentado perto do cabo terra verde-amarelo) ──
  function buildVelhoTerra() {
    const g = new THREE.Group();
    g.position.set(-3.8, 0, -20.5);
    g.rotation.y = Math.PI * 0.3;

    const clayMat = new THREE.MeshStandardMaterial({ color: 0x7d6148, roughness: 0.92 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xa67c5b, roughness: 0.85 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.95 });
    const stoolMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.85 });
    const gWireMat = new THREE.MeshStandardMaterial({ color: 0x2ca84a, roughness: 0.5 });
    const yWireMat = new THREE.MeshStandardMaterial({ color: 0xe3cf2b, roughness: 0.5 });

    // Banquinho
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.3, 0.08, 12), stoolMat);
    stoolTop.position.y = 0.52;
    g.add(stoolTop);
    const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 0.5, 8), stoolMat);
    stoolBase.position.y = 0.25;
    g.add(stoolBase);

    // Tronco sentado
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.68, 10), clayMat);
    torso.position.y = 0.9;
    g.add(torso);

    // Pernas / pés descalços
    [-0.14, 0.14].forEach(lx => {
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.42), clayMat);
      knee.position.set(lx, 0.58, 0.22);
      g.add(knee);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.48, 8), skinMat);
      shin.position.set(lx, 0.28, 0.36);
      g.add(shin);
    });

    // Cabo verde-amarelo amarrado na cintura descendo até o chão
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.045, 8, 16), gWireMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 0.72;
    g.add(belt);
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.74, 8), yWireMat);
    drop.position.set(-0.28, 0.36, 0.1);
    g.add(drop);

    // Cabeça e barba branca até o chão
    const headGroup = new THREE.Group();
    headGroup.position.y = 1.44;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
    headGroup.add(head);
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.05, 10), beardMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.58, 0.14);
    headGroup.add(beard);
    [-0.07, 0.07].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: 0x1e1812 }));
      eye.position.set(ex, 0.03, 0.19);
      headGroup.add(eye);
    });
    g.add(headGroup);

    BJ.interactive(g, {
      label: 'Velho Terra',
      verb: 'OUVIR CONSELHO',
      range: 4.5,
      onUse() {
        BJ.sfx('page');
        const hasTwoPin = Object.values(BJ.state.plugs || {}).some(p => p && p.pins === 2);
        const msg = hasTwoPin
          ? 'Você carrega um plugue de 2 pinos! Ele não tem pino terra — lá dentro, a porta de volta some no escuro. Ache uma saída alternativa ou leve proteção e café antes de entrar.'
          : 'O fio verde e amarelo nunca mente, rapaz. Todo plugue de 3 pinos traz a porta de terra acesa de verde. Sem terra, não há volta garantida.';
        say('Velho Terra', msg, [{ label: 'Vou seguir o terra', tone: hasTwoPin ? 'danger' : 'green' }]);
      }
    });

    return { id: 'velho_terra', name: 'Velho Terra', role: 'Guia do retorno', group: g, head: headGroup, baseY: 0, baseRotY: Math.PI * 0.3, phase: 2.0 };
  }

  // ── 4. Camelô de Adaptador (P07 — banquinha dobrável) ──
  function buildCamelo() {
    const g = new THREE.Group();
    g.position.set(3.4, 0, -8.0);
    g.rotation.y = -Math.PI / 2;

    const coatMat = new THREE.MeshStandardMaterial({ color: 0x383a40, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc29270, roughness: 0.78 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x265c91, roughness: 0.75 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.65 });
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x735130, roughness: 0.85 });

    // Banquinha dobrável à frente do vendedor (z positivo local)
    const stall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.85), tableMat);
    stall.position.set(0, 0.46, 0.88);
    g.add(stall);
    const tarp = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.06, 0.92), tarpMat);
    tarp.position.set(0, 0.95, 0.88);
    g.add(tarp);

    // Produtos expostos na banquinha (adaptadores, plugues, pilhas)
    [
      [-0.65, 0xe8d9a8], [-0.25, 0x2e2e2a], [0.15, 0x3b8c80],
      [0.5, 0xc93028], [0.78, 0xe0aa32]
    ].forEach(([px, col], i) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.16 + (i % 2) * 0.08, 0.24),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 })
      );
      box.position.set(px, 1.07, 0.86);
      g.add(box);
    });

    // Corpo do Camelô atrás da banquinha
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.15, 10), coatMat);
    body.position.y = 0.88;
    g.add(body);
    // Bolsos coloridos de adaptadores no casaco aberto
    [-0.12, 0.12].forEach(bx => {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), new THREE.MeshStandardMaterial({ color: 0xe6b532 }));
      pocket.position.set(bx, 0.98, 0.26);
      g.add(pocket);
    });

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinMat);
    headGroup.add(head);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 12), capMat);
    cap.position.y = 0.13;
    headGroup.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), capMat);
    brim.position.set(0, 0.09, 0.18);
    headGroup.add(brim);
    g.add(headGroup);

    BJ.interactive(g, {
      label: 'Camelô de Adaptador',
      verb: 'ABRIR LOJA',
      range: 4.5,
      onUse() {
        BJ.sfx('click');
        BJ.toast('Camelô: "Tenho adaptador, pilha, fita e plugue quente!"', 'info', 2600);
        BJ.ui.open('shop');
      }
    });

    return { id: 'camelo', name: 'Camelô de Adaptador', role: 'Mercador', group: g, head: headGroup, baseY: 0, baseRotY: -Math.PI / 2, phase: 3.1, colliderMesh: stall };
  }

  // ── 5. Moça do Guichê (P08 — atrás do guichê de vidro) ──
  function buildMocaGuiche() {
    const g = new THREE.Group();
    g.position.set(-8.0, 0, 14.5);
    g.rotation.y = Math.PI / 2;

    const blouse = new THREE.MeshStandardMaterial({ color: 0x3b6e5c, roughness: 0.78 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd1a384, roughness: 0.75 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.9 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9b84a, metalness: 0.8, roughness: 0.3 });

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 1.05, 10), blouse);
    body.position.y = 0.82;
    g.add(body);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.54;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skin);
    headGroup.add(head);
    // Coque preso com lápis amarelo
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), hair);
    bun.position.set(0, 0.14, -0.18);
    headGroup.add(bun);
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 6), new THREE.MeshStandardMaterial({ color: 0xf2c92e }));
    pencil.rotation.z = 1.15;
    pencil.position.set(0.04, 0.16, -0.18);
    headGroup.add(pencil);
    // Óculos
    [-0.075, 0.075].forEach(gx => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.01, 6, 12), gold);
      rim.position.set(gx, 0.02, 0.2);
      headGroup.add(rim);
    });
    g.add(headGroup);

    // Carimbo na mão
    const stamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.18, 8), new THREE.MeshStandardMaterial({ color: 0x5c3620 }));
    stamp.position.set(0.32, 1.08, 0.25);
    g.add(stamp);

    BJ.interactive(g, {
      label: 'Moça do Guichê',
      verb: 'ORDENS DE SERVIÇO',
      range: 4.5,
      onUse() {
        const doneCount = Object.keys(BJ.state.worldsCompleted || {}).length;
        if (doneCount >= 8 && !BJ.state.npc.m24PlugGiven) {
          BJ.state.npc.m24PlugGiven = true;
          const uid = 'plug_final_m24';
          BJ.state.plugs[uid] = {
            uid,
            worldId: 'M24',
            seed: 242424,
            pins: 3,
            amp: 20,
            volt: 220,
            distance: 'D3',
            variant: null,
            rarity: 'lendario',
            burned: false
          };
          BJ.sfx('buy');
          BJ.emit('wattsChanged');
          if (BJ.regua && 'rebuildSockets' in BJ.regua) BJ.regua.rebuildSockets();
          BJ.save();
          BJ.toast('RECOMPENSA: Plugue Lendário do QUADRO DE FORÇA (M24) entregue!', 'ok', 6000);
          say(
            'Moça do Guichê',
            `Você completou ${doneCount} mundos... Chegou a hora. Carimbei sua liberação pro último andar: tome o Plugue Lendário do Quadro de Força (M24, 20 A / 220 V). Reúna as fitas VHS antes de entrar!`,
            [{ label: 'Abrir Ordens', tone: 'green', onClick() { BJ.ui.open('orders'); } }]
          );
          return;
        }
        BJ.sfx('click');
        if (doneCount < 8) {
          BJ.toast(`Mundos concluídos: ${doneCount}/8 para liberar o Quadro de Força (M24).`, 'info', 3400);
        }
        BJ.ui.open('orders');
      }
    });

    return { id: 'moca_guiche', name: 'Moça do Guichê', role: 'Registros e ordens', group: g, head: headGroup, baseY: 0, baseRotY: Math.PI / 2, phase: 4.0 };
  }

  // ── 6. Pilha (P06 — criatura pequena que segue suavemente o jogador na Régua) ──
  function buildPilha() {
    const g = new THREE.Group();
    g.position.set(1.8, 0, 15.0);

    const bodyMat = new THREE.MeshStandardMaterial({ map: makeBatteryLabelTex(), roughness: 0.45, metalness: 0.25 });
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xc97b36, roughness: 0.3, metalness: 0.8 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.7, metalness: 0.5 });

    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.44;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 14), bodyMat);
    bodyGroup.add(cyl);
    const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.09, 10), copperMat);
    nub.position.y = 0.32;
    bodyGroup.add(nub);

    // Olho redondo de LED
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 6, 12), wireMat);
    eyeRing.position.set(0, 0.09, 0.22);
    bodyGroup.add(eyeRing);
    const eyeLed = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), new THREE.MeshBasicMaterial({ color: 0x5eff9a }));
    eyeLed.position.set(0, 0.09, 0.21);
    bodyGroup.add(eyeLed);

    // Bracinhos e perninhas de arame
    [-0.25, 0.25].forEach(ax => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), wireMat);
      arm.position.set(ax, 0.0, 0.05);
      arm.rotation.z = ax < 0 ? 0.55 : -0.55;
      bodyGroup.add(arm);
    });
    [-0.1, 0.1].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), wireMat);
      leg.position.set(lx, -0.34, 0);
      bodyGroup.add(leg);
    });
    g.add(bodyGroup);

    const funTips = [
      'Bip! Minha carga nunca passa de 50%, mas eu ainda corro mais rápido que o disjuntor!',
      'Dica: fotografe tudo com [P] quando tiver a Filmadora VHS — o Camelô adora pagar por foto boa!',
      'Se duas salas se misturarem na Tomada 6, parabéns: você fez um Benjamim! Cuidado com o calor.',
      'As fitas VHS da TV ali no canto guardam o código secreto do Quadro de Força!',
      'Não conta pra ninguém, mas eu tenho medo do Zumbido de 60 Hz...'
    ];
    let tipIdx = 0;

    BJ.interactive(g, {
      label: 'Pilha',
      verb: 'CONVERSAR',
      range: 4.0,
      onUse() {
        BJ.sfx('pickup');
        const line = funTips[tipIdx % funTips.length];
        tipIdx++;
        say('Pilha', line, [{ label: 'Bip-bop!', tone: 'green' }]);
      }
    });

    return { id: 'pilha', name: 'Pilha', role: 'Ajudante de carga', group: g, head: bodyGroup, eyeLed, baseY: 0, baseRotY: 0, phase: 0.9 };
  }

  // ── Loop de animação idle + seguimento da Pilha ──
  function update(dt, t) {
    if (!BJ.reguaRoot || !BJ.reguaRoot.visible || BJ.state.mode !== 'regua') return;
    if (typeof camera === 'undefined' || !camera) return;

    const px = camera.position.x - origin.x;
    const pz = camera.position.z - origin.z;

    for (let i = 0; i < npcEntries.length; i++) {
      const n = npcEntries[i];
      const g = n.group;
      const dx = px - g.position.x;
      const dz = pz - g.position.z;
      const dist = Math.hypot(dx, dz);

      if (n.id === 'pilha') {
        // Pilha segue suavemente o jogador mantendo ~2.6 m de distância
        if (dist > 2.65 && dist < 35) {
          const step = Math.min(dt * 3.4, dist - 2.4);
          const nx = BJ.clamp(g.position.x + (dx / dist) * step, -5.8, 5.8);
          const nz = BJ.clamp(g.position.z + (dz / dist) * step, -24.5, 22.5);
          g.position.x = nx;
          g.position.z = nz;
          n.head.position.y = 0.44 + Math.abs(Math.sin(t * 9.5)) * 0.1;
          n.head.rotation.z = Math.sin(t * 9.5) * 0.08;
        } else {
          n.head.position.y = 0.44 + Math.sin(t * 3.2 + n.phase) * 0.035;
          n.head.rotation.z = Math.sin(t * 2.1) * 0.04;
        }
        g.rotation.y = Math.atan2(dx, dz);
        continue;
      }

      // Animação idle (respiração / balanço)
      g.position.y = n.baseY + Math.sin(t * 1.9 + n.phase) * 0.018;

      // Cabeça olha suavemente para o jogador quando próximo
      if (n.head) {
        if (dist < 8.5) {
          const targetWorld = Math.atan2(dx, dz);
          let rel = targetWorld - g.rotation.y;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          rel = BJ.clamp(rel, -0.75, 0.75);
          n.head.rotation.y = BJ.lerp(n.head.rotation.y, rel, Math.min(1, dt * 4.5));
        } else {
          n.head.rotation.y = BJ.lerp(n.head.rotation.y, 0, Math.min(1, dt * 2.5));
        }
      }
    }
  }

  function list() {
    return npcEntries.map(n => ({
      id: n.id,
      name: n.name,
      role: n.role,
      pos: n.group.position.clone()
    }));
  }

  function init() {
    if (!BJ.reguaRoot || typeof THREE === 'undefined') {
      console.warn('[BJ.npcs] BJ.reguaRoot ou THREE indisponível.');
      return;
    }

    origin = BJ.REGUA_ORIGIN;
    rootGroup = new THREE.Group();
    rootGroup.name = 'BJ_NPCS_ROOT';
    rootGroup.position.set(origin.x, origin.y, origin.z);
    BJ.reguaRoot.add(rootGroup);

    const builders = [
      buildDonaNeusa,
      buildPorteiro,
      buildVelhoTerra,
      buildCamelo,
      buildMocaGuiche,
      buildPilha
    ];

    npcEntries.length = 0;
    builders.forEach(fn => {
      const entry = fn();
      rootGroup.add(entry.group);
      npcEntries.push(entry);
      if (entry.id === 'pilha') pilhaEntry = entry;
    });

    // Registrar colisor da banquinha do camelô após anexar tudo ao reguaRoot
    BJ.reguaRoot.updateMatrixWorld(true);
    npcEntries.forEach(entry => {
      if (entry.colliderMesh) BJ.addCollider(entry.colliderMesh, 'regua');
    });

    BJ.onUpdate(update);
  }

  Object.assign(BJ.npcs, { list });
  BJ.module('npcs', { init });
})();
