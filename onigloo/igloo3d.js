import * as THREE from 'three';

/* 3D igloo made of thick, curved snow blocks (like the original render).
   The inside is open: you can see through the entrance, where the green Onigloo logo floats.
   mode 'hero'   — assembles on load; drag to rotate, hover pops blocks, click sends a ripple.
   mode 'finale' — assembles with scroll progress. */
/* Software-only WebGL renders each frame in hundreds of ms and freezes the page:
   use the static image instead (same as when WebGL is missing). */
const SOFTWARE_GL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;
function isSoftwareGL(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  return SOFTWARE_GL.test(String(name));
}

export function igloo(canvas, opts = {}) {
  const mode = opts.mode || 'hero';
  const progress = opts.progress || (() => 0);
  let renderer;
  try { // Without GPU acceleration the browser refuses the context and the static image is used.
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, failIfMajorPerformanceCaveat: true }); }
  catch (e) { return false; }
  if (isSoftwareGL(renderer.getContext())) { renderer.dispose(); return false; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const world = new THREE.Group(); scene.add(world);
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* snow texture: soft noise used as bump */
  const snowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) { const v = 200 + Math.random() * 55; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    g.putImageData(img, 0, 0); g.filter = 'blur(1px)'; g.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
  })();

  /* a block between two radii, swept over a (u,v) range: outer, inner and 4 side faces */
  function solid(P, r0, r1, u0, u1, v0, v1, nu = 6, nv = 3, bevel = .028) {
    // u0 / u1 may be numbers or functions (r, v) -> angle, so a block can follow the tunnel's curve
    const U0 = typeof u0 === 'function' ? u0 : () => u0, U1 = typeof u1 === 'function' ? u1 : () => u1;
    const pos = [], idx = [];
    const grid = (fn, a, b, flip) => {
      const base = pos.length / 3;
      for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const p = fn(i / a, j / b); pos.push(p.x, p.y, p.z); }
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
        const k = base + j * (a + 1) + i, A = k, B = k + 1, C = k + a + 1, D = k + a + 2;
        flip ? idx.push(A, C, B, B, C, D) : idx.push(A, B, C, B, D, C);
      }
    };
    const L = (a, b, t) => a + (b - a) * t;
    const outer = (s, t) => { const e = Math.min(s, 1 - s, t, 1 - t), k = Math.min(1, e / .12), r = L(r1 - bevel, r1, Math.sin(k * Math.PI / 2)), v = L(v0, v1, t); return P(r, L(U0(r, v), U1(r, v), s), v); };
    grid(outer, nu, nv, false);
    grid((s, t) => { const v = L(v0, v1, t); return P(r0, L(U0(r0, v), U1(r0, v), s), v); }, nu, nv, true);
    grid((s, t) => { const r = L(r0, r1 - bevel, t); return P(r, L(U0(r, v0), U1(r, v0), s), v0); }, nu, 1, true);
    grid((s, t) => { const r = L(r0, r1 - bevel, t); return P(r, L(U0(r, v1), U1(r, v1), s), v1); }, nu, 1, false);
    grid((s, t) => { const r = L(r0, r1 - bevel, t), v = L(v0, v1, s); return P(r, U0(r, v), v); }, nv, 1, false);
    grid((s, t) => { const r = L(r0, r1 - bevel, t), v = L(v0, v1, s); return P(r, U1(r, v), v); }, nv, 1, true);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * .6 + pos[i + 2] * .6, pos[i + 1] * .6);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  const SPH = (r, u, v) => new THREE.Vector3(r * Math.cos(v) * Math.sin(u), r * Math.sin(v), r * Math.cos(v) * Math.cos(u));
  const ARCH = (r, u, v) => new THREE.Vector3(r * Math.cos(u), r * Math.sin(u), v);

  const blocks = [];
  const mat = () => new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(.62, .3, rnd(.9, .96)), roughness: .78, metalness: 0, bumpMap: snowTex, bumpScale: 1.2, side: THREE.DoubleSide, emissive: 0x000000 });
  function addBlock(geo, row) {
    geo.computeBoundingBox(); const c = new THREE.Vector3(); geo.boundingBox.getCenter(c); geo.translate(-c.x, -c.y, -c.z);
    const m = new THREE.Mesh(geo, mat());
    const n = c.clone().setY(c.y * .6).normalize();
    m.position.copy(c);
    m.userData = { home: c.clone(), n, row, delay: row * .12 + Math.random() * .35,
      from: mode === 'hero' ? c.clone().addScaledVector(n, rnd(2.5, 5)).add(new THREE.Vector3(rnd(-1, 1), rnd(2.5, 5.5), rnd(-1, 1))) : c.clone().addScaledVector(n, rnd(.5, 1.3)).add(new THREE.Vector3(rnd(-.4, .4), rnd(1.4, 2.6), rnd(-.4, .4))),
      spin: new THREE.Euler(rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)), pop: 0, glow: 0, wave: -1 };
    world.add(m); blocks.push(m);
  }

  /* dome */
  const TR = 1.02;
  const R = 2, T = .3, ROWS = 6, dEl = (Math.PI / 2) / (ROWS + .55), GAP = .009;
  for (let i = 0; i < ROWS; i++) {
    const e0 = i * dEl, e1 = (i + 1) * dEl, ring = Math.cos((e0 + e1) / 2);
    const count = Math.max(5, Math.round(2 * Math.PI * ring / (dEl * 1.75)));
    const step = Math.PI * 2 / count, off = -step / 2 + (i % 2) * step / 2;
    const gu = GAP / Math.max(ring, .3);
    // the tunnel's outer edge, as an azimuth angle on the dome at radius r and elevation v
    const edge = (r, v) => { const y = r * Math.sin(v); if (y >= TR) return 0; return Math.asin(Math.min(.999, Math.sqrt(TR * TR - y * y) / (r * Math.cos(v)))) + gu; };
    const cut = R * Math.sin(e0) < TR;                                // this row meets the tunnel
    for (let j = 0; j < count; j++) {
      let a0 = off + j * step + gu, a1 = off + (j + 1) * step - gu;
      const mid = Math.atan2(Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)), half = (a1 - a0) / 2;
      a0 = mid - half; a1 = mid + half;
      let U0 = a0, U1 = a1;
      const overTunnel = R * Math.sin(e1) > TR && a0 < 0 && a1 > 0;  // block bridging the top of the tunnel stays whole
      if (cut && !overTunnel && a1 > -edge(R, e0) && a0 < edge(R, e0)) {
        const top = edge(R - T, e1 - GAP);                           // narrowest part of the opening in this row
        if (a0 >= -top && a1 <= top) continue;                        // block lies inside the doorway
        if (mid > 0) U0 = (r, v) => Math.min(a1 - .02, Math.max(a0, edge(r, v)));
        else U1 = (r, v) => Math.max(a0 + .02, Math.min(a1, -edge(r, v)));
      }
      addBlock(solid(SPH, R - T, R, U0, U1, e0 + GAP, e1 - GAP, Math.max(3, Math.round((a1 - a0) / step * 6)), 4), i);
    }
  }
  const eTop = ROWS * dEl;
  for (let j = 0; j < 4; j++) addBlock(solid(SPH, R - T, R, j * Math.PI / 2 + .03, (j + 1) * Math.PI / 2 - .03, eTop + GAP, Math.PI / 2 - .12, 6, 2), ROWS);
  addBlock(solid(SPH, R - T, R, 0, Math.PI * 2, Math.PI / 2 - .1, Math.PI / 2, 16, 1, .01), ROWS + 1);

  /* tunnel */
  const TT = .26, Z0 = R * .7, TL = 1.02, AROUND = 5, ALONG = 3;
  for (let l = 0; l < ALONG; l++) for (let a = 0; a < AROUND; a++) {
    const st = Math.PI / AROUND;
    const z0 = Z0 + l * TL / ALONG + GAP, z1 = Z0 + (l + 1) * TL / ALONG - GAP;
    addBlock(solid(ARCH, TR - TT, TR, a * st + GAP * 1.4, (a + 1) * st - GAP * 1.4, z0, z1, 4, 2), l);
  }

  /* floating green logo inside */
  const logoMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  new THREE.TextureLoader().load(opts.logo || 'assets/logo-green.png', t => { t.colorSpace = THREE.SRGBColorSpace; logoMat.map = t; logoMat.needsUpdate = true; });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62), logoMat);
  logo.position.set(0, .36, 1.5); world.add(logo);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(56,173,109,.55)'); gr.addColorStop(1, 'rgba(56,173,109,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false }));
  glow.position.set(0, .38, 1.45); world.add(glow);
  const inner = new THREE.PointLight(0xe8fff1, 0, 4.5); inner.position.set(0, 1.2, .4); world.add(inner);

  /* soft contact shadow */
  const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 25, 128, 128, 128); gr.addColorStop(0, 'rgba(10,25,45,.45)'); gr.addColorStop(1, 'rgba(10,25,45,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .004, .5); world.add(shadow);

  /* snow */
  const SN = 240, sp = new Float32Array(SN * 3), sv = new Float32Array(SN);
  for (let i = 0; i < SN; i++) { sp.set([rnd(-7, 7), rnd(0, 7), rnd(-4, 5)], i * 3); sv[i] = rnd(.2, .7); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .05, transparent: true, opacity: .85, depthWrite: false })));

  /* lights */
  scene.add(new THREE.HemisphereLight(0xf4f7ff, mode === 'hero' ? 0x2b8a55 : 0x6b5bce, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(4, 8, 7); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe8ff, .7); fill.position.set(-5, 2, 6); scene.add(fill);
  const rim = new THREE.DirectionalLight(mode === 'hero' ? 0xa6f0c6 : 0xc3b8ff, 1.3); rim.position.set(-6, 3, -4); scene.add(rim);

  /* camera */
  const frame = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const narrow = w / h < 1.2;
    if (mode === 'hero') { camera.position.set(0, 2.2, narrow ? 13 : 9.4); camera.lookAt(0, .9, 0); }
    else {
      // igloo (~2.1 units tall, ~4.6 wide) fills the bottom part of a tall canvas
      const t = Math.tan(THREE.MathUtils.degToRad(15));
      const visH = Math.max(2.3 / .44, 5.6 / camera.aspect);         // view height at the igloo's centre
      const z = visH / 2 / t;
      const ch = (z - 2.5) * t - .12;                                 // level camera: the tunnel's front edge just clears the bottom
      camera.position.set(0, ch, z); camera.lookAt(0, ch, 0);
    }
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
      b.material.emissive.copy(tint).multiplyScalar(u.glow * .45);
      b.visible = mode === 'hero' || k > 0;
    });

    const d = mode === 'hero' ? Math.min(1, Math.max(0, (build - 1.8) / .8)) : Math.min(1, Math.max(0, (p - .45) / .4));
    logoMat.opacity = d; glow.material.opacity = d * (.7 + Math.sin(t * 2) * .2); inner.intensity = d * 4;
    logo.scale.setScalar(.7 + d * .3);
    logo.position.y = .36 + Math.sin(t * 1.6) * .05;
    logo.rotation.y = -world.rotation.y * .7 + Math.sin(t * .9) * .25;
    logo.rotation.z = Math.sin(t * 1.1) * .05;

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
