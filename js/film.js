// Akçe: the scroll film driver. The page scroll position is the only clock: scroll progress p sets the film
// time t, the playhead eases toward it, and everything (picture, camera, text, tags) is a pure function of t,
// so scrolling back plays the film in reverse. Nothing plays by itself. Drawn only while on screen and moving.
// Two renderers behind one clock: a Cycles-rendered frame sequence (img/film/, preferred) and the live
// three.js showroom (js/showroom.js) when the frames are missing or fail to load.
(() => {
  const film = document.getElementById('film'), canvas = document.getElementById('film-3d');
  if (!film || !canvas) return;
  // three.js is only needed for the live fallback and the kitchen, so it is loaded on demand, not with the page
  const load = (...srcs) => { const c = (window.__akceScripts ||= {}); return srcs.reduce((p, src) => p.then(() => c[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); })), Promise.resolve()); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), seg = (t, a, b) => clamp((t - a) / (b - a));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = film.querySelector('.stage'), intro = film.querySelector('.intro'), fin = film.querySelector('.final');
  const chaps = [...film.querySelectorAll('.chap')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const tags = [...film.querySelectorAll('.tag')].map(el => ({ el, at: el.dataset.at.split(',').map(Number), from: +el.dataset.from, to: +el.dataset.to }));
  const last = new WeakMap();
  const place = (el, x, y, o) => {   // transform and opacity only: no layout
    const key = Math.round(x) + '|' + Math.round(y) + '|' + o.toFixed(2); if (last.get(el) === key) return; last.set(el, key);
    el.style.transform = `translate3d(${Math.round(x)}px,${Math.round(y)}px,0)`; el.style.opacity = o.toFixed(2); el.style.visibility = o > .01 ? 'visible' : 'hidden';
  };
  const fade = (el, o, y) => {
    const key = o.toFixed(2) + '|' + Math.round(y);
    if (last.get(el) === key) return; last.set(el, key);
    el.style.opacity = o.toFixed(2); el.style.transform = `translate3d(0,${Math.round(y)}px,0)`; el.style.visibility = o > .01 ? 'visible' : 'hidden';
  };
  function overlayText(t) {
    fade(intro, 1 - seg(t, .012, .05), -seg(t, .012, .05) * 30);
    for (const c of chaps) {
      const i = seg(t, c.from, c.from + .012), o = 1 - seg(t, c.to - .012, c.to);
      fade(c.el, Math.min(i, o), (1 - i) * 22 - (1 - o) * 22);
    }
    if (fin) fade(fin, seg(t, .965, .985), (1 - seg(t, .965, .985)) * 20);
  }
  // one scroll clock: scroll → target t, playhead eased by time (frame-rate independent), drawn only while on screen and moving
  function clock(draw, isReady) {
    let target = 0, current = 0, running = false, visible = true, lastNow = 0;
    function tick(now) {
      const dt = lastNow ? Math.min(.1, (now - lastNow) / 1000) : .016; lastNow = now;
      current += (target - current) * (1 - Math.exp(-dt * 9));
      if (Math.abs(target - current) < .0004) current = target;
      draw(current);
      if (current !== target && visible) requestAnimationFrame(tick); else { running = false; lastNow = 0; }
    }
    const wake = () => { if (isReady() && !running) { running = true; lastNow = 0; requestAnimationFrame(tick); } };
    // geometry is measured on load / resize only; a scroll handler then reads scrollY and does arithmetic
    let top = 0, len = 1, bottom = 1;
    const measure = () => { const r = film.getBoundingClientRect(), sh = stage.offsetHeight; top = r.top + scrollY; bottom = top + film.offsetHeight; len = Math.max(1, film.offsetHeight - 2 * sh); };
    function update() {
      visible = scrollY < bottom && scrollY + innerHeight > top;
      if (!visible) return;
      target = clamp((scrollY - top) / len);
      wake();
    }
    measure();
    addEventListener('scroll', update, { passive: true }); addEventListener('resize', () => { measure(); update(); }); addEventListener('load', () => { measure(); update(); });
    return { update, seek(t) { target = current = clamp(t); draw(current); } };
  }

  // ---------- A: rendered frame sequence ----------
  async function startSequence(man) {
    const seq = document.createElement('canvas'); seq.id = 'film-seq'; seq.setAttribute('aria-hidden', 'true'); stage.insertBefore(seq, stage.firstChild);
    const ctx = seq.getContext('2d', { alpha: false }), N = man.n;
    const phone = innerWidth <= 760 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    const dir = phone ? man.mobile : man.desktop, iw = phone ? man.mw : man.w, ih = phone ? man.mh : man.h, exists = new Set(phone ? man.haveM : man.have);
    const name = i => dir + 'f' + String(i).padStart(3, '0') + '.webp';
    const avail = i => exists.has(i);
    const have = new Map(), bmps = new Map(), pending = new Set(), LRU = phone ? 10 : 22;
    let failed = 0, shown = -1, W = 1, H = 1, ready = false, curT = 0, cw = 1, ch = 1;
    async function fetchFrame(i) {
      if (have.has(i) || pending.has(i) || !avail(i)) return; pending.add(i);
      try { const r = await fetch(name(i)); if (!r.ok) throw 0; have.set(i, await r.blob()); } catch (e) { failed++; }
      pending.delete(i);
    }
    const nearest = i => { for (let d = 0; d < N; d++) for (const j of [i - d, i + d]) if (j >= 0 && j < N && bmps.get(j)) return j; return -1; };
    async function decode(i) {
      if (bmps.has(i) || !have.has(i)) return; bmps.set(i, null);
      try { bmps.set(i, await createImageBitmap(have.get(i))); } catch (e) { bmps.delete(i); return; }
      while (bmps.size > LRU) { const far = [...bmps.keys()].sort((a, b) => Math.abs(b - curT * (N - 1)) - Math.abs(a - curT * (N - 1)))[0]; bmps.get(far)?.close?.(); bmps.delete(far); }
      paint(false);
    }
    function size() {
      // the frames are 1280 px wide, so a bigger canvas only costs fill rate; CSS scales it up on the GPU
      const r = stage.getBoundingClientRect(), k = Math.min(1, iw / Math.max(1, r.width));
      W = Math.max(1, Math.round(r.width * k)); H = Math.max(1, Math.round(r.height * k)); seq.width = W; seq.height = H; shown = -2; cw = r.width; ch = r.height;
    }
    // the nearest decoded frame is always on screen, so a fast scroll never shows a blank or white frame
    function paint(force) {
      const j = nearest(clamp(Math.round(curT * (N - 1)), 0, N - 1));
      if (j < 0 || (!force && j === shown)) return; shown = j;
      const sc = Math.max(W / iw, H / ih), dw = iw * sc, dh = ih * sc; ctx.drawImage(bmps.get(j), (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    await fetchFrame(0); if (!have.has(0)) return false;
    await decode(0); size(); paint(true); ready = true; seq.classList.add('on'); canvas.hidden = true;
    // controlled preload: ends first, then every 8th, 4th, 2nd, rest; four requests at a time
    const order = [0, N - 1]; for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) if (avail(i) && !order.includes(i)) order.push(i);
    let qi = 0; const pump = async () => { while (qi < order.length && failed < 8) await fetchFrame(order[qi++]); };
    for (let w = 0; w < 4; w++) pump();
    function draw(t) {
      curT = t; const want = Math.round(t * (N - 1));
      for (let d = -3; d <= 3; d++) { const j = clamp(want + d, 0, N - 1); if (have.has(j)) decode(j); else fetchFrame(j).then(() => decode(j)); }
      paint(false); overlayText(t);
      const f = t * (N - 1), a = Math.floor(f), b = Math.min(N - 1, a + 1), u = f - a, sc = Math.max(cw / iw, ch / ih);
      tags.forEach((g, k) => {
        const ta = man.tags[a]?.[k], tb = man.tags[b]?.[k]; if (!ta || !tb) { place(g.el, 0, 0, 0); return; }
        const x = ta[0] + (tb[0] - ta[0]) * u, y = ta[1] + (tb[1] - ta[1]) * u, o = ta[2] + (tb[2] - ta[2]) * u;
        place(g.el, x * iw * sc + (cw - iw * sc) / 2, y * ih * sc + (ch - ih * sc) / 2, o);
      });
    }
    addEventListener('resize', () => { size(); paint(true); });
    if (reduce) { film.classList.add('static'); curT = 1; await fetchFrame(N - 1); await decode(N - 1); paint(true); return true; }
    const ck = clock(draw, () => ready); ck.update(); draw(0);
    window.__film = { seek: t => ck.seek(t), stats: () => ({ mode: 'sequence', loaded: have.size, decoded: [...bmps.values()].filter(Boolean).length, failed, size: [iw, ih] }) };
    return true;
  }

  // ---------- B: live three.js showroom (fallback) ----------
  // camera: t, azimuth, elevation, distance, target x / y / z, field of view
  const SHOTS = [
    [0.00, 0.00, .10, 12.5, 0.0, 1.3, .5, 34], [0.09, -.25, .22, 11.0, 0.0, .3, 1.0, 34], [0.16, -.08, .42, 12.5, 0.0, 0.0, 1.0, 34],
    [0.27, .15, .20, 11.0, 0.0, 1.0, .5, 34], [0.38, .12, .12, 8.5, 1.8, 1.3, -1.5, 32], [0.48, .10, .10, 6.2, 1.7, 1.2, -2.2, 32],
    [0.57, -.30, .10, 6.5, -1.9, .8, -2.2, 32], [0.65, -.10, .15, 10.0, 0.0, 1.0, 1.0, 34], [0.73, .20, .12, 6.5, 1.0, .9, .6, 32],
    [0.80, 0.00, .12, 11.0, 0.0, 1.2, .5, 34], [0.88, -.20, .10, 7.0, -2.4, 1.0, 1.2, 32], [0.92, .50, .08, 5.0, 1.2, .95, .8, 30],
    [0.96, .15, .10, 6.0, 2.0, 1.3, -2.4, 30], [1.00, -.05, .10, 12.0, 0.0, 1.4, .5, 34]
  ];
  const hermite = (v0, v1, m0, m1, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1; };
  function shot(t) {
    let i = 0; while (i < SHOTS.length - 2 && t > SHOTS[i + 1][0]) i++;
    const a = SHOTS[i], b = SHOTS[i + 1], pr = SHOTS[Math.max(0, i - 1)], nx = SHOTS[Math.min(SHOTS.length - 1, i + 2)], dt = b[0] - a[0], u = clamp((t - a[0]) / dt), o = [];
    for (let j = 1; j < 8; j++) {
      const m0 = (b[j] - pr[j]) / Math.max(1e-6, b[0] - pr[0]) * dt, m1 = (nx[j] - a[j]) / Math.max(1e-6, nx[0] - a[0]) * dt;
      o.push(hermite(a[j], b[j], m0, m1, u));
    }
    return o;
  }
  async function start3D() {
    try { await load('js/vendor/three.min.js', 'js/gfx.js?v=1', 'js/showroom.js?v=2'); } catch (e) { film.classList.add('static'); return; }
    if (!window.THREE || !window.Showroom) { film.classList.add('static'); return; }
    let sr; try { sr = window.Showroom.create(canvas); } catch (e) { film.classList.add('static'); return; }
    const pose = t => { sr.setT(t); const [az, pol, dist, tx, ty, tz, fov] = shot(t); sr.setView({ az, pol, dist, tx, ty, tz, fov }); };
    const draw = t => {
      pose(t); overlayText(t);
      for (const g of tags) {
        const o = Math.min(seg(t, g.from, g.from + .012), 1 - seg(t, g.to - .012, g.to)), pt = sr.project(...g.at);
        place(g.el, pt.x, pt.y, pt.ok ? o : 0);
      }
    };
    if (reduce) { film.classList.add('static'); pose(1); sr.setView({ az: -.05, pol: .1, dist: 12 }); canvas.classList.add('on'); return; }
    let ready = false; const ck = clock(draw, () => ready);
    // compile every shader (all parts shown once) before the film appears, so nothing stalls while scrolling
    (async () => {
      try {
        sr.setT(1); const hidden = [];
        sr.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
        await (sr.renderer.compileAsync ? sr.renderer.compileAsync(sr.scene, sr.camera) : Promise.resolve(sr.renderer.compile(sr.scene, sr.camera)));
        hidden.forEach(o => { o.visible = false; });
      } catch (e) { /* the first frames compile instead */ }
      ready = true; ck.update(); draw(0); canvas.classList.add('on');
    })();
    window.__sr = sr; window.__film = { seek: t => ck.seek(t), stats: () => ({ mode: '3d', ...sr.info }) };
  }

  (async () => {
    let man = null;
    try { const r = await fetch('img/film/manifest.json'); if (r.ok) man = await r.json(); } catch (e) { /* no rendered frames */ }
    let ok = false; if (man) { try { ok = await startSequence(man); } catch (e) { ok = false; } }
    if (!ok) await start3D();
  })();
})();
