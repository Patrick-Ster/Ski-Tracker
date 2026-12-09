// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks holidays (grouping, summed stats, merged track), "pistes verzamelen" and the hotel auto-stop.
// Run: npx tsx scripts/round6-test.ts
import { analyse, Point } from '../src/analysis';
import { groupTrips, mergeAnalyses, sumStats, tripRange, TripDay } from '../src/trips';
import { buildRegions, regionName, regionStats } from '../src/collect';
import { decideHotel } from '../src/hotel';
import type { OsmArea, OsmPiste } from '../src/pistes';
import { synthDay } from './synthDay';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// --- trips ----------------------------------------------------------------------------
const a1 = analyse(synthDay(1).pts);
const a2 = analyse(synthDay(2).pts);
const day = (id: number, date: string, a = a1): TripDay => ({ id, start: Date.parse(`${date}T09:00:00`), end: Date.parse(`${date}T16:00:00`), name: null, stats: a.stats });
const days = [
  day(1, '2026-01-10'), day(2, '2026-01-11', a2), day(3, '2026-01-13'), // rest day on the 12th: same trip
  day(4, '2026-02-20'), // another holiday
  day(5, '2026-01-17'), // 3 rest days after the 13th → new trip
];
const trips = groupTrips(days);
check('trip count', trips.length === 3, trips.map((t) => t.days.map((d) => d.id).join('+')).join(' | '));
check('newest first', trips[0].days[0].id === 4, `first trip starts with day ${trips[0].days[0].id}`);
const jan = trips.find((t) => t.days[0].id === 1)!;
check('rest day kept in trip', jan.days.length === 3, `${jan.days.length} days`);
const s = sumStats([a1.stats, a2.stats]);
check('sum descent', Math.abs(s.descent - (a1.stats.descent + a2.stats.descent)) < 1e-6, `${Math.round(s.descent)} m`);
check('max speed is max', s.maxSpeed === Math.max(a1.stats.maxSpeed, a2.stats.maxSpeed), `${(s.maxSpeed * 3.6).toFixed(1)} km/u`);
check('avg run speed recomputed', Math.abs(s.avgRunSpeed - s.skiDistance / s.runTime) < 1e-9, `${(s.avgRunSpeed * 3.6).toFixed(1)} km/u`);
const m = mergeAnalyses([a1, a2]);
const segOk = m.segments.every((sg) => sg.start >= 0 && sg.end < m.points.length && m.points[sg.start].t === sg.startTime);
check('merged track', m.points.length === a1.points.length + a2.points.length && m.segments.length === a1.segments.length + a2.segments.length && segOk,
  `${m.points.length} points, ${m.segments.length} segments, indices ${segOk ? 'ok' : 'wrong'}`);
check('empty merge', mergeAnalyses([]).points.length === 0 && sumStats([]).runs === 0, 'no crash');
check('range text', tripRange(Date.parse('2026-12-06T09:00'), Date.parse('2026-12-12T16:00')) === '6–12 dec', tripRange(Date.parse('2026-12-06T09:00'), Date.parse('2026-12-12T16:00')));

// --- pistes verzamelen -------------------------------------------------------------------
const piste = (name: string, diff: OsmPiste['diff'], key = `${name.toLowerCase()}|${diff}`): OsmPiste => ({ key, name, diff, lines: [[[46.56, 11.72], [46.55, 11.73]]], areas: [], bbox: [46.55, 11.72, 46.56, 11.73] });
const areaA: OsmArea = { pistes: [piste('Ciampinoi', 'advanced'), piste('Saslong', 'advanced'), piste('Dantercepies', 'intermediate'), piste('', 'easy', 'w1')], lifts: [{ key: 'w9', name: 'Ciampinoi', type: 'gondola', lines: [], bbox: [0, 0, 0, 0] }] };
const areaB: OsmArea = { pistes: [piste('Saslong', 'advanced'), piste('Col Raiser', 'easy')], lifts: [] };
const areaFar: OsmArea = { pistes: [piste('Hahnenkamm', 'advanced')], lifts: [] };
const regions = buildRegions([
  { id: 1, name: null, lat: 46.56, lon: 11.72, area: areaA },
  { id: 2, name: 'Ortisei', lat: 46.57, lon: 11.67, area: areaB },
  { id: 3, name: null, lat: 47.44, lon: 12.39, area: areaFar },
]);
check('regions', regions.length === 2, regions.map((r) => `${r.name ?? '-'}:${r.pistes.length}`).join(' '));
const runs = new Map([['saslong|advanced', 3], ['col raiser|easy', 1], ['w1', 2]]);
const st = regionStats(regions[0], runs, new Map([['w9', 1]]));
check('dedupe + unnamed left out', st.total === 4, `${st.total} named pistes`);
check('percentage', st.done === 2 && st.pct === 50, `${st.done}/${st.total} = ${st.pct}%`);
check('lifts', st.lifts === 1 && st.liftsDone === 1, `${st.liftsDone}/${st.lifts}`);
check('by difficulty', st.byDiff.map((d) => d.diff).join(',') === 'easy,intermediate,advanced', st.byDiff.map((d) => `${d.diff} ${d.done}/${d.total}`).join(', '));
check('region name', regionName(regions[0], runs) === 'Ortisei' && regionName(regions[1], runs).startsWith('Gebied rond'), `${regionName(regions[0], runs)} / ${regionName(regions[1], runs)}`);

// --- hotel auto-stop ---------------------------------------------------------------------
const hotel = { lat: 46.5747, lon: 11.6714 };
const start = Date.parse('2026-12-10T08:45:00');
const pt = (time: string, dLat: number, acc = 8): Point => ({ t: Date.parse(`2026-12-10T${time}`), lat: hotel.lat + dLat, lon: hotel.lon, alt: 1250, acc, spd: 0 });
const run = (pts: Point[]) => {
  let state = { away: false, since: null as number | null };
  for (let i = 0; i < pts.length; i++) {
    const r = decideHotel(state, [pts[i]], hotel, start);
    state = r.state;
    if (r.stop) return pts[i].t;
  }
  return null;
};
const minutes = (from: string, n: number, dLat: number) => Array.from({ length: n }, (_, i) => pt(new Date(Date.parse(`2026-12-10T${from}`) + i * 30000).toTimeString().slice(0, 8), dLat));
const normal = [...minutes('08:50:00', 10, 0), ...minutes('09:10:00', 10, 0.05), ...minutes('16:10:00', 10, 0.0005)];
const stopAt = run(normal);
check('stops after 3 min at hotel', stopAt != null && new Date(stopAt).toTimeString().startsWith('16:13'), stopAt ? new Date(stopAt).toTimeString().slice(0, 8) : 'no stop');
check('no stop at lunch before 14:00', run([...minutes('09:10:00', 4, 0.05), ...minutes('12:30:00', 20, 0.0005)]) == null, 'kept recording');
check('no stop if never away', run(minutes('15:00:00', 20, 0.0005)) == null, 'kept recording');
check('passing by is not stopping', run([...minutes('09:10:00', 4, 0.05), ...minutes('15:00:00', 4, 0.0005), ...minutes('15:02:00', 10, 0.03)]) == null, 'kept recording');
check('bad accuracy ignored', run([...minutes('09:10:00', 4, 0.05), ...Array.from({ length: 10 }, (_, i) => pt(`16:1${i}:00`, 0.0005, 300))]) == null, 'kept recording');

console.log(ok ? 'PASS' : 'FAILED');
if (!ok) process.exit(1);
