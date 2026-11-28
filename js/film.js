// Akçe: the scroll film. One 3D system (js/wall3d.js) is drawn as gold plan lines, rises from the floor,
// gets its wood and finally its lights while the page scrolls through the pinned stage.
(() => {
  const film = document.getElementById('film'), canvas = document.getElementById('film-3d');
  if (!film || !canvas || !window.THREE || !window.Wall3D) return;
  const { seg, ease, clamp } = window.Wall3D, lerp = (a, b, k) => a + (b - a) * k;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w3;
  try {
    w3 = window.Wall3D.create(canvas, { bg: 0x0f1b2d, floor: 0x151f30, wallOverride: 0x1d2a42, dim: true, shiftX: .3, distMul: 1.45, az: -.5, pol: .1, exposure: 1.05 });
  } catch (e) { film.classList.add('static'); return; }
  w3.setParams({ sys: 'bolucu', metal: 'siyah', wood: 'mese', light: 'led', wall: 'beyaz', W: 300, H: 250 }, false);
  if (reduce) { film.classList.add('static'); w3.setT(1); w3.setView({ az: -.3, pol: .12 }); return; }

  const intro = film.querySelector('.intro'), end = film.querySelector('.end');
  const chaps = [...film.querySelectorAll('.chap')].map(el => ({ el, from: +el.dataset.from, to: +el.dataset.to }));
  const fade = (el, o, y) => { el.style.opacity = o.toFixed(3); el.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; el.style.visibility = o > .01 ? 'visible' : 'hidden'; };

  function update() {
    const r = film.getBoundingClientRect(), t = clamp(-r.top / Math.max(1, film.offsetHeight - innerHeight));
    w3.setT(t);
    w3.setView({ az: lerp(-.55, .5, ease(t)), pol: lerp(.07, .22, ease(seg(t, .1, .9))), zoom: lerp(.95, 1.05, ease(t)) });
    fade(intro, 1 - seg(t, .03, .11), -seg(t, .03, .11) * 30);
    for (const c of chaps) {
      const i = seg(t, c.from, c.from + .04), o = 1 - seg(t, c.to - .04, c.to);
      fade(c.el, Math.min(i, o), (1 - i) * 24 - (1 - o) * 24);
    }
    fade(end, seg(t, .9, .96), (1 - seg(t, .9, .96)) * 20);
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
})();
