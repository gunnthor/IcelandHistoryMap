import type { LimitYear } from '../../data/fishingLimits';
import { enPick, isPick } from './plural';

// The map stage: styles, layers, clan strongholds, clusters, controls.
// Owned by the map area.

export interface MapStrings {
  aria: string;
  /** The focusable Leaflet canvas itself. */
  canvasAria: string;
  /** The markers' group: one tab stop, arrows walk through time. */
  markersAria: (n: number) => string;
  styles: Record<'satellite' | 'summer' | 'parchment' | 'ortelius', { label: string; hint: string }>;
  layers: string;
  mapStyle: string;
  clans: string;
  clansHint: string;
  legendHint: string;
  noBattles: (clan: string) => string;
  trace: (clan: string) => string;
  tracing: (clan: string) => string;
  stopTracing: string;
  /** Count on a clan legend row. */
  conflicts: (n: number) => string;
  zoomIn: string;
  zoomOut: string;
  fit: string;
  cluster: (n: number) => string;
  /** Accessible name of a count badge: "4 events here, 1000–1749". */
  clusterSpan: (n: number, from: number, to: number) => string;
  /** "+3 more" — the pill on a selected seal with others beneath it. */
  more: (n: number) => string;
  placeCard: string;
  approx: string;
  sources: string;
  credits: string;
  creditImagery: string;
  creditRelief: string;
  creditOrtelius: string;
  creditGlaciers: string;
  creditLimits: string;
  /** The fishing-limits layer and its year-by-year stepper. */
  limits: {
    title: string;
    layerHint: string;
    hide: string;
    /** On a button under the year: "200 mi". */
    short: (miles: number) => string;
    /** In words: "200 nautical miles". */
    size: (miles: number) => string;
    /** `area`: the sea inside, against Iceland's land area (102,000 km²). */
    steps: Record<LimitYear, { area: string; text: string }>;
    note: string;
    /** From the Royalist story to the Cod Wars. */
    seeGrowth: string;
  };
  emptyTitle: string;
  emptyBody: string;
  resetBtn: string;
}

const en: MapStrings = {
  aria: 'Map of Iceland with historical events',
  canvasAria: 'Map of Iceland. Arrow keys pan, plus and minus zoom.',
  markersAria: (n) => `${n} ${enPick(n, 'event', 'events')} on the map. Arrow keys move between them in time order.`,
  styles: {
    satellite: { label: 'Satellite', hint: 'The real thing, from orbit' },
    summer: { label: 'Summer', hint: 'Late-July Iceland: green lowlands, brown highlands' },
    parchment: { label: 'Parchment', hint: 'An aged relief chart' },
    ortelius: { label: '1590 map', hint: 'Ortelius’ Islandia engraving — sea monsters included' },
  },
  layers: 'Layers',
  mapStyle: 'Map style',
  clans: 'Clan strongholds (1200s)',
  clansHint: 'Seats of the great chieftain families in the Sturlung Age',
  legendHint: 'Pick a family to trace its fights',
  noBattles: (clan) => `${clan}: no battles in this dataset`,
  trace: (clan) => `Trace ${clan} conflicts`,
  tracing: (clan) => `Tracing ${clan}`,
  stopTracing: 'Stop tracing',
  conflicts: (n) => `${n} ${enPick(n, 'conflict', 'conflicts')}`,
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  fit: 'Show all of Iceland',
  cluster: (n) => `${n} ${enPick(n, 'event', 'events')} here`,
  clusterSpan: (n, from, to) =>
    `${n} ${enPick(n, 'event', 'events')} here, ${from === to ? from : `${from}–${to}`}`,
  more: (n) => `+${n} more`,
  placeCard: 'Events at this place',
  approx: 'Location approximate',
  sources: 'Sources',
  credits: 'Map credits',
  creditImagery: 'Imagery © Esri — Esri, Maxar, Earthstar Geographics',
  creditRelief: 'Tiles © Esri — Esri, USGS, NOAA, NASA, CGIAR and the GIS user community',
  creditOrtelius: '“Islandia”, Abraham Ortelius (c. 1590) — public domain, via Wikimedia Commons',
  creditGlaciers: 'Glaciers © OpenStreetMap contributors',
  creditLimits: '200-mile zone: Marine Regions (VLIZ), CC BY 4.0',
  limits: {
    title: 'Iceland’s fishing limits',
    layerHint: 'How they grew from 3 to 200 miles, 1901–1975',
    hide: 'Hide the fishing limits',
    short: (mi) => `${mi} mi`,
    size: (mi) => `${mi} nautical miles`,
    steps: {
      1901: {
        area: 'about a fifth of Iceland’s size',
        text: 'Denmark settles for three miles in a deal with Britain. Wide bays like Faxaflói stay open to trawlers.',
      },
      1952: {
        area: 'almost half of Iceland’s size',
        text: 'Iceland draws its line straight across the bays. Icelandic ships are banned from landing fish in Britain.',
      },
      1958: {
        area: 'about 70% of Iceland’s size',
        text: 'The first Cod War: Britain sends warships to protect its trawlers.',
      },
      1972: {
        area: 'about twice Iceland’s size',
        text: 'The second Cod War: Icelandic patrol ships start cutting the trawlers’ nets loose.',
      },
      1975: {
        area: 'over seven times Iceland’s size',
        text: 'The third and last Cod War ends with an agreement on 1 June 1976.',
      },
    },
    note: 'The lines are approximate, drawn from published baselines. The 200-mile line is today’s zone.',
    seeGrowth: 'See how the limits grew',
  },
  emptyTitle: 'Nothing matches',
  emptyBody: 'Widen the years or clear the filters.',
  resetBtn: 'Clear filters',
};

const is: MapStrings = {
  aria: 'Kort af Íslandi með sögulegum atburðum',
  canvasAria: 'Íslandskort. Örvalyklar færa kortið, plús og mínus þysja.',
  markersAria: (n) =>
    `${n} ${isPick(n, 'atburður', 'atburðir')} á kortinu. Örvalyklar fara á milli þeirra í tímaröð.`,
  styles: {
    satellite: { label: 'Gervitungl', hint: 'Ísland eins og það er, séð úr geimnum' },
    summer: { label: 'Sumar', hint: 'Ísland í hásumri: grænt láglendi, brún öræfi' },
    parchment: { label: 'Bókfell', hint: 'Gamalt hæðakort' },
    ortelius: { label: 'Kort frá 1590', hint: 'Íslandskort Orteliusar — með sjóskrímslum og öllu' },
  },
  layers: 'Kortalög',
  mapStyle: 'Kortastíll',
  clans: 'Höfuðból ætta (13. öld)',
  clansHint: 'Setur höfðingjaætta á Sturlungaöld',
  legendHint: 'Veldu ætt til að rekja átök hennar',
  noBattles: (clan) => `${clan}: engir bardagar í gagnasafninu`,
  trace: (clan) => `Rekja átök: ${clan}`,
  tracing: (clan) => `Rakin átök: ${clan}`,
  stopTracing: 'Hætta að rekja',
  conflicts: (n) => `${n} átök`,
  zoomIn: 'Þysja inn',
  zoomOut: 'Þysja út',
  fit: 'Sýna allt Ísland',
  cluster: (n) => `${n} ${isPick(n, 'atburður', 'atburðir')} hér`,
  clusterSpan: (n, from, to) =>
    `${n} ${isPick(n, 'atburður', 'atburðir')} hér, ${from === to ? from : `${from}–${to}`}`,
  more: (n) => `+${n} til viðbótar`,
  placeCard: 'Atburðir á þessum stað',
  approx: 'Staðsetning áætluð',
  sources: 'Heimildir',
  credits: 'Kortaheimildir',
  creditImagery: 'Myndefni © Esri — Esri, Maxar, Earthstar Geographics',
  creditRelief: 'Kortagrunnur © Esri — Esri, USGS, NOAA, NASA, CGIAR og GIS-samfélagið',
  creditOrtelius: '„Islandia“, Abraham Ortelius (um 1590) — almenningseign, af Wikimedia Commons',
  creditGlaciers: 'Jöklar © OpenStreetMap-framlagsaðilar',
  creditLimits: '200 mílur: Marine Regions (VLIZ), CC BY 4.0',
  limits: {
    title: 'Fiskveiðilögsaga Íslands',
    layerHint: 'Úr 3 mílum í 200, 1901–1975',
    hide: 'Fela fiskveiðilögsöguna',
    short: (mi) => `${mi} mílur`,
    size: (mi) => `${mi} sjómílur`,
    steps: {
      1901: {
        area: 'um fimmtungur af stærð Íslands',
        text: 'Danir semja við Breta um þrjár mílur. Breiðir flóar eins og Faxaflói standa togurum áfram opnir.',
      },
      1952: {
        area: 'tæplega hálf stærð Íslands',
        text: 'Ísland dregur línuna þvert fyrir flóa og firði. Löndunarbann er sett á íslensk skip í Bretlandi.',
      },
      1958: {
        area: 'um 70% af stærð Íslands',
        text: 'Fyrsta þorskastríðið: Bretar senda herskip til að verja togarana sína.',
      },
      1972: {
        area: 'um tvöföld stærð Íslands',
        text: 'Annað þorskastríðið: varðskipin byrja að klippa vörpurnar aftan úr togurunum.',
      },
      1975: {
        area: 'rúmlega sjöföld stærð Íslands',
        text: 'Þriðja og síðasta þorskastríðinu lýkur með samningi 1. júní 1976.',
      },
    },
    note: 'Línurnar eru nálgun, dregnar eftir birtum grunnlínum. 200 mílna línan sýnir lögsöguna eins og hún er í dag.',
    seeGrowth: 'Sjá hvernig lögsagan stækkaði',
  },
  emptyTitle: 'Ekkert passar',
  emptyBody: 'Víkkaðu ártalsbilið eða hreinsaðu síurnar.',
  resetBtn: 'Hreinsa síur',
};

export const map = { en, is };
