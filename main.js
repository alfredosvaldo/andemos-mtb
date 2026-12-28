const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 700px)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
if (reduced) root.classList.add('flat');

/* ---------- Películas: cargan al acercarse, corren solo a la vista ---------- */
let paused = false;
const films = $$('video[data-film]'), visible = new Set();
const sync = v => {
  if (v.hasAttribute('data-scrub')) return;
  visible.has(v) && !paused ? v.play().catch(() => {}) : v.pause();
};
const upright = matchMedia('(orientation: portrait)').matches;
const file = v => `media/${v.dataset.film}${small || 'tall' in v.dataset || (upright && !v.closest('.win')) ? '-m' : ''}`;
for (const v of films) v.poster = file(v) + '.jpg';
if (!reduced) {
  const btn = $('.pause');
  const load = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const v = e.target;
    load.unobserve(v);
    const url = file(v) + '.mp4';
    v.preload = 'auto';
    // Completo en memoria: avanzar con el scroll no depende de la red, y Safari
    // no reproduce desde Cloudflare Workers, que no entrega el archivo por partes
    fetch(url).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => {
      v.src = URL.createObjectURL(b);
      if (!v.hasAttribute('data-scrub')) return sync(v);
      // iOS no pinta cuadros al buscar hasta que el video corrió una vez
      return v.play().then(() => v.pause());
    }).catch(() => {}); // sin video queda el póster
  }), { rootMargin: '60% 0px' });
  const see = new IntersectionObserver(es => es.forEach(e => {
    visible[e.isIntersecting ? 'add' : 'delete'](e.target);
    if (e.target.src) sync(e.target);
    btn.hidden = ![...visible].some(v => !v.hasAttribute('data-scrub'));
  }));
  addEventListener('load', () => films.forEach(v => { load.observe(v); see.observe(v); }));

  btn.onclick = () => {
    paused = !paused;
    btn.setAttribute('aria-label', paused ? 'Reproducir video' : 'Pausar video');
    btn.classList.toggle('off', paused);
    films.forEach(sync);
  };
}

/* ---------- La línea: un solo sendero de arriba a abajo ---------- */
const trail = $('.trail'), tint = $('#tint'), main = $('main');
let H = 0, W = 0, segs = [], samples = [];
function drawTrail() {
  W = main.clientWidth; H = main.offsetHeight;
  const secs = $$('section[data-line]'), top = main.getBoundingClientRect().top;
  const css = getComputedStyle($('.who')), gap = parseFloat(css.paddingTop), pad = parseFloat(getComputedStyle($('.over')).paddingLeft);
  const yOf = el => el.getBoundingClientRect().top - top;
  // Baja por los márgenes y cruza solo en los espacios vacíos, como un zigzag de cerro
  const crossings = [...secs.slice(1).filter(s => !s.matches('.ruta, .end')).map(s => yOf(s) + gap * .46), ...$$('.rider').map(r => yOf(r) - gap * .5)].sort((p, q) => p - q);
  const L = pad * .42, R = W - pad * .42, h = gap * .36;
  let x = R, y = innerHeight * .5;
  // Un SVG por tramo: al avanzar solo se repinta el tramo donde va la punta
  // El primero parte entre el logo y el menú; en celular dobla antes del título
  const parts = [[0, y, W > 700 ? `M${W * .3},0C${W * .3},${innerHeight * .3} ${R},${innerHeight * .12} ${R},${y}` : `M${W * .6},0C${W * .6},90 ${R},45 ${R},150L${R},${y}`]];
  for (const c of crossings) {
    const to = x === R ? L : R;
    parts.push([y, c + h, `M${x},${y}L${x},${c - h}C${x},${c + h * .7} ${to},${c - h * .7} ${to},${c + h}`]);
    x = to; y = c + h;
  }
  const goal = yOf($('.end h2'));
  parts.push([y, goal, `M${x},${y}L${x},${goal - innerHeight * .4}C${x},${goal - innerHeight * .1} ${W * .5},${goal - innerHeight * .32} ${W * .5},${goal - 24}`]);
  tint.setAttribute('y2', H);
  tint.innerHTML = secs.map(s => {
    const r = s.getBoundingClientRect(), a = (r.top - top) / H, b = (r.bottom - top) / H, c = s.dataset.line;
    return `<stop offset="${a}" stop-color="${c}"/><stop offset="${b}" stop-color="${c}"/>`;
  }).join('');
  trail.replaceChildren(...parts.map(([a, b, d]) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', `0 ${a - 6} ${W} ${b - a + 12}`);
    s.style.cssText = `top:${a - 6}px;height:${b - a + 12}px`;
    s.innerHTML = `<path fill="none" stroke="url(#tint)" d="${d}"/>`;
    return s;
  }));
  let start = 0; samples = [];
  segs = $$('path', trail).map(path => {
    const len = path.getTotalLength(), seg = { path, len, start, off: -1 };
    for (let i = 0; i <= 40; i++) samples.push([path.getPointAtLength(len * i / 40).y, start + len * i / 40]);
    if (!reduced) path.style.strokeDasharray = len;
    start += len;
    return seg;
  });
}
function drawTip(tip) {
  for (const s of segs) {
    const off = clamp(s.start + s.len - tip, 0, s.len);
    if (Math.abs(off - s.off) > .5 || (off !== s.off && (!off || off === s.len))) s.path.style.strokeDashoffset = s.off = off;
  }
}
const lenAt = y => { for (const [sy, l] of samples) if (sy >= y) return l; return samples.at(-1)[1]; };

/* ---------- La ruta: el perfil cambia de forma con cada habilidad ---------- */
const N = 120, ruta = $('.ruta'), scrub = $('[data-scrub]'), items = $$('.skills li');
const ghost = $('.ghost'), done = $('.done'), dot = $('.dot'), profile = $('.profile');
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
const shapes = [
  x => 110,                                                               // posición: estable
  x => 100 + 62 * Math.sin(x * Math.PI * 5),                              // curvas
  x => 160 - 150 * bump(x, .55, .15) + 22 * bump(x, .28, .07),            // saltos: comprimir y volar
  x => 40 + 110 * x + 18 * Math.sin(x * 26) + 12 * Math.sin(x * 61),      // sendero: bajar bombeando
].map(f => Array.from({ length: N + 1 }, (_, i) => f(i / N)));
const line = (ys, n) => 'M' + ys.slice(0, n + 1).map((y, i) => `${(i / N * 1000).toFixed(1)},${y.toFixed(1)}`).join('L');
let now = -1, box = {};
function drawRuta(p) {
  const s = clamp(p * 4, 0, 3.999), i = s | 0, f = s - i;
  if (i !== now) { items.forEach((li, k) => li.classList.toggle('on', k === i)); now = i; }
  // se transforma en el último 25% de cada etapa
  const m = i < 3 ? clamp((f - .75) / .25) : 0, e = m * m * (3 - 2 * m);
  const ys = shapes[i].map((y, k) => y + e * (shapes[Math.min(3, i + 1)][k] - y));
  const n = Math.floor(p * N);
  ghost.setAttribute('d', line(ys, N));
  done.setAttribute('d', line(ys, Math.max(1, n)));
  dot.style.transform = `translate(${(p * box.w).toFixed(1)}px, ${(box.y + (ys[n] + (ys[Math.min(N, n + 1)] - ys[n]) * (p * N - n)) / 200 * box.h).toFixed(1)}px)`;
  if (scrub.duration && !scrub.seeking) {
    const t = p * (scrub.duration - .06);
    if (Math.abs(t - scrub.currentTime) > .02) scrub.currentTime = t;
  }
}

/* ---------- Un solo ciclo por cuadro ---------- */
const header = $('.top');
let last = scrollY, clock = 0, speed = 0, tip = 0, film = -1;
// La velocidad estira las letras con transform: no obliga a recalcular la página
const words = $$('.stretch').map(el => ({ el, give: 0, on: false }));
const near = new IntersectionObserver(es => es.forEach(e => {
  const w = words.find(w => w.el === e.target);
  w.on = e.isIntersecting;
}));
words.forEach(w => near.observe(w.el));
let shown = 0;
function frame(time) {
  const dt = Math.min(50, time - clock || 16), y = scrollY, dy = y - last;
  clock = time; last = y;
  // suavizado por tiempo: igual a 60 que a 120 Hz
  const ease = ms => 1 - Math.exp(-dt / ms);
  const target = clamp(Math.abs(dy) / dt / 5);
  speed += (target - speed) * ease(target > speed ? 70 : 230);
  if (speed < .004) speed = 0;
  if (speed !== shown) {
    shown = speed;
    for (const w of words) if (w.on || !speed) {
      w.el.style.willChange = speed ? 'transform' : ''; // capa propia solo mientras se mueve
      w.el.style.transform = speed ? `scaleX(${(1 + speed * w.give / 400).toFixed(4)})` : '';
    }
  }
  if (dy) {
    header.classList.toggle('solid', y > innerHeight * .8);
    header.classList.toggle('away', (dy > 0 && y > innerHeight * .5) || (innerHeight <= 520 && y > box.top - 60 && y < box.top + box.height)); // acostado, el menú taparía la ruta
  }
  const goal = lenAt(y + innerHeight * .72);
  if (Math.abs(goal - tip) > .3) { tip += (goal - tip) * ease(130); drawTip(tip); }
  if (y > box.top - innerHeight && y < box.top + box.height) {
    const p = clamp((y - box.top) / (box.height - innerHeight));
    if (film < 0) film = p;
    if (Math.abs(p - film) > .00005 || !ghost.hasAttribute('d') || scrubLate()) { film += (p - film) * ease(110); drawRuta(film); }
  } else film = -1;
  requestAnimationFrame(frame);
}
// el video quedó atrás: cargó tarde o todavía estaba buscando
const scrubLate = () => scrub.duration && !scrub.seeking && Math.abs(film * (scrub.duration - .06) - scrub.currentTime) > .02;
function measure() {
  drawTrail();
  drawTip(tip);
  const r = ruta.getBoundingClientRect(), p = profile.getBoundingClientRect();
  box = { top: r.top + scrollY, height: r.height, w: p.width, h: p.height, y: p.top - $('.stage').getBoundingClientRect().top };
  for (const w of words) w.give = parseFloat(getComputedStyle(w.el).getPropertyValue('--give')) || 45;
}
if (reduced) { drawTrail(); }
else { document.fonts.ready.then(() => { measure(); requestAnimationFrame(frame); }); }
let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(reduced ? drawTrail : measure, 150); }).observe(main);

/* ---------- Opiniones ---------- */
const quotes = $('.quotes');
$$('.arrows button').forEach(b => b.onclick = () => {
  const n = quotes.children.length, i = Math.round(quotes.scrollLeft / quotes.clientWidth);
  quotes.scrollTo({ left: ((i + +b.dataset.step + n) % n) * quotes.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
});
