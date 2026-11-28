// Akçe: "Sistemini tasarla". An elevation of a wall system, drawn to scale from the visitor's choices.
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.getElementById('des-svg'), form = document.getElementById('des-form'), cv = document.getElementById('des-3d');
  let w3 = null;
  try {
    if (window.THREE && window.Wall3D) w3 = window.Wall3D.create(cv, { bg: 0xe9e4da, floor: 0xcfc8bb, az: -.4, pol: .14 });
  } catch (e) { w3 = null; }
  if (!w3) { cv.hidden = true; svg.hidden = false; const h = document.querySelector('.view-hint'); if (h) h.hidden = true; }
  const METAL = { siyah: ['#1b1b1d', 'Mat siyah'], antrasit: ['#3c4046', 'Antrasit'], bronz: ['#7a5a38', 'Bronz'] };
  const WOOD = { mese: ['#c9a26b', 'Meşe'], ceviz: ['#6b4630', 'Ceviz'], beyaz: ['#e9e5dc', 'Beyaz'] };
  const WALL = { beyaz: ['#ece9e3', 'Beyaz'], gri: ['#8c8f93', 'Gri'], tugla: ['#9a5a44', 'Tuğla'] };
  const SYS = { askilik: 'Askılık duvarı', raf: 'Raf duvarı', bolucu: 'Bölücü raf' };
  const LIGHT = { led: 'LED şerit', spot: 'Ray spot', yok: 'Aydınlatma yok' };
  const GLOW = '#ffd9a0', LED = '#ffa733';

  const el = (tag, attrs = {}, parent = svg) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.appendChild(n); return n;
  };
  const val = f => Object.fromEntries(new FormData(f).entries());

  function draw(v) {
    const W = +v.W, H = +v.H, metal = METAL[v.metal][0], wood = WOOD[v.wood][0], wall = WALL[v.wall][0];
    svg.replaceChildren();
    const defs = el('defs');
    const blur = el('filter', { id: 'bl', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 4 }, blur);
    const cone = el('linearGradient', { id: 'cone', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': GLOW, 'stop-opacity': .55 }, cone);
    el('stop', { offset: 1, 'stop-color': GLOW, 'stop-opacity': 0 }, cone);
    const brick = el('pattern', { id: 'brick', width: 40, height: 20, patternUnits: 'userSpaceOnUse' }, defs);
    el('rect', { width: 40, height: 20, fill: WALL.tugla[0] }, brick);
    [[0, 0, 19], [20, 0, 19], [10, 10, 19], [30, 10, 19], [-10, 10, 19]].forEach(([x, y]) => el('rect', { x: x + 1, y: y + 1, width: 18, height: 8, fill: '#a9654d' }, brick));
    el('rect', { x: 0, y: 0, width: 600, height: 370, fill: v.wall === 'tugla' ? 'url(#brick)' : wall });
    el('rect', { x: 0, y: 370, width: 600, height: 30, fill: '#cfc8bb' });
    el('rect', { x: 0, y: 369, width: 600, height: 2, fill: 'rgba(0,0,0,.25)' });

    const s = Math.min(520 / W, 330 / H), w = W * s, h = H * s, x0 = (600 - w) / 2, y0 = 370 - h, fy = cm => 370 - cm * s;
    const bays = Math.max(1, Math.round(W / 90)), bw = w / bays, pw = Math.max(3, 3.5 * s);
    const g = el('g');
    const rect = (x, y, wd, ht, fill, extra = {}) => el('rect', { x, y, width: wd, height: ht, fill, ...extra }, g);

    // light behind the structure
    if (v.light === 'spot') {
      for (let i = 0; i < bays; i++) {
        const cx = x0 + bw * (i + .5);
        el('polygon', { points: `${cx - 6},${y0 - 4} ${cx + 6},${y0 - 4} ${cx + bw * .42},${y0 + h * .8} ${cx - bw * .42},${y0 + h * .8}`, fill: 'url(#cone)' }, g);
      }
    }
    if (v.sys === 'askilik') {
      const bar = fy(Math.min(165, H - 40));
      for (let i = 0; i < bays; i++) {
        const bx = x0 + bw * i;
        const n = Math.max(3, Math.round(bw / 11));
        for (let k = 0; k < n; k++) {
          const hx = bx + bw * (k + .5) / n, c = ['#d9d3c7', '#b9704f', '#6e7c6a', '#c9b79a'][(i + k) % 4];
          el('path', { d: `M${hx} ${bar}l0 -5M${hx - 6} ${bar + 15}L${hx} ${bar - 2}L${hx + 6} ${bar + 15}Z`, fill: c, stroke: 'none', opacity: .9 }, g);
        }
      }
      rect(x0, bar - 2, w, 4, metal);
      rect(x0, y0, w, 4, metal);
      rect(x0, fy(H - 30) - 3, w, 6, wood);
      rect(x0, fy(35) - 3, w, 6, wood);
      if (v.light === 'led') for (let i = 1; i < bays; i++) rect(x0 + bw * i - 1, y0 + 6, 2, h - 12, LED, { filter: 'url(#bl)', opacity: .9 });
    } else if (v.sys === 'raf') {
      const n = Math.min(6, Math.max(3, Math.round(H / 55)));
      for (let k = 0; k < n; k++) {
        const cm = 20 + (H - 40) * k / (n - 1), yy = fy(cm);
        if (v.light === 'led') rect(x0, yy + 4, w, 3, LED, { filter: 'url(#bl)', opacity: .95 });
        rect(x0, yy - 3, w, 6, wood);
        rect(x0, yy + 3, w, 1.5, 'rgba(0,0,0,.25)');
      }
    } else {
      const rows = Math.max(3, Math.round(H / 50)), bh = h / rows;
      for (let i = 0; i < bays; i++) for (let j = 0; j < rows; j++) {
        if ((i * 3 + j * 5) % 4 === 0) {
          const bx = x0 + bw * i + 3, by = y0 + bh * j + 3;
          rect(bx, by, bw - 6, bh - 6, wood);
          rect(bx + 4, by + 4, bw - 14, bh - 14, 'rgba(0,0,0,.28)');
          if (v.light === 'led') rect(bx + 6, by + 6, bw - 18, 2, LED, { filter: 'url(#bl)', opacity: .95 });
        }
      }
      for (let j = 0; j <= rows; j++) rect(x0, Math.min(y0 + bh * j, 370) - 1.5, w, 3, metal);
    }
    // posts and frame
    for (let i = 0; i <= bays; i++) {
      const px = Math.min(Math.max(x0 + bw * i - pw / 2, x0), x0 + w - pw);
      rect(px, y0, pw, h, metal);
    }
    if (v.sys !== 'askilik') rect(x0, y0, w, 3.5, metal);
    // spot rail and lamps
    if (v.light === 'spot') {
      rect(x0 - 8, y0 - 12, w + 16, 3, '#222');
      for (let i = 0; i < bays; i++) {
        const cx = x0 + bw * (i + .5);
        el('path', { d: `M${cx - 5} ${y0 - 9}h10l-3 8h-4z`, fill: '#222' }, g);
        el('circle', { cx, cy: y0 - 1, r: 2, fill: GLOW }, g);
      }
    }
    // dimension lines
    const dim = (x1, y1, x2, y2) => el('path', { d: `M${x1} ${y1}L${x2} ${y2}`, stroke: 'rgba(15,27,45,.7)', 'stroke-width': 1, fill: 'none' }, g);
    const tx = (x, y, t, a = 'middle') => { const n = el('text', { x, y, 'text-anchor': a, 'font-size': 11, fill: v.wall === 'gri' || v.wall === 'tugla' ? '#fff' : '#0f1b2d', 'font-family': 'JetBrains Mono, monospace' }, g); n.textContent = t; };
    dim(x0, 384, x0 + w, 384); dim(x0, 380, x0, 388); dim(x0 + w, 380, x0 + w, 388);
    tx(x0 + w / 2, 396, `${W} cm`);
    svg.setAttribute('aria-label', `${SYS[v.sys]}, ${W} × ${H} cm, ${METAL[v.metal][1]} metal, ${WOOD[v.wood][1]} ahşap, ${LIGHT[v.light]}`);
    return bays;
  }

  const spec = document.getElementById('des-spec');
  const row = (k, t) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = t; d.append(a, b); spec.appendChild(d); };
  function update(replay = true) {
    const v = val(form), bays = w3 ? Math.max(1, Math.round(+v.W / 90)) : draw(v);
    if (w3) w3.setParams(v, replay);
    document.getElementById('o-w').textContent = v.W + ' cm';
    document.getElementById('o-h').textContent = v.H + ' cm';
    spec.replaceChildren();
    row('Sistem', SYS[v.sys]); row('Ölçü', `${v.W} × ${v.H} cm`); row('Bölme', `${bays} modül`);
    row('Malzeme', `${METAL[v.metal][1]} metal, ${WOOD[v.wood][1].toLowerCase()} ahşap`);
    row('Arka duvar', WALL[v.wall][1]); row('Işık', LIGHT[v.light]);
  }
  let queued = 0;
  form.addEventListener('input', e => {
    const replay = e.target.type !== 'range';
    cancelAnimationFrame(queued); queued = requestAnimationFrame(() => update(replay));
  });
  if (w3) {
    let drag = null;
    const clampA = (v, a, b) => Math.min(b, Math.max(a, v));
    cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ...w3.view }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      w3.setView({ az: clampA(drag.az - (e.clientX - drag.x) * .006, -1.1, 1.1), pol: clampA(drag.pol + (e.clientY - drag.y) * .004, .02, .6) });
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('keydown', e => {
      const v = w3.view, st = .12;
      if (e.key === 'ArrowLeft') w3.setView({ az: clampA(v.az - st, -1.1, 1.1) });
      else if (e.key === 'ArrowRight') w3.setView({ az: clampA(v.az + st, -1.1, 1.1) });
      else if (e.key === 'ArrowUp') w3.setView({ pol: clampA(v.pol + .05, .02, .6) });
      else if (e.key === 'ArrowDown') w3.setView({ pol: clampA(v.pol - .05, .02, .6) });
      else return; e.preventDefault();
    });
  }
  form.addEventListener('submit', e => e.preventDefault());
  update();

  document.getElementById('des-send').addEventListener('click', () => {
    const v = val(form);
    const msg = ['Merhaba Akçe Mimarlık, sitenizdeki tasarım aracında bir sistem kurdum:',
      `Sistem: ${SYS[v.sys]}`, `Ölçü: ${v.W} × ${v.H} cm`,
      `Metal: ${METAL[v.metal][1]}`, `Ahşap: ${WOOD[v.wood][1]}`,
      `Arka duvar: ${WALL[v.wall][1]}`, `Işık: ${LIGHT[v.light]}`,
      'Görüşmek isterim.'].join('\n');
    window.akce?.copyAndOpen(msg);
  });
})();
