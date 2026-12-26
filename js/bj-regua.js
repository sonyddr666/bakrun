/* ══════════════════════════════════════════════════════════════
   BENJAMIM — A Régua (Mapa Inicial) (js/bj-regua.js)
   Salão gigante dentro da extensão de tomada: 6 portais-tomada,
   Tomada-Mãe (1.270 W), Botão Vermelho, Quadro de Disjuntor,
   Café da Dona Neusa, Bancada de Upgrades, Mural de Plugues,
   Armário, Guichê, Quadro de Ordens, TV VHS e frestas da casa.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const HALL_W = 18;    // X: -9 a +9
  const HALL_L = 60;    // Z: -30 a +30
  const HALF_W = HALL_W / 2;
  const HALF_L = HALL_L / 2;
  const WALL_H = 5.6;
  const CEIL_APEX = 8.2;
  const SOCKET_Z = [-20, -12, -4, 4, 12, 20];

  const RARITY_COLOR = {
    comum: 0x3b3b36,
    incomum: 0x2f5a4a,
    raro: 0x1d1b18,
    epico: 0x4b2a66,
    lendario: 0xe6dcc5
  };

  const state = {
    built: false,
    blackout: false,
    group: null,
    socketsGroup: null,
    muralGroup: null,
    hemiLight: null,
    pointLights: [],       // máx 7 PointLights reais
    lightDefaults: [],
    fluorescentMesh: null,
    fluorescentMat: null,
    sparkMeshes: [],
    socketSlots: [],
    motherSignTex: null,
    motherSignCtx: null,
    motherSignCanvas: null,
    redButtonPlate: null,
    redButtonGlowMat: null,
    breakerLeverPivot: null,
    breakerLedMat: null,
    tvScreenMat: null,
    heatLastBucket: -1,
    lastBlackoutBlink: null,
    origin: null
  };

  // ── Utilitários de canvas texture ──
  function makeCanvasTex(w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return { tex: t, canvas: c, ctx };
  }

  function makeCheckeredTex() {
    return makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#f2ece1';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#a62626';
      const s = 16;
      for (let y = 0; y < h; y += s) {
        for (let x = 0; x < w; x += s) {
          if (((x / s) + (y / s)) % 2 === 0) ctx.fillRect(x, y, s, s);
          else {
            ctx.fillStyle = 'rgba(166,38,38,0.18)';
            ctx.fillRect(x, y, s, s);
            ctx.fillStyle = '#a62626';
          }
        }
      }
    }).tex;
  }

  function makeHazardTex() {
    return makeCanvasTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#d4a31e';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1b1a16';
      for (let x = -64; x < w + 64; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 24, 0);
        ctx.lineTo(x + 24 - 32, h);
        ctx.lineTo(x - 32, h);
        ctx.closePath();
        ctx.fill();
      }
    }).tex;
  }

  function makeLedSign(title, subtitle, accent) {
    return makeCanvasTex(512, 128, (ctx, w, h) => {
      paintLedSign(ctx, w, h, title, subtitle, accent, true);
    });
  }

  function paintLedSign(ctx, w, h, title, subtitle, accent, on) {
    ctx.fillStyle = '#120f0b';
    ctx.fillRect(0, 0, w, h);

    // Grade sutil de LEDs
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 6; y < h; y += 8) {
      for (let x = 6; x < w; x += 8) {
        ctx.fillRect(x, y, 2, 2);
      }
    }

    ctx.strokeStyle = on ? (accent || '#ff9e2c') : '#383024';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = on ? (accent || '#ffb547') : '#3b3328';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(title, w / 2, 46);

    ctx.fillStyle = on ? '#f5dca8' : '#2d2720';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(subtitle, w / 2, 92);
  }

  function makeMotherPlateTex() {
    return makeCanvasTex(512, 512, (ctx, w, h) => {
      ctx.fillStyle = '#d7cda9';
      ctx.fillRect(0, 0, w, h);
      // Manchas de calor e idade
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(90,70,40,0.04)' : 'rgba(255,248,220,0.04)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 10 + Math.random() * 28, 8 + Math.random() * 24);
      }
      // Moldura chanfrada
      ctx.strokeStyle = '#998d68';
      ctx.lineWidth = 14;
      ctx.strokeRect(18, 18, w - 36, h - 36);
      // Rachaduras antigas
      ctx.strokeStyle = '#2d2418';
      ctx.lineWidth = 3;
      const cracks = [
        [[110, 40], [132, 120], [118, 195], [160, 260]],
        [[405, 80], [372, 155], [390, 210]],
        [[80, 430], [160, 385], [220, 405], [250, 360]]
      ];
      cracks.forEach(path => {
        ctx.beginPath();
        path.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
        ctx.stroke();
      });
    }).tex;
  }

  function makeAnalogMeterTex(label, pct, danger) {
    return makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#ebe2c7';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#332e22';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      // Arco
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.72, 86, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // Zona vermelha
      ctx.strokeStyle = '#c42e2e';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.72, 86, Math.PI * 1.65, Math.PI * 1.85);
      ctx.stroke();
      // Ponteiro
      const ang = Math.PI * (1.15 + 0.7 * BJ.clamp(pct, 0, 1));
      ctx.strokeStyle = danger ? '#d42020' : '#111';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.72);
      ctx.lineTo(w / 2 + Math.cos(ang) * 76, h * 0.72 + Math.sin(ang) * 76);
      ctx.stroke();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.72, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, w / 2, 224);
    }).tex;
  }

  function makeWindowDioramaTex() {
    return makeCanvasTex(512, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#071225');
      grad.addColorStop(0.55, '#10294a');
      grad.addColorStop(1, '#0b1420');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Luz azulada de uma TV gigante distante
      const tvGlow = ctx.createRadialGradient(w * 0.72, h * 0.42, 8, w * 0.72, h * 0.42, 170);
      tvGlow.addColorStop(0, 'rgba(130, 200, 255, 0.78)');
      tvGlow.addColorStop(0.4, 'rgba(65, 130, 210, 0.28)');
      tvGlow.addColorStop(1, 'rgba(10, 20, 40, 0)');
      ctx.fillStyle = tvGlow;
      ctx.fillRect(0, 0, w, h);

      // Pés de sofá gigantes como torres
      ctx.fillStyle = '#060a12';
      ctx.fillRect(42, 0, 56, h * 0.85);
      ctx.fillRect(210, 0, 48, h * 0.85);
      // Base do sofá
      ctx.fillRect(10, 0, 290, 56);

      // Fios de tapete como floresta escura embaixo
      ctx.strokeStyle = '#182b3e';
      for (let x = 0; x < w; x += 6) {
        const lh = 22 + ((x * 37) % 34);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + Math.sin(x) * 8, h - lh);
        ctx.stroke();
      }
      // Grades da fresta de ventilação
      ctx.fillStyle = '#22211c';
      for (let y = 0; y < h; y += 36) {
        ctx.fillRect(0, y, w, 12);
      }
    }).tex;
  }

  function makeLabelTex(text, bg, fg, border) {
    return makeCanvasTex(512, 96, (ctx, w, h) => {
      ctx.fillStyle = bg || '#1d1a14';
      ctx.fillRect(0, 0, w, h);
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, w - 8, h - 8);
      }
      ctx.fillStyle = fg || '#f2e0a8';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2);
    }).tex;
  }

  const pendingColliders = [];
  function addBoxCollider(obj) {
    pendingColliders.push(obj);
  }
  function flushColliders() {
    if (!BJ.reguaRoot) return;
    BJ.reguaRoot.updateMatrixWorld(true);
    while (pendingColliders.length > 0) {
      BJ.addCollider(pendingColliders.shift(), 'regua');
    }
  }

  // ── Materiais base ──
  function makeMats() {
    const ivoryTexWall = BJ.tex('ivory_plastic', 6, 2);
    const ivoryTexEnd = BJ.tex('ivory_plastic', 4, 2);
    const pcbTex = BJ.tex('pcb', 4, 12);
    const brassTex = BJ.tex('brass', 1, 1);
    const porcelainTex = BJ.tex('porcelain', 2, 1);
    const concreteTex = BJ.tex('concrete', 2, 2);
    const corkTex = BJ.tex('cork_board', 2, 1);
    const cableTex = BJ.tex('cable_rubber', 4, 1);

    const mats = {
      floor: new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.55, metalness: 0.25 }),
      wallSide: new THREE.MeshStandardMaterial({ map: ivoryTexWall, color: 0xeae1c4, roughness: 0.62, metalness: 0.05 }),
      wallEnd: new THREE.MeshStandardMaterial({ map: ivoryTexEnd, color: 0xe2d8b6, roughness: 0.65, metalness: 0.05 }),
      ceiling: new THREE.MeshStandardMaterial({ map: ivoryTexWall, color: 0xd9cfa8, roughness: 0.72, metalness: 0.04, side: THREE.DoubleSide }),
      ivoryTrim: new THREE.MeshStandardMaterial({ color: 0xcabfa0, roughness: 0.58, metalness: 0.05 }),
      ivoryDark: new THREE.MeshStandardMaterial({ color: 0x8f8468, roughness: 0.72, metalness: 0.06 }),
      brass: new THREE.MeshStandardMaterial({ map: brassTex, color: 0xc9a24b, roughness: 0.32, metalness: 0.85 }),
      porcelain: new THREE.MeshStandardMaterial({ map: porcelainTex, color: 0xefe7d6, roughness: 0.22, metalness: 0.08 }),
      porcelainBrown: new THREE.MeshStandardMaterial({ map: porcelainTex, color: 0x7b5233, roughness: 0.25, metalness: 0.1 }),
      rubber: new THREE.MeshStandardMaterial({ map: cableTex, color: 0x1e1e1e, roughness: 0.8, metalness: 0.05 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xc47b3b, roughness: 0.36, metalness: 0.82 }),
      steel: new THREE.MeshStandardMaterial({ map: concreteTex, color: 0x5c6368, roughness: 0.45, metalness: 0.65 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.82, metalness: 0.02 }),
      woodLight: new THREE.MeshStandardMaterial({ color: 0x9b6e42, roughness: 0.78, metalness: 0.02 }),
      cork: new THREE.MeshStandardMaterial({ map: corkTex, roughness: 0.92, metalness: 0 }),
      groundWire: new THREE.MeshStandardMaterial({ color: 0x2ca84a, roughness: 0.58, metalness: 0.08 }),
      groundStripe: new THREE.MeshStandardMaterial({ color: 0xe3cf2b, roughness: 0.58, metalness: 0.08 }),
      darkHole: new THREE.MeshBasicMaterial({ color: 0x050504 }),
      hazard: new THREE.MeshStandardMaterial({ map: makeHazardTex(), roughness: 0.6, metalness: 0.08 }),
      redPlastic: new THREE.MeshStandardMaterial({ color: 0xc92626, roughness: 0.35, metalness: 0.12 }),
      amber20A: new THREE.MeshStandardMaterial({ color: 0xc43d25, roughness: 0.45, metalness: 0.12 }),
      benjamimAccent: new THREE.MeshStandardMaterial({ color: 0x3b8c80, roughness: 0.4, metalness: 0.35 })
    };
    Object.values(mats).forEach(m => { if (m) { m.userData = m.userData || {}; m.userData.bjSharedMat = true; } });
    return mats;
  }

  // ── Geometria hexagonal de tomada brasileira ──
  function makeHexFrameGeometry(w, h, depth, bevel) {
    const hw = w / 2, hh = h / 2, ch = bevel;
    const outer = new THREE.Shape();
    outer.moveTo(-hw + ch, -hh);
    outer.lineTo(hw - ch, -hh);
    outer.lineTo(hw, -hh + ch);
    outer.lineTo(hw, hh - ch);
    outer.lineTo(hw - ch, hh);
    outer.lineTo(-hw + ch, hh);
    outer.lineTo(-hw, hh - ch);
    outer.lineTo(-hw, -hh + ch);
    outer.closePath();

    const iw = hw - 0.58, ih = hh - 0.58, ich = bevel * 0.8;
    const inner = new THREE.Path();
    inner.moveTo(-iw + ich, -ih);
    inner.lineTo(iw - ich, -ih);
    inner.lineTo(iw, -ih + ich);
    inner.lineTo(iw, ih - ich);
    inner.lineTo(iw - ich, ih);
    inner.lineTo(-iw + ich, ih);
    inner.lineTo(-iw, ih - ich);
    inner.lineTo(-iw, -ih + ich);
    inner.closePath();
    outer.holes.push(inner);

    const g = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 });
    g.center();
    return g;
  }

  function makeHexPlateGeometry(w, h, depth, bevel) {
    const hw = w / 2, hh = h / 2, ch = bevel;
    const s = new THREE.Shape();
    s.moveTo(-hw + ch, -hh);
    s.lineTo(hw - ch, -hh);
    s.lineTo(hw, -hh + ch);
    s.lineTo(hw, hh - ch);
    s.lineTo(hw - ch, hh);
    s.lineTo(-hw + ch, hh);
    s.lineTo(-hw, hh - ch);
    s.lineTo(-hw, -hh + ch);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    g.center();
    return g;
  }

  // ── Construir casca da Régua (chão, paredes, teto curvo, trilhas, luminárias) ──
  function buildShell(root, M) {
    // Chão PCB
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_L), M.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    root.add(floor);

    // Barramentos de cobre no chão (decorativo + leitura visual)
    const busPositions = [-3.0, 3.0];
    busPositions.forEach(bx => {
      const bus = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, HALL_L - 6), M.copper);
      bus.position.set(bx, 0.012, 0);
      root.add(bus);
    });
    // Ramais até cada tomada na parede direita
    SOCKET_Z.forEach(sz => {
      const branch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.025, 0.16), M.copper);
      branch.position.set(5.8, 0.012, sz);
      root.add(branch);
    });

    // Fio terra verde-amarelo saindo da Tomada-Mãe até o Velho Terra e ramificando
    const groundPts = [
      new THREE.Vector3(-0.8, 0.12, -29.2),
      new THREE.Vector3(-2.6, 0.08, -25.0),
      new THREE.Vector3(-3.8, 0.08, -20.5),
      new THREE.Vector3(-3.2, 0.06, -15.5),
      new THREE.Vector3(2.8, 0.06, -12.0),
      new THREE.Vector3(8.5, 0.06, -12.0)
    ];
    const groundCurve = new THREE.CatmullRomCurve3(groundPts);
    const groundTube = new THREE.Mesh(new THREE.TubeGeometry(groundCurve, 36, 0.09, 8, false), M.groundWire);
    root.add(groundTube);
    // Anéis amarelos no cabo terra
    for (let i = 1; i < 12; i++) {
      const p = groundCurve.getPoint(i / 12);
      const t = groundCurve.getTangent(i / 12);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.22, 8), M.groundStripe);
      ring.position.copy(p);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t);
      root.add(ring);
    }

    // Paredes laterais (X = ±9)
    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.5, WALL_H + 0.4, HALL_L), M.wallSide);
    wallLeft.position.set(-HALF_W - 0.25, (WALL_H + 0.4) / 2, 0);
    root.add(wallLeft);
    addBoxCollider(wallLeft);

    const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.5, WALL_H + 0.4, HALL_L), M.wallSide);
    wallRight.position.set(HALF_W + 0.25, (WALL_H + 0.4) / 2, 0);
    root.add(wallRight);
    addBoxCollider(wallRight);

    // Paredes de fundo (Z = ±30)
    const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 1, CEIL_APEX + 0.8, 0.6), M.wallEnd);
    wallNorth.position.set(0, (CEIL_APEX + 0.8) / 2, -HALF_L - 0.3);
    root.add(wallNorth);
    addBoxCollider(wallNorth);

    const wallSouth = new THREE.Mesh(new THREE.BoxGeometry(HALL_W + 1, CEIL_APEX + 0.8, 0.6), M.wallEnd);
    wallSouth.position.set(0, (CEIL_APEX + 0.8) / 2, HALF_L + 0.3);
    root.add(wallSouth);
    addBoxCollider(wallSouth);

    // Rodapés
    const trimGeoSide = new THREE.BoxGeometry(0.18, 0.38, HALL_L);
    [-HALF_W + 0.08, HALF_W - 0.08].forEach(x => {
      const t = new THREE.Mesh(trimGeoSide, M.ivoryDark);
      t.position.set(x, 0.19, 0);
      root.add(t);
    });

    // Teto curvo de plástico marfim
    const archGeo = new THREE.CylinderGeometry(HALF_W, HALF_W, HALL_L, 20, 1, true, 0, Math.PI);
    archGeo.rotateX(Math.PI / 2);
    archGeo.rotateZ(Math.PI / 2);
    archGeo.scale(1, (CEIL_APEX - WALL_H) / HALF_W, 1);
    const ceiling = new THREE.Mesh(archGeo, M.ceiling);
    ceiling.position.set(0, WALL_H, 0);
    root.add(ceiling);

    // Nervuras curvas (H11)
    const ribGeo = new THREE.TorusGeometry(HALF_W - 0.08, 0.16, 6, 20, Math.PI);
    ribGeo.scale(1, (CEIL_APEX - WALL_H) / HALF_W, 1);
    for (let z = -26; z <= 26; z += 5.2) {
      const rib = new THREE.Mesh(ribGeo, M.ivoryTrim);
      rib.position.set(0, WALL_H - 0.02, z);
      root.add(rib);
    }

    // Feixes de cabos no alto das paredes laterais com abraçadeiras
    [-HALF_W + 0.45, HALF_W - 0.45].forEach((cx, sideIdx) => {
      [M.rubber, sideIdx === 0 ? M.copper : M.groundWire].forEach((mat, k) => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11 - k * 0.02, 0.11 - k * 0.02, HALL_L - 1, 8), mat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(cx, WALL_H - 0.25 - k * 0.24, 0);
        root.add(pipe);
      });
    });

    // Luminárias fluorescentes emissivas em InstancedMesh (econômico!)
    const rowsX = [-3.6, 3.6];
    const zCount = 11;
    const totalLights = rowsX.length * zCount;
    const tubeGeo = new THREE.BoxGeometry(0.32, 0.12, 3.4);
    const housingGeo = new THREE.BoxGeometry(0.54, 0.14, 3.6);
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x3b382e, roughness: 0.6, metalness: 0.4 });
    state.fluorescentMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });

    const housings = new THREE.InstancedMesh(housingGeo, housingMat, totalLights);
    const tubes = new THREE.InstancedMesh(tubeGeo, state.fluorescentMat, totalLights);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rowsX.length; r++) {
      const rx = rowsX[r];
      const normX = rx / HALF_W;
      const archY = WALL_H + (CEIL_APEX - WALL_H) * Math.sqrt(Math.max(0, 1 - normX * normX));
      for (let i = 0; i < zCount; i++) {
        const rz = -25 + i * 5;
        dummy.position.set(rx, archY - 0.14, rz);
        dummy.rotation.set(0, 0, rx < 0 ? 0.16 : -0.16);
        dummy.updateMatrix();
        housings.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(rx, archY - 0.23, rz);
        dummy.updateMatrix();
        tubes.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    housings.instanceMatrix.needsUpdate = true;
    tubes.instanceMatrix.needsUpdate = true;
    root.add(housings);
    root.add(tubes);
    state.fluorescentMesh = tubes;
  }

  // ── Iluminação econômica (1 HemisphereLight + máx 7 PointLights) ──
  function buildLights(root) {
    const hemi = new THREE.HemisphereLight(0xfff3d1, 0x1a3d24, 0.78);
    hemi.position.set(0, CEIL_APEX, 0);
    root.add(hemi);
    state.hemiLight = hemi;

    const specs = [
      { pos: [0, 5.2, -25.5], color: 0xffd185, int: 1.05, dist: 22 },   // 1. Tomada-Mãe
      { pos: [0, 6.8, -12.0], color: 0xfff5db, int: 0.95, dist: 24 },   // 2. Centro-Norte
      { pos: [0, 6.8, 2.0],   color: 0xfff5db, int: 0.95, dist: 24 },   // 3. Centro
      { pos: [0, 6.8, 16.0],  color: 0xfff5db, int: 0.92, dist: 24 },   // 4. Centro-Sul
      { pos: [-6.0, 3.0, -12], color: 0xffb357, int: 1.15, dist: 14 },  // 5. Café Dona Neusa
      { pos: [0, 3.4, 25.6],  color: 0xff3b30, int: 1.25, dist: 16 },   // 6. Botão Vermelho
      { pos: [-5.8, 3.1, 14.5], color: 0x9ef0ad, int: 0.85, dist: 14 }  // 7. Guichê / Luminária verde
    ];
    state.pointLights = [];
    state.lightDefaults = [];
    specs.forEach(s => {
      const pl = new THREE.PointLight(s.color, s.int, s.dist, 1.5);
      pl.position.set(s.pos[0], s.pos[1], s.pos[2]);
      root.add(pl);
      state.pointLights.push(pl);
      state.lightDefaults.push({ color: s.color, int: s.int, dist: s.dist });
    });
  }

  // ── Tomada-Mãe (Fundo Norte, Z = -30) (H04) ──
  function buildMotherOutlet(root, M) {
    const g = new THREE.Group();
    g.position.set(0, 0, -HALF_L + 0.15);

    // Fundo escuro de reboco
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 7.6, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x2a241d, roughness: 0.95 })
    );
    backing.position.set(0, 3.9, 0.1);
    g.add(backing);

    // Espelho colossal rachado
    const plateMat = new THREE.MeshStandardMaterial({ map: makeMotherPlateTex(), roughness: 0.55, metalness: 0.06 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(8.8, 6.2, 0.45), plateMat);
    plate.position.set(0, 4.0, 0.38);
    g.add(plate);

    // Rebaixo hexagonal
    const frame = new THREE.Mesh(makeHexFrameGeometry(5.6, 4.2, 0.32, 0.9), M.ivoryDark);
    frame.position.set(0, 4.1, 0.62);
    g.add(frame);

    // 3 furos gigantes
    const holeGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20);
    holeGeo.rotateX(Math.PI / 2);
    [[-1.35, 4.35], [1.35, 4.35], [0, 3.5]].forEach(([hx, hy]) => {
      const hole = new THREE.Mesh(holeGeo, M.darkHole);
      hole.position.set(hx, hy, 0.54);
      g.add(hole);
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.52, 0.64, 20),
        new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      glow.position.set(hx, hy, 0.72);
      g.add(glow);
    });

    // Parafusos de latão
    [6.35, 1.65].forEach(sy => {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), M.brass);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(0, sy, 0.62);
      g.add(screw);
    });

    // Placa 1.270 W (dinâmica!)
    const sign = makeLedSign('TOMADA-MÃE · 1.270 W', 'CARGA: 0 W (0%)', '#ffcc5c');
    state.motherSignTex = sign.tex;
    state.motherSignCanvas = sign.canvas;
    state.motherSignCtx = sign.ctx;
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.25),
      new THREE.MeshBasicMaterial({ map: sign.tex })
    );
    signMesh.position.set(0, 7.25, 0.45);
    g.add(signMesh);

    // Cabo preto grosso como tronco de árvore saindo até o chão
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.3, 0.65),
      new THREE.Vector3(0.0, 2.2, 2.2),
      new THREE.Vector3(0.25, 0.9, 3.8),
      new THREE.Vector3(0.55, 0.48, 6.2),
      new THREE.Vector3(0.3, 0.35, 9.8)
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 28, 0.55, 12, false), M.rubber);
    g.add(trunk);

    // Anel/colarinho metálico no chão onde o cabo entra
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.14, 10, 20), M.brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0.3, 0.12, 9.8);
    g.add(collar);

    BJ.interactive(plate, {
      label: 'Tomada-Mãe (1.270 W)',
      verb: 'VER CARGA',
      range: 7.5,
      onUse() {
        const watts = Math.round(BJ.state.watts || 0);
        const max = BJ.state.maxWatts || 1270;
        const pct = Math.round((watts / max) * 100);
        const heat = Math.round(BJ.state.heat || 0);
        BJ.sfx('hum');
        BJ.toast(`Tomada-Mãe: ${watts} / ${max} W (${pct}%) · Calor: ${heat}% · Bandeira: ${BJ.state.flag.toUpperCase()}`, pct > 80 ? 'warn' : 'info', 4200);
      }
    });

    root.add(g);
  }

  // ── Botão Vermelho Gigante (Fundo Sul, Z = +30) (H05) ──
  function buildRedButton(root, M) {
    const g = new THREE.Group();
    g.position.set(0, 0, HALF_L - 2.6);

    // Pedestal com degraus
    const step1 = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.38, 5.2), M.ivoryTrim);
    step1.position.set(0, 0.19, 0.2);
    g.add(step1);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 4.1), M.ivoryDark);
    step2.position.set(0, 0.59, 0.55);
    g.add(step2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 2.8), M.ivoryTrim);
    base.position.set(0, 1.45, 0.9);
    g.add(base);
    addBoxCollider(base);

    // Faixa de perigo no primeiro degrau
    const hazard = new THREE.Mesh(new THREE.BoxGeometry(6.66, 0.14, 0.12), M.hazard);
    hazard.position.set(0, 0.32, -2.38);
    g.add(hazard);

    // Carcaça preta da chave basculante
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 0.7), M.rubber);
    bezel.position.set(0, 2.55, 0.9);
    bezel.rotation.x = -0.35;
    g.add(bezel);

    // Placa vermelha gigante basculante com neon interno
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xe62929,
      emissive: 0xff2211,
      emissiveIntensity: 1.05,
      roughness: 0.28,
      metalness: 0.1
    });
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 0.55), glowMat);
    rocker.position.set(0, 2.58, 0.65);
    rocker.rotation.x = -0.2;
    g.add(rocker);
    state.redButtonPlate = rocker;
    state.redButtonGlowMat = glowMat;

    // Placa de aviso acima
    const warnSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 0.9),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('DESLIGAR TUDO', '#2b0909', '#ff645a', '#e62929') })
    );
    warnSign.position.set(0, 4.4, 2.15);
    warnSign.rotation.y = Math.PI;
    g.add(warnSign);

    // Cabos grossos saindo do pedestal
    [-1.8, 1.8].forEach(cx => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8), M.rubber);
      c.rotation.x = Math.PI / 2;
      c.position.set(cx, 0.16, -2.5);
      g.add(c);
    });

    function executeRedButton() {
      BJ.sfx('breaker');
      if (state.redButtonPlate) {
        state.redButtonPlate.rotation.x = -0.52;
        setTimeout(() => { if (state.redButtonPlate) state.redButtonPlate.rotation.x = -0.2; }, 650);
      }
      if ('redButton' in BJ.energy) {
        BJ.energy.redButton();
      } else {
        // Fallback seguro caso bj-energy ainda não tenha sido carregado
        BJ.state.watts = 0;
        BJ.state.heat = 0;
        BJ.state.breakerTripped = false;
        (BJ.state.sockets || []).forEach(s => { s.plugs = []; s.burned = false; });
        BJ.emit('wattsChanged');
        BJ.emit('heatChanged');
        BJ.save();
        BJ.toast('Botão Vermelho acionado! Tudo foi desligado e os plugues recolhidos.', 'warn', 4200);
      }
      rebuildSockets();
    }

    BJ.interactive(rocker, {
      label: 'Botão Vermelho (Emergência)',
      verb: 'DESLIGAR TUDO',
      range: 5.0,
      onUse() {
        const msg = 'Desligar a Régua inteira? Isso zera o calor e os watts, e desconecta TODOS os plugues das tomadas.';
        try {
          BJ.ui.open('confirm', {
            title: 'BOTÃO VERMELHO',
            message: msg,
            text: msg,
            confirmLabel: 'DESLIGAR TUDO',
            cancelLabel: 'CANCELAR',
            danger: true,
            onConfirm: executeRedButton
          });
        } catch (err) {
          console.warn('[BJ.regua] confirm modal fallback:', err);
          executeRedButton();
        }
      }
    });

    root.add(g);
  }

  // ── 6 Portais-Tomada na parede direita (X = +9) (H02, H03, H12, H15) ──
  function buildSocketsStructure(root, M) {
    state.socketSlots = [];
    const plugsContainer = new THREE.Group();
    plugsContainer.name = 'BJ_REGUA_SOCKETS_DYNAMIC';
    root.add(plugsContainer);
    state.socketsGroup = plugsContainer;

    const frameGeo = makeHexFrameGeometry(4.6, 4.9, 0.42, 0.88);
    const backGeo = makeHexPlateGeometry(3.8, 4.1, 0.14, 0.72);
    const holeGeoStd = new THREE.CylinderGeometry(0.46, 0.46, 0.24, 18);
    holeGeoStd.rotateZ(Math.PI / 2);
    const holeGeo20 = new THREE.CylinderGeometry(0.56, 0.56, 0.24, 18);
    holeGeo20.rotateZ(Math.PI / 2);

    SOCKET_Z.forEach((sz, idx) => {
      const slotGroup = new THREE.Group();
      slotGroup.position.set(HALF_W - 0.18, 2.55, sz);
      // Olha para -X (para dentro do salão)
      const is20A = idx === 3;
      const isBenjamim = idx === 5;

      // Moldura hexagonal
      const frameMat = is20A ? M.amber20A : (isBenjamim ? M.benjamimAccent : M.ivoryTrim);
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.rotation.y = -Math.PI / 2;
      slotGroup.add(frame);

      // Placa de fundo (rebaixo)
      const back = new THREE.Mesh(backGeo, M.ivoryDark);
      back.rotation.y = -Math.PI / 2;
      back.position.x = 0.06;
      slotGroup.add(back);

      // Plano de brilho interno (acende com cor do mundo quando plugado)
      const portalGlowMat = new THREE.MeshBasicMaterial({
        color: 0x090807,
        transparent: true,
        opacity: 0.92
      });
      const portalGlow = new THREE.Mesh(makeHexPlateGeometry(3.4, 3.7, 0.04, 0.65), portalGlowMat);
      portalGlow.rotation.y = -Math.PI / 2;
      portalGlow.position.x = -0.02;
      slotGroup.add(portalGlow);

      // 3 furos redondos (o do meio/terra mais baixo)
      const hGeo = is20A ? holeGeo20 : holeGeoStd;
      [[-0.86, 0.34], [0.86, 0.34], [0, -0.44]].forEach(([hz, hy]) => {
        const hole = new THREE.Mesh(hGeo, M.darkHole);
        hole.position.set(-0.08, hy, hz);
        slotGroup.add(hole);
      });

      // Parafuso de latão acima
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14), M.brass);
      screw.rotation.z = Math.PI / 2;
      screw.position.set(-0.22, 2.08, 0);
      slotGroup.add(screw);

      // Letreiro LED acima (CanvasTexture dinâmico)
      const led = makeLedSign(
        is20A ? `04 · 20 A` : (isBenjamim ? `06 · BENJAMIM` : `0${idx + 1} · VAZIA`),
        'SEM PLUGUE',
        is20A ? '#ff6242' : (isBenjamim ? '#4fe3c8' : '#ffb547')
      );
      const signMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(3.9, 0.86),
        new THREE.MeshBasicMaterial({ map: led.tex })
      );
      signMesh.rotation.y = -Math.PI / 2;
      signMesh.position.set(-0.22, 2.96, 0);
      slotGroup.add(signMesh);

      // Lâmpada piloto ao lado esquerdo (olhando da sala → Z menor)
      const pilotMat = new THREE.MeshStandardMaterial({
        color: 0x3a3730,
        emissive: 0x111111,
        emissiveIntensity: 0.2,
        roughness: 0.2
      });
      const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), pilotMat);
      pilot.position.set(-0.26, 1.35, -2.65);
      slotGroup.add(pilot);
      const pilotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 12), M.brass);
      pilotBase.rotation.z = Math.PI / 2;
      pilotBase.position.set(-0.14, 1.35, -2.65);
      slotGroup.add(pilotBase);

      // Plaquinha lateral de controle para abrir painel socket (desplugar/trocar/fundir)
      const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.05, 0.72), M.steel);
      ctrlBox.position.set(-0.22, -0.55, -2.65);
      slotGroup.add(ctrlBox);
      const ctrlFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.64, 0.9),
        new THREE.MeshBasicMaterial({ map: makeLabelTex('PAINEL', '#181e20', '#9ee6ff', '#4b8291') })
      );
      ctrlFace.rotation.y = -Math.PI / 2;
      ctrlFace.position.set(-0.36, -0.55, -2.65);
      slotGroup.add(ctrlFace);

      // Hitbox de interação principal (portal)
      const portalHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 4.2, 3.6),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      portalHit.position.set(-0.55, 0.0, 0);
      slotGroup.add(portalHit);

      // Faixa amarela/vermelha no chão na frente da Tomada 4 (20 A)
      if (is20A) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.45), M.hazard);
        strip.rotation.x = -Math.PI / 2;
        strip.rotation.z = Math.PI / 2;
        strip.position.set(-1.3, -2.53, 0);
        slotGroup.add(strip);
      }

      // Interação no painel lateral: sempre abre socket
      BJ.interactive(ctrlBox, {
        label: `Tomada ${idx + 1}${is20A ? ' (20 A)' : (isBenjamim ? ' (Benjamim)' : '')}`,
        verb: 'CONFIGURAR / PLUGAR',
        range: 4.5,
        onUse() {
          BJ.sfx('click');
          BJ.ui.open('socket', { idx });
        }
      });

      // Interação no portal principal: plugar se vazio, entrar se ligado
      const entry = BJ.interactive(portalHit, {
        label: `Tomada ${idx + 1}`,
        verb: 'PLUGAR',
        range: 5.2,
        onUse() {
          const s = (BJ.state.sockets || [])[idx];
          if (state.blackout || BJ.state.breakerTripped) {
            BJ.sfx('error');
            BJ.toast('Apagão ativo! Rearme o Quadro de Disjuntor primeiro.', 'danger');
            return;
          }
          if (!s || s.burned) {
            BJ.ui.open('socket', { idx });
            return;
          }
          if (!s.plugs || s.plugs.length === 0) {
            BJ.ui.open('socket', { idx });
            return;
          }
          const plugUid = s.plugs[0];
          const p = BJ.state.plugs && BJ.state.plugs[plugUid];
          if (!p || p.burned) {
            BJ.ui.open('socket', { idx });
            return;
          }
          if ('enter' in BJ.worlds) {
            BJ.worlds.enter(plugUid, idx);
          } else {
            BJ.toast(`Entrando no mundo ${p.worldId}... (módulo worlds ainda carregando)`, 'info');
          }
        }
      });

      root.add(slotGroup);
      state.socketSlots.push({
        idx, z: sz, is20A, isBenjamim,
        slotGroup, portalGlow, portalGlowMat,
        led, pilotMat, frame, frameMat, interactive: entry
      });
    });
  }

  // ── Helper para construir um plugue colossal ──
  function makeColossalPlug(plug, M, scale) {
    const g = new THREE.Group();
    const s = scale || 1;
    const bodyColor = RARITY_COLOR[plug && plug.rarity] || 0x383630;
    const bodyMat = new THREE.MeshStandardMaterial({
      color: (plug && plug.burned) ? 0x161210 : bodyColor,
      roughness: plug && plug.rarity === 'lendario' ? 0.28 : 0.65,
      metalness: plug && plug.rarity === 'raro' ? 0.45 : 0.1
    });

    // Pinos de latão entrando nos furos (+X → parede)
    const pinRad = (plug && plug.amp === 20 ? 0.2 : 0.15) * s;
    const pinGeo = new THREE.CylinderGeometry(pinRad, pinRad, 0.9 * s, 12);
    pinGeo.rotateZ(Math.PI / 2);
    const pinCoords = (plug && plug.pins === 2)
      ? [[0.34, -0.86], [0.34, 0.86]]
      : [[0.34, -0.86], [0.34, 0.86], [-0.44, 0]];
    pinCoords.forEach(([py, pz]) => {
      const pin = new THREE.Mesh(pinGeo, (plug && plug.burned) ? M.ivoryDark : M.brass);
      pin.position.set(0.35 * s, py * s, pz * s);
      g.add(pin);
    });

    // Corpo do plugue hexagonal
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 1.55 * s, 2.35 * s), bodyMat);
    body.position.set(-0.45 * s, 0.0, 0);
    g.add(body);

    // Anel brilhante se lendário/raro
    if (plug && (plug.rarity === 'lendario' || plug.rarity === 'raro')) {
      const trimColor = plug.rarity === 'lendario' ? 0x62f2ff : 0xffc645;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.18 * s, 1.62 * s, 2.42 * s),
        new THREE.MeshBasicMaterial({ color: trimColor })
      );
      band.position.set(-0.42 * s, 0, 0);
      g.add(band);
    }

    // Alça / cabo grosso saindo pra baixo
    const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.44 * s, 0.72 * s, 10), M.rubber);
    relief.position.set(-0.62 * s, -1.05 * s, 0);
    g.add(relief);

    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.62 * s, -1.3 * s, 0),
      new THREE.Vector3(-1.15 * s, -2.1 * s, 0.1 * s),
      new THREE.Vector3(-1.9 * s, -2.42 * s, -0.15 * s)
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 12, 0.16 * s, 8, false), M.rubber);
    g.add(cable);

    return g;
  }

  // ── Estações da parede esquerda (X = -9) ──
  function buildLeftStations(root, M) {
    // 1. Quadro de Disjuntor (Z = -21) (H06)
    const brk = new THREE.Group();
    brk.position.set(-HALF_W + 0.1, 0, -21);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.7, 4.3), M.steel);
    panel.position.set(0.42, 2.65, 0);
    brk.add(panel);
    addBoxCollider(panel);
    // Moldura porta
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.1, 3.7), M.ivoryDark);
    inner.position.set(0.88, 2.65, 0);
    brk.add(inner);
    // 5 chaves menores
    for (let i = 0; i < 5; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.28), M.rubber);
      sw.position.set(1.02, 1.9, -1.25 + i * 0.62);
      brk.add(sw);
    }
    // Alavanca principal
    const leverPivot = new THREE.Group();
    leverPivot.position.set(0.98, 2.95, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), M.rubber);
    arm.position.set(0.2, 0.35, 0);
    leverPivot.add(arm);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 10), M.redPlastic);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0.32, 0.78, 0);
    leverPivot.add(handle);
    brk.add(leverPivot);
    state.breakerLeverPivot = leverPivot;
    // Medidores analógicos acima
    [-1.0, 1.0].forEach((mz, mi) => {
      const mt = makeAnalogMeterTex(mi === 0 ? 'WATTS' : 'CALOR', 0.25, mi === 1);
      const meter = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), new THREE.MeshBasicMaterial({ map: mt }));
      meter.rotation.y = Math.PI / 2;
      meter.position.set(0.99, 4.02, mz);
      brk.add(meter);
    });
    // LED de status
    state.breakerLedMat = new THREE.MeshBasicMaterial({ color: 0x35e06d });
    const bLed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), state.breakerLedMat);
    bLed.position.set(1.0, 4.8, 0);
    brk.add(bLed);
    // Cabos de cobre saindo para o teto
    [-1.2, -0.4, 0.4, 1.2].forEach(cz => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.8, 8), M.copper);
      c.position.set(0.45, 5.5, cz);
      brk.add(c);
    });
    const bSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.65),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('DISJUNTOR', '#1b1d1c', '#f5c75d', '#996d22') })
    );
    bSign.rotation.y = Math.PI / 2;
    bSign.position.set(0.94, 5.25, 0);
    brk.add(bSign);
    BJ.interactive(panel, {
      label: 'Quadro de Disjuntor',
      verb: 'ABRIR / REARMAR',
      range: 4.4,
      onUse() { BJ.sfx('click'); BJ.ui.open('breaker'); }
    });
    root.add(brk);

    // 2. Café da Dona Neusa (Z = -12) (H07)
    const cafe = new THREE.Group();
    cafe.position.set(-HALF_W + 2.2, 0, -12);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.12, 4.8), M.wood);
    counter.position.set(0, 0.56, 0);
    cafe.add(counter);
    addBoxCollider(counter);
    // Toalha xadrez
    const clothMat = new THREE.MeshStandardMaterial({ map: makeCheckeredTex(), roughness: 0.9 });
    const clothTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 4.9), clothMat);
    clothTop.position.set(0, 1.14, 0);
    cafe.add(clothTop);
    const clothFront = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 0.48), clothMat);
    clothFront.rotation.y = Math.PI / 2;
    clothFront.position.set(0.63, 0.9, 0);
    cafe.add(clothFront);
    // Garrafa térmica
    const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.58, 12), new THREE.MeshStandardMaterial({ color: 0xa82520, roughness: 0.3, metalness: 0.2 }));
    thermos.position.set(0.1, 1.46, -0.75);
    cafe.add(thermos);
    const thermosTop = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.14, 12), M.rubber);
    thermosTop.position.set(0.1, 1.8, -0.75);
    cafe.add(thermosTop);
    // Copos de vidro
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xdff2f5, transparent: true, opacity: 0.55, roughness: 0.1 });
    [-0.1, 0.28, 0.65].forEach(cz => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.19, 10), cupMat);
      cup.position.set(0.24, 1.26, cz);
      cafe.add(cup);
    });
    // Rádio velho
    const radio = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.54), M.woodLight);
    radio.position.set(-0.08, 1.32, 1.55);
    cafe.add(radio);
    const radioDial = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), new THREE.MeshBasicMaterial({ color: 0xffe094 }));
    radioDial.rotation.y = Math.PI / 2;
    radioDial.position.set(0.07, 1.34, 1.55);
    cafe.add(radioDial);
    // Lampadário amarelo quente pendente
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.5, 6), M.rubber);
    cord.position.set(0, 4.45, 0);
    cafe.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.42, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xd99630, roughness: 0.5, side: THREE.DoubleSide }));
    shade.position.set(0, 3.25, 0);
    cafe.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2a0 }));
    bulb.position.set(0, 3.08, 0);
    cafe.add(bulb);
    // Placa aconchegante
    const cSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.72),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('CAFÉ DA DONA NEUSA', '#3b2414', '#ffe299', '#d18e3b') })
    );
    cSign.rotation.y = Math.PI / 2;
    cSign.position.set(-2.02, 3.65, 0);
    cafe.add(cSign);
    root.add(cafe);

    // 3. Bancada de Upgrades (Z = -4) (H08)
    const bench = new THREE.Group();
    bench.position.set(-HALF_W + 0.95, 0, -4);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 3.9), M.wood);
    table.position.set(0, 0.525, 0);
    bench.add(table);
    addBoxCollider(table);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 4.1), M.woodLight);
    top.position.set(0, 1.08, 0);
    bench.add(top);
    // Painel de ferramentas na parede
    const peg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.9, 3.6), M.ivoryDark);
    peg.position.set(-0.82, 2.35, 0);
    bench.add(peg);
    // Ferramentas estilizadas no painel
    [-1.1, -0.4, 0.3, 1.0].forEach((tz, ti) => {
      const tool = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65 + (ti % 2) * 0.25, 0.14), ti % 2 === 0 ? M.redPlastic : M.steel);
      tool.position.set(-0.74, 2.35, tz);
      tool.rotation.x = (ti - 1.5) * 0.06;
      bench.add(tool);
    });
    // Rolo de cabo grosso sobre a bancada
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 8, 18), M.copper);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.1, 1.24, -1.1);
    bench.add(coil);
    // Ferro de solda / luminária articulada
    const lampArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), M.steel);
    lampArm.position.set(-0.35, 1.55, 1.3);
    lampArm.rotation.z = -0.3;
    bench.add(lampArm);
    const deskBulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe8a8 }));
    deskBulb.position.set(-0.1, 1.95, 1.3);
    bench.add(deskBulb);
    const uSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.62),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('BANCADA · UPGRADES', '#241b12', '#f7cf79', '#a67633') })
    );
    uSign.rotation.y = Math.PI / 2;
    uSign.position.set(-0.78, 3.75, 0);
    bench.add(uSign);
    BJ.interactive(table, {
      label: 'Bancada de Upgrades',
      verb: 'MELHORAR RÉGUA',
      range: 4.2,
      onUse() { BJ.sfx('click'); BJ.ui.open('upgrades'); }
    });
    root.add(bench);

    // 4. Mural de Plugues (Z = +3) (H09)
    const mural = new THREE.Group();
    mural.position.set(-HALF_W + 0.14, 2.55, 3);
    const mBoard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 4.4), M.wood);
    mural.add(mBoard);
    const mFrame = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.8), new THREE.MeshStandardMaterial({ color: 0x262118, roughness: 0.9 }));
    mFrame.rotation.y = Math.PI / 2;
    mFrame.position.x = 0.1;
    mural.add(mFrame);
    const mSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.62),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('MURAL DE PLUGUES', '#1c1812', '#ffd27a', '#8c6930') })
    );
    mSign.rotation.y = Math.PI / 2;
    mSign.position.set(0.11, 2.02, 0);
    mural.add(mSign);

    const dynMural = new THREE.Group();
    dynMural.position.x = 0.16;
    mural.add(dynMural);
    state.muralGroup = dynMural;

    BJ.interactive(mBoard, {
      label: 'Mural de Plugues',
      verb: 'VER PLUGUES / INV.',
      range: 4.5,
      onUse() { BJ.sfx('click'); BJ.ui.open('inventory'); }
    });
    root.add(mural);

    // 5. Armário / Stash (Z = +8.5)
    const locker = new THREE.Group();
    locker.position.set(-HALF_W + 0.52, 0, 8.5);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.25, 2.3), M.steel);
    cab.position.set(0, 1.625, 0);
    locker.add(cab);
    addBoxCollider(cab);
    // Portas e puxador
    [-0.56, 0.56].forEach(dz => {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.0, 0.03), M.rubber);
      seam.position.set(0.49, 1.62, 0);
      locker.add(seam);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.08), M.brass);
      handle.position.set(0.52, 1.62, dz * 0.25);
      locker.add(handle);
    });
    const stSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.5),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('ARMÁRIO · BAÚ', '#181e22', '#c7e3ed', '#597480') })
    );
    stSign.rotation.y = Math.PI / 2;
    stSign.position.set(0.5, 3.65, 0);
    locker.add(stSign);
    BJ.interactive(cab, {
      label: 'Armário (Stash)',
      verb: 'GUARDAR / PEGAR',
      range: 4.2,
      onUse() { BJ.sfx('click'); BJ.ui.open('inventory'); }
    });
    root.add(locker);

    // 6. Guichê da Moça (Z = +14.5) (P08)
    const booth = new THREE.Group();
    booth.position.set(-HALF_W + 2.2, 0, 14.5);
    const bCounter = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 4.4), M.wood);
    bCounter.position.set(0, 0.575, 0);
    booth.add(bCounter);
    addBoxCollider(bCounter);
    // Paredes laterais do guichê e vidro
    [-2.05, 2.05].forEach(bz => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 0.22), M.woodLight);
      post.position.set(0.28, 2.18, bz);
      booth.add(post);
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 4.35), M.woodLight);
    topBar.position.set(0.28, 3.16, 0);
    booth.add(topBar);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(3.9, 1.75),
      new THREE.MeshStandardMaterial({ color: 0xbfded9, transparent: true, opacity: 0.26, roughness: 0.1, side: THREE.DoubleSide })
    );
    glass.rotation.y = Math.PI / 2;
    glass.position.set(0.32, 2.22, 0);
    booth.add(glass);
    // Abertura de atendimento embaixo
    const slotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.1), M.brass);
    slotTrim.position.set(0.32, 1.48, 0);
    booth.add(slotTrim);
    // Luminária verde de banco
    const gShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x1e8f4b, emissive: 0x19a350, emissiveIntensity: 0.85 }));
    gShade.position.set(0.05, 1.56, 1.25);
    booth.add(gShade);
    const gStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.42, 8), M.brass);
    gStem.position.set(0.05, 1.35, 1.25);
    booth.add(gStem);
    const gSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 0.64),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('GUICHÊ · ORDENS', '#0f291c', '#88f2b2', '#2f9959') })
    );
    gSign.rotation.y = Math.PI / 2;
    gSign.position.set(0.35, 3.62, 0);
    booth.add(gSign);
    BJ.interactive(bCounter, {
      label: 'Guichê da Moça',
      verb: 'ORDENS DE SERVIÇO',
      range: 4.5,
      onUse() { BJ.sfx('click'); BJ.ui.open('orders'); }
    });
    root.add(booth);

    // 7. Quadro de Ordens (cortiça) (Z = +20)
    const cork = new THREE.Group();
    cork.position.set(-HALF_W + 0.12, 2.55, 20);
    const cFrame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 3.4), M.woodLight);
    cork.add(cFrame);
    const cPlane = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.15, 3.05), M.cork);
    cork.add(cPlane);
    // Papéis afixados
    const paperColors = [0xf5ebd0, 0xffe8a3, 0xdcf2e3, 0xf7d0cb];
    [[-0.9, 0.45], [0.0, 0.3], [0.85, 0.5], [-0.55, -0.45], [0.48, -0.42]].forEach(([pz, py], pi) => {
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.8),
        new THREE.MeshStandardMaterial({ color: paperColors[pi % paperColors.length], roughness: 0.9 })
      );
      sheet.rotation.y = Math.PI / 2;
      sheet.rotation.z = (pi % 2 === 0 ? 1 : -1) * 0.06;
      sheet.position.set(0.13, py, pz);
      cork.add(sheet);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), M.redPlastic);
      pin.position.set(0.16, py + 0.32, pz);
      cork.add(pin);
    });
    const oSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 0.56),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('QUADRO DE ORDENS', '#2b1f14', '#ffe7a6', '#b58742') })
    );
    oSign.rotation.y = Math.PI / 2;
    oSign.position.set(0.13, 1.62, 0);
    cork.add(oSign);
    BJ.interactive(cPlane, {
      label: 'Quadro de Ordens',
      verb: 'VER ORDENS',
      range: 4.5,
      onUse() { BJ.sfx('click'); BJ.ui.open('orders'); }
    });
    root.add(cork);

    // 8. TV de Tubo VHS (Z = +24.5)
    const tv = new THREE.Group();
    tv.position.set(-HALF_W + 0.95, 0, 24.5);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.85), M.wood);
    rack.position.set(0, 0.625, 0);
    tv.add(rack);
    addBoxCollider(rack);
    const vcr = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 1.25), M.rubber);
    vcr.position.set(0.05, 1.38, 0);
    tv.add(vcr);
    const crt = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 1.35), new THREE.MeshStandardMaterial({ color: 0x3b3830, roughness: 0.55 }));
    crt.position.set(0.0, 2.02, 0);
    tv.add(crt);
    state.tvScreenMat = new THREE.MeshBasicMaterial({ map: BJ.tex('tv_static', 1, 1) });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.78), state.tvScreenMat);
    screen.rotation.y = Math.PI / 2;
    screen.position.set(0.49, 2.05, -0.06);
    tv.add(screen);
    // Antena coelho
    [-0.22, 0.22].forEach((az, ai) => {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.95, 6), M.steel);
      ant.position.set(0, 2.95, az);
      ant.rotation.x = ai === 0 ? -0.45 : 0.45;
      tv.add(ant);
    });
    const tvSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 0.52),
      new THREE.MeshBasicMaterial({ map: makeLabelTex('TV · FITAS VHS', '#16161c', '#d5e8ff', '#587194') })
    );
    tvSign.rotation.y = Math.PI / 2;
    tvSign.position.set(-0.78, 3.35, 0);
    tv.add(tvSign);
    BJ.interactive(crt, {
      label: 'TV de Tubo VHS',
      verb: 'ASSISTIR FITAS',
      range: 4.5,
      onUse() { BJ.sfx('tape'); BJ.ui.open('vhs'); }
    });
    root.add(tv);

    // 9. Frestas de ventilação (H10 — janela azulada sugerindo a casa gigante lá fora)
    const ventTex = makeWindowDioramaTex();
    const ventMat = new THREE.MeshBasicMaterial({ map: ventTex });
    [-8, 6, 17].forEach(vz => {
      const vent = new THREE.Group();
      vent.position.set(-HALF_W + 0.08, 4.9, vz);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 3.2), M.ivoryDark);
      vent.add(frame);
      const view = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.05), ventMat);
      view.rotation.y = Math.PI / 2;
      view.position.x = 0.1;
      vent.add(view);
      root.add(vent);
    });
  }

  // ── Bancos de porcelana no salão central ──
  function buildBenches(root, M) {
    [-15, -2, 10].forEach(bz => {
      const b = new THREE.Group();
      b.position.set(0, 0, bz);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 3.3), M.porcelain);
      seat.position.set(0, 0.62, 0);
      b.add(seat);
      // 2 pés isoladores de porcelana marrom
      [-1.05, 1.05].forEach(lz => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.56, 12), M.porcelainBrown);
        leg.position.set(0, 0.28, lz);
        b.add(leg);
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 6, 14), M.porcelainBrown);
        rib.rotation.x = Math.PI / 2;
        rib.position.set(0, 0.34, lz);
        b.add(rib);
      });
      // Collider único para o banco
      const colMesh = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.0, 3.4), new THREE.MeshBasicMaterial({ visible: false }));
      colMesh.position.set(0, 0.5, 0);
      b.add(colMesh);
      root.add(b);
      addBoxCollider(colMesh);
    });
  }

  // ── Atualizar Tomada-Mãe ──
  function updateMotherSign() {
    if (!state.motherSignCtx || !state.motherSignTex) return;
    const watts = Math.round(BJ.state.watts || 0);
    const max = BJ.state.maxWatts || 1270;
    const pct = Math.round((watts / max) * 100);
    const accent = state.blackout ? '#ff332a' : (pct > 85 ? '#ff6a38' : '#ffcc5c');
    paintLedSign(
      state.motherSignCtx, 512, 128,
      `TOMADA-MÃE · ${max.toLocaleString('pt-BR')} W`,
      state.blackout ? 'DISJUNTOR DESARMADO!' : `CARGA: ${watts} W (${pct}%)`,
      accent,
      !state.blackout || (Math.floor(Date.now() / 400) % 2 === 0)
    );
    state.motherSignTex.needsUpdate = true;
  }

  // ── Reconstruir plugues encaixados + mural de plugues ──
  function rebuildSockets() {
    if (!state.built || !state.socketsGroup) return;
    const M = state.mats;

    // Limpar meshes dinâmicos anteriores
    while (state.socketsGroup.children.length > 0) {
      const ch = state.socketsGroup.children[0];
      state.socketsGroup.remove(ch);
      BJ.disposeTree(ch);
    }
    state.sparkMeshes = [];

    const sockets = BJ.state.sockets || [];
    const plugs = BJ.state.plugs || {};
    const worlds = (BJ.data && BJ.data.worldById) || {};
    const heat = BJ.state.heat || 0;
    const isHot = heat >= 70;

    state.socketSlots.forEach(slot => {
      const s = sockets[slot.idx] || { amp: slot.is20A ? 20 : 10, plugs: [], burned: false };
      const activePlugs = (s.plugs || []).map(uid => plugs[uid]).filter(Boolean);
      const is20A = slot.is20A || s.amp >= 20;

      // Atualiza cor da moldura caso upgrade tomada20A tenha sido comprado
      if (is20A && !slot.isBenjamim) slot.frame.material = M.amber20A;

      if (s.burned) {
        slot.portalGlowMat.color.setHex(0x1f0c05);
        slot.pilotMat.color.setHex(0x4a1208);
        slot.pilotMat.emissive.setHex(0xff3c14);
        slot.pilotMat.emissiveIntensity = 0.7;
        paintLedSign(slot.led.ctx, 512, 128, `0${slot.idx + 1} · QUEIMADA`, 'PRECISA DE REPARO', '#ff4726', true);
        slot.led.tex.needsUpdate = true;
        slot.interactive.label = `Tomada ${slot.idx + 1} (Queimada)`;
        slot.interactive.verb = 'REPARAR / ABRIR';
        return;
      }

      if (activePlugs.length === 0) {
        slot.portalGlowMat.color.setHex(state.blackout ? 0x2a0606 : 0x090807);
        slot.pilotMat.color.setHex(state.blackout ? 0xaa1a1a : 0x3a3730);
        slot.pilotMat.emissive.setHex(state.blackout ? 0xff2211 : 0x111111);
        slot.pilotMat.emissiveIntensity = state.blackout ? 0.9 : 0.15;
        paintLedSign(
          slot.led.ctx, 512, 128,
          slot.isBenjamim ? `06 · BENJAMIM` : (is20A ? `0${slot.idx + 1} · 20 A` : `0${slot.idx + 1} · VAZIA`),
          state.blackout ? 'APAGÃO ATIVO' : 'CLIQUE PARA PLUGAR',
          state.blackout ? '#ff3a2d' : (slot.isBenjamim ? '#4fe3c8' : (is20A ? '#ff6a42' : '#ffb547')),
          true
        );
        slot.led.tex.needsUpdate = true;
        slot.interactive.label = `Tomada ${slot.idx + 1}${is20A ? ' (20 A)' : (slot.isBenjamim ? ' (Benjamim)' : '')}`;
        slot.interactive.verb = 'PLUGAR';
        return;
      }

      // Plugada!
      const p0 = activePlugs[0];
      const w0 = worlds[p0.worldId] || { name: p0.worldId, watts: 180, palette: { light: 0xffd27a } };
      const lightHex = (w0.palette && w0.palette.light) || 0xffd27a;

      slot.portalGlowMat.color.setHex(state.blackout ? 0x7d0d08 : lightHex);
      slot.pilotMat.color.setHex(state.blackout || isHot ? 0xff4229 : 0x39e66e);
      slot.pilotMat.emissive.setHex(state.blackout || isHot ? 0xff2b14 : 0x22d156);
      slot.pilotMat.emissiveIntensity = 1.2;

      const slotContainer = new THREE.Group();
      slotContainer.position.set(HALF_W - 0.18, 2.55, slot.z);

      if (activePlugs.length >= 2) {
        // Benjamim em T colossal com 2 plugues fundidos!
        const p1 = activePlugs[1];
        const w1 = worlds[p1.worldId] || { name: p1.worldId, watts: 180, palette: { light: 0x7ce6ff } };

        const tBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.3, 2.8), M.benjamimAccent);
        tBody.position.set(-0.62, 0.0, 0);
        slotContainer.add(tBody);

        const plugA = makeColossalPlug(p0, M, 0.72);
        plugA.position.set(-1.12, 0.2, -1.05);
        plugA.rotation.y = 0.55;
        slotContainer.add(plugA);

        const plugB = makeColossalPlug(p1, M, 0.72);
        plugB.position.set(-1.12, 0.2, 1.05);
        plugB.rotation.y = -0.55;
        slotContainer.add(plugB);

        // Anel de fusão azul/âmbar
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(0.95, 0.07, 8, 20),
          new THREE.MeshBasicMaterial({ color: 0x5ef2ff, transparent: true, opacity: 0.75 })
        );
        arc.rotation.y = Math.PI / 2;
        arc.position.set(-0.22, 0.15, 0);
        slotContainer.add(arc);
        state.sparkMeshes.push(arc);

        paintLedSign(
          slot.led.ctx, 512, 128,
          `0${slot.idx + 1} · FUSÃO ${p0.worldId}+${p1.worldId}`,
          `${w0.name.slice(0, 12)} / ${w1.name.slice(0, 12)}`,
          '#5ef2ff', true
        );
        slot.led.tex.needsUpdate = true;
        slot.interactive.label = `Fusão: ${w0.name} + ${w1.name}`;
        slot.interactive.verb = 'ENTRAR';
      } else {
        // Plugue único colossal
        const plugMesh = makeColossalPlug(p0, M, 1.0);
        plugMesh.position.set(-0.08, 0.0, 0);
        slotContainer.add(plugMesh);

        // Pequenas faíscas nos contatos
        const spark = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.16, 0),
          new THREE.MeshBasicMaterial({ color: isHot ? 0xff7722 : 0x7be0ff })
        );
        spark.position.set(-0.28, 0.36, -0.78);
        slotContainer.add(spark);
        state.sparkMeshes.push(spark);

        const distTag = p0.distance || 'D1';
        const varTag = p0.variant ? ` · ${p0.variant}` : '';
        paintLedSign(
          slot.led.ctx, 512, 128,
          `0${slot.idx + 1} · ${p0.worldId} ${w0.name.toUpperCase().slice(0, 14)}`,
          `${p0.pins || 3} PINOS · ${p0.volt || 127} V · ${distTag}${varTag}`,
          state.blackout ? '#ff382a' : (isHot ? '#ff7c3b' : '#ffe07d'),
          true
        );
        slot.led.tex.needsUpdate = true;
        slot.interactive.label = `${w0.name} (${p0.volt || 127} V · ${p0.pins || 3} pinos)`;
        slot.interactive.verb = 'ENTRAR';
      }

      state.socketsGroup.add(slotContainer);
    });

    // Atualizar Mural de Plugues (H09)
    rebuildPlugMural();
    updateMotherSign();
  }

  function rebuildPlugMural() {
    if (!state.muralGroup) return;
    while (state.muralGroup.children.length > 0) {
      const ch = state.muralGroup.children[0];
      state.muralGroup.remove(ch);
      BJ.disposeTree(ch);
    }
    const M = state.mats;
    const plugs = Object.values(BJ.state.plugs || {});
    const pluggedSet = new Set();
    (BJ.state.sockets || []).forEach(s => (s.plugs || []).forEach(uid => pluggedSet.add(uid)));

    const cols = 6;
    const rows = 3;
    for (let i = 0; i < Math.min(plugs.length, cols * rows); i++) {
      const p = plugs[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const y = 0.85 - row * 0.86;
      const z = -1.65 + col * 0.66;

      // Gancho de latão
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 6), M.brass);
      hook.rotation.z = Math.PI / 2;
      hook.position.set(0.04, y + 0.14, z);
      state.muralGroup.add(hook);

      // Mini plugue colorido por raridade
      const c = p.burned ? 0x1a1512 : (RARITY_COLOR[p.rarity] || 0x3b3b36);
      const mat = new THREE.MeshStandardMaterial({
        color: c,
        emissive: p.rarity === 'lendario' ? 0x227788 : (p.rarity === 'raro' ? 0x664411 : 0x000000),
        emissiveIntensity: pluggedSet.has(p.uid) ? 0.1 : 0.45,
        transparent: pluggedSet.has(p.uid),
        opacity: pluggedSet.has(p.uid) ? 0.35 : 1.0,
        roughness: 0.45
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.32, 0.28), mat);
      body.position.set(0.14, y - 0.06, z);
      state.muralGroup.add(body);

      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.12), M.brass);
      pin.position.set(0.14, y - 0.26, z);
      state.muralGroup.add(pin);
    }
  }

  // ── Apagão (H13) ──
  function setBlackout(active) {
    state.blackout = !!active;
    if (!state.built) return;

    if (state.blackout) {
      if (state.hemiLight) {
        state.hemiLight.color.setHex(0x66120f);
        state.hemiLight.groundColor.setHex(0x1a0404);
        state.hemiLight.intensity = 0.28;
      }
      if (state.fluorescentMat) state.fluorescentMat.color.setHex(0x3a0c0a);
      if (state.breakerLedMat) state.breakerLedMat.color.setHex(0xff2a1f);
      if (state.breakerLeverPivot) state.breakerLeverPivot.rotation.z = -1.15;
      state.pointLights.forEach((pl, i) => {
        pl.color.setHex(0xff2218);
        pl.intensity = i === 5 ? 1.65 : 0.52;
      });
    } else {
      if (state.hemiLight) {
        state.hemiLight.color.setHex(0xfff3d1);
        state.hemiLight.groundColor.setHex(0x1a3d24);
        state.hemiLight.intensity = 0.78;
      }
      if (state.fluorescentMat) state.fluorescentMat.color.setHex(0xfff5d6);
      if (state.breakerLedMat) state.breakerLedMat.color.setHex(0x35e06d);
      if (state.breakerLeverPivot) state.breakerLeverPivot.rotation.z = 0;
      state.pointLights.forEach((pl, i) => {
        const d = state.lightDefaults[i];
        pl.color.setHex(d.color);
        pl.intensity = d.int;
      });
    }
    rebuildSockets();
  }

  function getSocketPositions() {
    const ox = state.origin ? state.origin.x : -2000;
    const oy = state.origin ? state.origin.y : 0;
    const oz = state.origin ? state.origin.z : -2000;
    return SOCKET_Z.map((sz, idx) => ({
      idx,
      x: ox + HALF_W - 0.8,
      y: oy + 2.55,
      z: oz + sz,
      worldPos: new THREE.Vector3(ox + HALF_W - 0.8, oy + 2.55, oz + sz),
      entryPos: new THREE.Vector3(ox + HALF_W - 2.8, oy + 1.7, oz + sz),
      amp: idx === 3 ? 20 : 10,
      isBenjamim: idx === 5,
      label: `Tomada ${idx + 1}`
    }));
  }

  // ── Atualização de visibilidade/animação ──
  function syncVisibility() {
    if (!BJ.reguaRoot) return;
    const inRegua = BJ.state.mode === 'regua' || BJ.state.mode === 'menu';
    BJ.reguaRoot.visible = inRegua;
  }

  function update(dt, t) {
    if (!state.built) return;
    syncVisibility();
    if (!BJ.reguaRoot || !BJ.reguaRoot.visible) return;

    // Pulsar luzes de emergência no apagão
    if (state.blackout) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 3.8));
      state.pointLights.forEach((pl, i) => {
        pl.intensity = (i === 5 ? 1.1 : 0.35) + pulse * 0.55;
      });
      const blinkOn = Math.floor(t * 2.5) % 2 === 0;
      if (blinkOn !== state.lastBlackoutBlink && state.motherSignTex) {
        state.lastBlackoutBlink = blinkOn;
        updateMotherSign();
      }
    } else if (BJ.state.settings && BJ.state.settings.flicker) {
      // Leve oscilação orgânica no café e no botão vermelho
      if (state.pointLights[4]) {
        state.pointLights[4].intensity = state.lightDefaults[4].int + Math.sin(t * 4.2) * 0.05;
      }
      if (state.pointLights[5]) {
        state.pointLights[5].intensity = state.lightDefaults[5].int + Math.sin(t * 2.8) * 0.14;
      }
    }

    // Animar faíscas / anéis de fusão
    for (let i = 0; i < state.sparkMeshes.length; i++) {
      const sp = state.sparkMeshes[i];
      sp.rotation.x += dt * 2.6;
      sp.rotation.z += dt * 1.9;
      const sc = 0.88 + 0.22 * Math.sin(t * 14 + i * 2.1);
      sp.scale.set(sc, sc, sc);
    }

    // Animar textura de estática da TV de tubo
    if (state.tvScreenMat && state.tvScreenMat.map) {
      state.tvScreenMat.map.offset.x = (t * 0.37) % 1;
      state.tvScreenMat.map.offset.y = (t * 0.83) % 1;
    }

    // Pulsar neon do Botão Vermelho
    if (state.redButtonGlowMat) {
      state.redButtonGlowMat.emissiveIntensity = 0.8 + 0.32 * Math.sin(t * 2.6);
    }
  }

  // ── Init do módulo ──
  function init() {
    if (!BJ.reguaRoot || typeof THREE === 'undefined') {
      console.warn('[BJ.regua] BJ.reguaRoot ou THREE indisponível.');
      return;
    }

    const origin = BJ.REGUA_ORIGIN;
    state.origin = origin;
    const g = new THREE.Group();
    g.name = 'BJ_REGUA_HALL';
    g.position.set(origin.x, origin.y, origin.z);
    BJ.reguaRoot.add(g);
    state.group = g;

    const M = makeMats();
    state.mats = M;

    buildShell(g, M);
    buildLights(g);
    buildMotherOutlet(g, M);
    buildRedButton(g, M);
    buildSocketsStructure(g, M);
    buildLeftStations(g, M);
    buildBenches(g, M);
    flushColliders();

    state.built = true;
    rebuildSockets();
    setBlackout(!!BJ.state.breakerTripped);
    syncVisibility();

    // Listeners
    BJ.on('blackoutStart', () => setBlackout(true));
    BJ.on('blackoutEnd', () => setBlackout(false));
    BJ.on('wattsChanged', () => rebuildSockets());
    BJ.on('loaded', () => { syncVisibility(); setBlackout(!!BJ.state.breakerTripped); rebuildSockets(); });
    BJ.on('newgame', () => { syncVisibility(); setBlackout(false); rebuildSockets(); });
    BJ.on('enterRegua', () => { syncVisibility(); rebuildSockets(); });
    BJ.on('enterWorld', () => { syncVisibility(); });
    BJ.on('upgradeBought', () => rebuildSockets());
    BJ.on('heatChanged', () => {
      const bucket = Math.floor((BJ.state.heat || 0) / 10);
      if (bucket !== state.heatLastBucket) {
        state.heatLastBucket = bucket;
        rebuildSockets();
      }
    });

    BJ.onUpdate(update);
  }

  Object.assign(BJ.regua, {
    rebuildSockets,
    setBlackout,
    getSocketPositions
  });

  BJ.module('regua', { init });
})();
