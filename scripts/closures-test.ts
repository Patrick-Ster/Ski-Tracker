// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Closed lifts/pistes: opening hours parsing, daily marks, routes that go around closures.
// Run: npx tsx scripts/closures-test.ts
import type { Difficulty, OsmArea } from '../src/pistes';
import { buildGraph, planRoute } from '../src/route';
import { closedKeys, dayKey, hoursLabel, openAt, parseHours, toggleClosed } from '../src/closuresCore';
import { parseOverpass } from '../src/pistes';
import { buildPisteMapHtml } from '../src/pisteMapHtml';
import { THEMES } from '../src/theme';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
const at = (iso: string) => new Date(iso); // local time

// opening hours
const H = 'Dec-Apr 08:30-16:30';
check('open mid-day in season', openAt(H, at('2026-12-09T12:00:00')) === true, 'true');
check('closed after hours', openAt(H, at('2026-12-09T17:10:00')) === false, 'false');
check('closed before opening', openAt(H, at('2026-12-09T08:00:00')) === false, 'false');
check('outside season is unknown, not closed', openAt(H, at('2026-07-09T12:00:00')) === null, 'null');
check('plain times', openAt('09:00-16:00', at('2026-12-09T10:00:00')) === true, 'true');
check('weekdays + off', openAt('Mo-Fr 08:00-17:00; Sa,Su off', at('2026-12-12T10:00:00')) === false && openAt('Mo-Fr 08:00-17:00; Sa,Su off', at('2026-12-09T10:00:00')) === true, 'Sat off, Wed open');
check('24/7', openAt('24/7', at('2026-12-09T03:00:00')) === true, 'true');
check('midnight wrap', openAt('Dec-Mar 22:00-04:00', at('2026-12-09T23:00:00')) === true, 'true');
check('PH / sunrise are not guessed', openAt('Mo-Su,PH 08:00-17:00', at('2026-12-09T20:00:00')) === null && parseHours('sunrise-sunset') === null, 'null');
check('no tag', openAt(undefined, at('2026-12-09T20:00:00')) === null, 'null');
check('Dutch label', hoursLabel('Dec-Apr Mo-Fr 08:30-16:30; Sa off') === 'dec-apr ma-vr 08:30-16:30; za dicht', hoursLabel('Dec-Apr Mo-Fr 08:30-16:30; Sa off'));

// daily marks
const d1 = dayKey(at('2026-12-09T10:00:00'));
let raw: string | null = null;
raw = toggleClosed(raw, 'wA', d1);
raw = toggleClosed(raw, 'rot|easy', d1);
check('marks stored', [...closedKeys(raw, d1)].sort().join() === 'rot|easy,wA', [...closedKeys(raw, d1)].join());
raw = toggleClosed(raw, 'wA', d1);
check('toggle back to open', [...closedKeys(raw, d1)].join() === 'rot|easy', [...closedKeys(raw, d1)].join());
check('expires the next day', closedKeys(raw, dayKey(at('2026-12-10T08:00:00'))).size === 0, 'empty');
check('garbage is ignored', closedKeys('{oops', d1).size === 0, 'empty');

// parsing the tag from Overpass
const parsed = parseOverpass({ elements: [{ type: 'way', id: 7, tags: { aerialway: 'gondola', name: 'Gondel', opening_hours: 'Dec-Apr 08:30-16:30' }, geometry: [{ lat: 46.55, lon: 11.7 }, { lat: 46.56, lon: 11.7 }] }, { type: 'way', id: 8, tags: { aerialway: 'chair_lift', name: 'Sessel' }, geometry: [{ lat: 46.55, lon: 11.72 }, { lat: 46.56, lon: 11.72 }] }] });
check('opening_hours parsed', parsed.lifts[0].hours === 'Dec-Apr 08:30-16:30' && parsed.lifts[1].hours === undefined, JSON.stringify(parsed.lifts.map((l) => l.hours)));

// routes around closures (same fixture idea as route-test)
type LL = [number, number];
const piste = (name: string, diff: Difficulty, l: LL[]) => ({ key: `${name.toLowerCase()}|${diff}`, name, diff, lines: [l], areas: [], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const lift = (key: string, name: string, type: string, l: LL[]) => ({ key, name, type, lines: [l], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const area: OsmArea = {
  lifts: [lift('wA', 'Gondel Alpha', 'gondola', [[46.55, 11.7], [46.56, 11.7]]), lift('wB', 'Sessel Beta', 'chair_lift', [[46.55, 11.7], [46.56, 11.7005]])],
  pistes: [
    piste('Rot', 'intermediate', [[46.5601, 11.7003], [46.5551, 11.7006], [46.5502, 11.7004]]),
    piste('Blau', 'easy', [[46.5601, 11.6998], [46.556, 11.69], [46.5501, 11.6997]]),
  ],
};
const village = { lat: 46.5499, lon: 11.7 };
const topTarget = { kind: 'point' as const, lat: 46.5603, lon: 11.7, r: 80 };
const names = (r: ReturnType<typeof planRoute>) => (r ? r.legs.filter((l) => l.kind === 'lift').map((l) => l.name).join(',') : 'none');
const open = planRoute(buildGraph(area), village, topTarget, 'intermediate');
check('open: takes the fast gondola', names(open) === 'Gondel Alpha', names(open));
const gClosed = buildGraph(area, new Set(['wA']));
const detour = planRoute(gClosed, village, topTarget, 'intermediate');
check('gondola closed: takes the chair lift', names(detour) === 'Sessel Beta', names(detour));
const both = planRoute(buildGraph(area, new Set(['wA', 'wB'])), village, topTarget, 'intermediate');
check('both closed: no route up', both === null || both.lifts === 0, both ? `${both.lifts} lifts, climb ${Math.round(both.climb)} m` : 'none');
const noRot = planRoute(buildGraph(area, new Set(['rot|intermediate'])), { lat: 46.5603, lon: 11.7 }, { kind: 'point', lat: 46.5499, lon: 11.7002, r: 80 }, 'intermediate');
check('red piste closed: not in the route', !!noRot && !noRot.legs.some((l) => l.name === 'Rot'), noRot ? noRot.legs.map((l) => l.name || l.kind).join(' → ') : 'none');

// the map page shows the hours
const html = buildPisteMapHtml({ ...area, lifts: [{ ...area.lifts[0], hours: 'Dec-Apr Mo-Su 08:30-16:30' }, area.lifts[1]] }, THEMES.gletsjer);
check('hours in lift popup', html.includes('dec-apr ma-zo 08:30-16:30') && html.includes("'<br>Open: '"), 'present');
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
