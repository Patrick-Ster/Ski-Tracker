// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks auto-start: which lift stations get a geofence, when an event starts recording, and the
// time of the morning reminder. Run: npx tsx scripts/autostart-test.ts
import { nextMorning, pickStations, shouldStart } from '../src/stations';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
// Ortisei-like: hotel in the village, Seceda and Ciampinoi gondolas nearby, many lifts further away
const hotel: [number, number] = [46.5755, 11.6715];
const lifts = [
  { key: 'seceda', bottom: [46.5768, 11.6748] as [number, number] }, // ~300 m from the hotel
  { key: 'seceda2', bottom: [46.5769, 11.6750] as [number, number] }, // same station, second lift
  { key: 'ciampinoi', bottom: [46.5713, 11.6755] as [number, number] },
  { key: 'dantercepies', bottom: [46.5545, 11.7655] as [number, number] }, // Selva, ~7 km
  { key: 'far', bottom: [46.40, 11.90] as [number, number] }, // ~23 km
  ...Array.from({ length: 80 }, (_, i) => ({ key: `x${i}`, bottom: [46.53 + i * 0.0006, 11.72 + (i % 9) * 0.004] as [number, number] })),
];
const first = new Map([['ciampinoi', 3]]);
const used = new Map([['ciampinoi', 9], ['dantercepies', 2]]);
const st = pickStations(lifts, first, used, hotel, 60);
check('max 60', st.length === 60, `${st.length}`);
check('first lift of the day first', st[0].id === 'lift-ciampinoi' && st[0].why === 'first', st[0].id);
check('then used lifts', st[1].id === 'lift-dantercepies' && st[1].why === 'used', st[1].id);
check('then nearest to the hotel', st[2].id === 'lift-seceda' && st[2].why === 'near', st[2].id);
check('same station once', !st.some((s) => s.id === 'lift-seceda2'), 'seceda2 skipped');
check('far away left out', !st.some((s) => s.id === 'lift-far'), 'ok');
const noAnchor = pickStations(lifts, first, used, null);
check('no hotel/no days: only used lifts', noAnchor.map((s) => s.id).join(',') === 'lift-ciampinoi,lift-dantercepies', noAnchor.map((s) => s.id).join(','));

const base = { hour: 9, autoStart: true, recording: false, startedToday: false, skiedToday: false };
check('enter station → start', shouldStart({ ...base, id: 'lift-seceda', event: 'enter' }), 'yes');
check('leave station (gondola up) → start', shouldStart({ ...base, id: 'lift-seceda', event: 'exit' }), 'yes');
check('enter area → start', shouldStart({ ...base, id: 'area-3', event: 'enter' }), 'yes');
check('leave area → no', !shouldStart({ ...base, id: 'area-3', event: 'exit' }), 'no');
check('already recording → no', !shouldStart({ ...base, id: 'lift-seceda', event: 'enter', recording: true }), 'no');
check('already skied today → no', !shouldStart({ ...base, id: 'lift-seceda', event: 'enter', skiedToday: true }), 'no');
check('once a day', !shouldStart({ ...base, id: 'lift-seceda', event: 'enter', startedToday: true }), 'no');
check('not at 6:00 or 16:00', !shouldStart({ ...base, id: 'lift-seceda', event: 'enter', hour: 6 }) && !shouldStart({ ...base, id: 'lift-seceda', event: 'exit', hour: 16 }), 'no');
check('setting off → no', !shouldStart({ ...base, id: 'lift-seceda', event: 'enter', autoStart: false }), 'no');

const m1 = nextMorning(new Date(2026, 11, 9, 16, 40));
check('after a ski day: tomorrow 08:30', m1.getDate() === 10 && m1.getHours() === 8 && m1.getMinutes() === 30, m1.toString());
const m2 = nextMorning(new Date(2026, 11, 10, 1, 15));
check('stopped after midnight: same morning 08:30', m2.getDate() === 10 && m2.getHours() === 8, m2.toString());
const m3 = nextMorning(new Date(2026, 11, 31, 17, 0));
check('new year', m3.getFullYear() === 2027 && m3.getMonth() === 0 && m3.getDate() === 1, m3.toString());

console.log(ok ? '\nALL PASS' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
