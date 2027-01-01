// The fishing-limits layer: the Cod Wars story, the layer switch, and that the
// rest of the map goes back to normal afterwards.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
mkdirSync('shots/limits', { recursive: true });
const browser = await chromium.launch();
let fails = 0;
const check = (name, ok, extra = '') => {
  if (!ok) fails++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
};

const open = async (w, h, { lang = 'is', path = '/', style = 'satellite', reduced = false, touch = false } = {}) => {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await ctx.addInitScript(
    ([l, s]) => {
      localStorage.setItem('iceland-map-lang', l);
      localStorage.setItem('sagas-welcomed', '1');
      localStorage.setItem('battlemap-style', s);
    },
    [lang, style],
  );
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && page.errors.push(m.text()));
  await page.goto(BASE + path);
  return page;
};
const step = (page) => page.locator('.limits__year[aria-checked="true"] .limits__n').textContent();
/** The current line's box against the part of the map no panel covers. */
const fits = (page) =>
  page.evaluate(() => {
    const r = document.querySelector('.map-limit.is-now').getBoundingClientRect();
    const cs = getComputedStyle(document.documentElement);
    const inset = (e) => parseFloat(cs.getPropertyValue(`--inset-${e}`)) || 0;
    const ok =
      r.left >= inset('left') - 2 &&
      r.right <= innerWidth - inset('right') + 2 &&
      r.top >= inset('top') - 2 &&
      r.bottom <= innerHeight - inset('bottom') + 2;
    return { ok, box: [r.left, r.top, r.right, r.bottom].map(Math.round), inset: ['left', 'top', 'right', 'bottom'].map(inset) };
  });

// ── The story, at every size ──
for (const [name, w, h, touch] of [
  ['1440x900', 1440, 900, false],
  ['1024x700', 1024, 700, false],
  ['768x1024', 768, 1024, true],
  ['390x844', 390, 844, true],
  ['320x568', 320, 568, true],
  ['844x390', 844, 390, true],
]) {
  const page = await open(w, h, { path: '/event/cod-wars/', touch });
  await page.waitForSelector('.map-limit.is-now', { state: 'attached' });
  check(`${name}: plays from 1901`, (await step(page)) === '1901', await step(page));
  await page.waitForTimeout(6500);
  check(`${name}: ends at 1975`, (await step(page)) === '1975');
  const f = await fits(page);
  check(`${name}: 200-mile line fits the visible map`, f.ok, JSON.stringify(f));
  const more = page.locator('.story-more:visible, .story-peek-more:visible').first();
  const b = await more.boundingBox();
  const dock = await page.evaluate(() => innerHeight - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-h')) || 0));
  check(`${name}: full-story button above the dock`, !!b && b.y + b.height <= dock + 1, b && `${Math.round(b.y + b.height)} <= ${Math.round(dock)}`);
  const small = await page.$$eval('.limits__year', (els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height < 44).length);
  check(`${name}: year buttons 44px and not cut off`, small === 0, String(small));
  await page.screenshot({ path: `shots/limits/story-${name}.png` });
  await page.locator('.limits__year').nth(3).click();
  await page.waitForTimeout(500);
  check(`${name}: choosing 1972 sticks`, (await step(page)) === '1972');
  await page.screenshot({ path: `shots/limits/story-${name}-1972.png` });
  check(`${name}: no errors`, page.errors.length === 0, page.errors.join(' | '));
  await page.context().close();
}

// ── Choosing a year stops the run; arrows move; closing goes home ──
{
  const page = await open(1440, 900, { lang: 'en' });
  await page.waitForTimeout(2500);
  const view = () =>
    page.evaluate(() => document.querySelector('.leaflet-proxy').style.transform.replace(/[\d.]+/g, (n) => String(Math.round(Number(n)))));
  const home = await view();
  await page.locator('[role=listbox] [role=option]').last().click();
  await page.waitForSelector('.limits');
  await page.locator('.limits__year').nth(1).click();
  await page.waitForTimeout(3000);
  check('choosing stops the run', (await step(page)) === '1952');
  await page.keyboard.press('ArrowRight');
  check('arrow key moves to 1958', (await step(page)) === '1958');
  check('the story stays open', page.url().endsWith('/event/cod-wars/'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'shots/limits/1958.png' });
  await page.locator('.story .ui-icon-btn').last().click();
  await page.waitForTimeout(4500);
  check('closing removes the lines', (await page.locator('.map-limit').count()) === 0);
  check('closing returns to the same view', (await view()) === home, `${home} / ${await view()}`);

  // The layer on its own
  await page.locator('button[aria-label="Layers"]').click();
  await page.locator('.map-layers__switch').first().click();
  await page.waitForTimeout(6500);
  check('layer: card shows, panel closed', (await page.locator('.map-limits').isVisible()) && !(await page.locator('.map-layers__body').isVisible()));
  check('layer: line fits', (await fits(page)).ok, JSON.stringify(await fits(page)));
  check('layer: credited', (await page.locator('.map-credits').textContent()).includes('Marine Regions'));
  await page.screenshot({ path: 'shots/limits/layer.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(4500);
  check('Escape hides the layer', (await page.locator('.map-limits').count()) === 0);
  check('…and returns to the same view', (await view()) === home);
  check('no errors', page.errors.length === 0, page.errors.join(' | '));
  await page.context().close();
}

// ── From the Royalist story ──
{
  const page = await open(1440, 900, { path: '/event/dyrafjordur-royalist-1899/' });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'shots/limits/royalist.png' });
  await page.locator('.lede__limits').click();
  await page.waitForTimeout(1000);
  check('Royalist leads to the Cod Wars', page.url().endsWith('/event/cod-wars/') && (await page.locator('.limits').isVisible()));
  await page.locator('.story-more').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/limits/full.png' });
  await page.context().close();
}

// ── Reduced motion: straight to the whole picture ──
{
  const page = await open(1280, 720, { path: '/event/cod-wars/', reduced: true });
  await page.waitForSelector('.map-limit.is-now', { state: 'attached' });
  check('reduced motion: starts at 1975', (await step(page)) === '1975');
  await page.context().close();
}

// ── Phone: menu switch, other styles ──
{
  const page = await open(390, 844, { touch: true });
  await page.waitForTimeout(2000);
  await page.locator('.chrome-compact button').last().tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/limits/phone-menu.png' });
  await page.locator('.chrome-menu__switch').first().tap();
  await page.waitForTimeout(6500);
  check('phone layer: card shows', await page.locator('.map-limits').isVisible());
  const f = await fits(page);
  check('phone layer: line fits', f.ok, JSON.stringify(f));
  await page.screenshot({ path: 'shots/limits/phone-layer.png' });
  await page.context().close();
}
{
  // The tour that ends on the Cod Wars, on the smallest phone.
  const page = await open(320, 568, { touch: true });
  await page.waitForTimeout(1500);
  await page.locator('.chrome-compact button').nth(1).tap();
  await page.locator('.route-card').first().tap();
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(700);
    await page.locator('.stepper__next').tap();
  }
  // Tapping through the stops opens the sheet; this is about its low position.
  if ((await page.locator('.story--sheet').getAttribute('data-snap')) !== 'peek') await page.locator('.sheet-handle').tap();
  await page.waitForTimeout(6500);
  const b = await page.locator('.story-peek-more').boundingBox();
  check('320 route: full-story button above the dock', !!b && b.y + b.height <= 509, b && String(Math.round(b.y + b.height)));
  await page.screenshot({ path: 'shots/limits/route-320.png' });
  await page.context().close();
}
for (const style of ['summer', 'parchment', 'ortelius']) {
  const page = await open(1280, 720, { path: '/event/cod-wars/', reduced: true, style });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `shots/limits/style-${style}.png` });
  await page.context().close();
}

await browser.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exitCode = fails ? 1 : 0;
