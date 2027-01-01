// Regression checks for the QA round-1 findings (camera, framing, Back), against :4173.
import { chromium } from 'playwright';
const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = new URL('./shots/repro/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
const log = (ok, name, detail = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);

async function page(w, h, { welcomed = true, lang = 'en' } = {}) {
  const mobile = w < 900 && (h > w || h < 500);
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  await c.addInitScript(([wel, l]) => {
    if (sessionStorage.getItem('__i')) return;
    sessionStorage.setItem('__i', '1');
    localStorage.setItem('iceland-map-lang', l);
    if (wel) localStorage.setItem('sagas-welcomed', '1');
    else localStorage.removeItem('sagas-welcomed');
  }, [welcomed, lang]);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  return { c, p };
}

// Markers (single seals or count badges) whose centre is inside the
// uncovered part of the map.
const visibleMarkers = (p, filter) =>
  p.evaluate((typeFilter) => {
    const cs = getComputedStyle(document.documentElement);
    const ins = (k) => parseFloat(cs.getPropertyValue(`--inset-${k}`)) || 0;
    const r = { l: ins('left'), t: ins('top'), r: innerWidth - ins('right'), b: innerHeight - ins('bottom') };
    const els = [...document.querySelectorAll('.ev-marker:not(.is-hidden), .cl-marker')];
    return els.filter((e) => {
      if (typeFilter && e.classList.contains('ev-marker') && !e.classList.contains(`ev--${typeFilter}`)) return false;
      const b = e.getBoundingClientRect();
      const x = b.x + b.width / 2;
      const y = b.y + b.height / 2;
      return x > r.l && x < r.r && y > r.t && y < r.b;
    }).length;
  }, filter);

// ── P0: phone "Show N events" must show the matches ──
{
  const { c, p } = await page(390, 844);
  await p.goto(BASE + '/event/hekla-1104');
  await wait(3000);
  await p.keyboard.press('Escape');
  await wait(1500);
  await p.click('.chrome-compact [aria-label="Menu"]');
  await wait(500);
  await p.locator('button', { hasText: /^Filters/ }).first().click().catch(() => {});
  await wait(600);
  await p.locator('.flt-check', { hasText: 'Sea battle' }).first().click();
  await wait(400);
  await p.click('.flt-foot__done').catch(() => {});
  await wait(2500);
  const n = await visibleMarkers(p, 'sea_battle');
  await p.screenshot({ path: OUT + 'p0-m390-filter-show.png' });
  log(n >= 1, 'P0 phone: matches visible after "Show N events"', `${n} sea-battle markers/badges in view`);
  await c.close();
}

// ── P1-3: era change with a story open; close returns to overview ──
{
  const { c, p } = await page(1440, 900);
  await p.goto(BASE + '/event/grettir-drangey-1031');
  await wait(3000);
  await p.locator('.tl-era', { hasText: 'Sturlung' }).click();
  await wait(2500);
  const open = await p.isVisible('#story-title');
  const n = await visibleMarkers(p);
  await p.screenshot({ path: OUT + 'p1-era-with-story.png' });
  log(!open && n >= 5, 'P1 era change closes out-of-era story and frames the era', `story open=${open}, ${n} markers in view`);
  await c.close();
}
{
  const { c, p } = await page(1440, 900);
  await p.goto(BASE + '/');
  await wait(2500);
  const before = await visibleMarkers(p);
  const box = await p.evaluate(() => {
    const e = [...document.querySelectorAll('.ev-marker:not(.is-hidden)')].map((m) => m.getBoundingClientRect()).find((r) => r.x > 300 && r.x < 900 && r.y > 200 && r.y < 650);
    return e && { x: e.x + e.width / 2, y: e.y + e.height / 2 };
  });
  await p.mouse.click(box.x, box.y);
  await wait(2500);
  // Fly in somewhere by jumping to a far event, then close.
  await p.click('.story-chrono__btn--next');
  await wait(2500);
  await p.keyboard.press('Escape');
  await wait(2500);
  const after = await visibleMarkers(p);
  await p.screenshot({ path: OUT + 'p1-close-returns.png' });
  log(Math.abs(after - before) <= 2, 'P1 closing a story returns to the overview', `markers in view before ${before}, after ${after}`);
  await c.close();
}

// ── P1-2: selection not hidden under side sheet (landscape) / controls ──
for (const [w, h] of [[844, 390], [390, 844]]) {
  const { c, p } = await page(w, h);
  await p.goto(BASE + '/');
  await wait(2500);
  const pts = await p.evaluate(() =>
    [...document.querySelectorAll('.ev-marker:not(.is-hidden)')].map((m) => {
      const r = m.getBoundingClientRect();
      return { id: m.dataset.key, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }).filter((q) => q.x > 20 && q.x < innerWidth - 20 && q.y > 70 && q.y < innerHeight - 120),
  );
  // the right-most tappable marker is the worst case for a right-side sheet
  const t = pts.sort((a, b2) => b2.x - a.x)[0];
  await p.touchscreen.tap(t.x, t.y);
  await wait(3000);
  const geo = await p.evaluate((id) => {
    const m = document.querySelector(`.ev-marker[data-key="${id}"]`).getBoundingClientRect();
    const s = document.querySelector('.story').getBoundingClientRect();
    const ctl = document.querySelector('button[aria-label="Layers"]')?.getBoundingClientRect();
    return { mx: m.x + m.width / 2, my: m.y + m.height / 2, sl: s.left, st: s.top, ctlL: ctl?.left ?? 9999, ctlT: ctl?.top ?? 0, ctlB: ctl?.bottom ?? 0 };
  }, t.id);
  const underSheet = w > h ? geo.mx > geo.sl - 10 : geo.my > geo.st - 10;
  const underCtl = geo.mx > geo.ctlL - 8 && geo.my > geo.ctlT - 8 && geo.my < geo.ctlB + 8;
  await p.screenshot({ path: OUT + `p1-select-${w}x${h}.png` });
  log(!underSheet && !underCtl, `P1 ${w}x${h}: tapped marker stays visible`, JSON.stringify(geo));
  await c.close();
}

// ── P1-1: first visit shows Iceland ──
for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1280, 800]]) {
  const { c, p } = await page(w, h, { welcomed: false });
  await p.goto(BASE + '/');
  await wait(3500);
  const n = await visibleMarkers(p);
  await p.screenshot({ path: OUT + `p1-first-${w}x${h}.png` });
  log(n >= 6, `P1 first visit ${w}x${h}: Iceland visible beside the welcome card`, `${n} markers/badges in the uncovered map`);
  await c.close();
}

// ── P1-9: phone overview not mostly badges ──
for (const [w, h] of [[390, 844], [320, 568]]) {
  const { c, p } = await page(w, h);
  await p.goto(BASE + '/');
  await wait(3000);
  const s = await p.evaluate(() => ({
    singles: document.querySelectorAll('.ev-marker:not(.is-hidden)').length,
    badges: [...document.querySelectorAll('.cl-marker')].map((e) => e.textContent.trim()),
  }));
  await p.screenshot({ path: OUT + `p1-overview-${w}.png` });
  log(s.singles >= 15, `P1 ${w} overview: individual events`, `${s.singles} single seals; badges ${s.badges.join(',')}`);
  await c.close();
}

// ── Back closes a story ──
{
  const { c, p } = await page(390, 844);
  await p.goto(BASE + '/');
  await wait(2500);
  const t = await p.evaluate(() => {
    const r = [...document.querySelectorAll('.ev-marker:not(.is-hidden)')].map((m) => m.getBoundingClientRect()).find((q) => q.y > 120 && q.y < 600 && q.x > 20 && q.x < 330);
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await p.touchscreen.tap(t.x, t.y);
  await wait(2500);
  const opened = p.url();
  await p.goBack();
  await wait(1500);
  const closed = !(await p.isVisible('#story-title'));
  log(opened.includes('/event/') && closed && new URL(p.url()).pathname === '/', 'Back closes the story', `${opened} → ${p.url()}`);
  await c.close();
}

await b.close();
