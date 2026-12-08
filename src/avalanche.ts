// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Links to the official avalanche bulletin for the area. Rough boxes per warning service; the
// EAWS map (all European services) is always offered as well. Pure, testable.
export type Bulletin = { name: string; url: string };

// [south, west, north, east]
const SERVICES: { box: [number, number, number, number]; b: Bulletin }[] = [
  { box: [45.65, 10.1, 47.75, 12.98], b: { name: 'Euregio Tirol · Südtirol · Trentino', url: 'https://avalanche.report' } },
  { box: [45.8, 5.95, 47.85, 10.5], b: { name: 'SLF Zwitserland', url: 'https://www.slf.ch/de/lawinenbulletin-und-schneesituation/' } },
  { box: [47.0, 9.5, 47.6, 10.25], b: { name: 'Lawinenwarndienst Vorarlberg', url: 'https://www.lawis.at' } },
  { box: [46.6, 12.0, 48.0, 15.0], b: { name: 'Lawinenwarndienste Salzburg · Kärnten · Steiermark', url: 'https://www.lawis.at' } },
  { box: [47.3, 10.0, 47.8, 13.1], b: { name: 'Lawinenwarndienst Bayern', url: 'https://www.lawinenwarndienst.bayern.de' } },
  { box: [44.0, 5.5, 46.6, 7.8], b: { name: 'Météo-France montagne (Alpen)', url: 'https://meteofrance.com/meteo-montagne' } },
  { box: [42.4, -2.0, 43.0, 3.2], b: { name: 'Météo-France / Pyreneeën', url: 'https://meteofrance.com/meteo-montagne' } },
  { box: [42.4, 1.4, 42.66, 1.8], b: { name: 'Andorra (Snow Andorra)', url: 'https://www.meteo.ad/estatneu' } },
  { box: [44.0, 6.6, 46.6, 14.0], b: { name: 'AINEVA Italië', url: 'https://bollettini.aineva.it' } },
  { box: [58.0, 4.5, 71.5, 31.0], b: { name: 'Varsom Noorwegen', url: 'https://www.varsom.no/en/avalanche-bulletins/' } },
  { box: [61.0, 11.0, 69.0, 24.5], b: { name: 'Lavinprognoser Zweden', url: 'https://www.lavinprognoser.se' } },
  { box: [24.0, -125.0, 49.5, -66.0], b: { name: 'Avalanche.org (VS)', url: 'https://avalanche.org' } },
  { box: [48.0, -141.0, 70.0, -52.0], b: { name: 'Avalanche Canada', url: 'https://avalanche.ca' } },
];
export const EAWS: Bulletin = { name: 'Europese kaart (EAWS, alle diensten)', url: 'https://www.avalanches.org' };

/** Bulletins for this position: matching services (best guess first) plus the EAWS map in Europe. */
export function bulletinsFor(lat: number, lon: number): Bulletin[] {
  const hits = SERVICES.filter((s) => lat >= s.box[0] && lat <= s.box[2] && lon >= s.box[1] && lon <= s.box[3]).map((s) => s.b);
  const unique = hits.filter((b, i) => hits.findIndex((x) => x.name === b.name) === i).slice(0, 3);
  const europe = lat > 34 && lat < 72 && lon > -25 && lon < 45;
  return europe ? [...unique, EAWS] : unique.length ? unique : [EAWS];
}
