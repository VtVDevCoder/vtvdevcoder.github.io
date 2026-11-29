import * as THREE from 'three';

/* Second half of the portfolio game: after the fall, the character turns 3D and runs
   toward the back of the screen (lane runner) until it reaches the trophy.
   Driven entirely by scroll progress p (0..1 of the game section). */
export function createRunner(canvas, opts) {
  const { CH3, onState } = opts;                  // CH3: last challenges, overcome in 3D
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const bgColor = new THREE.Color(0x081431);
  scene.background = bgColor;
  scene.fog = new THREE.Fog(0x081431, 18, 75);
  const camera = new THREE.PerspectiveCamera(60, 1, .1, 200);

  const T = {                                      // timeline (fractions of the whole game section)
    enter: .425, walls: .5, fall0: .53, cam: .548, fall1: .555, swing1: .585, run1: .915, end: .95
  };
  const Y0 = 40, SHAFT = 26;                       // the 2D level was always 3D: its ground sits at y=Y0, the pit is a shaft
  const L = 150, LANE = 1.7;
  const OBST = [-30, -64, -98, -132];              // z of the 3D challenges
  const lanePlan = [[0, 0], [-10, 0], [-14, -1], [-22, -1], [-26, 0], [-40, 0], [-44, 1], [-54, 1], [-58, 0], [-74, 0], [-78, -1], [-88, -1], [-92, 0], [-108, 0], [-112, 1], [-122, 1], [-126, 0], [-200, 0]];
  const laneAt = z => {
    for (let i = 0; i < lanePlan.length - 1; i++) {
      const [z0, l0] = lanePlan[i], [z1, l1] = lanePlan[i + 1];
      if (z <= z0 && z >= z1) { const t = (z0 - z) / (z0 - z1), e = t * t * (3 - 2 * t); return (l0 + (l1 - l0) * e) * LANE; }
    }
    return 0;
  };
  const jumpAt = z => {                             // stomp jump onto each challenge, then a small bounce
    for (let i = 0; i < OBST.length; i++) {
      const oz = OBST[i], top = i === OBST.length - 1 ? 1.5 : .9;
      if (z <= oz + 5 && z >= oz) { const t = (oz + 5 - z) / 5; return top * t + 1.7 * 4 * t * (1 - t); }
      if (z < oz && z >= oz - 3) { const t = (oz - z) / 3; return top * (1 - t) + .8 * 4 * t * (1 - t); }
    }
    return 0;
  };

  /* overlay: while the scenery is still 2D, only the character is 3D */
  const ov = new THREE.Scene(), ovCam = new THREE.PerspectiveCamera(32, 1, .1, 50);
  ov.add(new THREE.HemisphereLight(0xdbe8ff, 0x1e3a8a, 1.3));
  const ovKey = new THREE.DirectionalLight(0xffffff, 1.6); ovKey.position.set(3, 5, 6); ov.add(ovKey);
  ovCam.position.set(0, 0, 12.5); ovCam.lookAt(0, 0, 0);
  /* ---------- world ---------- */
  const surface = new THREE.Group(); scene.add(surface);
  {
    const brick = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0c1d47'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#132a5e'; for (let y = 0; y < 128; y += 32) for (let x = -32; x < 128; x += 64) g.fillRect(x + ((y / 32) % 2 ? 32 : 0) + 3, y + 3, 58, 26); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
    const slab = (x0, x1) => {
      const w = x1 - x0, tx = brick.clone(); tx.needsUpdate = true; tx.repeat.set(w / 1.6, SHAFT / 1.6);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, SHAFT, 3), new THREE.MeshStandardMaterial({ map: tx, roughness: .95 }));
      m.position.set((x0 + x1) / 2, Y0 - SHAFT / 2, 0); surface.add(m);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, .22, 3.02), new THREE.MeshBasicMaterial({ color: 0x38bdf8 })); top.position.set((x0 + x1) / 2, Y0 - .11, 0); surface.add(top);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(w, .09, 3.03), new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })); lip.position.set((x0 + x1) / 2, Y0 - .27, 0); surface.add(lip);
    };
    slab(-60, -1.5); slab(1.5, 40);
    // the pit: dark front/back walls (in 2D it looked like a void) and brick side walls inside
    const dark = new THREE.MeshStandardMaterial({ color: 0x0a1736, roughness: 1, side: THREE.DoubleSide });
    [-1.5, 1.5].forEach(z => { const w = new THREE.Mesh(new THREE.PlaneGeometry(3, SHAFT), dark); w.position.set(0, Y0 - SHAFT / 2, z); surface.add(w); });
    // warning sign before the pit
    const sign = new THREE.Mesh(new THREE.ConeGeometry(.55, .9, 3), new THREE.MeshBasicMaterial({ color: 0xfbbf24 })); sign.position.set(-4.3, Y0 + 1.4, .4); surface.add(sign);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(.08, 1, .08), new THREE.MeshBasicMaterial({ color: 0x1e3a8a })); pole.position.set(-4.3, Y0 + .5, .4); surface.add(pole);
    // the last bug stomped in 2D, still squashed on the ground
    const sq = new THREE.Mesh(new THREE.BoxGeometry(.9, .18, .6), new THREE.MeshStandardMaterial({ color: 0xa855f7 })); sq.position.set(-13, Y0 + .09, 0); surface.add(sq);
    // backdrop: the same sky, stars and hills as the 2D game
    const bd = document.createElement('canvas'); bd.width = 2048; bd.height = 1024; const g = bd.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#060d22'); gr.addColorStop(.62, '#1e3a8a'); gr.addColorStop(1, '#0c1d47'); g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
    g.fillStyle = '#bfdbfe'; for (let i = 0; i < 260; i++) g.fillRect((i * 397) % 2048, (i * 131) % 520, i % 3 ? 2 : 3, i % 3 ? 2 : 3);
    const hill = (col, h, w, base) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, 1024); for (let x = 0; x <= 2048; x += 16) g.lineTo(x, base - h * (.55 + .45 * Math.sin(x / w) * Math.sin(x / (w * 2.7)))); g.lineTo(2048, 1024); g.fill(); };
    hill('#142c66', 260, 300, 700); hill('#1b3a80', 170, 190, 720);
    const bt = new THREE.CanvasTexture(bd); bt.colorSpace = THREE.SRGBColorSpace;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(260, 130), new THREE.MeshBasicMaterial({ map: bt, fog: false }));
    back.position.set(0, Y0 + 6, -70); surface.add(back);
  }
  surface.visible = false;

  const tex = (draw, w = 256, h = 256) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const floorTex = tex((g, w, h) => { g.fillStyle = '#0d2552'; g.fillRect(0, 0, w, h); g.fillStyle = '#123170'; for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) g.fillRect(x + ((y / 32) % 2 ? 32 : 0) + 2, y + 2, 60, 28); });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 90);
  const track = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + .6, 220), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .9 }));
  track.rotation.x = -Math.PI / 2; track.position.set(0, 0, -100); scene.add(track);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  [-1.5, -.5, .5, 1.5].forEach(k => { const m = new THREE.Mesh(new THREE.BoxGeometry(k % 1 === 0 ? .06 : .12, .04, 220), k === -1.5 || k === 1.5 ? new THREE.MeshBasicMaterial({ color: 0x7dd3fc }) : lineMat); m.position.set(k * LANE, .02, -100); if (Math.abs(k) === .5) m.material = new THREE.MeshBasicMaterial({ color: 0x1e5bb8 }); scene.add(m); });
  // side walls
  [-1, 1].forEach(sd => { const w = new THREE.Mesh(new THREE.BoxGeometry(.3, .6, 220), new THREE.MeshStandardMaterial({ color: 0x1b3f8a, emissive: 0x0b2a66 })); w.position.set(sd * (LANE * 1.5 + .45), .3, -100); scene.add(w); });

  // floating code blocks along the track
  const symbols = ['</>', '{ }', 'λ', '=>', '#', '[ ]', '( )', '::'];
  const floaters = [];
  for (let i = 0; i < 46; i++) {
    const t = tex((g, w, h) => { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h); g.fillStyle = '#2563eb'; g.font = '700 90px JetBrains Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(symbols[i % symbols.length], w / 2, h / 2 + 4); }, 256, 256);
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map: t, roughness: .5 }));
    const sd = i % 2 ? 1 : -1;
    m.position.set(sd * (5 + Math.random() * 6), 1 + Math.random() * 5, 6 - i * 4.2);
    m.userData.r = Math.random() * .02 + .005; m.scale.setScalar(.6 + Math.random() * .9);
    scene.add(m); floaters.push(m);
  }
  // stars
  const sp = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) sp.set([(Math.random() - .5) * 160, Math.random() * 60 + 4, -Math.random() * 200 + 20], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xbfdbfe, size: .18, transparent: true, opacity: .8, fog: false })));
  // falling streaks (during the fall)
  const FN = 220, fp = new Float32Array(FN * 3); for (let i = 0; i < FN; i++) fp.set([(Math.random() - .5) * 18, Math.random() * 40, (Math.random() - .5) * 18], i * 3);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const streaks = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0x93c5fd, size: .12, transparent: true, opacity: 0 })); scene.add(streaks);

  // gems along the player's path
  const gems = []; const gemGeo = new THREE.OctahedronGeometry(.28); const gemMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xb88a00, metalness: .3, roughness: .3 });
  for (let z = -6; z > -146; z -= 3.2) { if (OBST.some(o => Math.abs(o - z) < 5)) continue; const g = new THREE.Mesh(gemGeo, gemMat); g.position.set(laneAt(z), 1.1 + jumpAt(z), z); scene.add(g); gems.push(g); }

  // label sprite
  const label = (txt, boss) => { const t = tex((g, w, h) => { g.fillStyle = 'rgba(15,10,40,.88)'; g.fillRect(0, 0, w, h); g.fillStyle = boss ? '#fde047' : '#e9d5ff'; g.font = '600 46px JetBrains Mono, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); }, 512, 96); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true })); s.scale.set(3.2, .6, 1); return s; };
  // challenges (bugs)
  const bugs = OBST.map((z, i) => {
    const c = CH3[i], boss = !!c.boss, gr = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(.65, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: boss ? 0x6d28d9 : 0xa855f7, roughness: .5 }));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.65, .65, .25, 24), body.material); base.position.y = -.12;
    gr.add(body, base);
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff }), pupM = new THREE.MeshBasicMaterial({ color: 0x1e1b4b });
    [-.2, .2].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), eyeM); e.position.set(x, .32, .5); const pu = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), pupM); pu.position.set(x, .32, .61); gr.add(e, pu); });
    if (boss) { const crown = new THREE.Mesh(new THREE.CylinderGeometry(.35, .42, .3, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0x8a6a00, side: THREE.DoubleSide })); crown.position.y = .78; gr.add(crown); }
    const lb = label(c.tag, boss); lb.position.y = boss ? 2.4 : 1.7; gr.add(lb);
    gr.scale.setScalar(boss ? 1.7 : 1); gr.position.set(0, .25, z); gr.rotation.y = Math.PI;   // faces the camera
    scene.add(gr); return { gr, z, lb, boss };
  });

  // trophy
  const trophy = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x7a5a00, metalness: .6, roughness: .25 });
  const ped = new THREE.Mesh(new THREE.BoxGeometry(1.6, .8, 1.6), new THREE.MeshStandardMaterial({ color: 0x334155 })); ped.position.y = .4;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.15, .25, .7, 16), gold); stem.position.y = 1.15;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(.75, .3, 1.1, 32, 1, true), gold); cup.position.y = 2; cup.material.side = THREE.DoubleSide;
  const h1 = new THREE.Mesh(new THREE.TorusGeometry(.28, .07, 10, 24), gold); h1.position.set(-.82, 2.05, 0); h1.rotation.y = Math.PI / 2;
  const h2 = h1.clone(); h2.position.x = .82;
  trophy.add(ped, stem, cup, h1, h2); trophy.position.set(0, 0, -L); scene.add(trophy);
  const tLight = new THREE.PointLight(0xfde047, 0, 12); tLight.position.set(0, 3, -L + 1); scene.add(tLight);

  // player: the blue cube, now in 3D
  const player = new THREE.Group();
  const pBody = new THREE.Mesh(new THREE.BoxGeometry(.9, .9, .9), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: .4 }));
  pBody.position.y = .55;
  const top = new THREE.Mesh(new THREE.BoxGeometry(.92, .12, .92), new THREE.MeshStandardMaterial({ color: 0x93c5fd })); top.position.y = 1.02;
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xffffff }), eyeB = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const eyes = [];
  [-.2, .2].forEach(x => { const e = new THREE.Mesh(new THREE.BoxGeometry(.18, .24, .04), eyeW); e.position.set(x, .7, -.47); const pu = new THREE.Mesh(new THREE.BoxGeometry(.08, .13, .05), eyeB); pu.position.set(x, .68, -.49); player.add(e, pu); eyes.push(e); });
  const legM = new THREE.MeshStandardMaterial({ color: 0x1e3a8a });
  const legL = new THREE.Mesh(new THREE.BoxGeometry(.24, .2, .3), legM), legR = legL.clone();
  legL.position.set(-.22, .1, 0); legR.position.set(.22, .1, 0);
  player.add(pBody, top, legL, legR); scene.add(player);
  const pShadow = new THREE.Mesh(new THREE.CircleGeometry(.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35 }));
  pShadow.rotation.x = -Math.PI / 2; pShadow.position.y = .03; scene.add(pShadow);

  // confetti
  const CN = 260, cp = new Float32Array(CN * 3), cv = []; const cc = new Float32Array(CN * 3);
  for (let i = 0; i < CN; i++) { cv.push([(Math.random() - .5) * .3, Math.random() * .35 + .15, (Math.random() - .5) * .3]); const col = new THREE.Color().setHSL(Math.random(), .8, .6); cc.set([col.r, col.g, col.b], i * 3); }
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const confetti = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: .16, vertexColors: true, transparent: true, opacity: 0 })); scene.add(confetti);

  scene.add(new THREE.HemisphereLight(0xcfe1ff, 0x0b1a3f, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(4, 10, 6); scene.add(sun);

  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; ovCam.aspect = w / h; ovCam.updateProjectionMatrix(); camera.fov = w / h < .9 ? 75 : 60; camera.updateProjectionMatrix(); }
  size(); addEventListener('resize', size);

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = t => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  let confettiT = -1;

  function render(p, time) {
    const t = time / 1000;
    if (p < T.walls) {                                   // falling down the 2D pit: draw only the 3D character
      ov.add(player);
      const en = sm(clamp((p - T.enter) / .045, 0, 1));          // the camera catches up from above: he rises into frame from below
      player.scale.setScalar(1);
      player.position.set(0, lerp(-6.5, -.25, en) + Math.sin(t * 3) * .05, 0);
      player.rotation.set(p * 55, p * 80 + Math.PI, p * 30);
      legL.position.z = .12; legR.position.z = -.12;
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      renderer.render(ov, ovCam);
      onState && onState({ done: 0, got: 0, gemsTotal: gems.length, pz: 0, run: 0 });
      return;
    }
    scene.add(player);
    scene.background = bgColor;
    const fall = clamp((p - T.cam) / (T.fall1 + .012 - T.cam), 0, 1);  // hovers while the walls fall and the camera moves above

    const run = clamp((p - T.swing1) / (T.run1 - T.swing1), 0, 1);
    const end = clamp((p - T.run1) / (T.end - T.run1), 0, 1);
    const pz = -run * (L - 2.2);
    const px = laneAt(pz);
    // fall from the sky onto the track
    const fe = Math.pow(fall, 1.4);
    const py = fall < 1 ? 9 * (1 - fe) : jumpAt(pz) + (run > 0 && run < 1 ? Math.abs(Math.sin(t * 12)) * .06 : 0);
    player.position.set(px, py, pz);
    const spin = 1 - sm(fall);
    player.rotation.set(spin * (p * 55 % (Math.PI * 2)), fall < 1 ? (p * 80 + Math.PI) * spin : (px - laneAt(pz + .6)) * 2, spin * (p * 30 % (Math.PI * 2)));
    const stride = run > 0 && run < 1 ? Math.sin(t * 16) : 0;
    legL.position.z = stride * .2; legR.position.z = -stride * .2;
    // reaching the trophy: shrink into it
    const k = 1 - sm(end);
    player.scale.setScalar(Math.max(.001, k));
    if (end > 0) player.position.lerp(new THREE.Vector3(0, 2.2, -L + .2), sm(end));
    pShadow.position.set(px, .03, pz); pShadow.material.opacity = fall < 1 ? .35 * clamp((fall - .7) / .3, 0, 1) : .35 * k; pShadow.scale.setScalar(fall < 1 ? .3 + fall * .7 : 1);

    // challenges: stomped when the player passes them
    let done = 0;
    bugs.forEach(b => { const passed = pz < b.z - .2; if (passed) done++; b.gr.scale.y = (b.boss ? 1.7 : 1) * (passed ? .18 : 1 + Math.sin(t * 5 + b.z) * .05); b.lb.visible = !passed; });
    let got = 0; gems.forEach(g => { const c = pz < g.position.z - .3; if (c) got++; g.visible = !c; g.rotation.y = t * 2; });
    floaters.forEach(f => { f.rotation.x += f.userData.r; f.rotation.y += f.userData.r * 1.3; });
    tLight.intensity = 3 + sm(clamp((p - T.run1 + .03) / .05, 0, 1)) * 30;
    trophy.rotation.y = Math.sin(t * .8) * .25;

    // confetti when the trophy is reached
    if (end >= .98 && confettiT < 0) { confettiT = t; for (let i = 0; i < CN; i++) cp.set([0, 2.4, -L + .5], i * 3); }
    if (end < .5) confettiT = -1;
    if (confettiT >= 0) { const dt = t - confettiT; for (let i = 0; i < CN; i++) { const v = cv[i]; cp[i * 3] = v[0] * dt * 30; cp[i * 3 + 1] = 2.4 + v[1] * dt * 30 - 9 * dt * dt; cp[i * 3 + 2] = -L + .5 + v[2] * dt * 30; } cgeo.attributes.position.needsUpdate = true; confetti.material.opacity = Math.max(0, 1 - dt / 3); } else confetti.material.opacity = 0;

    // streaks while falling
    const upS = sm(clamp((p - T.fall0) / (T.cam - T.fall0), 0, 1));
    streaks.material.opacity = fall < 1 ? .7 * (1 - fall) * upS : 0;
    if (fall < 1) { for (let i = 0; i < FN; i++) { fp[i * 3 + 1] += .8; if (fp[i * 3 + 1] > py + 30) fp[i * 3 + 1] = py - 10; } fg.attributes.position.needsUpdate = true; }

    // camera: side view (looks 2D) -> moves in to the character -> dives into the pit after it -> behind (runner)
    const ppos = player.position;
    const above = new THREE.Vector3(ppos.x + .12, ppos.y + 6.2, .7), aboveLook = new THREE.Vector3(ppos.x, ppos.y, 0);
    const behind = new THREE.Vector3(px * .55, 3.3 + py * .35, pz + 6.2), behindLook = new THREE.Vector3(px * .8, 1 + py * .3, pz - 7);
    const sw = sm(clamp((p - T.fall1 - .01) / (T.swing1 - T.fall1), 0, 1));
    // first: same framing as the 2D pit (front view, only sky behind him) -> then up above him -> then behind
    const front = new THREE.Vector3(ppos.x, ppos.y + .55, ppos.z + 12.5), frontLook = ppos.clone().add(new THREE.Vector3(0, .55, 0));
    const up = sm(clamp((p - T.fall0) / (T.cam - T.fall0), 0, 1));
    camPos.copy(front).lerp(above, up).lerp(behind, sw); camLook.copy(frontLook).lerp(aboveLook, up).lerp(behindLook, sw);
    camera.fov = lerp(32, camera.aspect < .9 ? 75 : 60, up); camera.updateProjectionMatrix();
    scene.fog.near = lerp(15, 18, up); scene.fog.far = lerp(16.5, 75, up);   // starts behind the character (12.5 away)
    if (end > 0) { camPos.lerp(new THREE.Vector3(0, 3.5, -L + 7.5), sm(end)); camLook.lerp(new THREE.Vector3(0, 2, -L), sm(end)); }
    camera.position.copy(camPos); camera.lookAt(camLook);

    renderer.render(scene, camera);
    onState && onState({ done, got, gemsTotal: gems.length, pz, run });
  }
  return { render, size, OBST, L, T };
}
