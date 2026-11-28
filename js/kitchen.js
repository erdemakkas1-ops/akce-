// Akçe: "Hayalinizdeki Mutfağı Tasarlayın". A real-time kitchen (three.js r158, global THREE, js/gfx.js).
// Four genuinely different layouts (düz, L, U, ada) built from 60 cm modules; door, body, worktop and handle
// are separate PBR materials, so colour / finish / worktop / handle / light change in place without
// rebuilding or resetting the camera. Geometry is rebuilt only for layout, framed doors or handle-less doors.
(() => {
  const sec = document.getElementById('tasarla'), cv = document.getElementById('des-3d'), form = document.getElementById('des-form');
  if (!sec || !cv || !form) return;
  const hint = document.querySelector('.view-hint'), nogl = document.getElementById('des-nogl');
  const val = () => Object.fromEntries(new FormData(form).entries());

  const COLORS = { beyaz: [0xe8e6e0, 'Mat beyaz'], antrasit: [0x3a3d42, 'Antrasit'], siyah: [0x151618, 'Mat siyah'], kasmir: [0xb7a38c, 'Kaşmir'], mese: [0xbf9560, 'Doğal meşe'], ceviz: [0x4f3424, 'Koyu ceviz'], zeytin: [0x5b6043, 'Zeytin yeşili'] };
  const MODELS = { duz: 'Düz mutfak', l: 'L tipi mutfak', u: 'U tipi mutfak', ada: 'Ada mutfak' };
  const STYLES = { mdf: 'Mat MDF', lake: 'Lake', ahsap: 'Ahşap görünümlü', akrilik: 'Akrilik', klasik: 'Çerçeveli klasik kapak' };
  const TOPS = { mermer: 'Beyaz mermer', granit: 'Siyah granit', kuvars: 'Kuvars', traverten: 'Traverten görünümlü', ahsap: 'Doğal ahşap görünümlü' };
  const HANDLES = { yok: 'Kulpsuz modern tasarım', siyah: 'Mat siyah kulp', altin: 'Fırçalanmış altın kulp', celik: 'Paslanmaz çelik kulp' };
  const LIGHTS = { led: 'Dolap altı LED', sicak: 'Sıcak beyaz', dogal: 'Doğal beyaz', kapali: 'Aydınlatma kapalı' };

  const load = (...srcs) => { const c = (window.__akceScripts ||= {}); return srcs.reduce((p, src) => p.then(() => c[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); })), Promise.resolve()); };
  let stage = null;
  async function boot() {
    try { await load('js/vendor/three.min.js', 'js/gfx.js?v=1'); } catch (e) { return fail(); }
    if (!window.THREE || !window.Gfx) return fail();
    try { stage = window.Gfx.createStage(cv, { dark: false, bg: 0xe6e1d8, exposure: .95, fogNear: 11, fogFar: 26, view: { az: .6, pol: .2, dist: 6.4, tx: 0, ty: 1.05, tz: 1.1 } }); } catch (e) { return fail(); }
    run(stage);
  }
  function fail() { cv.hidden = true; if (hint) hint.hidden = true; if (nogl) nogl.hidden = false; summary(); document.querySelectorAll('.zoom').forEach(z => { z.hidden = true; }); form.addEventListener('input', summary); wireSend(); }

  function run(S) {
    const { THREE, scene, renderer } = S, G = window.Gfx, tex = G.tex, rbox = G.rbox;
    // ---------- lights ----------
    const hemi = new THREE.HemisphereLight(0xffffff, 0x9a9488, .45); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff3e2, 1.5); sun.position.set(-3.5, 5, 4); sun.target.position.set(0, 1, 1); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(S.lite ? 1024 : 2048, S.lite ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -2, near: 1, far: 16 });
    const warm = [[-1.0, 1.35, .5], [1.0, 1.35, .5]].map(p => { const l = new THREE.PointLight(0xffb454, 0, 3.5, 2); l.position.set(...p); scene.add(l); return l; });
    const spots = [[-1.2, 2.6, 1.4], [0, 2.6, 1.4], [1.2, 2.6, 1.4]].map(p => { const s = new THREE.SpotLight(0xffd9a0, 0, 7, .6, .7, 1.4); s.position.set(...p); s.target.position.set(p[0], .9, .3); scene.add(s, s.target); return s; });

    // ---------- room ----------
    const std = o => new THREE.MeshStandardMaterial(o);
    const floorMat = std({ color: 0xb69a76, map: tex.wood(2.2, 2.2), bumpMap: tex.wood(2.2, 2.2), bumpScale: .3, roughness: .55 });
    const wallMat = std({ color: 0xffffff, map: tex.concrete(0xe6e2da, [2, 1], .008), roughness: .95 });
    const plane = (w, h, mat, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; scene.add(m); };
    plane(30, 24, floorMat, 0, 0, 6, 0, -Math.PI / 2); plane(5.6, 3, wallMat, 0, 1.5, -.002); plane(7, 3, wallMat, -2.8, 1.5, 3, Math.PI / 2); plane(7, 3, wallMat, 2.8, 1.5, 3, -Math.PI / 2);

    // ---------- independent materials ----------
    const K = {
      door: new THREE.MeshPhysicalMaterial({ color: 0xe8e6e0, roughness: .8 }),
      body: std({ color: 0xe6e4df, roughness: .8 }),
      top: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .2 }),
      handle: std({ color: 0x111111, roughness: .5, metalness: .6 }),
      led: std({ color: 0x2a1c0c, emissive: 0xffb35e, emissiveIntensity: 0, roughness: .4 }),
      plinth: std({ color: 0x1a1a1c, roughness: .8 }), slot: new THREE.MeshBasicMaterial({ color: 0x08080a }),
      steel: std({ color: 0xb9bdc1, roughness: .3, metalness: 1, envMapIntensity: 1.2 }), glass: new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, roughness: .08, clearcoat: 1, metalness: .2 }),
      leather: std({ color: 0x2a2220, roughness: .55 }), shade: std({ color: 0xece6d8, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: .6 })
    };
    const faintNoise = tex.concrete(0xffffff, [3, 3], .012);

    // ---------- geometry ----------
    let kg = null, disposables = [], opts = { classic: false, noHandle: false };
    const mesh = (g, geo, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); disposables.push(geo); return m; };
    const box = (g, w, h, d, mat, x, y, z, r = .004) => mesh(g, rbox(w, h, d, r), mat, x, y, z);
    function handle(g, w, h, cx, cy, zf, kind, anchor, side = 1) {
      if (opts.noHandle) { // a recessed pull instead of a handle
        const sy = anchor === 'bottom' ? cy - h / 2 + .01 : cy + h / 2 - .01;
        mesh(g, new THREE.BoxGeometry(w - .02, .014, .008), K.slot, cx, sy, zf + .001, false); return;
      }
      const len = kind === 'h' ? Math.min(.3, w * .6) : .16;
      let x = cx, y = cy;
      if (kind === 'h') y = anchor === 'top' ? cy + h / 2 - .045 : cy;
      else { x = cx + side * (w / 2 - .045); y = anchor === 'top' ? cy + h / 2 - len / 2 - .05 : anchor === 'bottom' ? cy - h / 2 + len / 2 + .05 : cy; }
      const bar = mesh(g, new THREE.CylinderGeometry(.007, .007, len, 12), K.handle, x, y, zf + .028); if (kind === 'h') bar.rotation.z = Math.PI / 2;
      for (const s of [-1, 1]) { const px = kind === 'h' ? x + s * (len / 2 - .02) : x, py = kind === 'h' ? y : y + s * (len / 2 - .02); const p = mesh(g, new THREE.CylinderGeometry(.005, .005, .028, 10), K.handle, px, py, zf + .014); p.rotation.x = Math.PI / 2; }
    }
    function leaf(g, w, h, cx, cy, z, kind, anchor, side) {
      w -= .006; h -= .006;
      if (opts.classic) {
        const f = .065, d = .022;
        box(g, w, f, d, K.door, cx, cy + h / 2 - f / 2, z, .003); box(g, w, f, d, K.door, cx, cy - h / 2 + f / 2, z, .003);
        box(g, f, h - 2 * f, d, K.door, cx - w / 2 + f / 2, cy, z, .003); box(g, f, h - 2 * f, d, K.door, cx + w / 2 - f / 2, cy, z, .003);
        box(g, w - 2 * f + .01, h - 2 * f + .01, .01, K.door, cx, cy, z - .006, .002);
      } else box(g, w, h, .018, K.door, cx, cy, z, .003);
      handle(g, w, h, cx, cy, z + .009, kind, anchor, side);
    }
    const ledStrips = [];
    // one straight run of 60 cm modules along +x, doors facing +z, wall at z = 0
    function addRun(parent, len, o = {}) {
      const g = new THREE.Group(); parent.add(g);
      const n = Math.round(len / .6), w = len / n, cycle = o.cycle || ['door', 'drawers', 'sink', 'door', 'cook', 'drawers', 'door', 'drawers'];
      const slabFrom = o.tall ? w : 0;
      box(g, len, .1, .54, K.plinth, len / 2, .05, .27, .002);
      for (const ex of [0, len]) box(g, .018, o.tall && ex === 0 ? 2.1 : .75, .58, K.door, ex + (ex ? .009 : -.009), o.tall && ex === 0 ? 1.17 : .495, .29, .003);
      for (let i = 0; i < n; i++) {
        const x0 = i * w, cx = x0 + w / 2, tall = o.tall && i === 0, type = tall ? 'tall' : cycle[(i - (o.tall ? 1 : 0)) % cycle.length], side = i % 2 ? -1 : 1;
        if (tall) {
          box(g, w - .004, 2.1, .6, K.body, cx, 1.17, .3);
          leaf(g, w, 1.1, cx, .12 + .55, .609, 'v', 'top', 1); leaf(g, w, 1.0, cx, .12 + 1.1 + .5, .609, 'v', 'bottom', 1);
          continue;
        }
        box(g, w - .004, .75, .56, K.body, cx, .495, .28);
        if (type === 'drawers' || type === 'cook') {
          const hs = type === 'cook' ? [.3, .45] : [.2, .2, .35]; let top = .87;
          for (const hh of hs) { leaf(g, w, hh, cx, top - hh / 2, .569, 'h', 'top', 1); top -= hh; }
        } else leaf(g, w, .75, cx, .495, .569, 'v', 'top', side);
        if (type === 'sink') {
          box(g, .5, .006, .38, K.steel, cx, .903, .33, .002);
          const fy = mesh(g, new THREE.CylinderGeometry(.011, .011, .26, 12), K.steel, cx, 1.03, .14); fy.castShadow = true;
          const arm = mesh(g, new THREE.CylinderGeometry(.009, .009, .17, 12), K.steel, cx, 1.16, .225); arm.rotation.x = Math.PI / 2;
        }
        if (type === 'cook') {
          box(g, .58, .008, .5, K.glass, cx, .904, .31, .002);
          for (const [dx, dz] of [[-.14, .2], [.14, .2], [-.14, .42], [.14, .42]]) mesh(g, new THREE.CylinderGeometry(.065, .065, .003, 24), K.plinth, cx + dx, .91, dz, false);
        }
        if (o.uppers && type !== 'tall') {
          if (type === 'cook') {
            box(g, w, .1, .5, K.steel, cx, 1.55, .25, .004); box(g, .3, .95, .25, K.steel, cx, 2.075, .13, .004);
          } else {
            box(g, w - .004, .7, .33, K.body, cx, 1.8, .165); leaf(g, w, .7, cx, 1.8, .339, 'v', 'bottom', side);
            const l = mesh(g, new THREE.BoxGeometry(w - .06, .006, .04), K.led, cx, 1.443, .3, false); ledStrips.push(l);
          }
        }
      }
      if (!o.noSlab) {
        const sl = len - slabFrom;
        box(g, sl, .03, .62, K.top, slabFrom + sl / 2, .885, .31, .003);
        if (!o.noSplash) box(g, sl, .58, .018, K.top, slabFrom + sl / 2, .9 + .29, .009, .002);
      }
      return g;
    }
    function build(model) {
      if (kg) { scene.remove(kg); disposables.forEach(d => d.dispose()); disposables = []; ledStrips.length = 0; }
      kg = new THREE.Group(); scene.add(kg);
      if (model === 'duz') { const r = addRun(kg, 3.6, { tall: true, uppers: true }); r.position.set(-1.8, 0, 0); }
      else if (model === 'l') {
        const r = addRun(kg, 4.2, { tall: true, uppers: true }); r.position.set(-1.8, 0, 0);
        const q = addRun(kg, 1.8, { cycle: ['door', 'drawers', 'door'], noSplash: false }); q.position.set(2.4, 0, .62); q.rotation.y = -Math.PI / 2;
      } else if (model === 'u') {
        const r = addRun(kg, 4.8, { tall: true, uppers: true }); r.position.set(-2.4, 0, 0);
        const a = addRun(kg, 1.8, { cycle: ['door', 'drawers', 'door'] }); a.position.set(2.4, 0, .62); a.rotation.y = -Math.PI / 2;
        const b = addRun(kg, 1.8, { cycle: ['door', 'drawers', 'door'] }); b.position.set(-2.4, 0, 2.42); b.rotation.y = Math.PI / 2;
      } else {
        const r = addRun(kg, 3.6, { tall: true, uppers: true }); r.position.set(-1.8, 0, 0);
        // free-standing island: doors toward the kitchen, a bar overhang and stools on the far side
        const isl = addRun(kg, 2.4, { cycle: ['drawers', 'door', 'door', 'drawers'], noSlab: true }); isl.position.set(1.2, 0, 3.0); isl.rotation.y = Math.PI;
        box(isl, 2.44, .04, .99, K.top, 1.2, .88, .145, .003);
        box(isl, 2.4, .78, .02, K.door, 1.2, .51, -.012, .003);
        for (let i = 0; i < 3; i++) {
          const sg = new THREE.Group(); sg.position.set(-.6 + i * .6, 0, 3.58); kg.add(sg);
          mesh(sg, new THREE.CylinderGeometry(.19, .19, .05, 28), K.leather, 0, .68, 0);
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; mesh(sg, new THREE.CylinderGeometry(.011, .011, .67, 10), K.handle, Math.cos(a) * .13, .335, Math.sin(a) * .13); }
          const lamp = new THREE.Group(); lamp.position.set(-.6 + i * .6, 1.75, 3.0); kg.add(lamp);
          mesh(lamp, new THREE.CylinderGeometry(.004, .004, 1.1, 6), K.plinth, 0, .62, 0, false); mesh(lamp, new THREE.CylinderGeometry(.08, .2, .22, 28), K.shade, 0, 0, 0, false);
        }
      }
      applyLight();
    }

    // ---------- materials follow the form, in place ----------
    function applyMaterials(v) {
      const c = COLORS[v.color][0], d = K.door;
      d.color.set(c); d.map = null; d.clearcoat = 0; d.clearcoatRoughness = 0; d.envMapIntensity = 1; d.roughness = .82; d.bumpMap = null;
      if (v.style === 'mdf') { d.map = faintNoise; d.roughness = .88; }
      else if (v.style === 'lake') { d.roughness = .16; d.clearcoat = 1; d.clearcoatRoughness = .06; d.envMapIntensity = 1.2; }
      else if (v.style === 'ahsap') { d.map = tex.wood(1.1, 1.1); d.bumpMap = d.map; d.bumpScale = .35; d.roughness = .5; }
      else if (v.style === 'akrilik') { d.roughness = .05; d.clearcoat = 1; d.clearcoatRoughness = .02; d.envMapIntensity = 1.7; }
      else { d.map = faintNoise; d.roughness = .62; d.clearcoat = .15; d.clearcoatRoughness = .5; }
      d.needsUpdate = true;
      K.body.color.set(v.body === 'beyaz' ? 0xe6e4df : c);
      const t = K.top; t.map = null; t.bumpMap = null; t.clearcoat = 0; t.color.set(0xffffff); t.envMapIntensity = 1;
      if (v.top === 'mermer') { t.map = tex.marble(1, 1); t.roughness = .14; t.clearcoat = .8; t.clearcoatRoughness = .08; t.envMapIntensity = 1.1; }
      else if (v.top === 'granit') { t.map = tex.granite(1, 1); t.roughness = .22; t.clearcoat = .5; t.clearcoatRoughness = .15; }
      else if (v.top === 'kuvars') { t.map = tex.quartz(1, 1); t.roughness = .32; t.clearcoat = .3; t.clearcoatRoughness = .3; }
      else if (v.top === 'traverten') { t.map = tex.travertine(1, 1); t.bumpMap = t.map; t.bumpScale = .3; t.roughness = .55; }
      else { t.map = tex.wood(1.3, 1.3); t.bumpMap = t.map; t.bumpScale = .3; t.color.set(0xb98b57); t.roughness = .48; }
      t.needsUpdate = true;
      const h = K.handle;
      if (v.handle === 'altin') { h.color.set(0xc7a15a); h.roughness = .38; h.metalness = 1; h.roughnessMap = tex.metalRough(); }
      else if (v.handle === 'celik') { h.color.set(0xc3c7cb); h.roughness = .28; h.metalness = 1; h.roughnessMap = null; }
      else { h.color.set(0x111112); h.roughness = .5; h.metalness = .6; h.roughnessMap = null; }
      h.needsUpdate = true;
    }
    function applyLight() {
      const mode = (form.elements.light && form.elements.light.value) || 'led';
      const led = mode === 'led', lamps = mode === 'sicak' || mode === 'dogal';
      const col = mode === 'dogal' ? 0xf1f5ff : 0xffd9a0;
      K.led.emissiveIntensity = led ? 2.6 : 0; warm.forEach(l => { l.intensity = led ? 1.1 : 0; });
      spots.forEach(s => { s.color.set(col); s.intensity = lamps ? 26 : 0; }); K.shade.emissive.set(col); K.shade.emissiveIntensity = lamps ? 2 : 0;
      hemi.color.set(mode === 'dogal' ? 0xf4f8ff : 0xfff6ea); hemi.intensity = mode === 'kapali' ? .32 : .45;
      sun.intensity = mode === 'kapali' ? 1.1 : 1.5; renderer.toneMappingExposure = mode === 'kapali' ? .9 : .97;
      S.schedule();
    }

    // ---------- form, summary, camera ----------
    const spec = document.getElementById('des-spec');
    const row = (k, t) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = t; d.append(a, b); spec.appendChild(d); };
    let geomKey = '';
    function update() {
      const v = val(), key = [v.model, v.style === 'klasik', v.handle === 'yok'].join('|');
      if (key !== geomKey) { geomKey = key; opts.classic = v.style === 'klasik'; opts.noHandle = v.handle === 'yok'; build(v.model); }
      applyMaterials(v); applyLight(); summary(); S.schedule();
    }
    form.addEventListener('input', () => requestAnimationFrame(update));
    const ctl = (() => {
      const V = S.view, MIN = 2.2, MAX = 9.5, clampv = (x, a, b) => Math.min(b, Math.max(a, x));
      const ptrs = new Map(); let d0 = 0, dist0 = 0;
      cv.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId); if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; d0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = V.dist; } });
      cv.addEventListener('pointermove', e => {
        const p = ptrs.get(e.pointerId); if (!p) return;
        const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; S.setView({ dist: clampv(dist0 * d0 / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), MIN, MAX) }); }
        else S.setView({ az: clampv(V.az - dx * .006, -1.5, 1.5), pol: clampv(V.pol + dy * .004, .02, .7) });
      });
      const up = e => { ptrs.delete(e.pointerId); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); S.setView({ dist: clampv(V.dist * (1 + Math.sign(e.deltaY) * .08), MIN, MAX) }); }, { passive: false });
      const zoom = f => S.setView({ dist: clampv(V.dist * f, MIN, MAX) });
      document.getElementById('z-in')?.addEventListener('click', () => zoom(.85)); document.getElementById('z-out')?.addEventListener('click', () => zoom(1.18));
      cv.addEventListener('keydown', e => {
        const k = e.key;
        if (k === 'ArrowLeft') S.setView({ az: clampv(V.az - .12, -1.5, 1.5) }); else if (k === 'ArrowRight') S.setView({ az: clampv(V.az + .12, -1.5, 1.5) });
        else if (k === 'ArrowUp') S.setView({ pol: clampv(V.pol + .05, .02, .7) }); else if (k === 'ArrowDown') S.setView({ pol: clampv(V.pol - .05, .02, .7) });
        else if (k === '+' || k === '=') zoom(.85); else if (k === '-') zoom(1.18); else return; e.preventDefault();
      });
    })();
    update();
    const done = () => { cv.classList.add('on'); S.resize(); };
    (renderer.compileAsync ? renderer.compileAsync(scene, S.camera) : Promise.resolve()).catch(() => {}).then(done);
    addEventListener('pagehide', () => S.dispose());
    window.__kitchen = { stats: () => S.info, set: (n, v) => { const el = form.querySelector(`input[name=${n}][value=${v}]`); if (el) { el.checked = true; update(); } } };
    wireSend();
  }

  function summary() {
    const spec = document.getElementById('des-spec'); if (!spec) return;
    const v = val(); spec.replaceChildren();
    const row = (k, t) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = t; d.append(a, b); spec.appendChild(d); };
    row('Model', MODELS[v.model]); row('Kapak', STYLES[v.style]); row('Renk', COLORS[v.color][1]); row('Tezgâh', TOPS[v.top]); row('Kulp', HANDLES[v.handle]); row('Işık', LIGHTS[v.light]);
  }
  function wireSend() {
    document.getElementById('des-send')?.addEventListener('click', () => {
      const v = val();
      const msg = ['Merhaba Akçe Mimarlık, sitenizdeki tasarım aracında bir mutfak kurdum:',
        `Model: ${MODELS[v.model]}`, `Kapak: ${STYLES[v.style]}`, `Renk: ${COLORS[v.color][1]}`, `Gövde: ${v.body === 'beyaz' ? 'Beyaz' : 'Kapakla aynı renk'}`,
        `Tezgâh: ${TOPS[v.top]}`, `Kulp: ${HANDLES[v.handle]}`, `Aydınlatma: ${LIGHTS[v.light]}`, 'Teklif almak isterim.'].join('\n');
      window.akce?.copyAndOpen(msg);
    });
    form.addEventListener('submit', e => e.preventDefault());
  }

  summary();
  if (!('IntersectionObserver' in window)) boot();
  else { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); boot(); } }, { rootMargin: '800px' }); io.observe(sec); }
})();
