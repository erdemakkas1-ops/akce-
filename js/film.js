// Akçe: the scroll film. One 3D system (js/wall3d.js) is drawn as gold plan lines, rises from the floor,
// gets its wood and finally its lights while the page scrolls through the pinned stage.
// Scroll progress maps to film time through MAP (so each beat lingers); the playhead eases toward it,
// and the scene is drawn only while the film is on screen and the playhead is moving.
(() => {
  const film = document.getElementById('film'), canvas = document.getElementById('film-3d');
  if (!film || !canvas || !window.THREE || !window.Wall3D) return;
  const { seg, ease, clamp } = window.Wall3D, lerp = (a, b, k) => a + (b - a) * k;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAP = [[0, 0], [.05, .06], [.2, .24], [.34, .34], [.46, .5], [.62, .56], [.74, .76], [.86, .8], [.94, .95], [1, 1]];
  const interp = p => { for (let i = 1; i < MAP.length; i++) if (p <= MAP[i][0]) { const [a, ta] = MAP[i - 1], [b, tb] = MAP[i]; return ta + (tb - ta) * (p - a) / (b - a); } return 1; };
  // camera keyframes: t, azimuth, elevation, zoom, target x, target y (m), field of view
  const SHOTS = [
    [0.00, -.55, .07, .85, 0, 1.2, 32], [0.24, -.38, .12, .95, 0, 1.2, 32], [0.50, .08, .16, 1.05, 0, 1.2, 32],
    [0.60, .30, .10, 1.15, -.2, 1.0, 30], [0.70, .40, .05, 2.5, -1.05, .45, 30], [0.80, .10, .14, 1.05, 0, 1.2, 32], [1.00, -.18, .16, .92, 0, 1.2, 32]
  ];
  const shot = t => {
    let i = 0; while (i < SHOTS.length - 2 && t > SHOTS[i + 1][0]) i++;
    const a = SHOTS[i], b = SHOTS[i + 1], k = ease(clamp((t - a[0]) / (b[0] - a[0]))), o = [];
    for (let j = 1; j < 7; j++) o.push(lerp(a[j], b[j], k));
    return o;
  };
  let w3;
  try {
    w3 = window.Wall3D.create(canvas, { bg: 0x0b1424, floor: 0x7d8696, floorTone: 0x8a8f99, wallOverride: 0x59647c, dim: true, ceiling: true, shiftX: .3, distMul: 1.45, exposure: 1.1 });
    w3.setParams({ sys: 'bolucu', metal: 'siyah', wood: 'mese', light: 'led', wall: 'beyaz', W: 300, H: 250 }, false);
  } catch (e) { film.classList.add('static'); return; }
  if (reduce) { film.classList.add('static'); w3.setT(1); w3.setView({ az: -.3, pol: .12 }); return; }

  const stage = film.querySelector('.stage'), intro = film.querySelector('.intro'), end = film.querySelector('.end');
  const chaps = [...film.querySelectorAll('.chap')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const tags = [...film.querySelectorAll('.tag')].map(el => ({ el, at: el.dataset.at.split(',').map(Number), from: +el.dataset.from, to: +el.dataset.to }));
  const last = new WeakMap();
  const fade = (el, o, y) => {
    const key = o.toFixed(2) + '|' + Math.round(y);
    if (last.get(el) === key) return; last.set(el, key);
    el.style.opacity = o.toFixed(2); el.style.transform = `translate3d(0,${Math.round(y)}px,0)`; el.style.visibility = o > .01 ? 'visible' : 'hidden';
  };

  let target = 0, current = 0, running = false, visible = true, plot = 0;
  function draw() {
    const t = current;
    w3.setT(t);
    const [az, pol, zoom, tx, ty, fov] = shot(t);
    w3.setView({ az, pol, zoom: zoom * (.88 + .12 * plot), tx, ty, fov });
    fade(intro, 1 - seg(t, .03, .11), -seg(t, .03, .11) * 30);
    for (const c of chaps) {
      const i = seg(t, c.from, c.from + .04), o = 1 - seg(t, c.to - .04, c.to);
      fade(c.el, Math.min(i, o), (1 - i) * 24 - (1 - o) * 24);
    }
    fade(end, seg(t, .9, .96), (1 - seg(t, .9, .96)) * 20);
    for (const g of tags) {
      const o = Math.min(seg(t, g.from, g.from + .03), 1 - seg(t, g.to - .03, g.to)), pt = w3.project(...g.at);
      g.el.style.left = pt.x.toFixed(0) + 'px'; g.el.style.top = pt.y.toFixed(0) + 'px';
      fade(g.el, pt.ok ? o : 0, 0);
    }
  }
  function tick() {
    current += (target - current) * .18;
    if (Math.abs(target - current) < .0008) current = target;
    draw();
    if (current !== target && visible) requestAnimationFrame(tick); else running = false;
  }
  function wake() { if (!running) { running = true; requestAnimationFrame(tick); } }
  function update() {
    const r = film.getBoundingClientRect(), sh = stage.offsetHeight;
    visible = r.bottom > 0 && r.top < innerHeight;
    if (!visible) return;
    target = interp(clamp(-r.top / Math.max(1, film.offsetHeight - 2 * sh)));
    wake();
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);

  // intro: the plan is plotted on load
  const t0 = performance.now();
  (function plotIn(now) {
    plot = ease(clamp((now - t0) / 1800)); w3.setPlot(plot); draw();
    if (plot < 1) requestAnimationFrame(plotIn);
  })(t0);
  update();
})();
