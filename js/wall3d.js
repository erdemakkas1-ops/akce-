// Akçe: the wall system in 3D (three.js r158, global THREE). Shared by the scroll film and the design tool.
// Realism: image-based lighting from a small studio built in code, procedural wood / concrete / plaster
// textures, bevelled edges that catch the light, contact shadows, glowing LEDs, weld heat and sparks.
// setT(t) (0..1) plays the whole assembly:
//   0–.05 gold plan lines · .24–.34 uprights tilt up · .32–.46 rails and shelves slide in
//   · .52–.74 wood and hangers · .78–.94 the lights come on. setT(1) is the finished system.
(() => {
  const METAL = { siyah: 0x1b1b1d, antrasit: 0x3c4046, bronz: 0x7a5a38 };
  const WOOD = { mese: 0xc9a26b, ceviz: 0x6b4630, beyaz: 0xe9e5dc };
  const WALL = { beyaz: 0xe4e0d8, gri: 0x7d8085, tugla: 0x9a5a44 };
  const HANG = [0xd9d3c7, 0xb9704f, 0x6e7c6a, 0xc9b79a];
  const T = { A: [.24, .34], B: [.32, .46], C: [.52, .74], L: [.78, .94] };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => x * x * (3 - 2 * x);
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const canvasTex = (THREE, size, paint, srgb = true, repeat = [1, 1]) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const speckle = (g, s, amt) => {
    const im = g.getImageData(0, 0, s, s), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  };
  const hex = n => '#' + n.toString(16).padStart(6, '0');

  function brickTexture(THREE) {
    return canvasTex(THREE, 256, (g, s) => {
      g.fillStyle = '#6a3b2e'; g.fillRect(0, 0, s, s);
      for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) {
        const x = k * 64 + (r % 2 ? 32 : 0), y = r * 16, sh = 128 + Math.floor(rnd() * 60);
        g.fillStyle = `rgb(${sh + 20},${Math.round(sh * .5)},${Math.round(sh * .38)})`; g.fillRect(x + 2, y + 2, 60, 12);
      }
      speckle(g, s, 18);
    }, true, [8, 5]);
  }
  const woodTexture = (THREE, color) => canvasTex(THREE, 256, (g, s) => {
    g.fillStyle = hex(color); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 320; i++) {
      const y = rnd() * s, h = .5 + rnd() * 2.2, a = .03 + rnd() * .09;
      g.fillStyle = rnd() > .45 ? `rgba(40,22,8,${a})` : `rgba(255,240,215,${a * .8})`; g.fillRect(0, y, s, h);
    }
    for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(40,22,8,.1)'; g.lineWidth = 1; g.beginPath(); const y = rnd() * s; g.moveTo(0, y); g.bezierCurveTo(s * .3, y + 10, s * .6, y - 10, s, y + 4); g.stroke(); }
    speckle(g, s, 8);
  }, true, [1.3, 1.3]);
  const concreteTexture = (THREE, base, rep, blotch = .02) => canvasTex(THREE, 512, (g, s) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * s, y = rnd() * s, r = 40 + rnd() * 110, c = rnd() > .5 ? '255,255,255' : '0,0,0';
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${blotch})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    speckle(g, s, 16);
  }, true, rep);
  const metalRough = THREE => canvasTex(THREE, 128, (g, s) => {
    g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${.03 + rnd() * .06})`; g.fillRect(0, rnd() * s, s, 1 + rnd() * 2); }
    speckle(g, s, 16);
  }, false, [2, 2]);
  const blobTexture = (THREE, inner) => canvasTex(THREE, 128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    r.addColorStop(0, `rgba(${inner},1)`); r.addColorStop(1, `rgba(${inner},0)`); g.fillStyle = r; g.fillRect(0, 0, s, s);
  }, true);

  // a small studio, rendered once into a prefiltered environment map
  function makeEnv(THREE, renderer, bright) {
    const sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.BoxGeometry(14, 6.5, 14).translate(0, 3.25, 0), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: bright ? 0xcfcac1 : 0x232b3d })));
    const panel = (w, h, x, y, z, rx, ry, k, col = 0xffffff) => {
      const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }); m.color.multiplyScalar(k);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); sc.add(p);
    };
    for (let i = -1; i <= 1; i++) panel(3.2, .35, 0, 6.4, i * 3.6, Math.PI / 2, 0, bright ? 22 : 38);
    panel(3.6, 2.4, -6.9, 2.6, -1, 0, Math.PI / 2, bright ? 16 : 22, 0xcfe0ff);
    panel(5, 2, 2, 3, 6.9, 0, 0, bright ? 5 : 3);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, .035); pm.dispose();
    return rt.texture;
  }

  function create(canvas, opts = {}) {
    const THREE = window.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.25 : 1.5)); // shadows make 2x too costly for a scrubbed scene
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposure || 1;
    const scene = new THREE.Scene(), bg = new THREE.Color(opts.bg ?? 0xe9e4da);
    scene.background = bg; scene.fog = new THREE.Fog(bg, 10, 26);
    scene.environment = makeEnv(THREE, renderer, !opts.dim);
    const camera = new THREE.PerspectiveCamera(32, 1, .05, 60);
    const ENV = opts.envIntensity ?? (opts.dim ? .9 : .7);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8478, .35); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1de, 2.2); key.position.set(-3, 5.5, 4);
    key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.bias = -.0003; key.shadow.normalBias = .02; key.shadow.radius = 5;
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -2.5, near: 1, far: 14 });
    scene.add(key);

    const floorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .62, metalness: 0, envMapIntensity: ENV * .6 });
    floorMat.map = concreteTexture(THREE, opts.floorTone ?? 0xb7b1a6, [9, 6]); floorMat.bumpMap = floorMat.map; floorMat.bumpScale = .25;
    if (opts.floor != null) floorMat.color.set(opts.floor);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), floorMat); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const plaster = concreteTexture(THREE, 0xdcd8d0, [5, 3], .008);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92, map: plaster, bumpMap: plaster, bumpScale: .12, envMapIntensity: ENV * .5 });
    const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, opts.ceiling ? 3.3 : 8), wallMat); wallMesh.position.set(0, opts.ceiling ? 1.65 : 4, -.45); wallMesh.receiveShadow = true; scene.add(wallMesh);
    if (opts.ceiling) {
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: 0x252f48, roughness: .9, envMapIntensity: .3 }));
      ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.3; scene.add(ceil);
    }
    let brick = null;

    const root = new THREE.Group(); scene.add(root);
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x2a1c0c, emissive: 0xffa733, emissiveIntensity: 0, roughness: .4 });
    const glowTex = canvasTex(THREE, 64, (g, s) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,100,1)'); r.addColorStop(.35, 'rgba(255,150,50,.35)'); r.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const warm = []; for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffb454, 0, 4.5, 2); warm.push(l); scene.add(l); }
    const spots = []; for (let i = 0; i < 4; i++) { const s = new THREE.SpotLight(0xffd9a0, 0, 7, .5, .6, 1.5); s.target = new THREE.Object3D(); scene.add(s, s.target); spots.push(s); }
    const metalRoughTex = metalRough(THREE), woodTex = {};
    const contactTex = blobTexture(THREE, '0,0,0');
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: .55, depthWrite: false }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = .003; scene.add(contact);
    const wallAO = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: .35, depthWrite: false }));
    wallAO.position.z = -.447; scene.add(wallAO);
    const sparkGeo = new THREE.BufferGeometry(), N_SPARK = 90;
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_SPARK * 3), 3));
    const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffa040, size: .03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sparkPts.frustumCulled = false; scene.add(sparkPts);
    let sparks = [], glows = [];

    let parts = [], P = null, t = 1, plotK = 1, Wm = 2.4, Hm = 2.6;
    let view = { az: opts.az ?? -.35, pol: opts.pol ?? .12, zoom: 1, tx: 0, ty: null, fov: 32 }, raf = 0, anim = 0;

    const disposeMat = m => { if (m.userData?.own) m.dispose(); };
    function clear() {
      for (const p of parts) {
        root.remove(p.g); if (p.ghost) { root.remove(p.ghost); p.ghost.material.dispose(); p.ghost.geometry.dispose(); }
        p.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) disposeMat(o.material); });
      }
      glows.forEach(s => { root.remove(s); s.material.dispose(); }); glows = []; parts = []; sparks = [];
    }
    function rbox(w, h, d, r) {
      r = Math.min(r, w / 2.4, h / 2.4, d / 2.4);
      const sh = new THREE.Shape(); const x = (w - 2 * r) / 2, y = (h - 2 * r) / 2;
      sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1, steps: 1 });
      g.center(); return g;
    }

    function setParams(p, animate) {
      P = p; Wm = +p.W / 100; Hm = +p.H / 100; clear();
      const metalBase = new THREE.MeshStandardMaterial({ color: METAL[p.metal], roughness: 1, roughnessMap: metalRoughTex, metalness: .85, envMapIntensity: ENV * 1.3 });
      const wood = (woodTex[p.wood] ||= woodTexture(THREE, WOOD[p.wood]));
      const woodMat = new THREE.MeshStandardMaterial({ map: wood, bumpMap: wood, bumpScale: .4, roughness: .62, envMapIntensity: ENV * .7 });
      const hotMetal = () => { const m = metalBase.clone(); m.emissive = new THREE.Color(0xd2450c); m.emissiveIntensity = 0; m.userData.own = true; return m; };
      const D = .38, post = .035, bays = Math.max(1, Math.round(p.W / 90)), bw = Wm / bays;
      const ghostMat = () => new THREE.LineBasicMaterial({ color: 0xc9a46a, transparent: true, opacity: 0 });
      const rails = [];
      // spec: { geo, ghostGeo }; kind: tilt (uprights), slide, drop, pop, glow
      const add = (spec, mat, x, y, z, kind, win, i = 0, n = 1, o = {}) => {
        const g = new THREE.Group(), m = new THREE.Mesh(spec.geo, mat); m.castShadow = !o.noShadow; m.receiveShadow = true; g.add(m); g.position.set(x, y, z); root.add(g);
        let ghost = null;
        if (kind !== 'glow') { ghost = new THREE.LineSegments(new THREE.EdgesGeometry(spec.ghostGeo || spec.geo), ghostMat()); ghost.position.set(x, y, z); root.add(ghost); if (spec.pivot) ghost.geometry.translate(0, spec.pivot, 0); }
        const len = win[1] - win[0], a = win[0] + (n > 1 ? .6 * len * i / (n - 1) : 0);
        const part = { g, ghost, kind, base: g.position.clone(), a, b: a + len * .4, hot: o.hot ? mat : null, mat };
        parts.push(part); return part;
      };
      const solid = (w, h, d, r = .006) => ({ geo: rbox(w, h, d, r), ghostGeo: new THREE.BoxGeometry(w, h, d) });
      const upSpec = () => { const geo = rbox(post, Hm, post, .006).translate(0, Hm / 2, 0); const gg = new THREE.BoxGeometry(post, Hm, post).translate(0, Hm / 2, 0); return { geo, ghostGeo: gg }; };
      const upXs = []; for (let i = 0; i <= bays; i++) upXs.push(-Wm / 2 + bw * i);

      // uprights, front and back (they tilt up from the floor)
      let ui = 0; const un = (bays + 1) * 2;
      for (const z of [-D / 2, D / 2]) for (const x of upXs) { const pt = add(upSpec(), hotMetal(), x, 0, z, 'tilt', T.A, ui++, un, { hot: true }); pt.tiltDir = 1; }
      const addRail = (w, h, d, y, z, i, n, mat = null, cyl = false) => {
        const part = cyl
          ? add({ geo: new THREE.CylinderGeometry(.013, .013, w, 16).rotateZ(Math.PI / 2) }, mat || hotMetal(), 0, y, z, 'slide', T.B, i, n, { hot: !mat })
          : add(solid(w, h, d), mat || hotMetal(), 0, y, z, 'slide', T.B, i, n, { hot: !mat });
        rails.push({ y, z, b: part.b }); return part;
      };

      if (p.sys === 'askilik') {
        const barY = Math.min(1.65, Hm - .4);
        addRail(Wm, .03, .03, Hm, D / 2, 0, 3); addRail(Wm, .03, .03, Hm, -D / 2, 1, 3); addRail(Wm, 0, 0, barY, 0, 2, 3, null, true);
        add(solid(Wm, .035, D, .008), woodMat, 0, Hm - .3, 0, 'drop', T.C, 0, 3);
        add(solid(Wm, .035, D, .008), woodMat, 0, .35, 0, 'drop', T.C, 1, 3);
        const per = Math.max(3, Math.round(bw / .17)); let k = 0; const total = bays * per;
        const hanger = (col) => {
          const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .85 }); mat.userData.own = true; return mat;
        };
        for (let i = 0; i < bays; i++) for (let j = 0; j < per; j++) {
          const x = -Wm / 2 + bw * (i + (j + .5) / per), hg = new THREE.Group(), mat = hanger(HANG[(i + j) % 4]);
          const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .012, .012), mat); l.rotation.z = .42; l.position.set(-.09, -.04, 0);
          const r = new THREE.Mesh(new THREE.BoxGeometry(.2, .012, .012), mat); r.rotation.z = -.42; r.position.set(.09, -.04, 0);
          const sleeve = new THREE.Mesh(new THREE.BoxGeometry(.3, .26, .03), mat); sleeve.position.set(0, -.19, 0); sleeve.material = mat;
          const hk = new THREE.Mesh(new THREE.BoxGeometry(.008, .06, .008), metalBase); hk.position.y = .03;
          hg.add(l, r, sleeve, hk); [l, r, sleeve, hk].forEach(o => { o.castShadow = true; });
          hg.position.set(x, barY - .06, 0); root.add(hg);
          parts.push({ g: hg, ghost: null, kind: 'drop', base: hg.position.clone(), a: T.C[0] + .6 * (T.C[1] - T.C[0]) * (k++) / total, b: T.C[1] });
        }
        if (p.light === 'led') for (let i = 1; i < bays; i++) add({ geo: new THREE.BoxGeometry(.012, Hm - .2, .012) }, ledMat, -Wm / 2 + bw * i, Hm / 2, D / 2 + .02, 'glow', T.L, 0, 1, { noShadow: true });
      } else if (p.sys === 'raf') {
        const n = Math.min(6, Math.max(3, Math.round(p.H / 55)));
        for (let k = 0; k < n; k++) {
          const y = .2 + (Hm - .4) * k / (n - 1);
          add(solid(Wm, .035, D, .008), woodMat, 0, y, 0, 'slide', T.B, k, n);
          if (p.light === 'led') add({ geo: new THREE.BoxGeometry(Wm - .1, .01, .02) }, ledMat, 0, y - .03, D / 2 - .03, 'glow', T.L, 0, 1, { noShadow: true });
        }
        addRail(Wm, .03, .03, Hm, D / 2, 0, 2); addRail(Wm, .03, .03, Hm, -D / 2, 1, 2);
      } else {
        const rows = Math.max(3, Math.round(p.H / 50)), bh = Hm / rows;
        for (let j = 0; j <= rows; j++) addRail(Wm, .025, .03, bh * j, D / 2, j, rows + 1);
        const boxes = [];
        for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) if ((i * 3 + j * 5) % 4 === 0) boxes.push([i, j]);
        boxes.forEach(([i, j], idx) => {
          const cx = -Wm / 2 + bw * (i + .5), cy = bh * (j + .5), w = bw - .05, h = bh - .05, th = .025;
          const bx = new THREE.Group();
          [[w, th, D, 0, h / 2 - th / 2], [w, th, D, 0, -h / 2 + th / 2], [th, h, D, -w / 2 + th / 2, 0], [th, h, D, w / 2 - th / 2, 0]].forEach(([a, b, d, x, y]) => {
            const m = new THREE.Mesh(rbox(a, b, d, .005), woodMat); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; bx.add(m);
          });
          bx.position.set(cx, cy, 0); root.add(bx);
          parts.push({ g: bx, ghost: null, kind: 'front', base: bx.position.clone(), a: T.C[0] + .6 * (T.C[1] - T.C[0]) * idx / Math.max(1, boxes.length - 1), b: T.C[1] });
          if (p.light === 'led') add({ geo: new THREE.BoxGeometry(w - .08, .01, .02) }, ledMat, cx, cy + h / 2 - th - .01, D / 2 - .03, 'glow', T.L, 0, 1, { noShadow: true });
        });
      }
      if (p.light === 'spot') {
        const dark = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .5, metalness: .6 }); dark.userData.own = true;
        add(solid(Wm + .3, .025, .025), dark, 0, Hm + .12, D / 2 + .05, 'slide', T.B, 0, 1);
        for (let i = 0; i < bays; i++) add({ geo: new THREE.CylinderGeometry(.035, .05, .11, 16) }, dark, -Wm / 2 + bw * (i + .5), Hm + .06, D / 2 + .05, 'pop', T.L, i, bays);
      }
      // weld sparks at the joints, each a function of film time
      const joints = []; rails.forEach(r => upXs.forEach(x => joints.push([x, r.y, r.z, r.b])));
      sparks = []; for (let s = 0; s < N_SPARK && joints.length; s++) {
        const j = joints[Math.floor(rnd() * joints.length)];
        sparks.push({ x: j[0], y: j[1], z: j[2], tb: j[3] + (rnd() - .5) * .012, vx: (rnd() - .5) * .7, vy: rnd() * .5 + .1, vz: rnd() * .6 });
      }
      // glow halos at the LEDs
      const gl = parts.filter(q => q.kind === 'glow').slice(0, 10);
      gl.forEach(q => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(.7); sp.position.copy(q.base); root.add(sp); glows.push(sp); });
      // contact shadow and wall occlusion behind the system
      contact.scale.set(Wm + .5, D + .8, 1); contact.position.z = 0; contact.rotation.z = 0;
      wallAO.scale.set(Wm + .7, Hm + .5, 1); wallAO.position.y = Hm / 2;
      // lights
      warm.forEach((l, i) => { l.position.set(-Wm * .25 + Wm * .5 * i, Hm * .5, D / 2 + .5); l.userData.on = p.light === 'led'; l.visible = l.userData.on; });
      spots.forEach((s, i) => { const on = p.light === 'spot' && i < bays; s.userData.on = on; s.visible = on; if (on) { const x = -Wm / 2 + bw * (i + .5); s.position.set(x, Hm + .1, D / 2 + .05); s.target.position.set(x, Hm * .35, -.3); s.target.updateMatrixWorld(); } });
      // wall
      if (p.wall === 'tugla') { brick = brick || brickTexture(THREE); wallMat.map = brick; wallMat.bumpMap = brick; wallMat.color.set(0xffffff); }
      else { wallMat.map = plaster; wallMat.bumpMap = plaster; wallMat.color.set(opts.wallOverride ?? WALL[p.wall] ?? 0xe4e0d8); }
      wallMat.needsUpdate = true; resize();
      try { renderer.compile(scene, camera); } catch (e) { /* first frame compiles instead */ }
      if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) play(); else apply(opts.fixedT ?? 1);
    }

    function apply(tt) {
      t = tt; const plan = Math.max(.6, seg(t, 0, .06)) * plotK, led = ease(seg(t, T.L[0], T.L[1]));
      for (const p of parts) {
        const k = seg(t, p.a, p.b), e = ease(k); p.g.visible = k > .001;
        if (p.kind === 'tilt') p.g.rotation.x = p.tiltDir * (1 - easeOut(k)) * (Math.PI / 2);
        else if (p.kind === 'drop') p.g.position.y = p.base.y + (1 - e) * .9;
        else if (p.kind === 'slide') p.g.position.x = p.base.x - (1 - easeOut(k)) * 1.4;
        else if (p.kind === 'front') { p.g.position.z = p.base.z + (1 - easeOut(k)) * 1.2; p.g.rotation.y = (1 - easeOut(k)) * .5; }
        else if (p.kind === 'pop') p.g.scale.setScalar(Math.max(e, .001));
        else if (p.kind === 'glow') p.g.visible = true;
        if (p.hot) p.hot.emissiveIntensity = k > .001 ? (1 - seg(t, p.b, p.b + .06)) * 1.0 : 0;
        if (p.ghost) { p.ghost.material.opacity = plan * (1 - e) * .9; p.ghost.visible = p.ghost.material.opacity > .01; if (p.kind === 'tilt') { p.ghost.visible = p.ghost.visible && k < .999; } }
      }
      const on = P && P.light !== 'yok' ? led : 0;
      ledMat.emissiveIntensity = (P?.light === 'led' ? led : 0) * 2.6;
      glows.forEach(s => { s.material.opacity = led * .55; });
      warm.forEach(l => { l.intensity = l.userData.on ? led * 2.2 : 0; });
      spots.forEach(s => { s.intensity = s.userData.on ? led * 14 : 0; });
      hemi.intensity = opts.dim ? .5 - .3 * on : .35;
      key.intensity = opts.dim ? 2.2 - 1.5 * on : 2.2;
      renderer.toneMappingExposure = (opts.exposure || 1) * (opts.dim ? 1 + .15 * on : 1);
      // sparks
      const pos = sparkGeo.attributes.position.array;
      for (let i = 0; i < N_SPARK; i++) {
        const s = sparks[i], a = s ? (t - s.tb) / .03 : -1;
        if (!s || a < 0 || a > 1) { pos[i * 3 + 1] = -20; continue; }
        pos[i * 3] = s.x + s.vx * a * .5; pos[i * 3 + 1] = s.y + s.vy * a * .5 - 2.6 * a * a * .3; pos[i * 3 + 2] = s.z + s.vz * a * .5;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      schedule();
    }
    function play() {
      cancelAnimationFrame(anim); const t0 = performance.now();
      const step = now => { const k = clamp((now - t0) / 1800); apply(.2 + .8 * ease(k)); if (k < 1) anim = requestAnimationFrame(step); };
      anim = requestAnimationFrame(step);
    }

    function place() {
      const aspect = camera.aspect, ty = view.ty ?? Hm * .48, tgt = new THREE.Vector3(view.tx, ty, 0);
      let dist = (Math.max(Wm, Hm * 1.2) * 1.5 * (opts.distMul || 1) + 1.1) / view.zoom;
      if (aspect < 1.3) dist *= Math.pow(1.3 / aspect, .6);
      if (opts.shiftX && aspect > 1.3) tgt.x += -opts.shiftX * dist * .5 * Math.min(1, view.zoom);
      if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
      camera.position.set(tgt.x + dist * Math.sin(view.az) * Math.cos(view.pol), ty + dist * Math.sin(view.pol), dist * Math.cos(view.az) * Math.cos(view.pol));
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
      setView(v) { Object.assign(view, v); schedule(); },
      get view() { return { ...view }; },
      setPlot(k) { plotK = k; apply(t); },
      project(x, y, z) {
        place(); camera.updateMatrixWorld();
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: (v.x * .5 + .5) * canvas.clientWidth, y: (-v.y * .5 + .5) * canvas.clientHeight, ok: v.z < 1 };
      },
      get t() { return t; },
      setBg(c) { bg.set(c); schedule(); }, setFloor(c) { floor.material.color.set(c); schedule(); }
    };
  }
  window.Wall3D = { create, ease, seg, clamp };
})();
