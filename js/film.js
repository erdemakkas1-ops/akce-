// Akçe: the scroll film driver. The page scroll position is the only clock: scroll progress p sets the film
// time t, the playhead eases toward it, and everything (parts, camera, text, tags) is a pure function of t,
// so scrolling back plays the film in reverse. Nothing plays by itself. Drawn only while on screen and moving.
(() => {
  const film = document.getElementById('film'), canvas = document.getElementById('film-3d');
  if (!film || !canvas || !window.THREE || !window.Showroom) return;
  const { seg, ease, clamp } = window.Gfx;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  let sr;
  try { sr = window.Showroom.create(canvas); } catch (e) { film.classList.add('static'); return; }
  const stage = film.querySelector('.stage'), intro = film.querySelector('.intro'), fin = film.querySelector('.final');
  const chaps = [...film.querySelectorAll('.chap')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const tags = [...film.querySelectorAll('.tag')].map(el => ({ el, at: el.dataset.at.split(',').map(Number), from: +el.dataset.from, to: +el.dataset.to }));
  const last = new WeakMap();
  const fade = (el, o, y) => {
    const key = o.toFixed(2) + '|' + Math.round(y);
    if (last.get(el) === key) return; last.set(el, key);
    el.style.opacity = o.toFixed(2); el.style.transform = `translate3d(0,${Math.round(y)}px,0)`; el.style.visibility = o > .01 ? 'visible' : 'hidden';
  };
  function pose(t) {
    sr.setT(t);
    const [az, pol, dist, tx, ty, tz, fov] = shot(t);
    sr.setView({ az, pol, dist, tx, ty, tz, fov });
  }
  function overlay(t) {
    fade(intro, 1 - seg(t, .012, .05), -seg(t, .012, .05) * 30);
    for (const c of chaps) {
      const i = seg(t, c.from, c.from + .012), o = 1 - seg(t, c.to - .012, c.to);
      fade(c.el, Math.min(i, o), (1 - i) * 22 - (1 - o) * 22);
    }
    if (fin) fade(fin, seg(t, .965, .985), (1 - seg(t, .965, .985)) * 20);
    for (const g of tags) {
      const o = Math.min(seg(t, g.from, g.from + .012), 1 - seg(t, g.to - .012, g.to)), pt = sr.project(...g.at);
      g.el.style.left = pt.x.toFixed(0) + 'px'; g.el.style.top = pt.y.toFixed(0) + 'px'; fade(g.el, pt.ok ? o : 0, 0);
    }
  }
  if (reduce) { film.classList.add('static'); pose(1); sr.setView({ az: -.05, pol: .1, dist: 12 }); canvas.classList.add('on'); return; }

  let target = 0, current = 0, running = false, visible = true, ready = false;
  const draw = () => { pose(current); overlay(current); };
  // frame-rate independent easing: the playhead closes the gap at the same speed on a slow device
  let lastNow = 0;
  function tick(now) {
    const dt = lastNow ? Math.min(.1, (now - lastNow) / 1000) : .016; lastNow = now;
    current += (target - current) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - current) < .0004) current = target;
    draw();
    if (current !== target && visible) requestAnimationFrame(tick); else { running = false; lastNow = 0; }
  }
  const wake = () => { if (ready && !running) { running = true; lastNow = 0; requestAnimationFrame(tick); } };
  function update() {
    const r = film.getBoundingClientRect(), sh = stage.offsetHeight;
    visible = r.bottom > 0 && r.top < innerHeight;
    if (!visible) return;
    target = clamp(-r.top / Math.max(1, film.offsetHeight - 2 * sh));
    wake();
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);

  // compile every shader (all parts shown once) before the film appears, so nothing stalls while scrolling
  (async () => {
    try {
      sr.setT(1); const hidden = [];
      sr.scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
      await (sr.renderer.compileAsync ? sr.renderer.compileAsync(sr.scene, sr.camera) : Promise.resolve(sr.renderer.compile(sr.scene, sr.camera)));
      hidden.forEach(o => { o.visible = false; });
    } catch (e) { /* the first frames compile instead */ }
    ready = true; update(); draw(); canvas.classList.add('on');
  })();
  window.__sr = sr;
  window.__film = { seek: t => { target = current = clamp(t); draw(); }, stats: () => sr.info };
})();
