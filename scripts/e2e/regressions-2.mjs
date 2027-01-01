// Regression checks for the QA round-2 findings (routes, links, labels, timeline), against :4173.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = new URL('./shots/r2/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (ok, name, d = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? ' — ' + d : ''}`);
const b = await chromium.launch();
async function pg(w, h, { welcomed = true, style, lang = 'en' } = {}) {
  const mobile = w < 900;
  const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
  await c.addInitScript(([wel, s, l]) => {
    if (sessionStorage.getItem('__i')) return;
    sessionStorage.setItem('__i', '1');
    localStorage.setItem('iceland-map-lang', l);
    if (wel) localStorage.setItem('sagas-welcomed', '1'); else localStorage.removeItem('sagas-welcomed');
    if (s) localStorage.setItem('battlemap-style', s); else localStorage.removeItem('battlemap-style');
  }, [welcomed, style, lang]);
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  return { c, p };
}
const inView = (p) => p.evaluate(() => {
  const cs = getComputedStyle(document.documentElement);
  const ins = (k) => parseFloat(cs.getPropertyValue(`--inset-${k}`)) || 0;
  return [...document.querySelectorAll('.ev-marker:not(.is-hidden), .cl-marker')].filter((e) => {
    const r = e.getBoundingClientRect(); const x = r.x + r.width / 2; const y = r.y + r.height / 2;
    return x > ins('left') && x < innerWidth - ins('right') && y > ins('top') && y < innerHeight - ins('bottom');
  }).length;
});

{ // 1. deep link → close → overview
  const { c, p } = await pg(1440, 900);
  await p.goto(BASE + '/event/orlygsstadir-1238/'); await wait(3000);
  await p.click('.story-bar [aria-label="Close the story"]'); await wait(2500);
  const n = await inView(p);
  await p.screenshot({ path: OUT + '1-deeplink-close.png' });
  log(n >= 25, 'deep-linked story closes onto the whole island', `${n} markers in view`);
  await c.close();
}
{ // 2. landscape first visit
  const { c, p } = await pg(844, 390, { welcomed: false });
  await p.goto(BASE + '/'); await wait(3500);
  const n = await inView(p);
  await p.screenshot({ path: OUT + '2-landscape-first.png' });
  log(n >= 8, 'landscape first visit frames Iceland beside the card', `${n} markers in the uncovered map`);
  await c.close();
}
{ // 3. 320 route peek: "Read the full story" clear of the dock
  const { c, p } = await pg(320, 568);
  await p.goto(BASE + '/'); await wait(2000);
  await p.click('.chrome-compact [aria-label="Story routes"]'); await wait(500);
  await p.locator('.route-card', { hasText: 'Sturlung' }).first().click(); await wait(3000);
  const g = await p.evaluate(() => {
    const more = document.querySelector('.story-peek-more')?.getBoundingClientRect();
    const dock = document.querySelector('.tl-dock')?.getBoundingClientRect();
    return more && dock ? { moreBottom: Math.round(more.bottom), dockTop: Math.round(dock.top) } : null;
  });
  await p.screenshot({ path: OUT + '3-m320-route.png' });
  log(g && g.moreBottom <= g.dockTop, '320 route peek: "Read the full story" above the dock', JSON.stringify(g));
  await c.close();
}
{ // 4. bad legacy hash
  const { c, p } = await pg(1440, 900);
  await p.goto(BASE + '/#event=bogus'); await wait(1500);
  log(await p.isVisible('.chrome-toast'), '#event=bogus shows the not-found toast');
  await c.close();
}
{ // 5. finishing a route frames all its stops; 6. timeline flag
  const { c, p } = await pg(1440, 900);
  await p.goto(BASE + '/'); await wait(2000);
  await p.click('.chrome-cluster__routes'); await wait(500);
  await p.locator('.route-card').first().click(); await wait(2500);
  const flagOk = await p.evaluate(() => {
    const f = document.querySelector('.tl-needle__flag')?.getBoundingClientRect();
    if (!f) return 'no flag';
    for (const part of document.querySelectorAll('.tl-band:not([data-covered]) .tl-band__name, .tl-band:not([data-covered]) .tl-band__years')) {
      const r = part.getBoundingClientRect();
      if (r.width && f.left < r.right && f.right > r.left && Math.abs(r.top - f.top) < 6) return 'collides with ' + part.textContent;
    }
    return 'ok';
  });
  await p.screenshot({ path: OUT + '6-dock-flag.png', clip: { x: 0, y: 770, width: 980, height: 130 } });
  log(flagOk === 'ok', 'timeline year flag never cuts a band label', flagOk);
  for (let i = 0; i < 6; i++) { await p.click('.stepper__next'); await wait(1600); }
  await p.click('.stepper__next'); await wait(3000); // Finish
  const ids = ['kristnitakan-1000', 'njalsbrenna-1011', 'orlygsstadir-1238', 'reformation-1550', 'tyrkjaranid-1627', 'modunhardindin-laki-1783', 'cod-wars'];
  const seen = await p.evaluate((list) => {
    const f = document.querySelector('.story')?.getBoundingClientRect();
    return list.filter((id) => {
      const el = document.querySelector(`.ev-marker[data-key="${id}"]`);
      const r = el?.getBoundingClientRect();
      // a stop counts if its own seal, or the badge it's clustered into, is on screen left of the folio
      if (r && !el.classList.contains('is-hidden')) return r.x > 0 && r.x < (f?.left ?? innerWidth) && r.y > 60 && r.y < innerHeight - 100;
      return [...document.querySelectorAll('.cl-marker')].some((bdg) => (bdg.dataset.key || '').includes(id) && bdg.getBoundingClientRect().x < (f?.left ?? innerWidth));
    }).length;
  }, ids);
  await p.screenshot({ path: OUT + '5-route-finish.png' });
  log(seen === ids.length, 'finishing a route frames all its stops', `${seen}/${ids.length} stops in view; end card ${await p.isVisible('.endcard__again')}`);
  await c.close();
}
{ // 7. place labels
  const { c, p } = await pg(1440, 900);
  await p.goto(BASE + '/'); await wait(3000);
  const labels = await p.$$eval('.map-place:not(.is-hidden) span', (els) => els.map((e) => e.textContent));
  await p.screenshot({ path: OUT + '7-place-labels.png' });
  log(labels.length >= 4, 'place names on the overview', labels.join(', '));
  await c.close();
}
{ // 8. following Gissur suggests related routes; URL ends in /
  const { c, p } = await pg(1440, 900);
  await p.goto(BASE + '/event/orlygsstadir-1238/'); await wait(2500);
  await p.click('.story-more'); await p.click('#story-who-h'); await p.locator('.people__follow').first().click(); await wait(2500);
  log(p.url().endsWith('/'), 'address bar uses the share-card form /event/<id>/', p.url());
  for (let i = 0; i < 8; i++) { if (!(await p.isVisible('.stepper__next'))) break; await p.click('.stepper__next'); await wait(1500); }
  const sugg = await p.$$eval('.endcard__route', (els) => els.map((e) => e.textContent?.slice(0, 40)));
  await p.screenshot({ path: OUT + '8-gissur-end.png' });
  log(sugg.some((s) => /Sturlung/.test(s)), 'after following Gissur, "Where next?" offers the Sturlung route', sugg.join(' | '));
  await c.close();
}
{ // 9. parchment story zoom
  const { c, p } = await pg(1440, 900, { style: 'parchment' });
  await p.goto(BASE + '/event/orlygsstadir-1238/'); await wait(3500);
  await p.screenshot({ path: OUT + '9-parchment-story.png' });
  console.log('shot parchment story');
  await c.close();
}
await b.close();
