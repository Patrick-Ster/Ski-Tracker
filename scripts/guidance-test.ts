// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks turn-by-turn guidance: spoken piste names, turns, forks and when what is announced.
// Run: npx tsx scripts/guidance-test.ts
import type { Difficulty, OsmArea } from '../src/pistes';
import { buildGraph } from '../src/route';
import { planTour, trackOf } from '../src/tour';
import { announcements, buildManeuvers, nextManeuver, shownPiste, spokenPiste, turnOf } from '../src/guidance';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
check('spoken "5 Saslong"', spokenPiste('5 Saslong') === 'piste 5, Saslong', spokenPiste('5 Saslong'));
check('spoken "12"', spokenPiste('12') === 'piste 12', spokenPiste('12'));
check('spoken "Saslong"', spokenPiste('Saslong') === 'de Saslong', spokenPiste('Saslong'));
check('spoken unnamed', spokenPiste('') === 'de verbindingspiste', spokenPiste(''));
check('shown "5 Saslong"', shownPiste('5 Saslong') === 'Piste 5 · Saslong', shownPiste('5 Saslong'));
check('turns', turnOf(10) === 'straight' && turnOf(-40) === 'slight-left' && turnOf(90) === 'right' && turnOf(-150) === 'sharp-left', 'ok');

type LL = [number, number];
const piste = (name: string, diff: Difficulty, l: LL[]) => ({ key: `${name.toLowerCase()}|${diff}`, name, diff, lines: [l], areas: [], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const lift = (key: string, name: string, type: string, l: LL[]) => ({ key, name, type, lines: [l], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const area: OsmArea = {
  lifts: [lift('wA', 'Gondel Alpha', 'gondola', [[46.55, 11.7], [46.56, 11.7]]), lift('wB', 'Ciampinoi', 'chair_lift', [[46.552, 11.72], [46.565, 11.72]])],
  pistes: [
    piste('7 Verbinding', 'easy', [[46.5602, 11.7005], [46.558, 11.705], [46.556, 11.71], [46.5522, 11.7195]]),
    piste('Abzweig', 'easy', [[46.558, 11.705], [46.5555, 11.7045], [46.553, 11.703]]), // branches off at a shared node
    piste('3 Schwarz', 'advanced', [[46.5649, 11.7202], [46.558, 11.7215], [46.5523, 11.7203]]),
  ],
  huts: [],
};
const g = buildGraph(area);
const plan = planTour(g, { lat: 46.5498, lon: 11.7 }, [{ label: 'Top Ciampinoi', target: { kind: 'piste', key: '3 schwarz|advanced' } }], 'advanced');
const tr = trackOf(plan.legs);
const ms = buildManeuvers(plan.legs, tr, g, ['Top Ciampinoi']);
console.log(ms.map((m) => `   ${Math.round(m.at)} m ${m.kind}: ${m.now}`).join('\n'));
const kinds = ms.map((m) => m.kind).join(',');
check('maneuver order', kinds === 'lift,piste,fork,lift,arrive', kinds);
const p = ms.find((m) => m.kind === 'piste')!;
check('after lift turn named', /^Na de lift (rechtsaf|rechts aanhouden|scherp rechtsaf) naar piste 7, Verbinding, blauw\.$/.test(p.now), p.now);
const f = ms.find((m) => m.kind === 'fork')!;
check('fork: keep left, stay on piste 7', f.now === 'Links aanhouden, blijf op piste 7, Verbinding.' && /niet naar Abzweig/.test(f.hint), `${f.now} (${f.hint})`);
const l2 = ms.filter((m) => m.kind === 'lift')[1];
check('lift by name', l2.now === 'Neem nu lift Ciampinoi.' && ms[0].now === 'Neem nu de Gondel Alpha.', `${ms[0].now} / ${l2.now}`);

// ride the route and collect what is said
const said = new Set<string>();
const spoken: { at: number; s: string }[] = [];
for (let a = 0; a <= tr.total + 20; a += 10) for (const s of announcements(ms, a, said)) spoken.push({ at: a, s });
console.log(spoken.map((x) => `   @${x.at} m: ${x.s}`).join('\n'));
const texts = spoken.map((x) => x.s);
check('every maneuver said once', ms.every((m) => texts.filter((x) => x === m.now).length === 1), `${texts.length} announcements`);
check('advance warning before Ciampinoi', texts.some((x) => /^Over (150|200) meter: lift Ciampinoi\.$/.test(x)), texts.find((x) => /lift Ciampinoi/.test(x) && /Over/.test(x)) ?? 'missing');
check('advance warning before fork', texts.some((x) => /^Over (100|50) meter links aanhouden voor piste 7, Verbinding\.$/.test(x)), texts.find((x) => /aanhouden voor/.test(x)) ?? 'missing');
const iPre = spoken.findIndex((x) => /Over .* lift Ciampinoi/.test(x.s));
const iNow = spoken.findIndex((x) => x.s === 'Neem nu lift Ciampinoi.');
check('warning before the "now"', iPre >= 0 && iPre < iNow && spoken[iNow].at - spoken[iPre].at >= 100, `${spoken[iPre]?.at} m → ${spoken[iNow]?.at} m`);
check('arrival last', texts[texts.length - 1] === 'Je bent er: Top Ciampinoi.', texts[texts.length - 1]);
const nx = nextManeuver(ms, 30);
check('next maneuver at start', !!nx && nx.m.kind === 'piste' && Math.abs(nx.d - (ms[1].at - 30)) < 1, `${nx?.m.title} in ${Math.round(nx?.d ?? 0)} m`);

console.log(ok ? '\nALL PASS' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
