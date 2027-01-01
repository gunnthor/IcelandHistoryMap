// Per-frame checks a screenshot can't make: the phone welcome card must hold one
// height (it once looped between two every frame), and a route on a 320px phone
// must open with stop 1 above the story sheet. Against :4173.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const OUT = new URL('./shots/stability/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE ?? 'http://localhost:4173';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await chromium.launch();
for (const [w, h, lang] of [[390, 844, 'en'], [375, 667, 'is'], [360, 640, 'en'], [320, 568, 'is']]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await c.addInitScript((l) => { localStorage.setItem('iceland-map-lang', l); localStorage.removeItem('sagas-welcomed'); }, lang);
  const p = await c.newPage();
  await p.goto(BASE + '/'); await wait(3000);
  const heights = await p.evaluate(() => new Promise((res) => {
    const out = []; let i = 0;
    const tick = () => { out.push(Math.round(document.querySelector('.chrome-welcome')?.getBoundingClientRect().height ?? -1)); if (++i < 60) requestAnimationFrame(tick); else res(out); };
    requestAnimationFrame(tick);
  }));
  const distinct = [...new Set(heights)];
  const start = await p.evaluate(() => { const s = document.querySelector('.chrome-welcome__start')?.getBoundingClientRect(); const c2 = document.querySelector('.chrome-welcome')?.getBoundingClientRect(); return s && c2 ? s.bottom <= c2.bottom + 1 && s.top >= c2.top : false; });
  await p.screenshot({ path: `${OUT}stable-${w}x${h}-${lang}.png` });
  console.log(`${distinct.length === 1 ? 'PASS' : 'FAIL'}  welcome card stable at ${w}x${h} ${lang}: heights ${distinct.join('/')}; Start here visible ${start}`);
  await c.close();
}
// 320 route start
{
  const c = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  await c.addInitScript(() => { localStorage.setItem('iceland-map-lang', 'en'); localStorage.setItem('sagas-welcomed', '1'); });
  const p = await c.newPage();
  await p.goto(BASE + '/'); await wait(2000);
  await p.click('.chrome-compact [aria-label="Story routes"]'); await wait(500);
  await p.locator('.route-card', { hasText: 'Sturlung' }).first().click(); await wait(3500);
  const g = await p.evaluate(() => {
    const cs = getComputedStyle(document.documentElement);
    const ins = (k) => Math.round(parseFloat(cs.getPropertyValue(`--inset-${k}`)) || 0);
    const sheet = document.querySelector('.story')?.getBoundingClientRect();
    const sel = document.querySelector('.ev-marker.is-selected')?.getBoundingClientRect();
    return { top: ins('top'), bottom: ins('bottom'), sheetTop: Math.round(sheet?.top ?? 0), selY: Math.round((sel?.y ?? 0) + (sel?.height ?? 0) / 2), visibleH: innerHeight - ins('top') - ins('bottom') };
  });
  await p.screenshot({ path: OUT + 'm320-route-start.png' });
  console.log(`${g.selY > g.top && g.selY < g.sheetTop ? 'PASS' : 'FAIL'}  320 route start: stop 1 above the sheet — ${JSON.stringify(g)}`);
  await c.close();
}
await b.close();
