// Renders the 1200×630 share card to public/og-image.png: the wordmark, and
// every event plotted on Iceland's outline as its type seal. Re-run after
// adding events or changing the palette:
//
//   npx tsx scripts/e2e/share-card.ts             (from the repo root)
//   npx tsx scripts/e2e/share-card.ts out.png     (write elsewhere instead)
//
// Needs Playwright from this folder's package.json (see README.md).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ICELAND_OUTLINE } from '../../src/data/icelandOutline';
import { events } from '../../src/data/events';
import { EVENT_CONFIG } from '../../src/utils/eventConfig';
import { TYPE_GLYPHS } from '../../src/components/icons/paths';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const FONTS = pathToFileURL(resolve(ROOT, 'src/assets/fonts')).href + '/';

// cos(65°)-scaled longitude keeps the island's true proportions.
const K = Math.cos((65 * Math.PI) / 180);
const lngs = ICELAND_OUTLINE.map(([x]) => x);
const lats = ICELAND_OUTLINE.map(([, y]) => y);
const [x0, x1] = [Math.min(...lngs), Math.max(...lngs)];
const y1 = Math.max(...lats);
const W = 600;
const scale = W / ((x1 - x0) * K);
const H = (y1 - Math.min(...lats)) * scale;
const px = (lng: number) => (lng - x0) * K * scale;
const py = (lat: number) => (y1 - lat) * scale;

// A closed Catmull-Rom spline through the simplified points, so the outline
// reads as coast rather than polygon.
const P = ICELAND_OUTLINE.map(([x, y]) => [px(x), py(y)] as const);
const at = (i: number) => P[(i + P.length) % P.length];
let coast = `M${P[0][0].toFixed(1)} ${P[0][1].toFixed(1)}`;
for (let i = 0; i < P.length; i++) {
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const t = 0.5 / 3;
  const c1 = [p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t];
  const c2 = [p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t];
  coast += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
}
coast += 'Z';

const seals = [...events]
  .sort((a, b) => a.coordinates[0] - b.coordinates[0]) // south drawn over north
  .map((e) => {
    const [lat, lng] = e.coordinates;
    const dash = e.confidence === 'medium' ? 'stroke-dasharray="3 2"' : e.confidence === 'low' ? 'stroke-dasharray="1 2"' : '';
    return `<g transform="translate(${px(lng).toFixed(1)} ${py(lat).toFixed(1)})">
      <circle r="12.5" fill="#0b0e11" opacity=".45"/>
      <circle r="10.5" fill="${EVENT_CONFIG[e.type].color}" stroke="#f6f1e7" stroke-width="1.6" ${dash}/>
      <g transform="translate(-6.2 -6.2) scale(.78)" fill="none" stroke="#f6f1e7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${TYPE_GLYPHS[e.type]}</g>
    </g>`;
  })
  .join('');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Cormorant;src:url(${FONTS}CormorantGaramond-latin.woff2) format('woff2');font-weight:500 600}
@font-face{font-family:Cormorant;font-style:italic;src:url(${FONTS}CormorantGaramond-italic-latin.woff2) format('woff2');font-weight:500}
@font-face{font-family:Instrument;src:url(${FONTS}InstrumentSans-latin.woff2) format('woff2');font-weight:400 600}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;background:radial-gradient(120% 90% at 78% 45%,#1a2a33 0%,#11151a 55%,#0b0e11 100%);color:#efe8da;font-family:Instrument;overflow:hidden;position:relative}
.text{position:absolute;left:72px;top:0;bottom:0;width:470px;display:flex;flex-direction:column;justify-content:center}
.eyebrow{font-size:15px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:#c9a867;margin-bottom:22px}
h1{font-family:Cormorant;font-weight:600;font-size:84px;line-height:.98;letter-spacing:-.015em}
h1 em{font-style:italic;font-weight:500;color:#e2765a}
.tag{margin-top:26px;font-size:24px;line-height:1.35;color:#c8bfad;max-width:420px}
.meta{margin-top:34px;padding-top:18px;border-top:1px solid rgba(201,168,103,.45);font-size:17px;color:#aba28f;letter-spacing:.02em;width:330px}
.rule{position:absolute;left:0;top:0;bottom:0;width:6px;background:#a83b28}
svg{position:absolute;right:46px;top:${((630 - H) / 2).toFixed(0)}px}
</style></head><body>
<div class="rule"></div>
<div class="text">
  <div class="eyebrow">An interactive atlas</div>
  <h1>Sagas of Blood <em>&amp;</em> Fire</h1>
  <p class="tag">A thousand years of Iceland’s feuds, burnings, battles and eruptions — mapped where they happened.</p>
  <p class="meta">An interactive map · English &amp; íslenska</p>
</div>
<svg width="${W}" height="${H.toFixed(0)}" viewBox="-14 -14 ${W + 28} ${(H + 28).toFixed(0)}" style="width:${W}px;height:${H.toFixed(0)}px;overflow:visible">
  <path d="${coast}" fill="#20262d" stroke="#c9a867" stroke-opacity=".55" stroke-width="1.4" stroke-linejoin="round"/>
  ${seals}
</svg>
</body></html>`;

// An optional argument writes somewhere else, e.g. to compare before replacing.
const out = resolve(process.argv[2] ?? resolve(ROOT, 'public/og-image.png'));
const page = resolve(HERE, 'shots/share-card.html');
mkdirSync(dirname(page), { recursive: true });
writeFileSync(page, html);
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await p.goto(pathToFileURL(page).href);
await p.waitForTimeout(800); // fonts
await p.screenshot({ path: out });
await browser.close();
console.log(`wrote ${out}`);
