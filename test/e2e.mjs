// Uso: npm i --no-save playwright && npx playwright install chromium webkit && node test/e2e.mjs [url]
import { chromium, webkit, devices } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const URL_ = process.argv[2] || 'https://alfredosvaldo.github.io/andemos-mtb/';
const runs = [
  ['iPhone Safari', webkit, devices['iPhone 13']],
  ['iPhone SE Safari', webkit, devices['iPhone SE']],
  ['Teléfono chico', chromium, { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }],
  ['iPhone acostado', webkit, { viewport: { width: 844, height: 390 }, hasTouch: true }],
  ['Notebook chico', chromium, { viewport: { width: 1024, height: 768 } }],
  ['Android Chrome', chromium, devices['Pixel 7']],
  ['iPad Safari', webkit, devices['iPad Mini']],
  ['Escritorio Safari', webkit, { viewport: { width: 1440, height: 900 } }],
  ['Escritorio Chrome', chromium, { viewport: { width: 1440, height: 900 } }],
];
const FORM = 'https://forms.gle/L1pBu8brxzNE3xML8';
async function run([name, engine, opts]) {
  const browser = await engine.launch(), out = [];
  const page = await (await browser.newContext(opts)).newPage(), errors = [];
  page.setDefaultTimeout(8000); page.setDefaultNavigationTimeout(30000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  const phone = opts.viewport.width <= 700, press = l => opts.hasTouch ? l.tap() : l.click();
  const check = async (label, fn) => { try { await fn(); out.push(['ok', label]); } catch (e) { out.push(['FALLA', `${label}: ${e.message.split('\n').slice(0, 4).join(' ')}`]); } };
  const until = (fn, arg) => page.waitForFunction(fn, arg);
  const go = y => page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y);
  await page.goto(URL_, { waitUntil: 'load' });

  await check('portada: título y botón a la vista', async () => {
    const h = page.viewportSize().height;
    if (h >= 600) for (const s of ['h1', '.hero .btn']) { const b = await page.locator(s).boundingBox(); assert(b.y >= 0 && b.y + b.height <= h, `${s} fuera de pantalla: ${b.y}+${b.height} > ${h}`); }
  });
  await check('portada: el video corre', () => until(() => document.querySelector('.hero video').currentTime > .2));
  await check('video vertical en pantallas verticales', async () => {
    const alto = await page.locator('.hero video').evaluate(v => v.videoHeight > v.videoWidth);
    assert.equal(alto, opts.viewport.width < opts.viewport.height);
  });
  await check('nada se encima: portada, menú y la ruta', async () => {
    const hits = () => page.evaluate(() => {
      const box = e => { const r = document.createRange(); r.selectNodeContents(e); return e.matches('.pause, .btn') ? e.getBoundingClientRect() : r.getBoundingClientRect(); };
      const els = [...document.querySelectorAll('.logo img, .top nav a, .go, .hero h1, .hero-foot > p, .hero .acts a, .pause, .stage > h2, .skills .on h3, .skills .on p')]
        .map(e => [e, e.matches('img') ? e.getBoundingClientRect() : box(e)]).filter(([e, r]) => r.width && r.bottom > 0 && r.top < innerHeight && !(e.closest('.top.away')) && !e.hidden);
      const out = [];
      els.forEach(([a, x], i) => els.slice(i + 1).forEach(([b, y]) => {
        if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 6) out.push(`${a.textContent || a.className || 'logo'} / ${b.textContent || b.className}`);
      }));
      return out;
    });
    await go(0); await page.waitForTimeout(1400); assert.equal((await hits()).join(' | '), '');
    for (const f of [.1, .38, .62, .92]) {
      await page.evaluate(f => { const r = document.querySelector('.ruta'); scrollTo({ top: r.offsetTop + (r.offsetHeight - innerHeight) * f, behavior: 'instant' }); }, f);
      await page.waitForTimeout(1300); assert.equal((await hits()).join(' | '), '');
    }
    await go(0); await page.waitForTimeout(500);
  });
  await check('botón pausa y reanuda', async () => {
    await press(page.locator('.pause')); await until(() => document.querySelector('.hero video').paused);
    await press(page.locator('.pause')); await until(() => !document.querySelector('.hero video').paused);
  });
  if (opts.viewport.width > 900) await check('menú lleva a cada sección', async () => {
    for (const id of ['clases', 'ruta', 'donde', 'precios', 'preguntas']) {
      await go(0); await page.waitForTimeout(450);
      await page.locator(`.top nav a[href="#${id}"]`).click();
      await until(id => Math.abs(document.getElementById(id).getBoundingClientRect().top) < 90, id);
    }
  });
  await check('la ruta: 4 etapas y el video avanza', async () => {
    let last = -1;
    for (const [i, f] of [.1, .38, .62, .92].entries()) {
      await page.evaluate(f => { const r = document.querySelector('.ruta'); scrollTo({ top: r.offsetTop + (r.offsetHeight - innerHeight) * f, behavior: 'instant' }); }, f);
      await until(i => document.querySelectorAll('.skills li')[i].classList.contains('on'), i);
      await page.waitForFunction(l => document.querySelector('[data-scrub]').currentTime > l + 1, last, { timeout: 30000 }); // baja completo: depende de la red
      last = await page.evaluate(() => document.querySelector('[data-scrub]').currentTime);
      assert.equal(await page.locator('.skills li.on').count(), 1);
    }
  });
  await check('títulos dentro de la pantalla, incluso a máxima velocidad', async () => {
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('.stretch').forEach(e => { e.style.transform = `scaleX(${1 + (parseFloat(getComputedStyle(e).getPropertyValue('--give')) || 45) / 400})`; }));
    const over = await page.evaluate(() => [...document.querySelectorAll('.skills h3, .rider h3, .amount, .spots b, .end h2, h1 span')].filter(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right > innerWidth + 1; }).map(e => e.textContent));
    assert.equal(over.join(', '), '');
  });
  if (!opts.hasTouch) await check('lugares: el mouse no deja restos ni cambia el alto', async () => {
    const row = page.locator('.spots li').nth(3), word = row.locator('b');
    await page.mouse.move(2, 2); await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(1200);
    const h = (await row.boundingBox()).height;
    // resto = lo que se ve no coincide con la misma fila redibujada desde cero
    const clean = async label => {
      await page.waitForTimeout(700);
      const seen = await row.screenshot();
      await row.evaluate(e => { e.style.display = 'none'; e.offsetHeight; e.style.display = ''; });
      await page.waitForTimeout(700);
      const fresh = await row.screenshot();
      if (!seen.equals(fresh)) { writeFileSync('/tmp/resto-visto.png', seen); writeFileSync('/tmp/resto-limpio.png', fresh); }
      assert(seen.equals(fresh), `restos ${label}; ver /tmp/resto-*.png`);
    };
    await word.hover(); await page.waitForTimeout(700);
    assert.equal(await word.evaluate(e => getComputedStyle(e).scale), '1.12 1');
    assert.equal((await row.boundingBox()).height, h);
    await clean('con el mouse encima');
    await page.mouse.move(2, 2); await clean('al salir');
  });
  await check('opiniones: flechas', async () => {
    await page.locator('.voices').scrollIntoViewIfNeeded();
    await press(page.locator('[data-step="1"]'));
    await until(() => { const q = document.querySelector('.quotes'); return Math.abs(q.scrollLeft - q.clientWidth) < 3; });
    await press(page.locator('[data-step="-1"]'));
    await until(() => document.querySelector('.quotes').scrollLeft < 3);
  });
  await check('preguntas: abrir y cerrar', async () => {
    const d = page.locator('.faq details').nth(3);
    await press(d.locator('summary')); await d.locator('p').waitFor({ state: 'visible' });
    assert.equal(await d.evaluate(e => e.open), true);
    await press(d.locator('summary')); assert.equal(await d.evaluate(e => e.open), false);
  });
  await check('contacto: enlaces correctos y tocables', async () => {
    assert.equal(await page.locator('.go').getAttribute('href'), FORM);
    assert.equal(await page.locator('.end .btn').getAttribute('href'), FORM);
    assert.match(await page.locator('.hero .btn').getAttribute('href'), /^https:\/\/wa\.me\/56973979384\?text=/);
    await go(1e6); await page.waitForTimeout(900);
    for (const l of await page.locator('.end .acts a').all()) await l.click({ trial: true });
    if (opts.hasTouch) for (const l of await page.locator('.btn, .txt, .go, .pause, .arrows button').all()) { const b = await l.boundingBox(); if (b) assert(b.height >= 40, `muy bajo para el dedo (${Math.round(b.height)}px): ${await l.textContent()}`); }
  });
  await check('sin desborde lateral ni errores', async () => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.equal(errors.join(' | '), '');
  });
  await browser.close();
  return [name, out];
}
let bad = 0;
const queue = [...runs], worker = async () => { for (let r; (r = queue.shift());) { const [n, out] = await run(r); console.log(`\n${n}`); for (const [s, l] of out) { console.log(`  ${s}  ${l}`); bad += s !== 'ok'; } } };
await Promise.all([worker(), worker(), worker()]);
console.log(bad ? `\n${bad} fallas` : '\nTodo bien'); process.exit(bad ? 1 : 0);
