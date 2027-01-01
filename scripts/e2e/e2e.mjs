// End-to-end pass over the redesigned build (http://localhost:4173).
// Every check logs PASS/FAIL; screenshots go to shots/after/.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = new URL('./shots/after/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const errors = [];

async function ctx(browser, w, h, { lang = 'en', welcomed = true, mobile = false, style, reduced = false } = {}) {
  const c = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await c.addInitScript(
    ([l, wel, s]) => {
      if (!sessionStorage.getItem('__init')) {
        sessionStorage.setItem('__init', '1');
        localStorage.setItem('iceland-map-lang', l);
        if (wel) localStorage.setItem('sagas-welcomed', '1');
        else localStorage.removeItem('sagas-welcomed');
        if (s) localStorage.setItem('battlemap-style', s);
        else localStorage.removeItem('battlemap-style');
      }
    },
    [lang, welcomed, style],
  );
  const p = await c.newPage();
  p.on('console', (m) => m.type() === 'error' && errors.push(`[${w}x${h}] ${m.text()}`));
  p.on('pageerror', (e) => errors.push(`[${w}x${h}] PAGEERROR ${e.message}`));
  return { c, p };
}
const shot = (p, name) => p.screenshot({ path: `${OUT}${name}.png` });
const overflowX = (p) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);

async function clickVisibleMarker(p, filter) {
  const boxes = await p.$$eval('.ev-marker.leaflet-interactive:not(.is-hidden)', (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { id: el.dataset.key, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width };
    }),
  );
  const vw = p.viewportSize().width;
  const vh = p.viewportSize().height;
  const ok = boxes.filter((b) => b.x > 40 && b.x < vw - 480 && b.y > 120 && b.y < vh - 140 && (!filter || filter(b)));
  const b = ok[0] ?? boxes[0];
  if (!b) return null;
  await p.mouse.click(b.x, b.y);
  return b.id;
}

const browser = await chromium.launch();

// ───────── 1. First-time visitor, desktop 1440 ─────────
{
  const { c, p } = await ctx(browser, 1440, 900, { welcomed: false });
  await p.goto(BASE + '/');
  await wait(3000);
  await shot(p, 'd1440-01-first-visit');
  check('first visit shows welcome card', await p.isVisible('.chrome-welcome__start'));
  check('h1 wordmark present', (await p.$$('h1')).length === 1);
  const markers = await p.$$eval('.ev-marker', (e) => e.length);
  check('markers rendered', markers >= 45, `${markers} marker nodes`);

  // 2. select a marker
  const id = await clickVisibleMarker(p);
  await wait(2500);
  check('marker click opens story', await p.isVisible('#story-title'), `selected ${id}`);
  check('URL follows selection', p.url().includes('/event/'), p.url());
  check('welcome dismissed after selecting', !(await p.isVisible('.chrome-welcome__start')));
  await shot(p, 'd1440-02-marker-selected');

  // 3. read the story (scroll)
  await p.click('.story-more');
  await wait(400);
  const scroller = await p.$('.story--folio .story__scroll, .story--folio [data-scroll], .story--folio');
  await p.evaluate(() => {
    const s = document.querySelector('.story');
    const el = s && [...s.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 20 && getComputedStyle(n).overflowY !== 'visible');
    el?.scrollBy(0, 700);
  });
  await wait(400);
  await shot(p, 'd1440-03-story-scrolled');
  await p.evaluate(() => {
    const s = document.querySelector('.story');
    const el = s && [...s.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 20 && getComputedStyle(n).overflowY !== 'visible');
    el?.scrollBy(0, 1600);
  });
  await wait(400);
  await shot(p, 'd1440-04-story-bottom');
  void scroller;
  await c.close();
}

// ───────── 4. Related-event jump + focus + Earlier/Later ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/event/orlygsstadir-1238');
  await wait(3000);
  await shot(p, 'd1440-05-deeplink-orlygsstadir');
  const title0 = await p.textContent('#story-title');
  check('deep link opens story', /Örlygsstaðir/.test(title0 ?? ''), title0);
  check('deep link: no welcome card', !(await p.isVisible('.chrome-welcome__start')));
  // selected marker centred left of folio
  const geo = await p.evaluate(() => {
    const m = document.querySelector('.ev-marker[data-key="orlygsstadir-1238"]')?.getBoundingClientRect();
    const f = document.querySelector('.story')?.getBoundingClientRect();
    return m && f ? { mx: m.x + m.width / 2, my: m.y + m.height / 2, fl: f.left } : null;
  });
  check('selected marker visible left of folio', geo && geo.mx < geo.fl - 20, JSON.stringify(geo));
  // the brief comes first; the full story is asked for
  check('story opens as a brief', (await p.isVisible('.story-more')) && !(await p.isVisible('.story-body')));
  await p.click('.story-more');
  await wait(400);
  check('"Discover the full story" opens the sections', (await p.$$('.story-section')).length >= 5);
  await p.click('#story-chain-h');
  await wait(300);
  const jump = await p.$('.story button[class*="chain"], .story .chain button, .story [class*="seealso"] button');
  if (jump) {
    const label = (await jump.textContent())?.trim();
    await jump.click();
    await wait(2500);
    const t1 = await p.textContent('#story-title');
    check('related jump changes story', t1 !== title0, `${label} → ${t1}`);
    await shot(p, 'd1440-06-related-jump');
  } else check('related jump button found', false);
  await p.click('.story-chrono__btn--next').catch(() => {});
  await wait(2000);
  check('Later button navigates', (await p.textContent('#story-title')) !== null);
  check('moving on keeps the full depth', await p.isVisible('.story-body'));
  // Escape peels: full story -> brief -> closed
  await p.keyboard.press('Escape');
  await wait(400);
  check('Escape returns to the brief', (await p.isVisible('.story-more')) && !(await p.isVisible('.story-body')));
  await p.keyboard.press('Escape');
  await wait(800);
  check('Escape closes the story', !(await p.isVisible('#story-title')));
  check('URL back to root after close', new URL(p.url()).pathname === '/', p.url());
  await c.close();
}

// ───────── 5/6/7. Era, type filter, search ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/');
  await wait(2500);
  await shot(p, 'd1440-07-home');
  // The count and "All eras" are there only while something is narrowed.
  const total = String((await p.$$('.tl-ticks [role=option]')).length);
  check('no status while nothing is filtered', !(await p.isVisible('.tl-status')));
  await p.locator('.tl-era', { hasText: 'Sturlung' }).click();
  await wait(2200);
  const status = await p.textContent('.tl-status');
  check('Sturlung era narrows events', +total > 50 && (status ?? '').includes(`of ${total}`), status);
  check('Sturlung era shows clan seats', (await p.$$('.seat-marker')).length > 0);
  await shot(p, 'd1440-08-sturlung');
  await p.locator('.tl-era', { hasText: 'Sturlung' }).click();
  await wait(800);
  check('re-click era returns to all years', !(await p.isVisible('.tl-status')));

  await p.click('.chrome-filters-btn');
  await wait(400);
  await shot(p, 'd1440-09-filters-open');
  await p.locator('.flt-check').nth(1).click();
  await wait(500);
  await p.keyboard.press('Escape');
  await wait(400);
  const tokens = await p.$$eval('.chrome-token', (e) => e.map((x) => x.textContent?.trim()));
  check('type filter creates a token', tokens.length > 0, tokens.join(', '));
  await shot(p, 'd1440-10-type-filtered');
  await p.click('.chrome-tokens__clear').catch(() => {});
  await wait(500);

  await p.fill('.chrome-search__input', 'Örlygsstaðir');
  await wait(600);
  const rows1 = await p.$$eval('.sr-row', (e) => e.length);
  check('search "Örlygsstaðir" finds results', rows1 > 0, `${rows1}`);
  await p.fill('.chrome-search__input', 'orlygsstadir');
  await wait(500);
  check('search "orlygsstadir" (no accents) finds results', (await p.$$eval('.sr-row', (e) => e.length)) > 0);
  await p.fill('.chrome-search__input', 'gissur');
  await wait(600);
  await shot(p, 'd1440-11-search-gissur');
  const gissurRows = await p.$$eval('.sr-row', (e) => e.length);
  check('search "gissur" lists events', gissurRows >= 5, `${gissurRows}`);
  await p.fill('.chrome-search__input', 'eruption');
  await wait(500);
  check('search by type name works', (await p.$$eval('.sr-row', (e) => e.length)) >= 3);
  await p.fill('.chrome-search__input', 'Örlygsstaðir');
  await wait(400);
  await p.keyboard.press('Enter');
  await wait(2500);
  check('Enter opens top result', p.url().includes('orlygsstadir'), p.url());
  await c.close();
}

// ───────── 8. Language switch with a story open ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/event/njalsbrenna-1011');
  await wait(2800);
  const en = await p.textContent('#story-title');
  await p.click('.chrome-lang [role=radio][lang=is]');
  await wait(1500);
  const is = await p.textContent('#story-title');
  const htmlLang = await p.getAttribute('html', 'lang');
  check('language switch re-renders story', htmlLang === 'is', `${en} → ${is}, html lang=${htmlLang}`);
  const body = await p.textContent('.story');
  check('Icelandic story text shown', /og|að|í/.test(body ?? ''), (body ?? '').slice(0, 80));
  await shot(p, 'd1440-12-icelandic');
  await p.click('.chrome-lang [role=radio][lang=en]');
  await wait(1200);
  check('switch back to English', (await p.getAttribute('html', 'lang')) === 'en');
  await c.close();
}

// ───────── 9. Map styles ─────────
for (const style of ['satellite', 'summer', 'parchment', 'ortelius']) {
  const { c, p } = await ctx(browser, 1440, 900, { style });
  await p.goto(BASE + '/event/flugumyrarbrenna-1253');
  await wait(3500);
  await shot(p, `d1440-13-style-${style}`);
  if (style === 'ortelius') check('1590 plate loads (webp)', (await p.$$('.leaflet-image-layer')).length > 0);
  await c.close();
}
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/');
  await wait(2500);
  await p.click('button[aria-label="Layers"]');
  await wait(500);
  await shot(p, 'd1440-14-layers');
  const cards = await p.$$('.map-style-card');
  check('layers popover offers 4 styles', cards.length === 4, `${cards.length}`);
  await cards[3]?.click();
  await wait(2500);
  check('switching to 1590 shows the plate', (await p.$$('.leaflet-image-layer')).length > 0);
  check('style persisted', (await p.evaluate(() => localStorage.getItem('battlemap-style'))) === 'ortelius');
  await c.close();
}

// ───────── 10. Tour ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/');
  await wait(2000);
  await p.click('.chrome-cluster__routes');
  await wait(600);
  await shot(p, 'd1440-15-routes');
  await p.locator('.route-card').first().click();
  await wait(3000);
  check('tour starts with ribbon', await p.isVisible('.story-ribbon'));
  const pos1 = await p.textContent('.stepper__pos').catch(() => '');
  await shot(p, 'd1440-16-tour-stop1');
  await p.click('.stepper__next');
  await wait(2500);
  const pos2 = await p.textContent('.stepper__pos').catch(() => '');
  check('tour Next advances', pos1 !== pos2, `${pos1} → ${pos2}`);
  await p.keyboard.press('ArrowRight');
  await wait(2500);
  const pos3 = await p.textContent('.stepper__pos').catch(() => '');
  check('ArrowRight advances tour', pos3 !== pos2, `${pos2} → ${pos3}`);
  await shot(p, 'd1440-17-tour-stop3');
  await p.keyboard.press('Escape');
  await wait(800);
  check('Escape leaves route but keeps the stop open', !(await p.isVisible('.story-ribbon')) && (await p.isVisible('#story-title')));
  await c.close();
}

// ───────── 11. Autoplay ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/');
  await wait(2000);
  await p.click('.tl-play');
  await wait(2500);
  check('play opens first event', await p.isVisible('#story-title'));
  check('play button pressed', (await p.getAttribute('.tl-play', 'aria-pressed')) === 'true');
  const s1 = await p.textContent('.story-ribbon');
  await shot(p, 'd1440-18-autoplay');
  await wait(9500);
  const s2 = await p.textContent('.story-ribbon');
  check('autoplay advances after dwell', s1 !== s2, `${s1} → ${s2}`);
  await p.click('.tl-play');
  await wait(500);
  check('pause works', (await p.getAttribute('.tl-play', 'aria-pressed')) === 'false');
  await c.close();
}

// ───────── 12. Shared URL cold + legacy hash + missing ─────────
{
  const { c, p } = await ctx(browser, 1440, 900, { welcomed: false });
  await p.goto(BASE + '/#event=tyrkjaranid-1627');
  await wait(3000);
  check('legacy #event= link opens', /Turkish|Tyrkja/.test((await p.textContent('#story-title')) ?? ''));
  check('legacy hash rewritten to path', p.url().includes('/event/tyrkjaranid-1627'), p.url());
  await p.goto(BASE + '/event/does-not-exist');
  await wait(2000);
  check('missing event shows toast', await p.isVisible('.chrome-toast'));
  await shot(p, 'd1440-19-missing-toast');
  await c.close();
}

// ───────── 14. Keyboard ─────────
{
  const { c, p } = await ctx(browser, 1440, 900);
  await p.goto(BASE + '/');
  await wait(2500);
  const seen = [];
  for (let i = 0; i < 45; i++) {
    await p.keyboard.press('Tab');
    seen.push(
      await p.evaluate(() => {
        const a = document.activeElement;
        return a ? `${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).split(' ')[0] : ''}[${a.getAttribute('aria-label') ?? a.textContent?.trim().slice(0, 18)}]` : 'none';
      }),
    );
  }
  writeFileSync(`${OUT}tab-order.txt`, seen.join('\n'));
  const markerStop = seen.findIndex((s) => s.includes('ev-marker') || s.includes('leaflet-marker'));
  check('markers reachable by Tab', markerStop >= 0, `at stop ${markerStop}`);
  // focus a marker and press Enter
  await p.focus('.ev-marker:not(.is-hidden)').catch(() => {});
  await p.keyboard.press('Enter');
  await wait(2500);
  const focusOnTitle = await p.evaluate(() => document.activeElement?.id);
  check('Enter on marker opens story and focuses title', focusOnTitle === 'story-title', focusOnTitle);
  await p.keyboard.press('Escape');
  await wait(800);
  const back = await p.evaluate(() => document.activeElement?.className ?? '');
  check('Escape returns focus to the marker', String(back).includes('ev-marker'), String(back).slice(0, 40));
  await p.keyboard.press('/');
  await wait(300);
  check('"/" focuses search', await p.evaluate(() => document.activeElement?.classList.contains('chrome-search__input')));
  await c.close();
}

// ───────── Responsive matrix + 13. mobile flows ─────────
for (const [w, h, name, mobile] of [
  [1920, 1080, 'd1920', false],
  [1280, 800, 'd1280', false],
  [768, 1024, 't768', true],
  [390, 844, 'm390', true],
  [320, 568, 'm320', true],
  [844, 390, 'l844', true],
]) {
  const { c, p } = await ctx(browser, w, h, { mobile, welcomed: false });
  await p.goto(BASE + '/');
  await wait(3000);
  await shot(p, `${name}-01-home`);
  check(`${name}: no horizontal overflow (home)`, !(await overflowX(p)));
  await p.goto(BASE + '/event/orlygsstadir-1238');
  await wait(3200);
  await shot(p, `${name}-02-event`);
  check(`${name}: no horizontal overflow (event)`, !(await overflowX(p)));
  const geo = await p.evaluate(() => {
    const m = document.querySelector('.ev-marker[data-key="orlygsstadir-1238"]')?.getBoundingClientRect();
    const s = document.querySelector('.story')?.getBoundingClientRect();
    return m && s ? { mx: m.x + m.width / 2, my: m.y + m.height / 2, s: { l: s.left, t: s.top } } : null;
  });
  if (geo) {
    const visible = mobile && w < 700 ? geo.my < geo.s.t - 10 : geo.mx < geo.s.l - 10 || geo.my < geo.s.t - 10;
    check(`${name}: selected marker not covered by story`, visible, JSON.stringify(geo));
  }
  if (mobile && w < 700) {
    // undersized targets
    const small = await p.$$eval('button, a, [role=button], input', (els) =>
      els
        .filter((e) => {
          const r = e.getBoundingClientRect();
          const st = getComputedStyle(e);
          return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && (r.width < 40 || r.height < 40) && !e.closest('.leaflet-control-attribution') && !e.classList.contains('leaflet-marker-icon') && !e.classList.contains('skip-link');
        })
        .map((e) => `${e.tagName}.${String(e.className).split(' ')[0]}[${e.getAttribute('aria-label') ?? e.textContent?.trim().slice(0, 14)}] ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
    );
    check(`${name}: touch targets ≥ 40px`, small.length === 0, small.slice(0, 6).join(' | '));
    // expand the sheet
    await p.click('.story-peek-more').catch(() => {});
    await wait(800);
    await shot(p, `${name}-03-event-full`);
    // search view
    await p.goto(BASE + '/');
    await wait(2000);
    await p.click('.chrome-compact [aria-label="Search"]').catch(() => {});
    await wait(500);
    await p.keyboard.type('gissur');
    await wait(600);
    await shot(p, `${name}-04-search`);
    check(`${name}: search view lists results`, (await p.$$eval('.sr-row', (e) => e.length)) > 0);
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await wait(400);
    // routes
    await p.click('.chrome-compact [aria-label="Story routes"]').catch(() => {});
    await wait(600);
    await shot(p, `${name}-05-routes`);
    await p.locator('.route-card').first().click().catch(() => {});
    await wait(3000);
    await shot(p, `${name}-06-tour`);
    // menu
    await p.goto(BASE + '/');
    await wait(1500);
    await p.click('.chrome-compact [aria-label="Menu"]').catch(() => {});
    await wait(500);
    await shot(p, `${name}-07-menu`);
    // Icelandic reachable
    check(`${name}: Icelandic reachable`, (await p.$$('[lang=is][role=radio]')).length > 0);
  }
  await c.close();
}

// reduced motion: flyTo should be instant
{
  const { c, p } = await ctx(browser, 1440, 900, { reduced: true });
  await p.goto(BASE + '/');
  await wait(2000);
  await p.fill('.chrome-search__input', 'Örlygsstaðir');
  await wait(300);
  await p.keyboard.press('Enter');
  await wait(250);
  const z = await p.evaluate(() => document.querySelector('.leaflet-map-pane')?.style.transform ?? '');
  await shot(p, 'd1440-20-reduced-motion');
  check('reduced motion: story opens', await p.isVisible('#story-title'), z.slice(0, 40));
  await c.close();
}

await browser.close();
writeFileSync(`${OUT}results.json`, JSON.stringify({ results, errors }, null, 2));
const fails = results.filter((r) => !r.ok);
console.log(`\n${results.length - fails.length}/${results.length} checks passed`);
console.log('console errors:', errors.length ? errors.slice(0, 15) : 'none');
