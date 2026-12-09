// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks tours: planning over several stops and following the route while skiing.
// Run: npx tsx scripts/tour-test.ts
import type { Difficulty, OsmArea } from '../src/pistes';
import { buildGraph } from '../src/route';
import { follow, NavState, planTour, stopsLeft, trackOf, TourStop } from '../src/tour';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
type LL = [number, number];
const piste = (name: string, diff: Difficulty, l: LL[]) => ({ key: `${name.toLowerCase()}|${diff}`, name, diff, lines: [l], areas: [], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const lift = (key: string, name: string, type: string, l: LL[]) => ({ key, name, type, lines: [l], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const area: OsmArea = {
  lifts: [lift('wA', 'Gondel Alpha', 'gondola', [[46.55, 11.7], [46.56, 11.7]]), lift('wB', 'Sessel Beta', 'chair_lift', [[46.552, 11.72], [46.565, 11.72]])],
  pistes: [
    piste('Rot', 'intermediate', [[46.5601, 11.7003], [46.5551, 11.7006], [46.5502, 11.7004]]),
    piste('Blau', 'easy', [[46.5601, 11.6998], [46.556, 11.69], [46.5501, 11.6997]]),
    piste('Verbinding', 'easy', [[46.5602, 11.7005], [46.556, 11.71], [46.5522, 11.7195]]),
    piste('Schwarz', 'advanced', [[46.5649, 11.7202], [46.558, 11.7215], [46.5523, 11.7203]]),
    piste('Talabfahrt', 'easy', [[46.5651, 11.7197], [46.561, 11.712], [46.5503, 11.7008]]),
  ],
  huts: [],
};
const g = buildGraph(area);
const village = { lat: 46.5498, lon: 11.7 };
const stops: TourStop[] = [
  { label: 'Schwarz', target: { kind: 'piste', key: 'schwarz|advanced' } },
  { label: 'Baita', target: { kind: 'point', lat: 46.556, lon: 11.6905, r: 150 } },
  { label: 'Dorp', target: { kind: 'point', lat: 46.5499, lon: 11.7002, r: 60 } },
];
const plan = planTour(g, village, stops, 'advanced');
const names = plan.legs.filter((l) => l.kind !== 'walk').map((l) => `${l.stop}:${l.name}`).join(' → ');
check('tour planned', plan.failedAt === null && plan.legs.length > 4, names);
check('stops in order', plan.legs.every((l, i) => !i || plan.legs[i - 1].stop <= l.stop) && plan.legs[plan.legs.length - 1].stop === 2, plan.legs.map((l) => l.stop).join(''));
check('stop 2 goes back down and up Alpha to Blau', plan.legs.some((l) => l.stop === 1 && l.name === 'Gondel Alpha') && plan.legs.some((l) => l.stop === 1 && l.name === 'Blau'), names);
check('two times Gondel Alpha', plan.legs.filter((l) => l.name === 'Gondel Alpha').length === 2 && plan.lifts === 3, `${plan.lifts} lifts`);
const bad = planTour(g, village, [stops[0], { label: 'ver weg', target: { kind: 'point', lat: 47.5, lon: 12.5 } }, stops[2]], 'advanced');
check('unreachable stop reported', bad.failedAt === 1 && bad.legs.every((l) => l.stop === 0), `failedAt ${bad.failedAt}`);
const easy = planTour(g, village, [stops[0]], 'easy');
check('easy level still reaches top of Schwarz by lift', easy.failedAt === null, `${easy.legs.length} legs`);

// --- follow the route like a skier, with GPS noise ---------------------------------------
const tr = trackOf(plan.legs);
check('track built', tr.total > 5000 && tr.pts.length > 50, `${Math.round(tr.total)} m, ${tr.pts.length} points`);
let st: NavState = { along: 0, offSince: null };
let t = 0;
let monotone = true;
let maxLeg = 0;
let legsSeen = new Set<number>();
let jumped = false;
let doneAt = -1;
let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
for (let a = 0; a <= tr.total; a += 25) {
  // point at distance a along the track
  let k = 0;
  while (k < tr.pts.length - 2 && tr.cum[k + 1] < a) k++;
  const f = (a - tr.cum[k]) / Math.max(1, tr.cum[k + 1] - tr.cum[k]);
  const p = { lat: tr.pts[k][0] + (tr.pts[k + 1][0] - tr.pts[k][0]) * f + rnd() * 0.00012, lon: tr.pts[k][1] + (tr.pts[k + 1][1] - tr.pts[k][1]) * f + rnd() * 0.00015, acc: 10, t: (t += 5000) };
  const info = follow(tr, plan.legs, st, p);
  if (info.state.along < st.along - 60) monotone = false;
  if (info.state.along > a + 300) jumped = true;
  st = info.state;
  legsSeen.add(info.leg);
  maxLeg = Math.max(maxLeg, info.leg);
  if (info.done && doneAt < 0) doneAt = a;
}
check('progress never jumps back', monotone, 'ok');
check('no jump ahead (route passes the village twice)', !jumped, 'ok');
check('every leg visited', legsSeen.size === plan.legs.length, `${legsSeen.size} of ${plan.legs.length}`);
check('done at the end', doneAt > tr.total - 60, `done at ${Math.round(doneAt)} of ${Math.round(tr.total)} m`);

// start: you are in the village; also the village is visited again later — must map to the start
const s0 = follow(tr, plan.legs, { along: 0, offSince: null }, { ...village, t: 0 });
check('start maps to the start', s0.state.along < 100 && s0.leg <= 1 && !s0.off, `along ${Math.round(s0.state.along)}, leg ${s0.leg}`);
check('time left at start ≈ plan', Math.abs(s0.timeLeft - plan.time) < plan.time * 0.1, `${Math.round(s0.timeLeft / 60)} vs ${Math.round(plan.time / 60)} min`);

// off the route
const o1 = follow(tr, plan.legs, s0.state, { lat: 46.5498, lon: 11.708, t: 10000 });
const o2 = follow(tr, plan.legs, o1.state, { lat: 46.5498, lon: 11.708, t: 45000 });
check('off route detected', o1.off && o2.off && o2.offFor >= 35, `${Math.round(o2.offBy)} m off for ${o2.offFor} s`);
const back = follow(tr, plan.legs, o2.state, { ...village, t: 50000 });
check('back on route resets', !back.off && back.offFor === 0, 'ok');

// stops left when re-planning
const midLeg = plan.legs.findIndex((l) => l.stop === 1);
check('stops left', stopsLeft(plan.legs, midLeg, stops).map((s) => s.label).join(',') === 'Baita,Dorp', stopsLeft(plan.legs, midLeg, stops).map((s) => s.label).join(','));

console.log(ok ? '\nALL PASS' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
