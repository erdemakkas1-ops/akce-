// Akçe: the wall system in 3D (three.js r158, global THREE). Shared by the scroll film and the design tool.
// Parts are built once per choice; setT(t) (0..1) plays the whole assembly:
//   0–.05 gold plan lines · .24–.46 uprights rise, rails and shelves slide in · .52–.74 wood and hangers
//   · .78–.94 the lights come on. setT(1) is the finished system.
(() => {
  const METAL = { siyah: 0x1b1b1d, antrasit: 0x3c4046, bronz: 0x7a5a38 };
  const WOOD = { mese: 0xc9a26b, ceviz: 0x6b4630, beyaz: 0xe9e5dc };
  const WALL = { beyaz: 0xe4e0d8, gri: 0x7d8085, tugla: 0x9a5a44 };
  const HANG = [0xd9d3c7, 0xb9704f, 0x6e7c6a, 0xc9b79a];
  const T = { A: [.24, .34], B: [.32, .46], C: [.52, .74], L: [.78, .94] };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => x * x * (3 - 2 * x);

  function brickTexture(THREE) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#7d4636'; g.fillRect(0, 0, 256, 128);
    for (let r = 0; r < 8; r++) for (let k = -1; k < 5; k++) {
      const x = k * 64 + (r % 2 ? 32 : 0), y = r * 16, sh = 150 + ((r * 7 + k * 13) % 5) * 10;
      g.fillStyle = `rgb(${sh + 5},${Math.round(sh * .55)},${Math.round(sh * .42)})`; g.fillRect(x + 2, y + 2, 60, 12);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 7); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  function create(canvas, opts = {}) {
    const THREE = window.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.25 : 1.5)); // shadows make 2x too costly for a scrubbed scene
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposure || 1;
    const scene = new THREE.Scene(), bg = new THREE.Color(opts.bg ?? 0xe9e4da);
    scene.background = bg; scene.fog = new THREE.Fog(bg, 9, 22);
    const camera = new THREE.PerspectiveCamera(32, 1, .1, 60);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8478, .9); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(2.5, 5, 4);
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.radius = 4;
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3, near: 1, far: 14 });
    scene.add(key);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: opts.floor ?? 0xcfc8bb, roughness: .85 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: .95 });
    const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), wallMat); wallMesh.position.set(0, 4, -.45); wallMesh.receiveShadow = true; scene.add(wallMesh);
    let brick = null;

    const root = new THREE.Group(); scene.add(root);
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x2a1c0c, emissive: 0xffa733, emissiveIntensity: 0, roughness: .4 });
    const warm = []; for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffb454, 0, 4.5, 2); warm.push(l); scene.add(l); }
    const spots = []; for (let i = 0; i < 4; i++) { const s = new THREE.SpotLight(0xffd9a0, 0, 7, .5, .6, 1.5); s.target = new THREE.Object3D(); scene.add(s, s.target); spots.push(s); }

    let parts = [], P = null, t = 1, plotK = 1, Wm = 2.4, Hm = 2.6;
    let az = opts.az ?? -.35, pol = opts.pol ?? .12, zoom = 1, raf = 0, anim = 0;

    function clear() {
      for (const p of parts) { root.remove(p.g); if (p.ghost) { root.remove(p.ghost); p.ghost.material.dispose(); p.ghost.geometry.dispose(); } p.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
      parts = [];
    }
    function setParams(p, animate) {
      P = p; Wm = +p.W / 100; Hm = +p.H / 100; clear();
      const metal = new THREE.MeshStandardMaterial({ color: METAL[p.metal], roughness: .45, metalness: .5 });
      const wood = new THREE.MeshStandardMaterial({ color: WOOD[p.wood], roughness: .7 });
      const D = .38, post = .035, bays = Math.max(1, Math.round(p.W / 90)), bw = Wm / bays;
      const ghostMat = () => new THREE.LineBasicMaterial({ color: 0xc9a46a, transparent: true, opacity: 0 });
      const add = (geo, mat, x, y, z, kind, win, i = 0, n = 1, shadow = true) => {
        const g = new THREE.Group(), m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; g.add(m); g.position.set(x, y, z); root.add(g);
        let ghost = null;
        if (kind !== 'glow') { ghost = new THREE.LineSegments(new THREE.EdgesGeometry(geo), ghostMat()); ghost.position.set(x, y, z); root.add(ghost); }
        const len = win[1] - win[0], a = win[0] + (n > 1 ? .6 * len * i / (n - 1) : 0);
        parts.push({ g, ghost, kind, base: g.position.clone(), a, b: a + len * .4 });
      };
      const bar = (w, h, d) => new THREE.BoxGeometry(w, h, d);
      const upright = (x, z) => { const geo = bar(post, Hm, post); geo.translate(0, Hm / 2, 0); return [geo, x, 0, z]; };

      // uprights, front and back
      let ui = 0; const un = (bays + 1) * 2;
      for (let i = 0; i <= bays; i++) for (const z of [D / 2, -D / 2]) {
        const [geo, x, y] = upright(-Wm / 2 + bw * i, z); add(geo, metal, x, y, z, 'rise', T.A, ui++, un);
      }
      if (p.sys === 'askilik') {
        for (const z of [D / 2, -D / 2]) add(bar(Wm, .03, .03), metal, 0, Hm, z, 'slide', T.B, z > 0 ? 0 : 1, 2);
        add(new THREE.CylinderGeometry(.013, .013, Wm, 12).rotateZ(Math.PI / 2), metal, 0, Math.min(1.65, Hm - .4), 0, 'slide', T.B, 2, 3);
        add(bar(Wm, .035, D), wood, 0, Hm - .3, 0, 'drop', T.C, 0, 3);
        add(bar(Wm, .035, D), wood, 0, .35, 0, 'drop', T.C, 1, 3);
        const barY = Math.min(1.65, Hm - .4), per = Math.max(3, Math.round(bw / .17)); let k = 0; const total = bays * per;
        for (let i = 0; i < bays; i++) for (let j = 0; j < per; j++) {
          const x = -Wm / 2 + bw * (i + (j + .5) / per), col = HANG[(i + j) % 4];
          const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .8 }), hg = new THREE.Group();
          const l = new THREE.Mesh(bar(.2, .012, .012), mat); l.rotation.z = .42; l.position.set(-.09, -.04, 0);
          const r = new THREE.Mesh(bar(.2, .012, .012), mat); r.rotation.z = -.42; r.position.set(.09, -.04, 0);
          const hk = new THREE.Mesh(bar(.008, .06, .008), metal); hk.position.y = .03;
          hg.add(l, r, hk); [l, r, hk].forEach(o => { o.castShadow = true; });
          hg.position.set(x, barY - .06, 0); root.add(hg);
          parts.push({ g: hg, ghost: null, kind: 'drop', base: hg.position.clone(), a: T.C[0] + .6 * (T.C[1] - T.C[0]) * (k++) / total, b: T.C[1] });
        }
        if (p.light === 'led') for (let i = 1; i < bays; i++) add(bar(.012, Hm - .2, .012), ledMat, -Wm / 2 + bw * i, Hm / 2, D / 2 + .02, 'glow', T.L, 0, 1, false);
      } else if (p.sys === 'raf') {
        const n = Math.min(6, Math.max(3, Math.round(p.H / 55)));
        for (let k = 0; k < n; k++) {
          const y = .2 + (Hm - .4) * k / (n - 1);
          add(bar(Wm, .035, D), wood, 0, y, 0, 'slide', T.B, k, n);
          if (p.light === 'led') add(bar(Wm - .1, .01, .02), ledMat, 0, y - .03, D / 2 - .03, 'glow', T.L, 0, 1, false);
        }
        for (const z of [D / 2, -D / 2]) add(bar(Wm, .03, .03), metal, 0, Hm, z, 'slide', T.B, 0, 2);
      } else {
        const rows = Math.max(3, Math.round(p.H / 50)), bh = Hm / rows;
        for (let j = 0; j <= rows; j++) add(bar(Wm, .025, .03), metal, 0, bh * j, D / 2, 'slide', T.B, j, rows + 1);
        let c = 0, boxes = [];
        for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) if ((i * 3 + j * 5) % 4 === 0) boxes.push([i, j]);
        boxes.forEach(([i, j], idx) => {
          const cx = -Wm / 2 + bw * (i + .5), cy = bh * (j + .5), w = bw - .05, h = bh - .05, th = .025;
          const bx = new THREE.Group();
          [[w, th, D, 0, h / 2 - th / 2], [w, th, D, 0, -h / 2 + th / 2], [th, h, D, -w / 2 + th / 2, 0], [th, h, D, w / 2 - th / 2, 0]].forEach(([a, b, d, x, y]) => {
            const m = new THREE.Mesh(bar(a, b, d), wood); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; bx.add(m);
          });
          bx.position.set(cx, cy, 0); root.add(bx);
          parts.push({ g: bx, ghost: null, kind: 'pop', base: bx.position.clone(), a: T.C[0] + .6 * (T.C[1] - T.C[0]) * idx / Math.max(1, boxes.length - 1), b: T.C[1] });
          if (p.light === 'led') add(bar(w - .08, .01, .02), ledMat, cx, cy + h / 2 - th - .01, D / 2 - .03, 'glow', T.L, 0, 1, false);
        });
      }
      // spot rail
      if (p.light === 'spot') {
        add(bar(Wm + .3, .025, .025), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .5 }), 0, Hm + .12, D / 2 + .05, 'slide', T.B, 0, 1);
        for (let i = 0; i < bays; i++) add(new THREE.CylinderGeometry(.035, .05, .11, 14), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .5 }), -Wm / 2 + bw * (i + .5), Hm + .06, D / 2 + .05, 'pop', T.L, i, bays);
      }
      // lights
      warm.forEach((l, i) => { l.position.set(-Wm * .25 + Wm * .5 * i, Hm * .5, D / 2 + .5); l.userData.on = p.light === 'led'; l.visible = l.userData.on; });
      spots.forEach((s, i) => { const on = p.light === 'spot' && i < bays; s.userData.on = on; s.visible = on; if (on) { const x = -Wm / 2 + bw * (i + .5); s.position.set(x, Hm + .1, D / 2 + .05); s.target.position.set(x, Hm * .35, -.3); s.target.updateMatrixWorld(); } });
      // wall
      if (p.wall === 'tugla') { brick = brick || brickTexture(THREE); wallMat.map = brick; wallMat.color.set(0xffffff); }
      else { wallMat.map = null; wallMat.color.set(opts.wallOverride ?? WALL[p.wall] ?? 0xe4e0d8); }
      wallMat.needsUpdate = true; resize();
      try { renderer.compile(scene, camera); } catch (e) { /* first frame compiles instead */ }
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(); else apply(opts.fixedT ?? 1);
    }

    function apply(tt) {
      t = tt; const plan = Math.max(.6, seg(t, 0, .06)) * plotK, led = ease(seg(t, T.L[0], T.L[1]));
      for (const p of parts) {
        const k = ease(seg(t, p.a, p.b)); p.g.visible = k > .001;
        if (p.kind === 'rise') p.g.scale.y = Math.max(k, .001);
        else if (p.kind === 'drop') p.g.position.y = p.base.y + (1 - k) * .9;
        else if (p.kind === 'slide') p.g.position.x = p.base.x - (1 - k) * 1.4;
        else if (p.kind === 'pop') p.g.scale.setScalar(Math.max(k, .001));
        else if (p.kind === 'glow') p.g.visible = true;
        if (p.ghost) { p.ghost.material.opacity = plan * (1 - k) * .9; p.ghost.visible = p.ghost.material.opacity > .01; }
      }
      const on = P && P.light !== 'yok' ? led : 0;
      ledMat.emissiveIntensity = (P?.light === 'led' ? led : 0) * 2.4;
      warm.forEach(l => { l.intensity = l.userData.on ? led * 2.2 : 0; });
      spots.forEach(s => { s.intensity = s.userData.on ? led * 14 : 0; });
      hemi.intensity = opts.dim ? .95 - .6 * on : .8;
      key.intensity = opts.dim ? 1.6 - 1.0 * on : 1.5;
      schedule();
    }
    function play() {
      cancelAnimationFrame(anim); const t0 = performance.now();
      const step = now => { const k = clamp((now - t0) / 1800); apply(.2 + .8 * ease(k)); if (k < 1) anim = requestAnimationFrame(step); };
      anim = requestAnimationFrame(step);
    }

    function place() {
      const aspect = camera.aspect, tgt = new THREE.Vector3(0, Hm * .48, 0);
      let dist = (Math.max(Wm, Hm * 1.2) * 1.5 * (opts.distMul || 1) + 1.1) / zoom;
      if (aspect < 1.3) dist *= Math.pow(1.3 / aspect, .6);
      if (opts.shiftX && aspect > 1.3) tgt.x = -opts.shiftX * dist * .5;
      camera.position.set(tgt.x + dist * Math.sin(az) * Math.cos(pol), tgt.y + dist * Math.sin(pol), dist * Math.cos(az) * Math.cos(pol));
      camera.lookAt(tgt);
    }
    function render() { raf = 0; place(); renderer.render(scene, camera); }
    function schedule() { if (!raf) raf = requestAnimationFrame(render); }
    function resize() {
      const r = canvas.parentElement.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); schedule();
    }
    new ResizeObserver(resize).observe(canvas.parentElement);

    return {
      setParams, setT: apply, resize,
      setView(v) { if (v.az != null) az = v.az; if (v.pol != null) pol = v.pol; if (v.zoom != null) zoom = v.zoom; schedule(); },
      get view() { return { az, pol, zoom }; },
      setPlot(k) { plotK = k; apply(t); },
      project(x, y, z) {
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: (v.x * .5 + .5) * canvas.clientWidth, y: (-v.y * .5 + .5) * canvas.clientHeight, ok: v.z < 1 };
      },
      get t() { return t; },
      setBg(c) { bg.set(c); schedule(); }, setFloor(c) { floor.material.color.set(c); schedule(); }
    };
  }
  window.Wall3D = { create, ease, seg, clamp };
})();
