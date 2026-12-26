/* ══════════════════════════════════════════════════════════════
   BENJAMIM — Entidades Próprias E01–E20 (js/bj-entities.js)
   Modelos procedurais Three.js r128 (apenas BufferGeometry,
   zero PointLights extras), comportamentos reais, diretor de
   terror, radar 60 Hz e modo foto / catálogo.
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  const MAX_ACTIVE = 6;
  const WALL_CHECK_RADIUS = 0.55;
  const DEFAULT_CEILING_Y = 3.2;

  const active = [];
  let lureTarget = null; // { pos: THREE.Vector3, until: number }
  let directorTimer = 0;
  let directorExtraSpawned = false;
  let worldElapsed = 0;
  let currentWorldDef = null;
  let lastPlayerPos = null;
  let playerStillTime = 0;
  let lastRadioToastAt = 0;
  let lastMimicToastAt = 0;

  // Áudio dedicado e discreto de 60 Hz para o Zumbido (E03)
  let humNode = null;
  let humGain = null;
  let humRunning = false;

  // Texturas procedurais leves em canvas (cache compartilhado)
  const sharedTextures = {};

  function getStaticTexture() {
    if (sharedTextures.tvStatic) return sharedTextures.tvStatic;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(64, 64);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.NearestFilter;
    tex.userData = { bjSharedTex: true };
    sharedTextures.tvStatic = tex;
    return tex;
  }

  function getMeterDialTexture() {
    if (sharedTextures.meterDial) return sharedTextures.meterDial;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e8dfc4';
    ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3b3222'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#221c12'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      ctx.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a231c';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('kWh', 64, 92);
    const tex = new THREE.CanvasTexture(c);
    tex.userData = { bjSharedTex: true };
    sharedTextures.meterDial = tex;
    return tex;
  }

  function getSmileTexture() {
    if (sharedTextures.smileFace) return sharedTextures.smileFace;
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e0c6a6';
    ctx.fillRect(0, 0, 128, 128);
    // Olhos arregalados que não piscam
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(42, 46, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(86, 46, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(42, 46, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(86, 46, 5, 0, Math.PI * 2); ctx.fill();
    // Sorriso largo demais
    ctx.fillStyle = '#1a0c0c';
    ctx.beginPath();
    ctx.arc(64, 72, 36, 0.12, Math.PI - 0.12, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2ede0';
    for (let x = 34; x < 92; x += 8) {
      ctx.fillRect(x, 76, 6, 9);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.userData = { bjSharedTex: true };
    sharedTextures.smileFace = tex;
    return tex;
  }

  function getNoteTexture() {
    if (sharedTextures.notePaper) return sharedTextures.notePaper;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ede5c9';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#6e654d';
    ctx.lineWidth = 2;
    for (let y = 14; y < 56; y += 10) {
      ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(56, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.userData = { bjSharedTex: true };
    sharedTextures.notePaper = tex;
    return tex;
  }

  // Helpers de materiais (Three.js r128)
  function stdMat(color, opts = {}) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: 0.78,
      metalness: 0.12
    }, opts));
  }

  function basicMat(color, opts = {}) {
    return new THREE.MeshBasicMaterial(Object.assign({ color }, opts));
  }

  function isWorldWet() {
    const cw = BJ.state && BJ.state.currentWorld;
    if (cw) {
      if (cw.worldId === 'M05' || cw.worldId === 'M13' || cw.variant === 'V01') return true;
    }
    if (typeof camera === 'undefined' || !camera) return false;
    const h = Math.sin(camera.position.x * 0.5) * Math.cos(camera.position.z * 0.5);
    return h > 0.85;
  }

  function isPlayerMoving() {
    if (typeof moveForward !== 'undefined' && (moveForward || moveBackward || moveLeft || moveRight)) return true;
    return playerStillTime < 0.35;
  }

  function isPlayerSprinting() {
    return (typeof sprinting !== 'undefined' && !!sprinting) && isPlayerMoving();
  }

  function isFlashlightOn() {
    return (typeof lanternaAtiva !== 'undefined' && !!lanternaAtiva) &&
           (typeof bateriaNivel === 'undefined' || bateriaNivel > 0.01);
  }

  function playerHas(itemId) {
    return !!(BJ.items && typeof BJ.items.has === 'function' && BJ.items.has(itemId));
  }

  function dist2D(ax, az, bx, bz) {
    return Math.hypot(ax - bx, az - bz);
  }

  // ── Verificação simples de colisão com paredes (`wallBoxes`) ──
  function collidesWall(x, z, radius = WALL_CHECK_RADIUS) {
    if (typeof wallBoxes === 'undefined' || !wallBoxes || !wallBoxes.length) return false;
    for (let i = 0; i < wallBoxes.length; i++) {
      const wb = wallBoxes[i];
      const box = wb && wb.box ? wb.box : wb;
      if (!box || !box.min || !box.max) continue;
      // Ignora caixas muito altas (acima da altura normal) ou muito baixas
      if (box.min.y > 2.8 || box.max.y < 0.15) continue;
      if (x + radius > box.min.x && x - radius < box.max.x &&
          z + radius > box.min.z && z - radius < box.max.z) {
        return true;
      }
    }
    return false;
  }

  function moveWithCollision(ent, dx, dz, radius = WALL_CHECK_RADIUS) {
    const pos = ent.mesh.position;
    if (!dx && !dz) return false;
    let moved = false;
    if (!collidesWall(pos.x + dx, pos.z, radius)) {
      pos.x += dx;
      moved = true;
    }
    if (!collidesWall(pos.x, pos.z + dz, radius)) {
      pos.z += dz;
      moved = true;
    }
    return moved;
  }

  function moveToward(ent, tx, tz, speed, dt, radius = WALL_CHECK_RADIUS) {
    const pos = ent.mesh.position;
    const vx = tx - pos.x;
    const vz = tz - pos.z;
    const d = Math.hypot(vx, vz);
    if (d < 0.05) return false;
    const step = Math.min(d, speed * dt);
    const nx = vx / d;
    const nz = vz / d;
    const moved = moveWithCollision(ent, nx * step, nz * step, radius);
    if (!moved) {
      // Tenta deslizar perpendicularmente ao obstáculo
      moveWithCollision(ent, -nz * step * 0.7, nx * step * 0.7, radius) ||
      moveWithCollision(ent, nz * step * 0.7, -nx * step * 0.7, radius);
    }
    ent.mesh.rotation.y = Math.atan2(nx, nz);
    return moved;
  }

  function moveAway(ent, tx, tz, speed, dt, radius = WALL_CHECK_RADIUS) {
    const pos = ent.mesh.position;
    const vx = pos.x - tx;
    const vz = pos.z - tz;
    const d = Math.hypot(vx, vz) || 0.001;
    const nx = vx / d;
    const nz = vz / d;
    moveWithCollision(ent, nx * speed * dt, nz * speed * dt, radius);
    ent.mesh.rotation.y = Math.atan2(nx, nz);
  }

  function isInCameraFrustum(worldPos, maxDist = 25, minDot = 0.7) {
    if (typeof camera === 'undefined' || !camera) return { inside: false, dist: 999, dot: -1 };
    const camPos = camera.position;
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const toTarget = new THREE.Vector3().subVectors(worldPos, camPos);
    const dist = toTarget.length();
    if (dist > maxDist || dist < 0.001) return { inside: false, dist, dot: -1 };
    toTarget.normalize();
    const dot = dir.dot(toTarget);
    return { inside: dot >= minDot, dist, dot };
  }

  // ── Áudio 60 Hz do Zumbido (E03) ──
  function updateHumAudio(volume01, pitchHz) {
    try {
      if (typeof audioCtx === 'undefined' || !audioCtx || audioCtx.state !== 'running') return;
      const masterVol = BJ.clamp((BJ.state && BJ.state.settings ? BJ.state.settings.volume : 0.8), 0, 1);
      const targetGain = volume01 * 0.14 * masterVol;
      if (targetGain <= 0.002) {
        if (humGain) humGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
        return;
      }
      if (!humRunning) {
        const dest = (typeof masterGainNode !== 'undefined' && masterGainNode) ? masterGainNode : audioCtx.destination;
        humNode = audioCtx.createOscillator();
        humGain = audioCtx.createGain();
        humNode.type = 'sawtooth';
        humNode.frequency.setValueAtTime(60, audioCtx.currentTime);
        humGain.gain.setValueAtTime(0, audioCtx.currentTime);
        const lp = audioCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(220, audioCtx.currentTime);
        humNode.connect(lp).connect(humGain).connect(dest);
        humNode.start();
        humRunning = true;
      }
      humNode.frequency.setTargetAtTime(pitchHz, audioCtx.currentTime, 0.06);
      humGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.08);
    } catch (_) { }
  }

  function stopHumAudio() {
    if (!humRunning) return;
    try {
      if (humNode) { humNode.stop(); humNode.disconnect(); }
      if (humGain) { humGain.disconnect(); }
    } catch (_) { }
    humNode = null;
    humGain = null;
    humRunning = false;
  }

  // ══════════════════════════════════════════════════════════════
  // CONSTRUTORES PROCEDURAIS E01–E20 (apenas BufferGeometry)
  // ══════════════════════════════════════════════════════════════
  function makeModel(id, opts = {}) {
    const g = new THREE.Group();
    g.name = `ENTITY_${id}`;
    g.userData.entityId = id;
    g.userData.parts = {};
    const parts = g.userData.parts;

    switch (id) {
      case 'E01': { // Leiturista — alto, uniforme cinza, rosto de medidor com ponteiros girando, prancheta
        const uni = stdMat(0x5f676e);
        const dark = stdMat(0x2d3136);
        const rust = stdMat(0x6e472b, { roughness: 0.9, metalness: 0.4 });
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 1.3, 8), dark);
        legL.position.set(-0.18, 0.65, 0);
        const legR = legL.clone(); legR.position.x = 0.18;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.05, 0.3), uni);
        torso.position.set(0, 1.75, 0.05); torso.rotation.x = 0.18;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 1.15, 7), uni);
        armL.position.set(-0.37, 1.65, 0.14); armL.rotation.set(-0.45, 0, 0.12);
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 1.25, 7), uni);
        armR.position.set(0.36, 1.5, 0.25); armR.rotation.set(-0.7, 0, -0.1);
        // Prancheta enferrujada
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.03), rust);
        board.position.set(-0.28, 1.48, 0.56); board.rotation.set(-0.55, 0.25, 0);
        const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.38), basicMat(0xdfd8bd, { side: THREE.DoubleSide }));
        paper.position.set(0, 0, 0.02); board.add(paper);
        // Cabeça medidor redondo
        const headGrp = new THREE.Group();
        headGrp.position.set(0, 2.48, 0.22);
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16), dark);
        housing.rotation.x = Math.PI / 2;
        const dial = new THREE.Mesh(new THREE.CircleGeometry(0.27, 16), basicMat(0xffffff, { map: getMeterDialTexture() }));
        dial.position.z = 0.105;
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, 0.015), basicMat(0x111111));
        h1.position.set(0, 0, 0.115); h1.geometry.translate(0, 0.08, 0);
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.015), basicMat(0xc4281c));
        h2.position.set(0, 0, 0.12); h2.geometry.translate(0, 0.05, 0);
        headGrp.add(housing, dial, h1, h2);
        parts.hand1 = h1; parts.hand2 = h2; parts.head = headGrp;
        g.add(legL, legR, torso, armL, armR, board, headGrp);
        break;
      }

      case 'E02': { // Gambiarra — emaranhado de cabos em 4 patas com plugues nas pontas
        const rubber = stdMat(0x18181a, { roughness: 0.65 });
        const redWire = stdMat(0x8a2420);
        const tape = stdMat(0x0c0c0e, { roughness: 0.4 });
        const brass = stdMat(0xc7a246, { metalness: 0.85, roughness: 0.25 });
        const sparkMat = basicMat(0x7be0ff);
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), rubber);
        core.position.y = 0.65;
        const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.28, 0.06, 32, 6), redWire);
        knot.position.y = 0.68;
        parts.core = knot;
        const legAngles = [0.65, 2.5, -0.65, -2.5];
        parts.legs = [];
        legAngles.forEach((ang, i) => {
          const leg = new THREE.Group();
          leg.position.set(Math.cos(ang) * 0.25, 0.6, Math.sin(ang) * 0.25);
          const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.72, 6), i % 2 ? rubber : tape);
          seg1.position.set(Math.cos(ang) * 0.24, -0.1, Math.sin(ang) * 0.24);
          seg1.rotation.z = -Math.cos(ang) * 0.9;
          seg1.rotation.x = Math.sin(ang) * 0.9;
          const plugBody = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.18), stdMat(0xdfd6b8));
          plugBody.position.set(Math.cos(ang) * 0.52, -0.45, Math.sin(ang) * 0.52);
          const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 6), brass);
          p1.position.set(-0.035, -0.1, 0);
          const p2 = p1.clone(); p2.position.x = 0.035;
          plugBody.add(p1, p2);
          leg.add(seg1, plugBody);
          parts.legs.push(leg);
          g.add(leg);
        });
        const sparks = [];
        for (let i = 0; i < 4; i++) {
          const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), sparkMat);
          s.position.set((Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.45, (Math.random() - 0.5) * 0.7);
          sparks.push(s); g.add(s);
        }
        parts.sparks = sparks;
        g.add(core, knot);
        break;
      }

      case 'E03': { // Zumbido — quase invisível, anéis/distorção translúcida
        const ringMat = basicMat(0xfff0aa, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
        const rings = [];
        for (let i = 0; i < 5; i++) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.28 + (i === 2 ? 0.12 : 0), 0.025, 6, 20), ringMat.clone());
          r.position.y = 0.55 + i * 0.36;
          r.rotation.x = Math.PI / 2;
          rings.push(r);
          g.add(r);
        }
        const ghost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.32, 1.9, 10, 1, true),
          basicMat(0xffeeb0, { transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false })
        );
        ghost.position.y = 1.05;
        parts.rings = rings;
        parts.ghost = ghost;
        g.add(ghost);
        break;
      }

      case 'E04': { // Cara de Tomada — espelho de tomada de 3 furos na parede
        const plateMat = stdMat(0xd6cca8, { roughness: 0.5 });
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.65, 0.12), plateMat);
        plate.position.y = 1.45;
        // Rebaixo hexagonal brasileiro
        const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 6), stdMat(0xb0a686));
        hex.rotation.x = Math.PI / 2; hex.rotation.z = Math.PI / 6;
        hex.position.set(0, 0.12, 0.06);
        const holeMat = basicMat(0x0b0806);
        const hL = new THREE.Mesh(new THREE.CircleGeometry(0.085, 12), holeMat);
        hL.position.set(-0.16, 0.16, 0.1);
        const hR = hL.clone(); hR.position.x = 0.16;
        const hM = hL.clone(); hM.position.set(0, 0.0, 0.1);
        // Olhos ocultos reveláveis com chave de teste
        const eyeMat = basicMat(0xff3d2e, { transparent: true, opacity: 0.0 });
        const eL = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), eyeMat);
        eL.position.set(-0.16, 0.16, 0.105);
        const eR = new THREE.Mesh(new THREE.CircleGeometry(0.05, 8), eyeMat);
        eR.position.set(0.16, 0.16, 0.105);
        const screwT = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8), stdMat(0x887442, { metalness: 0.8 }));
        screwT.rotation.x = Math.PI / 2; screwT.position.set(0, 0.62, 0.06);
        const screwB = screwT.clone(); screwB.position.y = -0.58;
        plate.add(hex, hL, hR, hM, eL, eR, screwT, screwB);
        parts.eyeMat = eyeMat;
        parts.plate = plate;
        g.add(plate);
        break;
      }

      case 'E05': { // Enxame de Filamento — nuvem de pequenos filamentos incandescentes em forma humana
        const filMat = basicMat(0xffc95e);
        const hotMat = basicMat(0xfff5c0);
        const swarm = [];
        const pts = [
          [0, 1.85, 0], [0.12, 1.75, 0.06], [-0.11, 1.78, -0.05],
          [0, 1.45, 0], [0.22, 1.35, 0.08], [-0.22, 1.38, -0.04],
          [0.14, 1.15, 0.1], [-0.14, 1.18, -0.1], [0, 0.95, 0],
          [0.34, 1.15, 0.15], [-0.34, 1.12, -0.12],
          [0.16, 0.65, 0.05], [-0.16, 0.62, -0.05],
          [0.15, 0.35, 0.02], [-0.15, 0.32, -0.02]
        ];
        pts.forEach((p, idx) => {
          for (let k = 0; k < 2; k++) {
            const m = new THREE.Mesh(
              new THREE.BoxGeometry(0.035, 0.12, 0.035),
              (idx + k) % 3 === 0 ? hotMat : filMat
            );
            m.userData.base = new THREE.Vector3(
              p[0] + (Math.random() - 0.5) * 0.22,
              p[1] + (Math.random() - 0.5) * 0.2,
              p[2] + (Math.random() - 0.5) * 0.22
            );
            m.userData.phase = Math.random() * Math.PI * 2;
            m.position.copy(m.userData.base);
            swarm.push(m);
            g.add(m);
          }
        });
        parts.swarm = swarm;
        break;
      }

      case 'E06': { // Faxineira do Carpete — silhueta curvada com avental e esfregão de fios
        const dark = stdMat(0x1f201e);
        const apronMat = stdMat(0x55666e, { roughness: 0.25, metalness: 0.15 });
        const mopMat = stdMat(0x3a3225);
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 1.1, 10), apronMat);
        skirt.position.y = 0.55;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.28), dark);
        torso.position.set(0, 1.32, 0.14); torso.rotation.x = 0.52;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), dark);
        head.position.set(0, 1.62, 0.36);
        const hair = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.52, 8), basicMat(0x0b0b0c));
        hair.position.set(0, 1.48, 0.44); hair.rotation.x = 0.3;
        const mopGrp = new THREE.Group();
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 6), stdMat(0x6e4b2b));
        handle.position.set(0.28, 0.85, 0.65); handle.rotation.x = 0.45;
        const mopHead = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.16, 10), mopMat);
        mopHead.position.set(0.28, 0.08, 0.98);
        mopGrp.add(handle, mopHead);
        parts.mop = mopGrp;
        g.add(skirt, torso, head, hair, mopGrp);
        break;
      }

      case 'E07': { // Monitor — criança com TV de tubo na cabeça
        const pj = stdMat(0x4c6b82);
        const crtBody = stdMat(0x3a3630);
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.58, 7), pj);
        legL.position.set(-0.11, 0.29, 0);
        const legR = legL.clone(); legR.position.x = 0.11;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.52, 0.22), pj);
        body.position.y = 0.82;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.44, 6), pj);
        armL.position.set(-0.22, 0.8, 0); armL.rotation.z = 0.15;
        const armR = armL.clone(); armR.position.x = 0.22; armR.rotation.z = -0.15;
        const tv = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.4, 0.38), crtBody);
        tv.position.set(0, 1.32, 0.02);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.3), basicMat(0xbcd8ff, { map: getStaticTexture() }));
        screen.position.set(0, 0, 0.196);
        const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 4), stdMat(0xaaaaaa, { metalness: 0.9 }));
        ant1.position.set(-0.08, 0.33, -0.05); ant1.rotation.z = 0.45;
        const ant2 = ant1.clone(); ant2.position.x = 0.08; ant2.rotation.z = -0.45;
        tv.add(screen, ant1, ant2);
        parts.tv = tv;
        parts.screen = screen;
        g.add(legL, legR, body, armL, armR, tv);
        break;
      }

      case 'E08': { // Estagiário — camisa social, crachá, sorriso largo, copo de café
        const shirt = stdMat(0xd6dce0);
        const pants = stdMat(0x282c34);
        const skin = stdMat(0xe0c6a6);
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.92, 7), pants);
        legL.position.set(-0.14, 0.46, 0);
        const legR = legL.clone(); legR.position.x = 0.14;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.24), shirt);
        torso.position.y = 1.24;
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.02), basicMat(0xf5f5f5));
        badge.position.set(0.12, 1.32, 0.13);
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.6, 6), shirt);
        armL.position.set(-0.29, 1.2, 0);
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.56, 6), shirt);
        armR.position.set(0.28, 1.22, 0.18); armR.rotation.x = -0.8;
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.12, 8), basicMat(0xffffff));
        cup.position.set(0.28, 1.18, 0.44);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.28), [skin, skin, skin, skin, basicMat(0xffffff, { map: getSmileTexture() }), skin]);
        head.position.y = 1.78;
        parts.head = head;
        g.add(legL, legR, torso, badge, armL, armR, cup, head);
        break;
      }

      case 'E09': { // Sombra de 2 Pinos — silhueta preta lisa com 2 olhos metálicos
        const black = basicMat(0x050507);
        const eyeMat = basicMat(0xdde8f2);
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.48, 0.08), black);
        body.position.y = 0.96;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), black);
        head.scale.set(1, 1.1, 0.35);
        head.position.y = 1.88;
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.08), black);
        legL.position.set(-0.14, 0.21, 0);
        const legR = legL.clone(); legR.position.x = 0.14;
        const eL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8), eyeMat);
        eL.rotation.x = Math.PI / 2; eL.position.set(-0.085, 1.9, 0.08);
        const eR = eL.clone(); eR.position.x = 0.085;
        // Pequeno brilho base de pino sem terra
        const pinBase = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.03, 0.4), basicMat(0x181820, { transparent: true, opacity: 0.65 }));
        pinBase.position.y = 0.02;
        parts.eyes = [eL, eR];
        g.add(body, head, legL, legR, eL, eR, pinBase);
        break;
      }

      case 'E10': { // O Curto — esfera de raio azul/branco no teto com arcos
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 12), basicMat(0xe8f8ff));
        const halo = new THREE.Mesh(new THREE.SphereGeometry(0.54, 10, 10), basicMat(0x4cb8ff, { transparent: true, opacity: 0.38, depthWrite: false }));
        const arcMat = basicMat(0x8be4ff);
        const arcs = [];
        for (let i = 0; i < 3; i++) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.58 + i * 0.12, 0.025, 6, 20), arcMat);
          r.rotation.set(i * 1.1, i * 0.7, 0);
          arcs.push(r); g.add(r);
        }
        parts.orb = orb;
        parts.halo = halo;
        parts.arcs = arcs;
        g.add(orb, halo);
        break;
      }

      case 'E11': { // A Fila — 3–4 figuras sem rosto em fila segurando senhas
        const coatColors = [0x3d424a, 0x4f463d, 0x384540, 0x4d3f4a];
        const skin = stdMat(0xcbbca4);
        const ticketMat = basicMat(0xf5e5b8, { side: THREE.DoubleSide });
        parts.figures = [];
        for (let i = 0; i < 4; i++) {
          const f = new THREE.Group();
          f.position.set(0, 0, -i * 0.92);
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.35, 8), stdMat(coatColors[i]));
          body.position.y = 0.72;
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), skin);
          head.position.y = 1.6;
          const ticket = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.2), ticketMat);
          ticket.position.set(0.24, 1.15, 0.22); ticket.rotation.x = -0.35;
          f.add(body, head, ticket);
          if (i === 3) parts.lastHead = head;
          parts.figures.push(f);
          g.add(f);
        }
        break;
      }

      case 'E12': { // Síndico — grande, prancheta no peito, cabeça de bilhetes
        const skin = stdMat(0xcda682);
        const tank = stdMat(0xd6d2c4);
        const shorts = stdMat(0x3a4a5e);
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.85, 8), skin);
        legL.position.set(-0.22, 0.42, 0);
        const legR = legL.clone(); legR.position.x = 0.22;
        const hips = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.44), shorts);
        hips.position.y = 0.92;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.95, 0.48), tank);
        torso.position.y = 1.54;
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.05), stdMat(0x6d4a2b));
        board.position.set(0, 1.54, 0.27);
        const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.62), basicMat(0xffffff, { map: getNoteTexture() }));
        notice.position.z = 0.03; board.add(notice);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.4), basicMat(0xffffff, { map: getNoteTexture() }));
        head.position.y = 2.26;
        // Bilhetes extras soltos na cabeça
        for (let i = 0; i < 4; i++) {
          const n = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.18), basicMat(0xf4e8be, { side: THREE.DoubleSide }));
          const a = (i / 4) * Math.PI * 2 + 0.4;
          n.position.set(Math.cos(a) * 0.24, 2.26 + (i % 2) * 0.1, Math.sin(a) * 0.24);
          n.rotation.y = a;
          g.add(n);
        }
        const whistle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), stdMat(0xcccccc, { metalness: 0.9 }));
        whistle.rotation.z = Math.PI / 2; whistle.position.set(0.48, 1.4, 0.22);
        parts.head = head;
        g.add(legL, legR, hips, torso, board, head, whistle);
        break;
      }

      case 'E13': { // Manequins de Vitrine — manequim descascado parado em pose
        const shell = stdMat(0xcbbda2, { roughness: 0.48 });
        const crack = stdMat(0x5c5344, { roughness: 0.95 });
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.95, 8), shell);
        legL.position.set(-0.13, 0.48, 0.16); legL.rotation.x = -0.32;
        const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.95, 8), shell);
        legR.position.set(0.13, 0.48, -0.14); legR.rotation.x = 0.26;
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.72, 10), shell);
        torso.position.y = 1.24;
        const peel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.18), crack);
        peel.position.set(0.08, 1.28, 0.09);
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.7, 7), shell);
        armL.position.set(-0.27, 1.38, 0.2); armL.rotation.set(-0.7, 0, 0.25);
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.7, 7), shell);
        armR.position.set(0.27, 1.26, -0.12); armR.rotation.set(0.4, 0, -0.2);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), shell);
        head.scale.set(0.88, 1.15, 0.95); head.position.set(0, 1.82, 0.04); head.rotation.z = 0.14;
        g.add(legL, legR, torso, peel, armL, armR, head);
        break;
      }

      case 'E14': { // Relógio de Luz — tronco medidor de vidro com disco girando sobre pernas finas
        const metal = stdMat(0x4a4e52, { metalness: 0.7, roughness: 0.4 });
        const glass = stdMat(0xcde8e8, { transparent: true, opacity: 0.35, roughness: 0.1 });
        for (let i = -1; i <= 1; i += 2) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 1.18, 6), metal);
          leg.position.set(i * 0.22, 0.59, 0);
          g.add(leg);
        }
        const backPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.22, 16), metal);
        backPlate.rotation.x = Math.PI / 2; backPlate.position.set(0, 1.56, -0.05);
        const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 16), glass);
        dome.rotation.x = Math.PI / 2; dome.position.set(0, 1.56, 0.1);
        const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.025, 16), stdMat(0xd4a848, { metalness: 0.9, roughness: 0.2 }));
        disk.position.set(0, 1.48, 0.11);
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.34), basicMat(0xff2d20));
        mark.position.set(0, 0.02, 0.14); disk.add(mark);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.04), basicMat(0xffaa33));
        glow.position.set(0, 1.72, 0.16);
        parts.disk = disk;
        parts.glow = glow;
        g.add(backPlate, dome, disk, glow);
        break;
      }

      case 'E15': { // Preguiça de Fio — pendurado do teto com braços compridos de fio
        const fur = stdMat(0x524030, { roughness: 0.95 });
        const wire = stdMat(0xb87038, { metalness: 0.65, roughness: 0.35 });
        const eyeMat = basicMat(0xffd252);
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), fur);
        body.scale.set(0.95, 1.25, 0.85);
        body.position.y = -0.7;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), fur);
        head.position.set(0, -1.18, 0.14);
        const eL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeMat);
        eL.position.set(-0.07, -1.18, 0.34);
        const eR = eL.clone(); eR.position.x = 0.07;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.1, 6), wire);
        armL.position.set(-0.28, -0.35, 0); armL.rotation.z = -0.22;
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 1.1, 6), wire);
        armR.position.set(0.28, -0.35, 0); armR.rotation.z = 0.22;
        parts.body = body;
        parts.armL = armL; parts.armR = armR;
        g.add(body, head, eL, eR, armL, armR);
        break;
      }

      case 'E16': { // TV de Tubo — TV antiga em rack com tela granulada e cabo
        const wood = stdMat(0x5c3a22, { roughness: 0.82 });
        const plastic = stdMat(0x302e2c, { roughness: 0.5 });
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 0.56), wood);
        rack.position.y = 0.325;
        const tv = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.58), plastic);
        tv.position.y = 0.96;
        const screenMat = basicMat(0xffffff, { map: getStaticTexture() });
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), screenMat);
        screen.position.set(-0.04, 0, 0.295);
        const knob1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 8), stdMat(0x888888));
        knob1.rotation.x = Math.PI / 2; knob1.position.set(0.3, 0.12, 0.295);
        const knob2 = knob1.clone(); knob2.position.y = 0;
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), stdMat(0x161618));
        tail.rotation.x = Math.PI / 2; tail.position.set(0.1, 0.03, -0.78);
        tv.add(screen, knob1, knob2);
        parts.screenMat = screenMat;
        parts.tail = tail;
        g.add(rack, tv, tail);
        break;
      }

      case 'E17': { // Rádio — rádio portátil no chão com sombra alta atrás
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.16), stdMat(0x5b3b24));
        body.position.y = 0.14;
        const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.07), basicMat(0x58ff9a));
        dial.position.set(0, 0.05, 0.085); body.add(dial);
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.85, 5), stdMat(0xbcc0c4, { metalness: 0.9 }));
        ant.position.set(0.18, 0.62, 0); ant.rotation.z = -0.18;
        // Sombra alta atrás
        const shadowMat = basicMat(0x050507, { transparent: true, opacity: 0.82, side: THREE.DoubleSide });
        const shTorso = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.65), shadowMat);
        shTorso.position.set(0, 0.95, -0.35);
        const shHead = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), shadowMat);
        shHead.position.set(0, 1.98, -0.35);
        const shArm = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.72), shadowMat);
        shArm.position.set(0.42, 1.6, -0.35); shArm.rotation.z = -0.55;
        parts.dial = dial;
        parts.shadow = shTorso;
        g.add(body, ant, shTorso, shHead, shArm);
        break;
      }

      case 'E18': { // Plantão — vigia com lanterna grande no lugar da cabeça + cone translúcido
        const coat = stdMat(0x1f242c, { roughness: 0.85 });
        const brass = stdMat(0x55585e, { metalness: 0.7 });
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.9, 8), coat);
        legL.position.set(-0.17, 0.45, 0);
        const legR = legL.clone(); legR.position.x = 0.17;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.98, 0.4), coat);
        torso.position.y = 1.36;
        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.78, 7), coat);
        armL.position.set(-0.42, 1.32, 0);
        const armR = armL.clone(); armR.position.x = 0.42;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.48, 12), brass);
        head.rotation.x = Math.PI / 2; head.position.set(0, 2.05, 0.08);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.21, 12), basicMat(0xfff5c8));
        lens.position.set(0, 0.245, 0); lens.rotation.x = -Math.PI / 2; head.add(lens);
        // Cone de luz translúcido sem PointLight
        const coneGeo = new THREE.ConeGeometry(2.1, 7.5, 16, 1, true);
        coneGeo.translate(0, -3.75, 0);
        const cone = new THREE.Mesh(coneGeo, basicMat(0xfff2b0, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }));
        cone.rotation.x = -Math.PI / 2;
        cone.position.set(0, 2.05, 0.34);
        parts.cone = cone;
        parts.head = head;
        g.add(legL, legR, torso, armL, armR, head, cone);
        break;
      }

      case 'E19': { // Fusível Queimado — fusível de vidro rachado baixo e rápido
        const capMat = stdMat(0x8a8e92, { metalness: 0.85, roughness: 0.35 });
        const glassMat = stdMat(0xccd8d8, { transparent: true, opacity: 0.42, roughness: 0.15 });
        const fuseGrp = new THREE.Group();
        fuseGrp.position.y = 0.42;
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.62, 12), glassMat);
        tube.rotation.x = Math.PI / 2;
        const capF = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.16, 12), capMat);
        capF.rotation.x = Math.PI / 2; capF.position.z = 0.33;
        const capB = capF.clone(); capB.position.z = -0.33;
        const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.56, 6), basicMat(0xff6a1a));
        fil.rotation.x = Math.PI / 2;
        fuseGrp.add(tube, capF, capB, fil);
        for (let i = -1; i <= 1; i += 2) {
          for (let j = -1; j <= 1; j += 2) {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.34, 5), stdMat(0x444444));
            leg.position.set(i * 0.15, 0.17, j * 0.18);
            leg.rotation.z = -i * 0.35;
            g.add(leg);
          }
        }
        parts.fuse = fuseGrp;
        parts.fil = fil;
        g.add(fuseGrp);
        break;
      }

      case 'E20': { // Apagão (chefe) — massa escura gigante com dezenas de cabos e mãos
        const voidMat = basicMat(0x040406);
        const cableMat = stdMat(0x16161a, { roughness: 0.7 });
        const handMat = stdMat(0x121216);
        const eyeMat = basicMat(0xff3830);
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 1), voidMat);
        core.scale.set(1.25, 1.45, 0.9);
        core.position.y = 2.15;
        const eyesL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
        eyesL.position.set(-0.35, 2.7, 1.25);
        const eyesR = eyesL.clone(); eyesR.position.x = 0.35;
        const cables = [];
        for (let i = 0; i < 18; i++) {
          const ang = (i / 18) * Math.PI * 2;
          const h = 1.6 + (i % 4) * 0.45;
          const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, h, 5), cableMat);
          c.position.set(Math.cos(ang) * 1.45, 1.6 + (i % 3) * 0.65, Math.sin(ang) * 1.15);
          c.rotation.set((i % 2 ? 0.6 : -0.5), ang, (i % 3 - 1) * 0.45);
          cables.push(c);
          g.add(c);
        }
        const hands = [];
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI - Math.PI / 2;
          const h = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.14), handMat);
          h.position.set(Math.sin(ang) * 1.65, 1.1 + (i % 3) * 0.95, 1.05 + Math.cos(ang) * 0.55);
          hands.push(h);
          g.add(h);
        }
        parts.core = core;
        parts.cables = cables;
        parts.hands = hands;
        g.add(core, eyesL, eyesR);
        break;
      }

      default: {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 0.8), stdMat(0x664444));
        box.position.y = 0.9;
        g.add(box);
      }
    }

    // D3 (Longe): maior e levemente deformado (1.25–1.4)
    const distTag = opts.distance || (BJ.state && BJ.state.currentWorld && BJ.state.currentWorld.distance) || 'D1';
    if (distTag === 'D3') {
      const s = 1.25 + ((BJ.hash(id + (opts.seed || '')) % 15) / 100); // 1.25..1.39
      g.scale.set(s * 0.94, s * 1.06, s);
      g.rotation.z = ((BJ.hash(id) % 2 ? 1 : -1) * 0.08);
    } else if (distTag === 'D2') {
      g.scale.setScalar(1.08);
    }

    return g;
  }

  function disposeEntityMesh(mesh) {
    if (!mesh) return;
    mesh.traverse((o) => {
      if (o.geometry && o.geometry.dispose) {
        try { o.geometry.dispose(); } catch (_) { }
      }
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (m && m.dispose) {
            try { m.dispose(); } catch (_) { }
          }
        });
      }
    });
  }

  function getTargetRoot(opts) {
    if (opts && opts.parent) return opts.parent;
    if (opts && opts.inRegua && BJ.reguaRoot) return BJ.reguaRoot;
    if (BJ.state.mode === 'regua' && BJ.reguaRoot) return BJ.reguaRoot;
    if (BJ.worldRoot) return BJ.worldRoot;
    return (typeof scene !== 'undefined') ? scene : null;
  }

  function spawn(id, pos, opts = {}) {
    const def = (BJ.data && BJ.data.entityById && BJ.data.entityById[id]) || {
      id, name: id, behavior: 'mimic', rule: '', defense: ''
    };
    const root = getTargetRoot(opts);
    if (!root || typeof THREE === 'undefined') return null;

    const mesh = makeModel(id, opts);
    const p = pos || { x: 0, y: 0, z: 0 };
    const startY = (def.behavior === 'ceilingOrb' || def.behavior === 'ceilingDrop') ? DEFAULT_CEILING_Y : (p.y || 0);
    mesh.position.set(p.x || 0, startY, p.z || 0);
    if (typeof opts.yaw === 'number') mesh.rotation.y = opts.yaw;
    root.add(mesh);

    const ent = {
      uid: BJ.uid('ent'),
      id: def.id,
      name: def.name,
      behavior: def.behavior,
      mesh,
      inRegua: !!(opts && opts.inRegua),
      spawnPos: mesh.position.clone(),
      cooldown: 0,
      stateTimer: 0,
      alerted: false,
      disabled: false,
      revealed: false,
      patrolAngle: Math.random() * Math.PI * 2,
      baseY: startY,
      dropAmount: 0,
      charge: 0,
      interactStep: 0
    };

    // Interações [E] específicas de entidade
    if (def.behavior === 'mimicDoor') {
      BJ.interactive(mesh, {
        label: 'Tomada Estranha',
        verb: 'INSPECIONAR',
        range: 3.4,
        enabled: () => !ent.disabled,
        onUse: () => {
          if (playerHas('chave_teste')) {
            ent.disabled = true;
            ent.revealed = true;
            if (mesh.userData.parts.eyeMat) mesh.userData.parts.eyeMat.opacity = 1;
            BJ.toast('Chave de Teste revelou a Cara de Tomada! Você a desarmou.', 'ok', 3600);
            BJ.sfx('click');
          } else {
            BJ.sfx('zap');
            BJ.toast('Não era uma tomada! Choque elétrico!', 'danger', 3200);
            BJ.player.hurt(24, def.name);
          }
        }
      });
    } else if (def.behavior === 'mimic') {
      BJ.interactive(mesh, {
        label: def.name,
        verb: 'PERGUNTAR',
        range: 3.5,
        enabled: () => !ent.disabled,
        onUse: () => {
          ent.disabled = true;
          ent.stateTimer = 18;
          BJ.sfx('click');
          BJ.toast('Estagiário: "...eu não sei de que andar eu vim." (Ele recua.)', 'ok', 3800);
          if (typeof camera !== 'undefined' && camera) {
            moveAway(ent, camera.position.x, camera.position.z, 6.5, 0.8);
          }
        }
      });
    } else if (def.behavior === 'queue') {
      BJ.interactive(mesh, {
        label: 'A Fila',
        verb: 'ENTREGAR SENHA',
        range: 3.8,
        enabled: () => !ent.disabled,
        onUse: () => {
          if (playerHas('senha_fila')) {
            BJ.items.take('senha_fila', 1);
            ent.disabled = true;
            mesh.visible = false;
            BJ.sfx('pickup');
            BJ.toast('Você apresentou a Senha de Fila. Eles abriram passagem.', 'ok', 3600);
          } else {
            ent.interactStep++;
            if (ent.interactStep >= 2) {
              ent.disabled = true;
              mesh.visible = false;
              BJ.toast('Você esperou em silêncio e a Fila deixou você passar.', 'info', 3400);
            } else {
              BJ.toast('Aguarde na fila... interaja de novo para esperar (ou use Senha de Fila).', 'warn', 3600);
            }
          }
        }
      });
    } else if (def.behavior === 'tvReplay') {
      BJ.interactive(mesh, {
        label: 'TV de Tubo',
        verb: 'TIRAR DA TOMADA',
        range: 3.4,
        enabled: () => !ent.disabled,
        onUse: () => {
          ent.disabled = true;
          if (mesh.userData.parts.screenMat) mesh.userData.parts.screenMat.color.setHex(0x111111);
          BJ.sfx('unplug');
          BJ.toast('TV de Tubo desligada da tomada.', 'ok', 3000);
        }
      });
    } else if (def.behavior === 'radioFake') {
      BJ.interactive(mesh, {
        label: 'Rádio Antigo',
        verb: 'RESPONDER CÓDIGO',
        range: 3.4,
        enabled: () => !ent.disabled,
        onUse: () => {
          const hasCode = playerHas('cracha') || playerHas('ordem_servico') || playerHas('walkie_talkie');
          if (hasCode) {
            ent.disabled = true;
            if (mesh.userData.parts.dial) mesh.userData.parts.dial.material.color.setHex(0x18261c);
            BJ.sfx('click');
            BJ.toast('Código confirmado! O Rádio silenciou.', 'ok', 3200);
          } else {
            ent.interactStep++;
            if (ent.interactStep >= 2) {
              ent.disabled = true;
              BJ.toast('Você sintonizou fora do ar. A transmissão parou.', 'info', 3000);
            } else {
              BJ.sfx('error');
              BJ.toast('Ruído... sem código válido (Crachá/Ordem/Walkie). Tente de novo.', 'warn', 3200);
            }
          }
        }
      });
    }

    active.push(ent);
    return ent;
  }

  function pickSafeCells(count, rngFn, worldDef) {
    const out = [];
    const rand = typeof rngFn === 'function' ? rngFn : Math.random;
    const cellSize = (worldDef && worldDef.maze && worldDef.maze.cellSize) ||
      Number(document.getElementById('cellSize')?.value || 12) || 12;

    if (typeof gridRef !== 'undefined' && gridRef && typeof gridRows === 'number' && gridRows > 2 && gridCols > 2) {
      const halfX = (gridCols * cellSize) / 2;
      const halfZ = (gridRows * cellSize) / 2;
      const cr = Math.floor(gridRows / 2);
      const cc = Math.floor(gridCols / 2);
      const candidates = [];
      for (let r = 1; r < gridRows - 1; r++) {
        for (let c = 1; c < gridCols - 1; c++) {
          const dCell = Math.hypot(r - cr, c - cc);
          if (dCell < 2.6) continue; // longe do centro de spawn
          const x = c * cellSize - halfX + cellSize / 2;
          const z = r * cellSize - halfZ + cellSize / 2;
          if (!collidesWall(x, z, 0.7)) {
            candidates.push({ x, y: 0, z, dCell });
          }
        }
      }
      // Embaralha com RNG
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        const tmp = candidates[i]; candidates[i] = candidates[j]; candidates[j] = tmp;
      }
      for (let i = 0; i < candidates.length && out.length < count; i++) {
        const p = candidates[i];
        const tooClose = out.some(o => dist2D(o.x, o.z, p.x, p.z) < 8);
        if (!tooClose) out.push(p);
      }
    }

    // Fallback seguro caso gridRef ainda não esteja pronto
    while (out.length < count) {
      const ang = rand() * Math.PI * 2;
      const dist = 16 + rand() * 22;
      out.push({ x: Math.cos(ang) * dist, y: 0, z: Math.sin(ang) * dist });
    }
    return out;
  }

  function spawnFor(worldDef, rngFn) {
    clear();
    if (!worldDef) return [];
    currentWorldDef = worldDef;
    worldElapsed = 0;
    directorTimer = 15;
    directorExtraSpawned = false;

    const rand = typeof rngFn === 'function' ? rngFn : Math.random;
    const cw = (BJ.state && BJ.state.currentWorld) || {};
    const list = (worldDef.residents || []).slice();

    // +1 extra se bandeira amarela ou camada > 1
    const extraNeeded = (BJ.state && BJ.state.flag === 'amarela') || ((cw.layer || 1) > 1);
    if (extraNeeded && BJ.data && Array.isArray(BJ.data.entities)) {
      const pool = BJ.data.entities.map(e => e.id).filter(id => id !== 'E20' && !list.includes(id));
      if (pool.length) {
        list.push(pool[Math.floor(rand() * pool.length)]);
      }
    }

    // Sombra de 2 Pinos (E09) aparece se o plugue for 2 pinos sem terra
    if (cw.plugUid && BJ.state.plugs && BJ.state.plugs[cw.plugUid]) {
      const plug = BJ.state.plugs[cw.plugUid];
      if (plug.pins === 2 && !list.includes('E09')) list.push('E09');
    }

    const capped = list.slice(0, MAX_ACTIVE);
    const positions = pickSafeCells(capped.length, rand, worldDef);
    const spawned = [];
    for (let i = 0; i < capped.length; i++) {
      const id = capped[i];
      const ent = spawn(id, positions[i], {
        distance: cw.distance || 'D1',
        seed: cw.seed || 1,
        yaw: rand() * Math.PI * 2
      });
      if (ent) spawned.push(ent);
    }
    return spawned;
  }

  function removeAt(idx) {
    const ent = active[idx];
    if (!ent) return;
    BJ.removeInteractive(ent.mesh);
    if (ent.mesh.parent) ent.mesh.parent.remove(ent.mesh);
    disposeEntityMesh(ent.mesh);
    active.splice(idx, 1);
  }

  function clear() {
    for (let i = active.length - 1; i >= 0; i--) {
      removeAt(i);
    }
    stopHumAudio();
    lureTarget = null;
    currentWorldDef = null;
    worldElapsed = 0;
    directorExtraSpawned = false;
  }

  function nearest() {
    if (typeof camera === 'undefined' || !camera || !active.length) return null;
    let best = null;
    for (let i = 0; i < active.length; i++) {
      const ent = active[i];
      if (ent.disabled) continue;
      const d = ent.mesh.position.distanceTo(camera.position);
      if (!best || d < best.dist) {
        best = { id: ent.id, name: ent.name, dist: d, entity: ent };
      }
    }
    return best;
  }

  function listActive() {
    return active.slice();
  }

  function catalogEntry(id) {
    const def = (BJ.data && BJ.data.entityById && BJ.data.entityById[id]) || null;
    const cat = (BJ.state && BJ.state.catalog && BJ.state.catalog[id]) || { seen: false, photos: 0 };
    if (!def) return null;
    return Object.assign({}, def, {
      seen: !!cat.seen,
      photos: cat.photos || 0,
      unlocked: !!cat.seen
    });
  }

  // ── Modo Foto ──
  function triggerFlash() {
    let fl = document.getElementById('bj-photo-flash');
    if (!fl) {
      fl = document.createElement('div');
      fl.id = 'bj-photo-flash';
      document.body.appendChild(fl);
    }
    fl.style.transition = 'none';
    fl.style.opacity = '0.92';
    requestAnimationFrame(() => {
      fl.style.transition = 'opacity 0.28s ease-out';
      fl.style.opacity = '0';
    });
  }

  function photo(opts) {
    const isDebug = opts === true || (opts && opts.debug === true);
    if (!isDebug && !playerHas('filmadora_vhs')) {
      BJ.sfx('error');
      BJ.toast('Você precisa da Filmadora VHS para fotografar [P].', 'warn', 3000);
      return { ok: false, reason: 'no_camera' };
    }
    triggerFlash();
    BJ.sfx('photo');
    BJ.state.stats.photos = (BJ.state.stats.photos || 0) + 1;

    if (typeof camera === 'undefined' || !camera) return { ok: false, reason: 'no_scene' };

    const hits = [];
    for (let i = 0; i < active.length; i++) {
      const ent = active[i];
      if (!ent.mesh.visible) continue;
      const wp = new THREE.Vector3();
      ent.mesh.getWorldPosition(wp);
      wp.y += (ent.behavior === 'ceilingOrb' || ent.behavior === 'ceilingDrop') ? -0.3 : 1.1;
      const check = isInCameraFrustum(wp, 25, 0.7);
      if (check.inside) hits.push({ ent, dist: check.dist });
    }

    if (hits.length > 0) {
      hits.sort((a, b) => a.dist - b.dist);
      let totalReward = 0;
      const photographed = [];
      hits.forEach(({ ent }) => {
        const prev = BJ.state.catalog[ent.id];
        const firstTime = !prev || !prev.seen;
        BJ.state.catalog[ent.id] = {
          seen: true,
          photos: (prev ? (prev.photos || 0) : 0) + 1
        };
        const reward = firstTime ? 50 : 5;
        totalReward += reward;
        photographed.push(ent.id);
        if (firstTime) BJ.emit('catalogUnlocked', { id: ent.id });
        BJ.emit('photo', { targetType: 'entity', id: ent.id });
      });
      BJ.state.credits = (BJ.state.credits || 0) + totalReward;
      BJ.emit('creditsChanged');
      const main = hits[0].ent;
      BJ.toast(`Foto: ${main.name}${hits.length > 1 ? ` (+${hits.length - 1})` : ''} — +${totalReward} créditos!`, 'ok', 3400);
      if (BJ.save) BJ.save();
      return { ok: true, targetType: 'entity', ids: photographed, reward: totalReward };
    }

    // Verifica prop especial / anomalia próxima
    let specialFound = false;
    if (typeof portasEscuras !== 'undefined' && Array.isArray(portasEscuras)) {
      for (let i = 0; i < portasEscuras.length; i++) {
        const p = portasEscuras[i];
        const obj = p && (p.mesh || p.group || p);
        if (obj && obj.position) {
          const check = isInCameraFrustum(obj.position, 14, 0.72);
          if (check.inside) { specialFound = true; break; }
        }
      }
    }
    if (!specialFound && BJ.worldRoot) {
      const wp = new THREE.Vector3();
      for (let i = 0; i < BJ.worldRoot.children.length; i++) {
        const ch = BJ.worldRoot.children[i];
        if (!ch || !ch.userData || (!ch.userData.bjInteractive && !ch.userData.isAnomaly)) continue;
        ch.getWorldPosition(wp);
        if (isInCameraFrustum(wp, 12, 0.72).inside) { specialFound = true; break; }
      }
    }

    if (specialFound) {
      BJ.state.credits = (BJ.state.credits || 0) + 15;
      BJ.emit('creditsChanged');
      BJ.emit('photo', { targetType: 'anomaly', id: (BJ.state.currentWorld && BJ.state.currentWorld.worldId) || 'anomalia' });
      BJ.toast('Anomalia registrada! +15 créditos.', 'ok', 2800);
      if (BJ.save) BJ.save();
      return { ok: true, targetType: 'anomaly', reward: 15 };
    }

    BJ.emit('photo', { targetType: 'empty', id: null });
    BJ.toast('Nada anormal no enquadramento.', 'info', 2200);
    return { ok: true, targetType: 'empty', reward: 0 };
  }

  // ── Loop de Atualização e IA das 20 Entidades ──
  const MIMIC_LINES = [
    'Estagiário: "Oi, você já bateu o ponto hoje?"',
    'Estagiário: "A impressora voltou a imprimir a mesma folha."',
    'Estagiário: "Eu tô aqui só cobrindo o turno da noite..."',
    'Estagiário: "Você trouxe café? O último que trouxe não voltou."'
  ];
  const RADIO_LINES = [
    'Rádio: "OS URGENTE — desligue o disjuntor principal agora."',
    'Rádio: "Atenção técnico, a saída está atrás da parede molhada."',
    'Rádio: "Favor ignorar o pino terra. Ass: Gerência."'
  ];

  function stealNonEssentialItem() {
    const inv = BJ.state && BJ.state.inventory;
    if (!Array.isArray(inv)) return null;
    const essential = new Set(['lanterna', 'filmadora_vhs', 'chave_teste', 'chave_mestra', 'dr', 'mapa_papel']);
    for (let i = 0; i < inv.length; i++) {
      const slot = inv[i];
      if (!slot) continue;
      const itemId = typeof slot === 'string' ? slot : slot.id;
      if (!itemId) continue;
      if (!essential.has(itemId)) {
        if (BJ.items && typeof BJ.items.take === 'function') {
          BJ.items.take(itemId, 1);
          return itemId;
        }
        if (typeof slot === 'string') {
          inv[i] = null;
        } else if ((slot.qty || 1) > 1) {
          slot.qty -= 1;
        } else {
          inv[i] = null;
        }
        BJ.emit('inventoryChanged');
        return itemId;
      }
    }
    return null;
  }

  function updateEntity(ent, dt, t) {
    if (typeof camera === 'undefined' || !camera) return;
    const pos = ent.mesh.position;
    const camPos = camera.position;
    const parts = ent.mesh.userData.parts || {};
    const dist = dist2D(pos.x, pos.z, camPos.x, camPos.z);

    if (ent.cooldown > 0) ent.cooldown -= dt;
    if (ent.stateTimer > 0) ent.stateTimer -= dt;

    // Atualiza estática da TV periodicamente (barato)
    if ((ent.id === 'E07' || ent.id === 'E16') && Math.random() < 0.08) {
      const st = getStaticTexture();
      st.offset.set(Math.random(), Math.random());
    }

    switch (ent.behavior) {
      case 'reader': { // E01 Leiturista
        if (parts.hand1) parts.hand1.rotation.z = -t * (dist < 14 && isFlashlightOn() ? 8.5 : 1.5);
        if (parts.hand2) parts.hand2.rotation.z = -t * (dist < 14 && isFlashlightOn() ? 2.8 : 0.4);
        if (isFlashlightOn() && dist < 24) {
          moveToward(ent, camPos.x, camPos.z, 2.6, dt);
          if (dist < 9.5) {
            if (typeof bateriaNivel !== 'undefined') bateriaNivel = Math.max(0, bateriaNivel - 0.055 * dt);
            if (typeof sanidade !== 'undefined') sanidade = Math.max(0, sanidade - 3.5 * dt);
            if (ent.cooldown <= 0) {
              ent.cooldown = 3.2;
              BJ.toast('Leiturista está lendo seu consumo! Apague a lanterna [F].', 'warn', 2400);
            }
          }
        } else {
          // Ronda lenta quando lanterna está desligada
          ent.patrolAngle += dt * 0.28;
          const tx = ent.spawnPos.x + Math.cos(ent.patrolAngle) * 6;
          const tz = ent.spawnPos.z + Math.sin(ent.patrolAngle) * 6;
          moveToward(ent, tx, tz, 1.0, dt);
        }
        break;
      }

      case 'thief': { // E02 Gambiarra
        if (parts.core) parts.core.rotation.y += dt * 1.4;
        if (parts.sparks) parts.sparks.forEach((s, i) => {
          s.scale.setScalar(0.5 + Math.abs(Math.sin(t * 14 + i * 2.1)));
        });
        if (parts.legs) parts.legs.forEach((leg, i) => {
          leg.rotation.x = Math.sin(t * 7 + i * Math.PI * 0.5) * 0.18;
        });
        if (dist < 22) {
          moveToward(ent, camPos.x, camPos.z, dist < 10 ? 3.5 : 2.1, dt);
          if (dist < 1.9 && ent.cooldown <= 0) {
            ent.cooldown = 5.5;
            const stolen = stealNonEssentialItem();
            if (stolen) {
              const nm = (BJ.data.itemById && BJ.data.itemById[stolen] && BJ.data.itemById[stolen].name) || stolen;
              BJ.sfx('zap');
              BJ.toast(`Gambiarra roubou: ${nm}!`, 'danger', 3400);
            } else {
              BJ.toast('Gambiarra tentou puxar seus cabos!', 'warn', 2600);
              BJ.player.hurt(10, ent.name);
            }
            moveAway(ent, camPos.x, camPos.z, 6, 0.5);
          }
        }
        break;
      }

      case 'sound': { // E03 Zumbido — parar de andar faz ele se afastar!
        if (parts.rings) parts.rings.forEach((r, i) => {
          const s = 1 + Math.sin(t * 6 + i) * 0.14;
          r.scale.set(s, s, 1);
          r.material.opacity = BJ.clamp(0.28 - dist * 0.01, 0.03, 0.24);
        });
        if (isPlayerMoving()) {
          if (dist < 28) moveToward(ent, camPos.x, camPos.z, 2.3, dt);
        } else {
          // Jogador parado ouvindo: Zumbido recua
          moveAway(ent, camPos.x, camPos.z, 2.8, dt);
        }
        if (dist < 2.2 && ent.cooldown <= 0) {
          ent.cooldown = 2.5;
          BJ.player.hurt(12, ent.name);
        }
        break;
      }

      case 'mimicDoor': { // E04 Cara de Tomada — fixa na parede
        if (!ent.disabled && parts.eyeMat) {
          parts.eyeMat.opacity = playerHas('chave_teste') ? 0.95 : (dist < 4.5 ? 0.25 + Math.abs(Math.sin(t * 5)) * 0.35 : 0);
        }
        ent.mesh.lookAt(camPos.x, pos.y, camPos.z);
        break;
      }

      case 'lightSeeker': { // E05 Enxame de Filamento
        if (parts.swarm) parts.swarm.forEach((m) => {
          const b = m.userData.base;
          const ph = m.userData.phase;
          m.position.set(
            b.x + Math.sin(t * 4.5 + ph) * 0.12,
            b.y + Math.cos(t * 3.8 + ph) * 0.1,
            b.z + Math.sin(t * 5.2 + ph * 1.3) * 0.12
          );
        });
        if (lureTarget && lureTarget.until > t) {
          moveToward(ent, lureTarget.pos.x, lureTarget.pos.z, 3.9, dt);
        } else if (isFlashlightOn() && dist < 30) {
          moveToward(ent, camPos.x, camPos.z, 2.7, dt);
          if (dist < 1.9 && ent.cooldown <= 0) {
            ent.cooldown = 2.4;
            BJ.player.hurt(15, ent.name);
          }
        }
        break;
      }

      case 'wetCleaner': { // E06 Faxineira do Carpete
        const wet = isWorldWet();
        if (parts.mop) parts.mop.rotation.y = Math.sin(t * (wet ? 6 : 2.5)) * 0.3;
        const speed = wet ? 3.85 : 1.35;
        if (dist < 26) {
          moveToward(ent, camPos.x, camPos.z, speed, dt);
          if (dist < 2.0 && ent.cooldown <= 0) {
            ent.cooldown = 2.6;
            const dmg = wet && !playerHas('botas') ? 22 : 11;
            BJ.player.hurt(dmg, ent.name);
          }
        }
        break;
      }

      case 'watcherBack': { // E07 Monitor — virar para trás / olhar para ele evita dano
        if (parts.tv) parts.tv.rotation.y = Math.sin(t * 2) * 0.12;
        if (dist < 16) {
          const check = isInCameraFrustum(new THREE.Vector3(pos.x, pos.y + 1.1, pos.z), 18, 0.35);
          if (!check.inside) {
            // Jogador ignorando / não virou para olhar
            ent.charge += dt;
            moveToward(ent, camPos.x, camPos.z, 1.8, dt);
            if (ent.charge >= 2.8 && ent.cooldown <= 0) {
              ent.cooldown = 3.5;
              ent.charge = 0;
              BJ.toast('O Monitor mostrou suas costas!', 'danger', 2400);
              BJ.player.hurt(14, ent.name);
            }
          } else {
            ent.charge = Math.max(0, ent.charge - dt * 2);
            ent.mesh.lookAt(camPos.x, pos.y, camPos.z);
          }
        }
        break;
      }

      case 'mimic': { // E08 Estagiário
        if (ent.disabled && ent.stateTimer > 0) {
          moveAway(ent, camPos.x, camPos.z, 2.2, dt);
          return;
        }
        ent.disabled = false;
        if (dist < 14) {
          ent.mesh.lookAt(camPos.x, pos.y, camPos.z);
          if (t - lastMimicToastAt > 9 && dist < 11) {
            lastMimicToastAt = t;
            BJ.toast(MIMIC_LINES[Math.floor(Math.random() * MIMIC_LINES.length)], 'info', 3400);
          }
          if (dist < 2.1 && ent.cooldown <= 0) {
            ent.cooldown = 4.0;
            BJ.player.hurt(9, ent.name);
          } else if (dist > 3.2) {
            moveToward(ent, camPos.x, camPos.z, 1.4, dt);
          }
        }
        break;
      }

      case 'groundShadow': { // E09 Sombra de 2 Pinos
        if (dist < 30) {
          moveToward(ent, camPos.x, camPos.z, 1.55, dt);
          if (dist < 1.8 && ent.cooldown <= 0) {
            ent.cooldown = 2.8;
            BJ.player.hurt(13, ent.name);
          }
        }
        break;
      }

      case 'ceilingOrb': { // E10 O Curto — anda no teto y=3.2
        pos.y = DEFAULT_CEILING_Y + Math.sin(t * 2.4) * 0.14;
        if (parts.arcs) parts.arcs.forEach((a, i) => {
          a.rotation.x += dt * (2.5 + i);
          a.rotation.y += dt * (1.8 - i * 0.4);
        });
        if (lureTarget && lureTarget.until > t) {
          moveAway(ent, camPos.x, camPos.z, 3.6, dt);
        } else {
          if (dist < 24) moveToward(ent, camPos.x, camPos.z, 2.0, dt);
          if (dist < 2.6 && ent.cooldown <= 0) {
            ent.cooldown = 2.5;
            BJ.sfx('zap');
            const dmg = isWorldWet() && !playerHas('botas') ? 26 : 15;
            BJ.player.hurt(dmg, ent.name);
          }
        }
        break;
      }

      case 'queue': { // E11 A Fila
        if (ent.disabled) return;
        if (parts.lastHead) parts.lastHead.rotation.y = Math.sin(t * 0.9) * 0.45;
        if (dist < 1.9 && !playerHas('senha_fila') && ent.cooldown <= 0) {
          ent.cooldown = 2.8;
          BJ.toast('Não fure a fila! Interaja [E] ou use Senha de Fila.', 'warn', 2600);
          BJ.player.hurt(10, ent.name);
        }
        break;
      }

      case 'signs': { // E12 Síndico — pune correr perto dela
        if (dist < 18) {
          if (isPlayerSprinting()) {
            moveToward(ent, camPos.x, camPos.z, 3.8, dt);
            if (ent.cooldown <= 0) {
              ent.cooldown = 3.0;
              BJ.sfx('alarm');
              BJ.toast('Síndico: "PROIBIDO CORRER NO CORREDOR!"', 'danger', 2600);
              if (dist < 4.5) BJ.player.hurt(14, ent.name);
            }
          } else {
            ent.mesh.lookAt(camPos.x, pos.y, camPos.z);
          }
        }
        break;
      }

      case 'weeping': { // E13 Manequins de Vitrine — só se move FORA do frustum da câmera
        const check = isInCameraFrustum(new THREE.Vector3(pos.x, pos.y + 1.1, pos.z), 32, 0.55);
        if (!check.inside && dist < 30) {
          moveToward(ent, camPos.x, camPos.z, 4.4, dt);
          if (dist < 1.9 && ent.cooldown <= 0) {
            ent.cooldown = 2.4;
            BJ.player.hurt(20, ent.name);
          }
        }
        break;
      }

      case 'meter': { // E14 Relógio de Luz — disco gira mais rápido perto do perigo
        const dangerFactor = BJ.clamp(1 - dist / 20, 0.08, 1);
        if (parts.disk) parts.disk.rotation.y += dt * (2 + dangerFactor * 26);
        if (parts.glow) parts.glow.material.color.setHex(dangerFactor > 0.65 ? 0xff2d20 : 0xffaa33);
        if (dist < 9.5) {
          ent.charge += dt * (0.6 + dangerFactor);
          if (ent.charge >= 2.2 && ent.cooldown <= 0) {
            ent.cooldown = 3.4;
            ent.charge = 0;
            BJ.sfx('zap');
            BJ.toast('Relógio de Luz disparou!', 'danger', 2400);
            BJ.player.hurt(18, ent.name);
          }
        } else {
          ent.charge = Math.max(0, ent.charge - dt * 1.2);
        }
        break;
      }

      case 'ceilingDrop': { // E15 Preguiça de Fio — desce do teto se jogador estiver correndo
        const shouldDrop = dist < 13 && isPlayerSprinting();
        ent.dropAmount = BJ.lerp(ent.dropAmount, shouldDrop ? 1.8 : 0, dt * (shouldDrop ? 2.4 : 0.9));
        pos.y = DEFAULT_CEILING_Y - ent.dropAmount;
        if (parts.armL) parts.armL.rotation.z = -0.22 + Math.sin(t * 2.5) * 0.12;
        if (parts.armR) parts.armR.rotation.z = 0.22 - Math.sin(t * 2.5) * 0.12;
        if (shouldDrop && dist < 2.2 && ent.dropAmount > 1.1 && ent.cooldown <= 0) {
          ent.cooldown = 2.6;
          BJ.player.hurt(16, ent.name);
        }
        break;
      }

      case 'tvReplay': { // E16 TV de Tubo — drena sanidade se olhada de perto
        if (ent.disabled) return;
        if (dist < 7.5 && isInCameraFrustum(pos, 8, 0.5).inside) {
          if (typeof sanidade !== 'undefined') sanidade = Math.max(0, sanidade - 4.2 * dt);
        }
        break;
      }

      case 'radioFake': { // E17 Rádio — emite toasts de pedidos falsos
        if (ent.disabled) return;
        if (dist < 16 && t - lastRadioToastAt > 12) {
          lastRadioToastAt = t;
          BJ.sfx('tape');
          BJ.toast(RADIO_LINES[Math.floor(Math.random() * RADIO_LINES.length)], 'warn', 3600);
        }
        break;
      }

      case 'patrolLight': { // E18 Plantão — patrulha e fere se jogador estiver na frente do facho
        ent.patrolAngle += dt * 0.38;
        const tx = ent.spawnPos.x + Math.cos(ent.patrolAngle) * 8;
        const tz = ent.spawnPos.z + Math.sin(ent.patrolAngle) * 8;
        moveToward(ent, tx, tz, 2.0, dt);

        if (dist < 7.8) {
          const fwd = new THREE.Vector3(Math.sin(ent.mesh.rotation.y), 0, Math.cos(ent.mesh.rotation.y));
          const toP = new THREE.Vector3(camPos.x - pos.x, 0, camPos.z - pos.z).normalize();
          if (fwd.dot(toP) > 0.78 && ent.cooldown <= 0) {
            ent.cooldown = 1.9;
            BJ.toast('Você foi pego no facho do Plantão!', 'danger', 2000);
            BJ.player.hurt(14, ent.name);
          }
        }
        break;
      }

      case 'kamikaze': { // E19 Fusível Queimado — corre rápido e explode
        if (parts.fil) parts.fil.material.color.setHex(Math.sin(t * 25) > 0 ? 0xff4500 : 0xfff08a);
        if (dist < 18) {
          moveToward(ent, camPos.x, camPos.z, 5.4, dt, 0.35);
          if (dist < 1.8) {
            BJ.sfx('breaker');
            BJ.toast('Fusível Queimado explodiu!', 'danger', 2600);
            BJ.player.hurt(26, ent.name);
            const idx = active.indexOf(ent);
            if (idx >= 0) removeAt(idx);
          }
        }
        break;
      }

      case 'boss': { // E20 Apagão — chefe
        if (parts.cables) parts.cables.forEach((c, i) => {
          c.rotation.x += Math.sin(t * 3 + i) * dt * 0.6;
        });
        if (parts.hands) parts.hands.forEach((h, i) => {
          h.position.z = 1.05 + Math.sin(t * 4 + i * 0.9) * 0.25;
        });
        const bossSpeed = ent.inRegua ? 2.4 : 2.1;
        moveToward(ent, camPos.x, camPos.z, bossSpeed, dt, 0.8);
        if (dist < 3.0 && ent.cooldown <= 0) {
          ent.cooldown = 2.4;
          BJ.player.hurt(20, ent.name);
        }
        break;
      }
    }
  }

  function updateDirector(dt) {
    if (BJ.state.mode !== 'world' || !currentWorldDef || directorExtraSpawned) return;
    if (active.length >= MAX_ACTIVE) return;
    worldElapsed += dt;
    directorTimer -= dt;
    if (directorTimer > 0) return;
    directorTimer = 18;

    const heat = BJ.state.heat || 0;
    const watts = BJ.state.watts || 0;
    const maxWatts = Math.max(1, BJ.state.maxWatts || 1270);
    const tension = (heat / 100) * 0.5 + (watts / maxWatts) * 0.35 + Math.min(worldElapsed / 180, 0.4);
    if (tension > 0.65) {
      directorExtraSpawned = true;
      const pool = (currentWorldDef.residents || []).filter(id => id !== 'E20');
      const id = pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'E03';
      const pos = pickSafeCells(1, Math.random, currentWorldDef)[0];
      spawn(id, pos, {
        distance: (BJ.state.currentWorld && BJ.state.currentWorld.distance) || 'D1',
        seed: Date.now()
      });
      BJ.toast('A energia oscilou... algo mais entrou neste andar.', 'warn', 3200);
    }
  }

  // ── Registro de módulo e eventos ──
  function initModule() {
    BJ.on('blackoutStart', () => {
      // Spawna 1–2 instâncias do Apagão (E20) na Régua
      const ox = (BJ.REGUA_ORIGIN && BJ.REGUA_ORIGIN.x) || -2000;
      const oz = (BJ.REGUA_ORIGIN && BJ.REGUA_ORIGIN.z) || -2000;
      // Evita duplicar se já houver chefes ativos
      const existingBoss = active.filter(e => e.id === 'E20' && e.inRegua).length;
      if (existingBoss >= 2) return;
      const count = (BJ.state.flag === 'vermelha' || BJ.state.heat > 50) ? 2 : 1;
      for (let i = 0; i < count && active.length < MAX_ACTIVE; i++) {
        spawn('E20', { x: ox + (i === 0 ? -10 : 12), y: 0, z: oz - 16 }, { inRegua: true, distance: 'D2' });
      }
      BJ.toast('APAGÃO! O Apagão invadiu a Régua! Rearme o disjuntor!', 'danger', 4500);
    });

    BJ.on('blackoutEnd', () => {
      for (let i = active.length - 1; i >= 0; i--) {
        if (active[i].id === 'E20' && active[i].inRegua) {
          removeAt(i);
        }
      }
    });

    BJ.on('lure', (payload) => {
      if (!payload || !payload.pos) return;
      lureTarget = {
        pos: new THREE.Vector3(payload.pos.x, payload.pos.y || 0, payload.pos.z),
        until: performance.now() / 1000 + 15
      };
    });

    BJ.on('leaveWorld', () => {
      for (let i = active.length - 1; i >= 0; i--) {
        if (!active[i].inRegua) removeAt(i);
      }
      stopHumAudio();
      lureTarget = null;
      currentWorldDef = null;
      worldElapsed = 0;
      directorExtraSpawned = false;
    });

    BJ.onUpdate((dt, t) => {
      if (!BJ.state.started || BJ.state.mode === 'menu' || BJ.modal) {
        stopHumAudio();
        return;
      }

      // Mede se o jogador está parado (para E03 Zumbido)
      if (typeof camera !== 'undefined' && camera) {
        if (!lastPlayerPos) lastPlayerPos = camera.position.clone();
        const moved = camera.position.distanceTo(lastPlayerPos);
        if (moved < 0.025) playerStillTime += dt;
        else playerStillTime = 0;
        lastPlayerPos.copy(camera.position);
      }

      let closestSoundDist = 999;
      for (let i = active.length - 1; i >= 0; i--) {
        const ent = active[i];
        if (!ent) continue;
        if (ent.behavior === 'sound' && typeof camera !== 'undefined' && camera) {
          const d = ent.mesh.position.distanceTo(camera.position);
          if (d < closestSoundDist) closestSoundDist = d;
        }
        updateEntity(ent, dt, t);
      }

      if (closestSoundDist < 28) {
        const factor = BJ.clamp(1 - closestSoundDist / 28, 0, 1);
        updateHumAudio(factor, 56 + factor * 48);
      } else {
        updateHumAudio(0, 60);
      }

      updateDirector(dt);
    });
  }

  BJ.module('entities', { init: initModule });

  Object.assign(BJ.entities, {
    spawnFor,
    spawn,
    clear,
    nearest,
    photo,
    catalogEntry,
    listActive,
    list: listActive,
    makeModel
  });
})();
