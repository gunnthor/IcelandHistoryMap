import { enPick, isPick } from './plural';

// The story folio (desktop) and story sheet (mobile). Owned by the story
// area. Labels follow docs/DESIGN.md §Story; no emoji in labels.

export interface StoryStrings {
  close: string;
  closeAria: string;
  minimize: string;
  /** The full-height folio's shrink button: back to the short card. */
  backToSummary: string;
  expand: string;
  readFull: string;
  showOnMap: string;
  share: string;
  shareAria: string;
  linkCopied: string;
  locationApprox: string;
  eli12: string;
  eli12Back: string;
  sides: string;
  vs: string;
  struggle: string;
  outcome: string;
  humanCost: string;
  keyPeople: string;
  whatHappened: string;
  whoInvolved: string;
  /** Collapsed "Sources" heading: how many are cited. */
  sourceCount: (n: number) => string;
  whyHappened: string;
  whyMatters: string;
  modernTitle: string;
  modernNote: string;
  chain: string;
  before: string;
  after: string;
  thisEvent: string;
  seeAlso: string;
  howSure: string;
  established: string;
  openQuestions: string;
  notes: string;
  sources: string;
  earlier: string;
  later: string;
  spotError: string;
  suggestCorrection: string;
  confidenceAria: (label: string) => string;
  /** Accessible name of the bottom sheet's drag handle (state is aria-expanded). */
  sheetHandle: string;
  /** Earlier / Later buttons: "Earlier: Apavatnsför, 1238". */
  earlierAria: (name: string, date: string) => string;
  laterAria: (name: string, date: string) => string;
  /** A progress segment in the route stepper: "Stop 3: Battle of Örlygsstaðir". */
  stopAria: (n: number, name: string) => string;
  /** Shown in the stepper when you've wandered off the route mid-way. */
  offRoute: string;
  backToStop: (n: number) => string;
  /** End-of-route card: heading over the list of stops you just walked. */
  recap: string;
  /** Prefilled GitHub issue for "Suggest a correction". */
  issueTitle: (name: string, id: string) => string;
  issueBody: (url: string) => string;
}

const en: StoryStrings = {
  close: 'Close',
  closeAria: 'Close the story',
  minimize: 'Minimize',
  backToSummary: 'Back to the summary',
  expand: 'Expand',
  readFull: 'Discover the full story',
  showOnMap: 'Show on map',
  share: 'Share',
  shareAria: 'Share a link to this event',
  linkCopied: 'Link copied',
  locationApprox: 'Location approximate',
  eli12: "Explain like I'm 12",
  eli12Back: 'Back to the full version',
  sides: 'Sides',
  vs: 'vs',
  struggle: 'The struggle',
  outcome: 'Outcome',
  humanCost: 'Human cost',
  keyPeople: 'Key people',
  whatHappened: 'What happened?',
  whoInvolved: 'Who was involved?',
  sourceCount: (n) => `${n} ${enPick(n, 'source', 'sources')}`,
  whyHappened: 'Why did it happen?',
  whyMatters: 'Why does it matter?',
  modernTitle: 'If this happened today',
  modernNote: 'A modern analogy',
  chain: 'What happened before and after?',
  before: 'Before this',
  after: 'After this',
  thisEvent: 'This event',
  seeAlso: 'Related events',
  howSure: 'How sure are we?',
  established: 'Well established',
  openQuestions: 'Open questions',
  notes: 'Notes on this entry',
  sources: 'Sources',
  earlier: 'Earlier',
  later: 'Later',
  spotError: 'Spot an error in this entry?',
  suggestCorrection: 'Suggest a correction',
  confidenceAria: (label) => `Confidence: ${label}`,
  sheetHandle: 'Full story',
  earlierAria: (name, date) => `Earlier: ${name}, ${date}`,
  laterAria: (name, date) => `Later: ${name}, ${date}`,
  stopAria: (n, name) => `Stop ${n}: ${name}`,
  offRoute: 'Off the route',
  backToStop: (n) => `Back to stop ${n}`,
  recap: 'The stops',
  issueTitle: (name, id) => `Correction: ${name} (${id})`,
  issueBody: (url) => `Event page: ${url}\n\nWhat should be corrected, and what is your source?\n`,
};

const is: StoryStrings = {
  close: 'Loka',
  closeAria: 'Loka sögunni',
  minimize: 'Minnka',
  backToSummary: 'Aftur í samantektina',
  expand: 'Stækka',
  readFull: 'Lesa alla söguna',
  showOnMap: 'Sýna á korti',
  share: 'Deila',
  shareAria: 'Deila hlekk á þennan atburð',
  linkCopied: 'Hlekkur afritaður',
  locationApprox: 'Staðsetning áætluð',
  eli12: 'Útskýrt fyrir 12 ára',
  eli12Back: 'Aftur í fulla útgáfu',
  sides: 'Fylkingar',
  vs: 'gegn',
  struggle: 'Viðureignin',
  outcome: 'Úrslit',
  humanCost: 'Mannfall',
  keyPeople: 'Lykilfólk',
  whatHappened: 'Hvað gerðist?',
  whoInvolved: 'Hverjir komu við sögu?',
  sourceCount: (n) => `${n} ${isPick(n, 'heimild', 'heimildir')}`,
  whyHappened: 'Af hverju gerðist þetta?',
  whyMatters: 'Af hverju skiptir þetta máli?',
  modernTitle: 'Ef þetta gerðist í dag',
  modernNote: 'Samlíking úr nútímanum',
  chain: 'Hvað gerðist á undan og eftir?',
  before: 'Á undan',
  after: 'Á eftir',
  thisEvent: 'Þessi atburður',
  seeAlso: 'Tengdir atburðir',
  howSure: 'Hversu viss erum við?',
  established: 'Vel staðfest',
  openQuestions: 'Óvissuþættir',
  notes: 'Athugasemdir um færsluna',
  sources: 'Heimildir',
  earlier: 'Fyrr',
  later: 'Síðar',
  spotError: 'Sástu villu í þessari færslu?',
  suggestCorrection: 'Senda leiðréttingu',
  confidenceAria: (label) => `Áreiðanleiki: ${label}`,
  sheetHandle: 'Öll sagan',
  earlierAria: (name, date) => `Fyrr: ${name}, ${date}`,
  laterAria: (name, date) => `Síðar: ${name}, ${date}`,
  stopAria: (n, name) => `Stopp ${n}: ${name}`,
  offRoute: 'Utan leiðar',
  backToStop: (n) => `Aftur í stopp ${n}`,
  recap: 'Stoppin',
  issueTitle: (name, id) => `Leiðrétting: ${name} (${id})`,
  issueBody: (url) => `Síða atburðarins: ${url}\n\nHvað þarf að leiðrétta og hver er heimildin?\n`,
};

export const story = { en, is };
