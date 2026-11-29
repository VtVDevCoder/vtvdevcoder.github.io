import * as THREE from 'three';

/* Procedural 3D igloo made of snow blocks.
   opts.mode: 'hero' (assembles on load, drag + hover + click ripple)
              'finale' (assembles with scroll progress, door logo lights up) */
export function igloo(canvas, opts = {}) {
  const mode = opts.mode || 'hero';
  const progress = opts.progress || (() => 0);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const world = new THREE.Group(); scene.add(world);
  const ig = new THREE.Group(); world.add(ig);

  /* ---------- blocks ---------- */
  const R = 2, ROWS = 7, dphi = (Math.PI / 2) / (ROWS + .55);
  const blocks = [];
  const geoCache = {};
  const box = (w, h, d) => {
    const k = [w, h, d].map(v => v.toFixed(3)).join('_');
    if (!geoCache[k]) geoCache[k] = new THREE.BoxGeometry(w, h, d, 1, 1, 1);
    return geoCache[k];
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function addBlock(geo, pos, rot, row) {
    const shade = rnd(.92, 1);
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(.94 * shade, .96 * shade, 1), roughness: .82, metalness: 0, emissive: 0x000000 });
    const m = new THREE.Mesh(geo, mat);
    const target = { p: pos.clone(), r: rot.clone() };
    const dir = pos.clone().setY(0).normalize();
    m.userData = {
      target, row, delay: row * .11 + Math.random() * .35,
      start: { p: pos.clone().add(dir.multiplyScalar(rnd(2, 5))).add(new THREE.Vector3(0, rnd(3, 7), rnd(-1, 1))), r: new THREE.Euler(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)) },
      normal: pos.clone().normalize(), pop: 0, popT: 0, glow: 0, wave: -1
    };
    m.rotation.copy(rot); m.position.copy(pos);
    ig.add(m); blocks.push(m);
  }
  for (let i = 0; i < ROWS; i++) {
    const phi = (i + .5) * dphi, r = R * Math.cos(phi), y = R * Math.sin(phi);
    const h = R * dphi, count = Math.max(4, Math.floor(2 * Math.PI * r / (h * 1.55)));
    const w = 2 * Math.PI * r / count, off = (i % 2) * .5;
    for (let j = 0; j < count; j++) {
      const th = (j + off) / count * Math.PI * 2;
      const d = Math.atan2(Math.sin(th), Math.cos(th));
      if (i < 3 && Math.abs(d) < .44) continue;               // entrance opening
      const pos = new THREE.Vector3(r * Math.sin(th), y, r * Math.cos(th));
      const rot = new THREE.Euler(-phi, th, 0, 'YXZ');
      addBlock(box(w * .94, h * .9, .42), pos, rot, i);
    }
  }
  // cap
  const cap = new THREE.Mesh(new THREE.SphereGeometry(R * .985, 24, 6, 0, Math.PI * 2, 0, dphi * .62), new THREE.MeshStandardMaterial({ color: 0xf2f5ff, roughness: .85 }));
  cap.userData = { target: { p: new THREE.Vector3(), r: new THREE.Euler() }, row: ROWS, delay: ROWS * .11 + .3, start: { p: new THREE.Vector3(0, 8, 0), r: new THREE.Euler(1, 1, 0) }, normal: new THREE.Vector3(0, 1, 0), pop: 0, popT: 0, glow: 0, wave: -1 };
  ig.add(cap); blocks.push(cap);
  // tunnel arches
  const AR = .82;
  [1.72, 2.08, 2.44].forEach((z, k) => {
    const n = 7;
    for (let j = 0; j < n; j++) {
      const a = (j + (k % 2) * .5) / (n - (k % 2 ? 0 : 1)) * Math.PI;
      if (a > Math.PI + .01) continue;
      const pos = new THREE.Vector3(Math.cos(a) * AR, Math.sin(a) * AR, z);
      const rot = new THREE.Euler(0, 0, a - Math.PI / 2);
      addBlock(box(.42, .34, .34), pos, rot, k);
    }
  });
  // floor slab
  const slab = new THREE.Mesh(box(2.2, .1, 1.3), new THREE.MeshStandardMaterial({ color: 0xe6ebf8, roughness: .9 }));
  slab.position.set(0, .05, 2.1); ig.add(slab);
  // dark interior + door logo
  const hole = new THREE.Mesh(new THREE.CircleGeometry(AR * .92, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x141a33 }));
  hole.position.set(0, 0, 1.55); ig.add(hole);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(135,118,241,.9)'); gr.addColorStop(1, 'rgba(135,118,241,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0 }));
  glow.position.set(0, .45, 1.57); ig.add(glow);
  const logoMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  new THREE.TextureLoader().load(opts.logo || 'assets/logo.png', t => { t.colorSpace = THREE.SRGBColorSpace; logoMat.map = t; logoMat.needsUpdate = true; });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), logoMat);
  logo.position.set(0, .42, 1.58); ig.add(logo);
  // contact shadow
  const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 20, 128, 128, 128); gr.addColorStop(0, 'rgba(10,30,40,.45)'); gr.addColorStop(1, 'rgba(10,30,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 7.5), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .002, .4); world.add(shadow);

  /* ---------- snow ---------- */
  const SN = 260, sp = new Float32Array(SN * 3), sv = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { sp.set([rnd(-6, 6), rnd(0, 7), rnd(-4, 5)], i * 3); sv[i] = rnd(.2, .7); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .05, transparent: true, opacity: .85, depthWrite: false }));
  scene.add(snow);

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xe8f0ff, mode === 'hero' ? 0x2b8a55 : 0x6b5bce, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(4, 7, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(mode === 'hero' ? 0x9be7bd : 0xb9adff, 1.2); rim.position.set(-5, 2, -4); scene.add(rim);
  const doorLight = new THREE.PointLight(0x8776f1, 0, 4); doorLight.position.set(0, .5, 1.9); scene.add(doorLight);

  /* ---------- camera / size ---------- */
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  size(); addEventListener('resize', size);
  if (mode === 'hero') { camera.position.set(0, 2.6, 9.6); camera.lookAt(0, .55, 0); }
  else { camera.position.set(0, 1.3, 9.2); camera.lookAt(0, 1.05, 0); }

  /* ---------- interaction ---------- */
  let yaw = 0, yawV = 0, drag = false, lastX = 0, hovered = null;
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2(-9, -9);
  const setMouse = e => { const r = canvas.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  canvas.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointerup', e => { drag = false; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('pointerleave', () => { mv.set(-9, -9); });
  canvas.addEventListener('pointermove', e => { setMouse(e); if (drag) { const dx = e.clientX - lastX; lastX = e.clientX; yawV = dx * .006; yaw += yawV; } });
  canvas.addEventListener('click', e => {
    setMouse(e); ray.setFromCamera(mv, camera);
    const hit = ray.intersectObjects(blocks)[0];
    const o = hit ? hit.point : new THREE.Vector3(0, 1, 2);
    blocks.forEach(b => { const wp = b.getWorldPosition(new THREE.Vector3()); b.userData.wave = clock.elapsedTime + wp.distanceTo(o) * .12; });
  });
  canvas.style.cursor = 'grab';
  canvas.style.touchAction = 'pan-y';

  /* ---------- loop ---------- */
  let visible = true;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(canvas);
  const clock = new THREE.Clock();
  const easeBack = t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const tmpE = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  const green = new THREE.Color(0x38ad6d), purple = new THREE.Color(0x8776f1);

  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = clock.getElapsedTime(), p = progress();
    // assembly clock
    const build = mode === 'hero' ? Math.max(0, t - .3) * 1.1 : Math.min(1, p * 1.35) * 2.2;

    // hover
    ray.setFromCamera(mv, camera);
    const hit = ray.intersectObjects(blocks)[0];
    hovered = hit ? hit.object : null;

    blocks.forEach(b => {
      const u = b.userData;
      const k = Math.min(1, Math.max(0, (build - u.delay) / .9)), e = k < 1 ? easeBack(k) : 1;
      u.popT = b === hovered ? 1 : 0;
      u.pop += (u.popT - u.pop) * .15;
      let w = 0;
      if (u.wave > 0) { const dtw = t - u.wave; if (dtw > 0 && dtw < .6) w = Math.sin(dtw / .6 * Math.PI); }
      const out = u.pop * .22 + w * .35;
      b.position.lerpVectors(u.start.p, u.target.p, e).addScaledVector(u.normal, out);
      qa.setFromEuler(u.start.r); qb.setFromEuler(u.target.r); tmpE.slerpQuaternions(qa, qb, Math.min(1, e));
      b.quaternion.copy(tmpE);
      if (b.material.emissive) {
        u.glow += ((u.pop > .05 ? 1 : 0) + w - u.glow) * .12;
        b.material.emissive.copy(mode === 'hero' ? green : purple).multiplyScalar(u.glow * .55);
      }
    });

    // door logo
    const door = mode === 'hero' ? Math.min(1, Math.max(0, (build - 1.6) / .8)) : Math.min(1, Math.max(0, (p - .45) / .4));
    logoMat.opacity = door; glow.material.opacity = door * (.75 + Math.sin(t * 2) * .2); doorLight.intensity = door * 6;
    logo.scale.setScalar(.6 + door * .4);

    // rotation
    if (!drag) { yawV *= .95; yaw += yawV; }
    const idle = mode === 'hero' ? Math.sin(t * .35) * .22 + p * .9 : Math.sin(t * .3) * .12;
    world.rotation.y = yaw + idle;
    world.position.y = Math.sin(t * .8) * .03;

    // snow
    const pa = sg.attributes.position.array;
    for (let i = 0; i < SN; i++) { pa[i * 3 + 1] -= sv[i] * .012; pa[i * 3] += Math.sin(t + i) * .002; if (pa[i * 3 + 1] < 0) pa[i * 3 + 1] = 7; }
    sg.attributes.position.needsUpdate = true;

    renderer.render(scene, camera);
  })();
  return true;
}
