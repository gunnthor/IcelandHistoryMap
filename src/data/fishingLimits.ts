// Iceland's fishing limits, step by step: what the map draws while the Cod
// Wars story (or the layer) is open. The outlines are in fishingLimitRings.ts,
// loaded only when needed; scripts/fishing-limits.py documents how they were
// drawn and from which regulations.
//
// Years are when each limit took effect:
//   1901  Anglo-Danish agreement, signed 24 June 1901
//   1952  regulation of 19 March 1952, in force 15 May
//   1958  regulation no. 70 of 30 June 1958, in force 1 September
//   1972  regulation no. 189 of 14 July 1972, in force 1 September
//   1975  regulation no. 299 of 15 July 1975, in force 15 October
// Sources: Landhelgisgæslan, "Þorskastríðin" (essay collection); FAOLEX ice1319.

export const LIMITS_EVENT_ID = 'cod-wars';

export type LimitYear = 1901 | 1952 | 1958 | 1972 | 1975;

export const LIMITS: { year: LimitYear; miles: number }[] = [
  { year: 1901, miles: 3 },
  { year: 1952, miles: 4 },
  { year: 1958, miles: 12 },
  { year: 1972, miles: 50 },
  { year: 1975, miles: 200 },
];

/** Everything inside the 200-mile line: [south, west], [north, east]. */
export const LIMITS_BOUNDS: [[number, number], [number, number]] = [
  [59.97, -30.87],
  [69.58, -5.57],
];
