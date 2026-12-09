// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks the piste map route planner on a small made-up ski area.
// Run: npx tsx scripts/route-test.ts
import type { Difficulty, OsmArea } from '../src/pistes';
import { buildGraph, mergeAreas, planRoute } from '../src/route';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
type LL = [number, number];
const line = (...p: LL[]): LL[] => p;
const piste = (name: string, diff: Difficulty, l: LL[]) => ({ key: `${name.toLowerCase()}|${diff}`, name, diff, lines: [l], areas: [], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const lift = (key: string, name: string, type: string, l: LL[]) => ({ key, name, type, lines: [l], bbox: [0, 0, 0, 0] as [number, number, number, number] });

// valley at 46.550, top of A at 46.560 (x 11.700), lift B at x 11.720 from 46.552 to 46.565
const area: OsmArea = {
  lifts: [
    lift('wA', 'Gondel Alpha', 'gondola', line([46.55, 11.7], [46.56, 11.7])),
    lift('wB', 'Sessel Beta', 'chair_lift', line([46.552, 11.72], [46.565, 11.72])),
  ],
  pistes: [
    piste('Rot', 'intermediate', line([46.5601, 11.7003], [46.5551, 11.7006], [46.5502, 11.7004])),
    piste('Blau', 'easy', line([46.5601, 11.6998], [46.556, 11.69], [46.5501, 11.6997])),
    piste('Verbinding', 'easy', line([46.5602, 11.7005], [46.556, 11.71], [46.5522, 11.7195])),
    piste('Schwarz', 'advanced', line([46.5649, 11.7202], [46.558, 11.7215], [46.5523, 11.7203])),
    piste('Talabfahrt', 'easy', line([46.5651, 11.7197], [46.561, 11.712], [46.5503, 11.7008])),
    piste('Omgekeerd', 'intermediate', line([46.5521, 11.7205], [46.558, 11.723], [46.5648, 11.7205])), // drawn uphill
  ],
  huts: [{ name: 'Baita', kind: 'hut', lat: 46.556, lon: 11.6905 }],
};
const g = buildGraph(area);
check('graph built', g.lat.length > 50, `${g.lat.length} nodes, ${g.adj.reduce((s, a) => s + a.length, 0)} edges`);
const desc = (r: ReturnType<typeof planRoute>) => (r ? r.legs.map((l) => `${l.kind}:${l.name || '-'}`).join(' → ') : 'none');

const village = { lat: 46.5498, lon: 11.7 };
const r1 = planRoute(g, village, { kind: 'piste', key: 'schwarz|advanced' }, 'advanced');
check('village → Schwarz', !!r1 && r1.legs.filter((l) => l.kind !== 'walk').map((l) => l.name).join(',') === 'Gondel Alpha,Verbinding,Sessel Beta', desc(r1));
check('two lifts, no climbing', !!r1 && r1.lifts === 2 && r1.climb === 0, `${r1?.lifts} lifts, climb ${r1?.climb}`);
check('time plausible', !!r1 && r1.time > 600 && r1.time < 2400, `${Math.round((r1?.time ?? 0) / 60)} min, ${Math.round(r1?.dist ?? 0)} m`);

const topA = { lat: 46.5603, lon: 11.7 };
const r2 = planRoute(g, topA, { kind: 'point', lat: 46.556, lon: 11.6905 }, 'easy');
check('top A → hut via Blau', !!r2 && r2.legs.some((l) => l.name === 'Blau') && r2.lifts === 0, desc(r2));

const r3 = planRoute(g, topA, { kind: 'point', lat: 46.5499, lon: 11.7002, r: 60 }, 'easy');
check('easy: no red piste', !!r3 && !r3.legs.some((l) => l.diff === 'intermediate' || l.diff === 'advanced'), desc(r3));
const r4 = planRoute(g, topA, { kind: 'point', lat: 46.5499, lon: 11.7002, r: 60 }, 'intermediate');
check('intermediate: takes Rot (faster)', !!r4 && r4.legs.some((l) => l.name === 'Rot') && r4.time < (r3?.time ?? 0), `${desc(r4)} (${Math.round(r4!.time)} s vs ${Math.round(r3!.time)} s)`);

const st = g.starts.get('omgekeerd|intermediate') ?? [];
check('uphill-drawn piste turned around', st.length === 1 && Math.abs(g.lat[st[0]] - 46.5648) < 1e-4, `starts at ${st.map((i) => g.lat[i].toFixed(4))}`);

const topB = { lat: 46.5652, lon: 11.72 };
const r5 = planRoute(g, topB, { kind: 'point', lat: 46.5498, lon: 11.7, r: 80 }, 'easy');
check('top B → village (easy) via Talabfahrt', !!r5 && r5.legs.some((l) => l.name === 'Talabfahrt') && r5.climb === 0, desc(r5));
const r6 = planRoute(g, topB, { kind: 'piste', key: 'blau|easy' }, 'easy');
check('top B → Blau: down, up Alpha', !!r6 && r6.legs.some((l) => l.name === 'Gondel Alpha'), desc(r6));

const noLift = buildGraph({ ...area, lifts: [] });
const r7 = planRoute(noLift, village, { kind: 'point', lat: 46.5603, lon: 11.7, r: 60 }, 'advanced');
check('no lift: has to climb, and says so', !!r7 && r7.climb > 500 && r7.legs.some((l) => l.kind === 'climb'), `${desc(r7)}, climb ${Math.round(r7?.climb ?? 0)} m`);

const r8 = planRoute(g, village, { kind: 'piste', key: 'bestaat-niet' }, 'advanced');
check('unknown target', r8 === null, 'null');
const r9 = planRoute(g, topA, { kind: 'point', lat: 46.5603, lon: 11.7, r: 60 }, 'easy');
check('already there', !!r9 && r9.legs.length === 0, `${r9?.legs.length} legs`);

const merged = mergeAreas([area, area]);
check('merge removes doubles', merged.pistes.length === 6 && merged.pistes.every((p) => p.lines.length === 1) && merged.lifts.length === 2 && merged.huts!.length === 1, `${merged.pistes.length} pistes`);

// size/speed: a big made-up area (grid of 400 pistes, 60 lifts)
const big: OsmArea = { pistes: [], lifts: [], huts: [] };
for (let i = 0; i < 400; i++) {
  const x = 11.6 + (i % 20) * 0.006;
  const y = 46.5 + Math.floor(i / 20) * 0.004;
  big.pistes.push(piste(`P${i}`, (['easy', 'intermediate', 'advanced'] as Difficulty[])[i % 3], line([y + 0.004, x], [y + 0.002, x + 0.002], [y, x])));
}
for (let i = 0; i < 60; i++) {
  const x = 11.6 + (i % 20) * 0.006 + 0.0003;
  const y = 46.5 + Math.floor(i / 20) * 0.024;
  big.lifts.push(lift(`L${i}`, `Lift ${i}`, 'chair_lift', line([y, x], [y + 0.024, x])));
}
const t0 = Date.now();
const gb = buildGraph(big);
const t1 = Date.now();
const rb = planRoute(gb, { lat: 46.5, lon: 11.6 }, { kind: 'point', lat: 46.5785, lon: 11.6012 }, 'advanced');
const t2 = Date.now();
check('big area fast enough', t1 - t0 < 3000 && t2 - t1 < 1500 && !!rb, `graph ${t1 - t0} ms (${gb.lat.length} nodes), route ${t2 - t1} ms, ${rb ? Math.round(rb.time / 60) + ' min' : 'no route'}`);

console.log(ok ? '\nALL PASS' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
