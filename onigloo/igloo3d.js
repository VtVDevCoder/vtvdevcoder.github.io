import * as THREE from 'three';

/* 3D igloo: curved snow blocks (spherical patches) over a mortar shell.
   mode 'hero'   — assembles on load; drag to rotate, hover pops blocks, click sends a ripple.
   mode 'finale' — assembles with scroll progress; the Onigloo logo lights up in the door. */
export function igloo(canvas, opts = {}) {
  const mode = opts.mode || 'hero';
  const progress = opts.progress || (() => 0);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch (e) { return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const world = new THREE.Group(); scene.add(world);
  const rnd = (a, b) => a + Math.random() * (b - a);

  const R = 2, ROWS = 6, EL = Math.PI / 2, dEl = EL / (ROWS + .6);
  const GAP = .022;                         // groove width (radians)
  const DOOR = Math.PI / 2;                 // three.js sphere: phi = PI/2 faces +z
  const blocks = [];

  const snowMat = () => new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(.62, .35, rnd(.9, .97)), roughness: .62, metalness: 0, emissive: 0x000000 });

  function register(mesh, center, row) {
    const n = center.clone().normalize();
    mesh.position.copy(center);
    mesh.userData = {
      home: center.clone(), n, row,
      delay: row * .12 + Math.random() * .35,
      from: center.clone().addScaledVector(n, rnd(2.5, 5)).add(new THREE.Vector3(rnd(-1, 1), rnd(2.5, 5.5), rnd(-1, 1))),
      spin: new THREE.Euler(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)),
      pop: 0, glow: 0, wave: -1
    };
    world.add(mesh); blocks.push(mesh);
  }
  function patch(geo, row) {
    geo.computeBoundingBox();
    const c = new THREE.Vector3(); geo.boundingBox.getCenter(c);
    geo.translate(-c.x, -c.y, -c.z);
    const m = new THREE.Mesh(geo, snowMat());
    register(m, c, row);
  }

  /* dome blocks */
  for (let i = 0; i < ROWS; i++) {
    const e0 = i * dEl, e1 = (i + 1) * dEl, mid = (e0 + e1) / 2;
    const ring = Math.cos(mid);
    const count = Math.max(5, Math.round(2 * Math.PI * ring / (dEl * 1.7)));
    const step = Math.PI * 2 / count, off = DOOR - step / 2 + (i % 2) * step / 2;
    const gp = GAP / Math.max(ring, .25);
    for (let j = 0; j < count; j++) {
      const p0 = off + j * step;
      let d = Math.atan2(Math.sin(p0 + step / 2 - DOOR), Math.cos(p0 + step / 2 - DOOR));
      if (i < 3 && Math.abs(d) < .5) continue;             // entrance (symmetric)
      const g = new THREE.SphereGeometry(R * 1.015, 6, 3, p0 + gp, step - 2 * gp, EL - e1 + GAP, dEl - 2 * GAP);
      patch(g, i);
    }
  }
  /* cap */
  patch(new THREE.SphereGeometry(R * 1.015, 24, 4, 0, Math.PI * 2, 0, EL - ROWS * dEl - GAP), ROWS);

  /* mortar shell (outside light) + interior (dark) */
  const shellGeo = new THREE.SphereGeometry(R * .99, 64, 24, 0, Math.PI * 2, 0, EL);
  world.add(new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: 0xc9d3ee, roughness: .9 })));
  const inside = new THREE.Mesh(new THREE.SphereGeometry(R * .97, 48, 16, 0, Math.PI * 2, 0, EL), new THREE.MeshBasicMaterial({ color: 0x11162c, side: THREE.BackSide }));
  world.add(inside);
  // cut the entrance in the shell: dark plug drawn in front of the shell
  const hole = new THREE.Mesh(new THREE.CircleGeometry(.86, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x11162c }));
  hole.position.set(0, 0, R * .995); world.add(hole);

  /* tunnel: half-cylinder made of curved blocks */
  const TR = .95, TZ0 = R * .72, TL = 1.05;
  const tunMortarOut = new THREE.CylinderGeometry(TR * .985, TR * .985, TL, 32, 1, true, Math.PI / 2, Math.PI);
  tunMortarOut.rotateX(Math.PI / 2);
  const tm = new THREE.Mesh(tunMortarOut, new THREE.MeshStandardMaterial({ color: 0xc9d3ee, roughness: .9 }));
  tm.position.z = TZ0 + TL / 2; world.add(tm);
  const tin = new THREE.Mesh(tunMortarOut.clone(), new THREE.MeshBasicMaterial({ color: 0x161c38, side: THREE.BackSide }));
  tin.scale.setScalar(.97); tin.position.copy(tm.position); world.add(tin);
  const AROUND = 5, ALONG = 3;
  for (let a = 0; a < AROUND; a++) for (let l = 0; l < ALONG; l++) {
    const st = Math.PI / AROUND;
    const t0 = Math.PI / 2 + a * st, len = st;
    const g = new THREE.CylinderGeometry(TR * 1.02, TR * 1.02, TL / ALONG - .04, 6, 1, true, t0 + .02, len - .04);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, TZ0 + (l + .5) * TL / ALONG);
    patch(g, l);
  }
  // arch face
  const face = new THREE.Mesh(new THREE.RingGeometry(TR * .8, TR * 1.04, 40, 1, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xeef2ff, roughness: .6, side: THREE.DoubleSide }));
  face.position.z = TZ0 + TL + .01; world.add(face);
  const door = new THREE.Mesh(new THREE.CircleGeometry(TR * .8, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x141a35 }));
  door.position.z = TZ0 + .2; world.add(door);

  /* door logo + glow */
  const tex = (draw, s = 128) => { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glowTex = tex((g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(90,210,140,1)'); gr.addColorStop(1, 'rgba(90,210,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, .45, R * 1.02); world.add(glow);
  const logoMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  new THREE.TextureLoader().load(opts.logo || 'assets/logo-green.png', t => { t.colorSpace = THREE.SRGBColorSpace; logoMat.map = t; logoMat.needsUpdate = true; });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.66, .66), logoMat);
  logo.position.set(0, .46, R * 1.04); world.add(logo);
  const spot = new THREE.PointLight(0x38ad6d, 0, 3); spot.position.set(0, .5, R * 1.2); world.add(spot);

  /* soft contact shadow */
  const shTex = tex((g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, s * .1, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(10,25,45,.5)'); gr.addColorStop(1, 'rgba(10,25,45,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, 256);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .005, .5); world.add(shadow);

  /* snow */
  const SN = 240, sp = new Float32Array(SN * 3), sv = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { sp.set([rnd(-7, 7), rnd(0, 7), rnd(-4, 5)], i * 3); sv[i] = rnd(.2, .7); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .05, transparent: true, opacity: .85, depthWrite: false })));

  /* lights */
  scene.add(new THREE.HemisphereLight(0xf2f6ff, mode === 'hero' ? 0x2b8a55 : 0x6b5bce, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 8, 7); scene.add(key);
  const rim = new THREE.DirectionalLight(mode === 'hero' ? 0xa6f0c6 : 0xc3b8ff, 1.4); rim.position.set(-6, 3, -4); scene.add(rim);
  const doorLight = new THREE.PointLight(0x9b8cff, 0, 5); doorLight.position.set(0, .5, TZ0 + .9); scene.add(doorLight);

  /* camera */
  const frame = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const narrow = w / h < 1.2;
    if (mode === 'hero') { camera.position.set(0, 2.2, narrow ? 13 : 9.4); camera.lookAt(0, .9, 0); }
    else { camera.position.set(0, 1.4, narrow ? 11 : 8.6); camera.lookAt(0, 1.05, 0); }
    camera.updateProjectionMatrix();
  };
  frame(); addEventListener('resize', frame);
  new ResizeObserver(frame).observe(canvas);

  /* interaction */
  let yaw = 0, yawV = 0, drag = false, lastX = 0, moved = 0;
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2(-9, -9);
  const setMouse = e => { const r = canvas.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); };
  canvas.style.cursor = 'grab'; canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', e => { drag = true; moved = 0; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointerup', () => { drag = false; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('pointerleave', () => mv.set(-9, -9));
  canvas.addEventListener('pointermove', e => { setMouse(e); if (drag) { const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); yawV = dx * .006; yaw += yawV; } });
  canvas.addEventListener('click', e => {
    if (moved > 6) return;
    setMouse(e); ray.setFromCamera(mv, camera);
    const hit = ray.intersectObjects(blocks)[0];
    const o = hit ? hit.point : new THREE.Vector3(0, 1, 2);
    blocks.forEach(b => { b.userData.wave = clock.elapsedTime + b.getWorldPosition(new THREE.Vector3()).distanceTo(o) * .1; });
  });

  let visible = true;
  new IntersectionObserver(([e]) => visible = e.isIntersecting).observe(canvas);
  const clock = new THREE.Clock();
  const ease = t => 1 - Math.pow(1 - t, 3);
  const tint = new THREE.Color(mode === 'hero' ? 0x38ad6d : 0x8776f1);
  const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();

  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = clock.getElapsedTime(), p = progress();
    const build = mode === 'hero' ? Math.max(0, t - .2) * 1.15 : Math.min(1, p * 1.4) * 2.4;
    ray.setFromCamera(mv, camera);
    const hov = ray.intersectObjects(blocks)[0]?.object;

    blocks.forEach(b => {
      const u = b.userData;
      const k = Math.min(1, Math.max(0, (build - u.delay) / .9)), e = ease(k);
      u.pop += ((b === hov ? 1 : 0) - u.pop) * .15;
      let w = 0; if (u.wave > 0) { const d = t - u.wave; if (d > 0 && d < .55) w = Math.sin(d / .55 * Math.PI); }
      b.position.lerpVectors(u.from, u.home, e).addScaledVector(u.n, u.pop * .14 + w * .22);
      Q0.setFromEuler(u.spin); b.quaternion.slerpQuaternions(Q0, Q1, e);
      u.glow += (Math.max(u.pop, w) - u.glow) * .2;
      b.material.emissive.copy(tint).multiplyScalar(u.glow * .5);
      b.visible = k > 0 || mode === 'hero';
    });

    const d = mode === 'hero' ? Math.min(1, Math.max(0, (build - 1.8) / .8)) : Math.min(1, Math.max(0, (p - .45) / .4));
    logoMat.opacity = d; glow.material.opacity = d * (.55 + Math.sin(t * 2) * .15); doorLight.intensity = d * 8;
    logo.scale.setScalar(.7 + d * .3);
    logo.position.y = .46 + Math.sin(t * 1.6) * .06;
    logo.rotation.y = -world.rotation.y * .6 + Math.sin(t * .9) * .25;
    logo.rotation.z = Math.sin(t * 1.1) * .05;
    spot.intensity = d * 3;

    if (!drag) { yawV *= .95; yaw += yawV; }
    world.rotation.y = yaw + (mode === 'hero' ? Math.sin(t * .35) * .3 + p * .6 : Math.sin(t * .3) * .15);
    world.position.y = Math.sin(t * .8) * .03;

    const pa = sg.attributes.position.array;
    for (let i = 0; i < SN; i++) { pa[i * 3 + 1] -= sv[i] * .012; pa[i * 3] += Math.sin(t + i) * .002; if (pa[i * 3 + 1] < 0) pa[i * 3 + 1] = 7; }
    sg.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  })();
  return true;
}
