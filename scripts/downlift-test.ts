// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Going home by gondola (ridden downhill), and the explanation when there is no route.
// Run: npx tsx scripts/downlift-test.ts
import type { Difficulty, OsmArea } from '../src/pistes';
import { buildGraph, explainNoRoute, planRoute } from '../src/route';
import { planTour } from '../src/tour';
import { buildManeuvers } from '../src/guidance';
import { trackOf } from '../src/tour';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
type LL = [number, number];
const bbox: [number, number, number, number] = [0, 0, 0, 0];
const piste = (name: string, diff: Difficulty, l: LL[]) => ({ key: `${name.toLowerCase()}|${diff}`, name, diff, lines: [l], areas: [], bbox });
const lift = (key: string, name: string, type: string, l: LL[]) => ({ key, name, type, lines: [l], bbox });

// Valley village (hotel) at 46.540; gondola up to the plateau at 46.560; pistes only on the plateau (no run to the village)
const area: OsmArea = {
  lifts: [lift('wG', 'Seiser Alm Bahn', 'gondola', [[46.54, 11.56], [46.56, 11.61]]), lift('wS', 'Sessel Euro', 'chair_lift', [[46.56, 11.61], [46.57, 11.62]])],
  pistes: [piste('Panorama', 'easy', [[46.5702, 11.6203], [46.5602, 11.6102]])],
  huts: [],
};
const hotel = { lat: 46.5395, lon: 11.5595 };
const plateau = { lat: 46.5703, lon: 11.6205 }; // top of the chair, where you ski from
const g = buildGraph(area);
const r = planRoute(g, plateau, { kind: 'point', lat: hotel.lat, lon: hotel.lon }, 'intermediate');
const desc = r ? r.legs.map((l) => `${l.kind}${l.down ? '↓' : ''}:${l.name || '-'}`).join(' → ') : 'none';
check('home from the plateau: piste then gondola down', !!r && r.legs.some((l) => l.kind === 'lift' && l.down && l.name === 'Seiser Alm Bahn') && r.climb === 0, desc);
check('no downhill ride on a chair lift', !r || !r.legs.some((l) => l.kind === 'lift' && l.down && l.name === 'Sessel Euro'), desc);

// going up still works and is not marked as down
const up = planRoute(g, { lat: 46.5398, lon: 11.5598 }, { kind: 'piste', key: 'panorama|easy' }, 'intermediate');
check('going up: gondola not marked down', !!up && up.legs.some((l) => l.kind === 'lift' && l.name === 'Seiser Alm Bahn' && !l.down), up ? up.legs.map((l) => `${l.kind}${l.down ? '↓' : ''}:${l.name || '-'}`).join(' → ') : 'none');

// the spoken step says "naar beneden"
const plan = planTour(g, plateau, [{ label: 'je hotel', target: { kind: 'point', lat: hotel.lat, lon: hotel.lon } }], 'intermediate');
const steps = buildManeuvers(plan.legs, trackOf(plan.legs), g, ['je hotel']) as unknown as { now: string; hint: string; kind: string }[];
check('plan found', plan.failedAt == null && plan.legs.length > 0, `${plan.legs.length} legs`);
check('instruction mentions down', steps.some((s) => s.kind === 'lift' && s.now.includes('naar beneden') && s.hint === 'lift omlaag'), steps.filter((s) => s.kind === 'lift').map((s) => s.now).join(' | '));

// gondola closed: no way home, and the explanation says how close you get
const gClosed = buildGraph(area, new Set(['wG']));
const none = planRoute(gClosed, plateau, { kind: 'point', lat: hotel.lat, lon: hotel.lon }, 'intermediate');
check('gondola closed: no route', none === null, 'null');
const why = explainNoRoute(gClosed, plateau, { kind: 'point', lat: hotel.lat, lon: hotel.lon }, 'intermediate', 'je hotel');
check('explains how close you get', /tot \d+ m van je hotel/.test(why) || /km van de dichtstbijzijnde/.test(why), why);

// hotel far outside the stored map: says to download
const far = explainNoRoute(g, plateau, { kind: 'point', lat: 46.45, lon: 11.5 }, 'intermediate', 'je hotel');
check('hotel outside the map: download hint', far.includes('Download het hele gebied'), far);
const planFail = planTour(gClosed, plateau, [{ label: 'je hotel', target: { kind: 'point', lat: hotel.lat, lon: hotel.lon } }], 'intermediate');
check('tour plan carries the explanation', planFail.failedAt === 0 && !!planFail.why, planFail.why ?? '');
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
