// Akçe: shared three.js helpers (three.js r158, global THREE) for the scroll film and the kitchen designer:
// procedural PBR textures, a studio environment map, bevelled boxes, and a stage with adaptive resolution.
(() => {
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = x => x * x * (3 - 2 * x);
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const easeOutBack = x => { const c1 = 1.2, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const lite = (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || innerWidth <= 760;

  const canvasTex = (size, paint, srgb = true, repeat = [1, 1]) => {
    const THREE = window.THREE, c = document.createElement('canvas'); c.width = c.height = size;
    paint(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 4; return t;
  };
  const speckle = (g, s, amt) => {
    const im = g.getImageData(0, 0, s, s), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const n = (rnd() - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  };
  const blotches = (g, s, n, alpha, rmin, rmax) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * s, y = rnd() * s, r = rmin + rnd() * (rmax - rmin), c = rnd() > .5 ? '255,255,255' : '0,0,0';
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c},${alpha})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  const cache = {};
  const memo = (key, make) => cache[key] || (cache[key] = make());
  const tex = {
    // grayscale grain, tinted by the material colour
    wood: (rx = 1.3, ry = 1.3) => memo(`wood${rx}|${ry}`, () => canvasTex(256, (g, s) => {
      g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 340; i++) { const y = rnd() * s, h = .5 + rnd() * 2.2, a = .04 + rnd() * .12; g.fillStyle = rnd() > .4 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * .8})`; g.fillRect(0, y, s, h); }
      for (let i = 0; i < 7; i++) { g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; g.beginPath(); const y = rnd() * s; g.moveTo(0, y); g.bezierCurveTo(s * .3, y + 12, s * .6, y - 12, s, y + 5); g.stroke(); }
      speckle(g, s, 8);
    }, true, [rx, ry])),
    concrete: (base, rep, blotch = .02) => memo(`conc${base}|${rep}|${blotch}`, () => canvasTex(512, (g, s) => { g.fillStyle = hex(base); g.fillRect(0, 0, s, s); blotches(g, s, 70, blotch, 40, 150); speckle(g, s, 16); }, true, rep)),
    marble: (rx = 1, ry = 1) => memo(`marble${rx}|${ry}`, () => canvasTex(512, (g, s) => {
      g.fillStyle = '#eceae6'; g.fillRect(0, 0, s, s); blotches(g, s, 40, .035, 60, 200);
      for (let i = 0; i < 9; i++) {
        let x = rnd() * s, y = 0; g.strokeStyle = `rgba(90,92,98,${.14 + rnd() * .28})`; g.lineWidth = .6 + rnd() * 1.8; g.beginPath(); g.moveTo(x, y);
        while (y < s) { x += (rnd() - .5) * 60; y += 30 + rnd() * 40; g.lineTo(x, y); } g.stroke();
      }
      speckle(g, s, 6);
    }, true, [rx, ry])),
    granite: (rx = 1, ry = 1) => memo(`gran${rx}|${ry}`, () => canvasTex(512, (g, s) => {
      g.fillStyle = '#1b1b1e'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() > .5 ? `rgba(255,255,255,${.04 + rnd() * .16})` : `rgba(0,0,0,.4)`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2.2, 1 + rnd() * 2.2); }
      speckle(g, s, 8);
    }, true, [rx, ry])),
    quartz: (rx = 1, ry = 1) => memo(`quartz${rx}|${ry}`, () => canvasTex(512, (g, s) => {
      g.fillStyle = '#e5e2db'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 3200; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.5)' : `rgba(120,115,105,${.1 + rnd() * .2})`; g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 1.6, 1 + rnd() * 1.6); }
      speckle(g, s, 6);
    }, true, [rx, ry])),
    travertine: (rx = 1, ry = 1) => memo(`trav${rx}|${ry}`, () => canvasTex(512, (g, s) => {
      g.fillStyle = '#d8c8ac'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 90; i++) { const y = rnd() * s, h = 1 + rnd() * 5; g.fillStyle = rnd() > .5 ? `rgba(150,115,70,${.05 + rnd() * .12})` : `rgba(255,248,230,${.08 + rnd() * .15})`; g.fillRect(0, y, s, h); }
      for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(110,80,45,.28)'; g.fillRect(rnd() * s, rnd() * s, 2 + rnd() * 6, 1 + rnd() * 2); }
      speckle(g, s, 9);
    }, true, [rx, ry])),
    brick: () => memo('brick', () => canvasTex(256, (g, s) => {
      g.fillStyle = '#6a3b2e'; g.fillRect(0, 0, s, s);
      for (let r = 0; r < 16; r++) for (let k = -1; k < 5; k++) { const x = k * 64 + (r % 2 ? 32 : 0), y = r * 16, sh = 128 + Math.floor(rnd() * 60); g.fillStyle = `rgb(${sh + 20},${Math.round(sh * .5)},${Math.round(sh * .38)})`; g.fillRect(x + 2, y + 2, 60, 12); }
      speckle(g, s, 18);
    }, true, [8, 5])),
    metalRough: () => memo('mrough', () => canvasTex(128, (g, s) => {
      g.fillStyle = '#6e6e6e'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},${.03 + rnd() * .06})`; g.fillRect(0, rnd() * s, s, 1 + rnd() * 2); }
      speckle(g, s, 16);
    }, false, [2, 2])),
    blob: () => memo('blob', () => canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(0,0,0,1)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); })),
    glow: () => memo('glow', () => canvasTex(64, (g, s) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,100,1)'); r.addColorStop(.35, 'rgba(255,150,50,.35)'); r.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); }))
  };

  // a small studio rendered once into a prefiltered environment map
  function makeEnv(renderer, bright) {
    const THREE = window.THREE, sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.BoxGeometry(14, 6.5, 14).translate(0, 3.25, 0), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: bright ? 0xcfcac1 : 0x232b3d })));
    const panel = (w, h, x, y, z, rx, ry, k, col = 0xffffff) => {
      const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }); m.color.multiplyScalar(k);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); sc.add(p);
    };
    for (let i = -1; i <= 1; i++) panel(3.2, .35, 0, 6.4, i * 3.6, Math.PI / 2, 0, bright ? 22 : 30);
    panel(3.6, 2.4, -6.9, 2.6, -1, 0, Math.PI / 2, bright ? 16 : 20, 0xcfe0ff);
    panel(5, 2, 2, 3, 6.9, 0, 0, bright ? 5 : 3);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, .035); pm.dispose();
    sc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return rt.texture;
  }

  // box with bevelled edges that catch the light
  function rbox(w, h, d, r = .006) {
    const THREE = window.THREE; r = Math.min(r, w / 2.4, h / 2.4, d / 2.4);
    const sh = new THREE.Shape(), x = (w - 2 * r) / 2, y = (h - 2 * r) / 2;
    sh.moveTo(-x, -y); sh.lineTo(x, -y); sh.lineTo(x, y); sh.lineTo(-x, y); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1, steps: 1 });
    g.center(); return g;
  }

  // renderer, scene, environment, camera and an on-demand render loop with adaptive resolution
  function createStage(canvas, opts = {}) {
    const THREE = window.THREE;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
    const maxPR = lite ? 1 : 1.5; let pr = Math.min(devicePixelRatio || 1, maxPR);
    renderer.setPixelRatio(pr);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = lite ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposure || 1;
    const scene = new THREE.Scene(), bg = new THREE.Color(opts.bg ?? 0xe9e4da);
    scene.background = bg; scene.fog = new THREE.Fog(bg, opts.fogNear ?? 12, opts.fogFar ?? 30);
    scene.environment = makeEnv(renderer, !opts.dark);
    const camera = new THREE.PerspectiveCamera(32, 1, .05, 80);
    const view = { az: 0, pol: .1, dist: 8, tx: 0, ty: 1, tz: 0, fov: 32, ...(opts.view || {}) };
    let raf = 0, last = 0, ema = 16; const hooks = { before: null };

    function place() {
      if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
      let dist = view.dist; if (camera.aspect < 1.3) dist *= Math.pow(1.3 / camera.aspect, .6);
      const cp = Math.cos(view.pol);
      camera.position.set(view.tx + dist * Math.sin(view.az) * cp, view.ty + dist * Math.sin(view.pol), view.tz + dist * Math.cos(view.az) * cp);
      camera.lookAt(view.tx, view.ty, view.tz);
    }
    function frame(now) {
      raf = 0;
      if (last && now - last < 120) {
        ema = ema * .9 + (now - last) * .1;
        if (ema > 30 && pr > .75) { pr = Math.max(.75, pr - .15); renderer.setPixelRatio(pr); resize(); ema = 22; }
        else if (ema < 14 && pr < Math.min(devicePixelRatio || 1, maxPR)) { pr = Math.min(maxPR, pr + .05); renderer.setPixelRatio(pr); resize(); }
      }
      last = now; place(); hooks.before?.(); renderer.render(scene, camera);
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(frame); };
    function resize() {
      const r = canvas.parentElement.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); schedule();
    }
    const ro = new ResizeObserver(resize); ro.observe(canvas.parentElement);
    return {
      THREE, renderer, scene, camera, view, bg, hooks, schedule, resize, place, lite,
      setView(v) { Object.assign(view, v); schedule(); },
      project(x, y, z) {
        place(); camera.updateMatrixWorld();
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: (v.x * .5 + .5) * canvas.clientWidth, y: (-v.y * .5 + .5) * canvas.clientHeight, ok: v.z < 1 };
      },
      get info() { return { ...renderer.info.memory, calls: renderer.info.render.calls, pr }; },
      dispose() {
        cancelAnimationFrame(raf); ro.disconnect();
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); });
        scene.environment?.dispose(); renderer.dispose(); renderer.forceContextLoss();
      }
    };
  }
  window.Gfx = { clamp, seg, ease, easeOut, easeOutBack, rnd, hex, lite, tex, canvasTex, rbox, makeEnv, createStage };
})();
