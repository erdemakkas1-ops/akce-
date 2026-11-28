// Akçe: the showroom film scene (three.js r158). One room, twelve scenes, every part a pure function of the
// film time t (0..1), so scrolling backwards plays everything in reverse. Nothing plays by itself.
//  S1 empty concrete room · S2 floor measurements · S3 wireframes · S4 floor, wall and ceiling finishes
//  S5 steel structure (weld heat, sparks) · S6 oak and walnut panels · S7 custom cabinet
//  S8 furniture settles · S9 marble and decor · S10 lighting · S11 camera tour · S12 final
(() => {
  const { clamp, seg, ease, easeOut, easeOutBack, rnd, tex, rbox } = window.Gfx;
  const SC = { 1: [0, .07], 2: [.07, .16], 3: [.16, .27], 4: [.27, .38], 5: [.38, .48], 6: [.48, .57], 7: [.57, .65], 8: [.65, .73], 9: [.73, .80], 10: [.80, .88], 11: [.88, .96], 12: [.96, 1] };
  const win = (sc, i = 0, n = 1, frac = .55) => { const len = SC[sc][1] - SC[sc][0] - .014, slot = n > 1 ? len * (1 - frac) / (n - 1) : 0, a = SC[sc][0] + .005 + slot * i; return [a, a + len * frac]; };
  const GOLD = 0xc9a46a;

  function create(canvas) {
    const S = window.Gfx.createStage(canvas, { dark: true, bg: 0x0d1422, exposure: 1, fogNear: 16, fogFar: 36, view: { az: 0, pol: .1, dist: 12, tx: 0, ty: 1.3, tz: .5 } });
    const { THREE, scene, renderer } = S, lite = S.lite;
    const root = new THREE.Group(); scene.add(root);

    // ---------- lights ----------
    const hemi = new THREE.HemisphereLight(0xdfe6f5, 0x6b6a66, .5); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xdfe8ff, 2.4); sun.position.set(-7, 4.5, 3.5); sun.target.position.set(0, 1, 0); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -4, near: 1, far: 26 });
    const warmPts = [[1.8, 1.4, -1.9], [-1.85, 1.0, -1.9]].map(p => { const l = new THREE.PointLight(0xffb454, 0, 5, 2); l.position.set(...p); scene.add(l); return l; });
    const spots = [[1.0, 3.1, .9, 1.0, .5, .9], [-1.85, 3.1, .6, -1.85, .8, -2.6], [1.8, 3.1, .6, 1.8, 1.1, -2.7]].map(p => {
      const s = new THREE.SpotLight(0xffd9a0, 0, 10, .55, .6, 1.4); s.position.set(p[0], p[1], p[2]); s.target.position.set(p[3], p[4], p[5]); scene.add(s, s.target); return s;
    });

    // ---------- materials ----------
    const std = (o) => new THREE.MeshStandardMaterial(o);
    const M = {
      floor: std({ color: 0xffffff, map: tex.concrete(0x8e8d89, [5, 5], .03), bumpMap: tex.concrete(0x8e8d89, [5, 5], .03), bumpScale: .3, roughness: .8 }),
      wall: std({ color: 0xffffff, map: tex.concrete(0xa7a5a0, [3, 1.4], .02), bumpMap: tex.concrete(0xa7a5a0, [3, 1.4], .02), bumpScale: .25, roughness: .92 }),
      ceil: std({ color: 0xffffff, map: tex.concrete(0x85837f, [4, 4], .02), roughness: .95 }),
      oak: std({ color: 0xc9a36b, map: tex.wood(1.2, 1.2), bumpMap: tex.wood(1.2, 1.2), bumpScale: .35, roughness: .52, envMapIntensity: .8 }),
      walnut: std({ color: 0x6a4630, map: tex.wood(1.2, 1.2), bumpMap: tex.wood(1.2, 1.2), bumpScale: .35, roughness: .48, envMapIntensity: .8 }),
      darkWalnut: std({ color: 0x34261d, map: tex.wood(1.2, 1.2), roughness: .5 }),
      travertine: std({ color: 0xffffff, map: tex.travertine(1, 1), bumpMap: tex.travertine(1, 1), bumpScale: .3, roughness: .5 }),
      marble: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tex.marble(1, 1), roughness: .16, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: 1.1 }),
      metal: std({ color: 0x1b1b1d, roughness: 1, roughnessMap: tex.metalRough(), metalness: .85, envMapIntensity: 1.3 }),
      brass: std({ color: 0xc9a45c, roughness: .32, metalness: 1, envMapIntensity: 1.3 }),
      fabric: std({ color: 0xe3d8c4, roughness: 1 }),
      rug: std({ color: 0x8d8576, roughness: 1 }),
      leather: std({ color: 0x2a2220, roughness: .55 }),
      dark: std({ color: 0x151515, roughness: .5, metalness: .6 }),
      backing: std({ color: 0x1d1b1a, roughness: .9 }),
      window: new THREE.MeshBasicMaterial({ color: 0xffffff }),
      frame: std({ color: 0x15161a, roughness: .5, metalness: .5 })
    };
    M.window.color.multiplyScalar(6);

    // ---------- room: bare concrete ----------
    const plane = (w, h, mat, x, y, z, ry = 0, rx = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true; root.add(m); return m; };
    plane(40, 30, M.floor, 0, 0, 3, 0, -Math.PI / 2);
    plane(9, 3.2, M.wall, 0, 1.6, -3);
    plane(11, 3.2, M.wall, -4.5, 1.6, 2.5, Math.PI / 2);
    plane(11, 3.2, M.wall, 4.5, 1.6, 2.5, -Math.PI / 2);
    plane(9, 11, M.ceil, 0, 3.2, 2.5, 0, Math.PI / 2);
    plane(2.8, 1.8, M.window, -4.49, 1.6, 2.5, Math.PI / 2);
    [[2.9, .06, 0], [2.9, .06, 0]].forEach(() => {});
    for (const [w, h, y, z] of [[2.9, .06, .7, 2.5], [2.9, .06, 2.5, 2.5], [.06, 1.9, 1.6, 1.05], [.06, 1.9, 1.6, 3.95], [.05, 1.9, 1.6, 2.5]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(.05, h, w), M.frame); b.position.set(-4.47, y, z); root.add(b);
    }

    // ---------- parts ----------
    const parts = [], leds = [], sparkJoints = [];
    const goldLine = () => new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0 });
    function item(opts = {}) {
      const g = new THREE.Group(), gg = new THREE.Group(), gm = goldLine();
      const o = {
        g, gg, gm, hot: [],
        box(w, h, d, mat, x = 0, y = 0, z = 0, r = .006, ghost = !opts.noGhost) {
          const m = new THREE.Mesh(rbox(w, h, d, r), mat); m.position.set(x, y, z); m.castShadow = !opts.noShadow; m.receiveShadow = true; g.add(m);
          if (ghost) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), gm); l.position.set(x, y, z); gg.add(l); } return m;
        },
        cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, ghost = !opts.noGhost, rz = 0) {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 24), mat); m.position.set(x, y, z); m.rotation.z = rz; m.castShadow = !opts.noShadow; m.receiveShadow = true; g.add(m);
          if (ghost) { const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(rt, rb, h, 16), 30), gm); l.position.set(x, y, z); l.rotation.z = rz; gg.add(l); } return m;
        }
      };
      return o;
    }
    // kind: slide (vec) | drop | tilt | grow ; the part rests at pos/rot and travels back along vec as k → 0
    function put(o, pos, kind, vec, w, extra = {}) {
      o.g.position.set(...pos); o.gg.position.set(...pos);
      const rot = extra.rot || [0, 0, 0]; o.g.rotation.set(...rot); o.gg.rotation.set(...rot);
      root.add(o.g); if (o.gg.children.length) root.add(o.gg);
      const p = { o, g: o.g, base: new THREE.Vector3(...pos), kind, vec: new THREE.Vector3(...vec), a: w[0], b: w[1], ease: extra.ease || easeOut, tiltDir: extra.tiltDir || 1, hotMats: o.hot };
      parts.push(p); return p;
    }
    const hotMetal = () => { const m = M.metal.clone(); m.emissive = new THREE.Color(0xd2450c); m.emissiveIntensity = 0; return m; };

    // S4 — floor planks laid from the front
    for (let i = 0; i < 18; i++) {
      const o = item({ noGhost: true, noShadow: true }); o.box(7.8, .016, .376, M.oak, 0, 0, 0, .003);
      put(o, [-3.42 + .19 + i * .38, .016, 1.0], 'slide', [0, 0, 3.5], win(4, i, 18, .5), { rot: [0, Math.PI / 2, 0] });
    }
    // S4 — back wall: dark backing and oak slats, left to right
    { const o = item({ noGhost: true }); o.box(3.1, 2.7, .012, M.backing, 0, 0, 0, .002); put(o, [-1.85, 1.35, -2.994], 'slide', [0, 0, .5], win(4, 0, 1, .3)); }
    for (let i = 0; i < 40; i++) {
      const o = item({ noGhost: true }); o.box(2.7, .045, .03, M.oak, 0, 0, 0, .004);
      put(o, [-3.38 + i * .0775, 1.35, -2.96], 'slide', [0, 0, .7], win(4, 1 + i, 41, .4), { rot: [0, 0, Math.PI / 2] });
    }
    // S4 — travertine on the right wall
    for (let i = 0; i < 6; i++) { const o = item({ noGhost: true, noShadow: true }); o.box(1.4, 2.7, .03, M.travertine, 0, 0, 0, .004); put(o, [4.465, 1.35, -2.2 + i * 1.45], 'slide', [.8, 0, 0], win(4, i, 6, .45), { rot: [0, Math.PI / 2, 0] }); }
    // S4 — slatted ceiling, track and spot cans
    for (let i = 0; i < 15; i++) { const o = item({ noGhost: true, noShadow: true }); o.box(8, .04, .18, M.walnut, 0, 0, 0, .004); put(o, [-3.92 + i * .56, 3.18, 2.5], 'slide', [0, .8, 0], win(4, i, 15, .45), { rot: [0, Math.PI / 2, 0] }); }
    const cans = [];
    { const o = item({ noGhost: true, noShadow: true }); o.box(.03, .03, 8, M.dark, 0, 0, 0, .004); put(o, [1.0, 3.14, 2.5], 'slide', [0, .5, 0], win(4, 0, 1, .4)); }
    for (let i = 0; i < 6; i++) {
      const o = item({ noGhost: true, noShadow: true }), mat = std({ color: 0x151515, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: .5 });
      o.cyl(.05, .06, .09, M.dark, 0, 0, 0, false); o.cyl(.04, .04, .005, mat, 0, -.047, 0, false);
      put(o, [1.0, 3.09, -2.2 + i * 1.6], 'slide', [0, .5, 0], win(4, 1 + i, 7, .3)); cans.push(mat);
    }

    // S5 — steel structure of the shelving unit: uprights tilt up, rails slide in, sparks at the joints
    const SX = 1.8, SZ = -2.7, SW = 3.0, SH = 2.6, SD = .38, bays = 3, bw = SW / bays, rows = 5, bh = SH / rows;
    const upXs = []; for (let i = 0; i <= bays; i++) upXs.push(SX - SW / 2 + bw * i);
    { let k = 0; for (const z of [SZ - SD / 2, SZ + SD / 2]) for (const x of upXs) {
      const o = item(), m = hotMetal(); o.hot.push(m); const geo = new THREE.Mesh(rbox(.035, SH, .035, .006), m); geo.position.y = SH / 2; geo.castShadow = geo.receiveShadow = true; o.g.add(geo);
      const gl = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.035, SH, .035)), o.gm); gl.position.y = SH / 2; o.gg.add(gl);
      put(o, [x, 0, z], 'tilt', [0, 0, 0], win(5, k++, 8, .5), { tiltDir: 1 });
    } }
    const railWins = [];
    for (let j = 0; j <= rows; j++) {
      const o = item(), m = hotMetal(); o.hot.push(m); o.box(SW, .025, .03, m, 0, 0, 0, .004);
      const w = win(5, 2 + j, 8, .45); railWins.push(w); put(o, [SX, bh * j, SZ + SD / 2], 'slide', [-1.6, 0, 0], w);
      upXs.forEach(x => sparkJoints.push([x, bh * j, SZ + SD / 2, w[1]]));
    }
    // S6 — wood: oak boxes into the shelving, walnut panels on the left wall
    const boxCells = []; for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) if ((i * 3 + j * 5) % 4 === 0) boxCells.push([i, j]);
    boxCells.forEach(([i, j], idx) => {
      const o = item(), w = bw - .05, h = bh - .05, th = .025;
      o.box(w, th, SD, M.oak, 0, h / 2 - th / 2, 0, .005); o.box(w, th, SD, M.oak, 0, -h / 2 + th / 2, 0, .005); o.box(th, h, SD, M.oak, -w / 2 + th / 2, 0, 0, .005); o.box(th, h, SD, M.oak, w / 2 - th / 2, 0, 0, .005);
      put(o, [SX - SW / 2 + bw * (i + .5), bh * (j + .5), SZ], 'slide', [0, 0, 1.3], win(6, idx, boxCells.length + 3, .5));
    });
    for (let i = 0; i < 3; i++) { const o = item({ noGhost: true }); o.box(1.15, 2.6, .03, M.walnut, 0, 0, 0, .005); put(o, [-4.465, 1.3, -2.3 + i * 1.2], 'slide', [-.9, 0, 0], win(6, boxCells.length + i, boxCells.length + 3, .5), { rot: [0, Math.PI / 2, 0] }); }

    // S7 — custom cabinet: carcass panels fly together, doors and brass handles last
    const CX = -1.85, CZ = -2.62;
    const cab = (w, h, d, mat, x, y, z, vec, i, n, r = .005, ghost = true) => { const o = item({ noGhost: !ghost }); o.box(w, h, d, mat, 0, 0, 0, r); return put(o, [CX + x, y, CZ + z], 'slide', vec, win(7, i, n, .45)); };
    cab(2.8, .08, .38, M.metal, 0, .04, 0, [0, 0, .8], 0, 12);
    cab(2.85, .025, .45, M.walnut, 0, .0925, 0, [0, 0, .8], 1, 12);
    cab(.025, .7, .45, M.walnut, -1.4125, .4425, 0, [-.9, 0, 0], 2, 12);
    cab(.025, .7, .45, M.walnut, 1.4125, .4425, 0, [.9, 0, 0], 3, 12);
    cab(2.85, .62, .012, M.walnut, 0, .43, -.21, [0, 0, .9], 4, 12, .003, false);
    cab(.02, .62, .43, M.walnut, -.47, .43, 0, [0, .8, 0], 5, 12, .003, false); cab(.02, .62, .43, M.walnut, .47, .43, 0, [0, .8, 0], 6, 12, .003, false);
    for (let i = 0; i < 3; i++) cab(.93, .62, .02, M.darkWalnut, -.94 + i * .94, .43, .225, [0, 0, 1.1], 7 + i, 12, .005);
    for (let i = 0; i < 3; i++) { const o = item({ noGhost: true }); o.cyl(.008, .008, .22, M.brass, 0, 0, 0, false); put(o, [CX - .94 + i * .94 + .4, .43, CZ + .255], 'slide', [0, 0, 1.2], win(7, 10 + i * .5, 12, .4)); }

    // S8 — furniture settles into place (never pops)
    const IX = 1.0, IZ = .9;
    { const o = item(); o.box(2.36, .82, .94, M.darkWalnut, 0, 0, 0, .006); for (let i = 0; i < 3; i++) o.box(.74, .66, .02, M.walnut, -.78 + i * .78, -.02, .48, .004); put(o, [IX, .45, IZ], 'slide', [0, 0, 1.4], win(8, 0, 6, .5)); }
    for (let i = 0; i < 3; i++) {
      const o = item(); o.cyl(.19, .19, .05, M.leather, 0, .67, 0); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; o.cyl(.011, .011, .66, M.metal, Math.cos(a) * .13, .33, Math.sin(a) * .13, false); }
      put(o, [.3 + i * .7, 0, 1.78], 'drop', [0, .8, 0], win(8, 1 + i, 6, .45), { ease: easeOutBack });
    }
    { const o = item(); const r = .05;
      o.box(2.3, .28, .95, M.fabric, 0, .24, 0, r); o.box(2.3, .52, .22, M.fabric, 0, .6, -.36, r); o.box(.18, .5, .95, M.fabric, -1.06, .4, 0, r); o.box(.18, .5, .95, M.fabric, 1.06, .4, 0, r);
      for (let i = 0; i < 3; i++) o.box(.64, .16, .7, M.fabric, -.66 + i * .66, .46, .1, r);
      put(o, [-2.4, 0, 2.3], 'drop', [0, .8, 0], win(8, 4, 6, .45), { ease: easeOutBack }); }
    { const o = item({ noGhost: true, noShadow: true }); o.box(2.8, .012, 2.0, M.rug, 0, 0, 0, .003); put(o, [-2.4, .006, 3.1], 'grow', [0, 0, 0], win(8, 3, 6, .45)); }
    { const o = item(); o.cyl(.45, .45, .04, M.travertine, 0, .36, 0); o.cyl(.3, .3, .34, M.travertine, 0, .17, 0); put(o, [-2.4, 0, 3.55], 'drop', [0, .8, 0], win(8, 5, 6, .45), { ease: easeOutBack }); }

    // S9 — premium surfaces: marble slabs, framed panels, pendants
    { const o = item(); o.box(2.5, .04, 1.1, M.marble, 0, 0, 0, .004); put(o, [IX, .88, IZ], 'slide', [.9, .7, 0], win(9, 0, 6, .5)); }
    { const o = item(); o.box(2.95, .03, .48, M.marble, 0, 0, 0, .004); put(o, [CX, .795, CZ], 'slide', [-.8, .6, 0], win(9, 1, 6, .5)); }
    { const o = item({ noGhost: true }); o.box(2.3, .012, .012, M.brass, 0, 0, 0, .002); put(o, [IX, .1, IZ + .48], 'slide', [0, 0, .8], win(9, 2, 6, .5)); }
    for (let i = 0; i < 3; i++) {
      const o = item({ noGhost: true }); o.box(.8, 1.1, .02, M.travertine, 0, 0, 0, .003);
      for (const [w, h, x, y] of [[.86, .035, 0, .56], [.86, .035, 0, -.56], [.035, 1.17, -.415, 0], [.035, 1.17, .415, 0]]) o.box(w, h, .035, M.walnut, x, y, .004, .004);
      put(o, [CX - 1.0 + i * 1.0, 1.65, -2.925], 'slide', [0, 0, .8], win(9, 3 + i * .6, 6, .4));
    }
    const pend = [];
    for (let i = 0; i < 3; i++) {
      const o = item({ noGhost: true, noShadow: true }), mat = std({ color: 0xe9e3d6, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: .6 });
      o.cyl(.004, .004, 1.1, M.dark, 0, .6, 0, false); o.cyl(.07, .2, .22, mat, 0, 0, 0, false); put(o, [.3 + i * .7, 2.0, IZ], 'drop', [0, .9, 0], win(9, 3 + i, 6, .4)); pend.push(mat);
    }

    // S10 — LEDs, in order
    const ledGlow = [];
    const led = (w, h, d, pos, i, n, glowSize = .8, showAt = 0) => {
      const mat = new THREE.MeshStandardMaterial({ color: 0x2a1c0c, emissive: 0xffa733, emissiveIntensity: 0, roughness: .4 }), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(...pos); root.add(m);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex.glow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(glowSize); sp.position.set(...pos); root.add(sp);
      const a = SC[10][0] + .003 + .045 * i / Math.max(1, n - 1); leds.push({ mat, sp, a, b: a + .03, m, showAt });
    };
    boxCells.forEach(([i, j], idx) => led(bw - .12, .01, .02, [SX - SW / 2 + bw * (i + .5), bh * (j + .5) + (bh - .05) / 2 - .04, SZ + SD / 2 - .03], idx, boxCells.length + 4, .7, .5));
    led(2.7, .012, .015, [CX, .09, CZ + .22], boxCells.length, boxCells.length + 4, .9, .6);
    led(2.1, .012, .015, [IX, .12, IZ + .49], boxCells.length + 1, boxCells.length + 4, .9, .68);
    led(.015, .015, 7.2, [-4.3, 3.12, 2.5], boxCells.length + 2, boxCells.length + 4, 1.4, .36);
    led(.015, .015, 7.2, [4.3, 3.12, 2.5], boxCells.length + 3, boxCells.length + 4, 1.4, .36);

    // contact shadows under the big pieces and weld sparks
    const blobMat = new THREE.MeshBasicMaterial({ map: tex.blob(), transparent: true, opacity: .0, depthWrite: false });
    [[IX, IZ, 2.9, 1.5], [-2.4, 2.3, 3, 1.6]].forEach(([x, z, w, d]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, z); root.add(m); });
    const N_SPARK = 90, sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_SPARK * 3), 3));
    const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffa040, size: .03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sparkPts.frustumCulled = false; scene.add(sparkPts);
    const sparks = []; for (let s = 0; s < N_SPARK; s++) { const j = sparkJoints[Math.floor(rnd() * sparkJoints.length)]; sparks.push({ x: j[0], y: j[1], z: j[2], tb: j[3] + (rnd() - .5) * .01, vx: (rnd() - .5) * .7, vy: rnd() * .5 + .1, vz: rnd() * .6 }); }

    // ---------- floor measurements (S2) ----------
    const X0 = -4.2, X1 = 4.2, Z0 = -2.9, Z1 = 5.0, FY = .012;
    const polyline = (pts, step = .3) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) { const p = k / n, q = (k + 1) / n; out.push(a[0] + (b[0] - a[0]) * p, FY, a[1] + (b[1] - a[1]) * p, a[0] + (b[0] - a[0]) * q, FY, a[1] + (b[1] - a[1]) * q); } } return out; };
    const rect = (cx, cz, w, d) => [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2], [cx - w / 2, cz - d / 2]];
    const circle = (cx, cz, r) => { const p = []; for (let i = 0; i <= 32; i++) p.push([cx + Math.cos(i / 32 * 6.2832) * r, cz + Math.sin(i / 32 * 6.2832) * r]); return p; };
    // measurement lines are flat gold ribbons on the floor (a 1 px GL line would vanish at this distance)
    const lineSet = (arr, w, opacity = 1, wd = .04) => {
      const nSeg = arr.length / 6, pos = new Float32Array(nSeg * 18), h = wd / 2;
      for (let i = 0; i < nSeg; i++) {
        const [x0, y, z0, x1, , z1] = arr.slice(i * 6, i * 6 + 6), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, nx = -dz / L * h, nz = dx / L * h;
        pos.set([x0 + nx, y, z0 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x0 - nx, y, z0 - nz, x1 - nx, y, z1 - nz, x1 + nx, y, z1 + nz], i * 18);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), l = new THREE.Mesh(geo, mat); l.frustumCulled = false; l.renderOrder = 2; root.add(l);
      return { l, mat, n: nSeg * 6, w, opacity };
    };
    const tick = (x, z, dx, dz) => [x - dx, FY, z - dz, x + dx, FY, z + dz];
    const dims = [];
    { const a = polyline([[X0, Z1 + .5], [X1, Z1 + .5]]).concat(tick(X0, Z1 + .5, 0, .15), tick(X1, Z1 + .5, 0, .15));
      for (let x = X0 + 1; x < X1; x += 1) a.push(...tick(x, Z1 + .5, 0, .07));
      const b = polyline([[X0 - .5, Z0], [X0 - .5, Z1]]).concat(tick(X0 - .5, Z0, .15, 0), tick(X0 - .5, Z1, .15, 0));
      for (let z = Z0 + 1; z < Z1; z += 1) b.push(...tick(X0 - .5, z, .07, 0));
      dims.push(lineSet(a, [.10, .13], 1, .05), lineSet(b, [.11, .14], 1, .05)); }
    const perim = lineSet(polyline(rect((X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0, Z1 - Z0)), [.07, .105], 1, .06);
    const grid = (() => { const a = []; for (let x = X0 + 1; x < X1; x++) a.push(...polyline([[x, Z0], [x, Z1]], .5)); for (let z = Z0 + 1; z < Z1; z++) a.push(...polyline([[X0, z], [X1, z]], .5)); return lineSet(a, [.115, .15], .4, .02); })();
    const foot = lineSet([].concat(polyline(rect(CX, CZ, 2.9, .45)), polyline(rect(SX, SZ, SW, SD)), polyline(rect(IX, IZ, 2.4, 1.0)), polyline(rect(-2.4, 2.3, 2.3, .95)), polyline(rect(-2.4, 3.1, 2.8, 2.0)), polyline(circle(-2.4, 3.55, .45))), [.13, .16], 1, .04);
    const marks = lineSet([].concat(...[[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [CX, CZ], [SX, SZ], [IX, IZ], [-2.4, 2.3]].map(([x, z]) => [...tick(x, z, .25, 0), ...tick(x, z, 0, .25)])), [.14, .16]);
    const measures = [perim, ...dims, grid, foot, marks];

    // ---------- time → scene ----------
    let t = 0;
    const lightK = (a, b) => ease(seg(t, a, b));
    function setT(tt) {
      t = tt;
      const ghostOn = seg(t, SC[3][0] - .01, SC[3][0] + .04);
      for (const p of parts) {
        const k = seg(t, p.a, p.b), e = p.ease(k);
        p.g.visible = k > .001;
        if (p.kind === 'tilt') { p.g.rotation.x = p.tiltDir * (1 - easeOut(k)) * (Math.PI / 2); }
        else if (p.kind === 'grow') { p.g.scale.x = Math.max(e, .001); }
        else { p.g.position.set(p.base.x + p.vec.x * (1 - e), p.base.y + p.vec.y * (1 - e), p.base.z + p.vec.z * (1 - e)); }
        for (const m of p.hotMats) m.emissiveIntensity = k > .001 ? (1 - seg(t, p.b, p.b + .035)) * 1.0 : 0;
        p.o.gm.opacity = ghostOn * (1 - seg(k, .0, .6)) * .85;
        p.o.gg.visible = p.o.gm.opacity > .01;
      }
      for (const m of measures) { const g = seg(t, m.w[0], m.w[1]); m.l.geometry.setDrawRange(0, Math.floor(g * m.n / 6) * 6); m.mat.opacity = (m.opacity) * seg(t, m.w[0], m.w[0] + .01) * (1 - seg(t, .30, .39)); m.l.visible = m.mat.opacity > .01; }
      // lights
      let ledMax = 0;
      for (const l of leds) { const k = ease(seg(t, l.a, l.b)); l.mat.emissiveIntensity = k * 2.6; l.sp.material.opacity = k * .5; l.m.visible = t >= l.showAt; ledMax = Math.max(ledMax, k); }
      const sp = lightK(.84, .875), pe = lightK(.85, .88), day = lightK(.80, .89);
      warmPts.forEach((p, i) => { p.intensity = lightK(.82 + i * .01, .87) * 1.6; });
      spots.forEach(s => { s.intensity = sp * 16; });
      cans.forEach(m => { m.emissiveIntensity = sp * 2; }); pend.forEach(m => { m.emissiveIntensity = pe * 2.2; });
      sun.intensity = 2.4 - 1.95 * day; hemi.intensity = .5 - .3 * day;
      M.window.color.setScalar(6 - 4.8 * day);
      renderer.toneMappingExposure = 1 + .12 * day;
      blobMat.opacity = .5 * seg(t, .69, .73);
      const pos = sparkGeo.attributes.position.array;
      for (let i = 0; i < N_SPARK; i++) { const s = sparks[i], a = (t - s.tb) / .014; if (a < 0 || a > 1) { pos[i * 3 + 1] = -20; continue; } pos[i * 3] = s.x + s.vx * a * .5; pos[i * 3 + 1] = s.y + s.vy * a * .5 - .8 * a * a; pos[i * 3 + 2] = s.z + s.vz * a * .5; }
      sparkGeo.attributes.position.needsUpdate = true;
      S.schedule();
    }
    setT(0);
    return Object.assign(S, { setT, get t() { return t; } });
  }
  window.Showroom = { create };
})();
