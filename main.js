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
    if (!v.hasAttribute('data-scrub')) { v.src = url; sync(v); return; }
    // Completo en memoria: avanzar con el scroll no depende de la red
    fetch(url).then(r => r.ok ? r.blob() : Promise.reject(r.status)).then(b => {
      v.src = URL.createObjectURL(b);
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
const trail = $('.trail'), path = $('path', trail), tint = $('#tint'), main = $('main');
let len = 0, H = 0, W = 0, samples = [];
function drawTrail() {
  W = main.clientWidth; H = main.offsetHeight;
  const secs = $$('section[data-line]'), top = main.getBoundingClientRect().top;
  const css = getComputedStyle($('.who')), gap = parseFloat(css.paddingTop), pad = parseFloat(getComputedStyle($('.over')).paddingLeft);
  const yOf = el => el.getBoundingClientRect().top - top;
  // Baja por los márgenes y cruza solo en los espacios vacíos, como un zigzag de cerro
  const crossings = [...secs.slice(1).filter(s => !s.matches('.ruta, .end')).map(s => yOf(s) + gap * .46), ...$$('.rider').map(r => yOf(r) - gap * .5)].sort((p, q) => p - q);
  const L = pad * .42, R = W - pad * .42, h = gap * .36;
  let x = R, d = `M${W * .55},0C${W * .55},${innerHeight * .3} ${R},${innerHeight * .12} ${R},${innerHeight * .5}`;
  for (const c of crossings) {
    const to = x === R ? L : R;
    d += `L${x},${c - h}C${x},${c + h * .7} ${to},${c - h * .7} ${to},${c + h}`;
    x = to;
  }
  const goal = yOf($('.end h2'));
  d += `L${x},${goal - innerHeight * .4}C${x},${goal - innerHeight * .1} ${W * .5},${goal - innerHeight * .32} ${W * .5},${goal - 24}`;
  path.setAttribute('d', d);
  tint.setAttribute('y2', H);
  tint.innerHTML = secs.map(s => {
    const r = s.getBoundingClientRect(), a = (r.top - top) / H, b = (r.bottom - top) / H, c = s.dataset.line;
    return `<stop offset="${a}" stop-color="${c}"/><stop offset="${b}" stop-color="${c}"/>`;
  }).join('');
  len = path.getTotalLength();
  path.style.strokeDasharray = len;
  // tabla y -> longitud, para que la punta siga la pantalla
  samples = Array.from({ length: 241 }, (_, i) => { const l = len * i / 240; return [path.getPointAtLength(l).y, l]; });
}
const lenAt = y => { for (const [sy, l] of samples) if (sy >= y) return l; return len; };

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
let now = -1;
function drawRuta(p) {
  const s = clamp(p * 4, 0, 3.999), i = s | 0, f = s - i;
  if (i !== now) { items.forEach((li, k) => li.classList.toggle('on', k === i)); now = i; }
  // se transforma en el último 25% de cada etapa
  const m = i < 3 ? clamp((f - .75) / .25) : 0, e = m * m * (3 - 2 * m);
  const ys = shapes[i].map((y, k) => y + e * (shapes[Math.min(3, i + 1)][k] - y));
  const n = Math.round(p * N);
  ghost.setAttribute('d', line(ys, N));
  done.setAttribute('d', line(ys, Math.max(1, n)));
  const w = profile.clientWidth, h = profile.clientHeight;
  dot.style.transform = `translate(${n / N * w}px, ${profile.offsetTop0 + ys[n] / 200 * h}px)`;
  if (scrub.duration && !scrub.seeking) {
    const t = p * (scrub.duration - .06);
    if (Math.abs(t - scrub.currentTime) > .02) scrub.currentTime = t;
  }
}

/* ---------- Un solo ciclo por cuadro ---------- */
const header = $('.top');
let last = scrollY, speed = 0, tip = 0, dir = 0, shown = 0;
function frame() {
  const y = scrollY, dy = y - last;
  last = y;
  const target = clamp(Math.abs(dy) / 90);
  speed += (target - speed) * (target > speed ? .25 : .07);
  if (Math.abs(speed - shown) > .012 || (speed < .012 && shown)) {
    shown = speed < .012 ? 0 : speed;
    root.style.setProperty('--speed', shown.toFixed(3));
  }
  if (dy) {
    dir = Math.sign(dy);
    header.classList.toggle('solid', y > innerHeight * .8);
    header.classList.toggle('away', dir > 0 && y > innerHeight * .5);
  }
  tip += (lenAt(y + innerHeight * .72) - tip) * .12;
  path.style.strokeDashoffset = Math.max(0, len - tip);
  const r = ruta.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) drawRuta(clamp(-r.top / (r.height - innerHeight)));
  requestAnimationFrame(frame);
}
function measure() {
  drawTrail();
  profile.offsetTop0 = profile.getBoundingClientRect().top - $('.stage').getBoundingClientRect().top;
}
if (reduced) { drawTrail(); }
else { document.fonts.ready.then(() => { measure(); frame(); }); }
let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(reduced ? drawTrail : measure, 150); }).observe(main);

/* ---------- Opiniones ---------- */
const quotes = $('.quotes');
$$('.arrows button').forEach(b => b.onclick = () => {
  const n = quotes.children.length, i = Math.round(quotes.scrollLeft / quotes.clientWidth);
  quotes.scrollTo({ left: ((i + +b.dataset.step + n) % n) * quotes.clientWidth, behavior: reduced ? 'auto' : 'smooth' });
});
