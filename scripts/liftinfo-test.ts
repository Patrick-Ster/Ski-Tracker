import { liftFacts, liftHistory } from '../src/liftInfo';
import { parseLiftInfo, parseOverpass } from '../src/pistes';
let fails = 0;
const ok = (c: boolean, m: string) => { if (!c) { fails++; console.log('FAIL', m); } };

// tags → info
const i = parseLiftInfo({ 'aerialway:capacity': '2400', 'aerialway:occupancy': '8', 'aerialway:duration': '6.5', start_date: '2009-12', 'aerialway:detachable': 'yes', 'aerialway:bubble': 'yes', operator: 'Seiser Alm Bahn AG' });
ok(i?.cap === 2400 && i.seats === 8 && i.dur === 6.5 && i.since === '2009-12' && i.detach === true && i.bubble === true && i.op === 'Seiser Alm Bahn AG', 'tags parsed');
ok(parseLiftInfo({ name: 'x' }) === undefined, 'no tags → undefined');
ok(parseLiftInfo({ start_date: 'ca. 1970', 'aerialway:capacity': 'many' }) === undefined, 'junk values ignored');

// Overpass → lift with info, and the area is marked as read
const area = parseOverpass({ elements: [
  { type: 'way', id: 1, tags: { aerialway: 'gondola', name: 'Gondel A', 'aerialway:capacity': '1800', start_date: '1993' }, geometry: [{ lat: 46.5, lon: 11.6 }, { lat: 46.52, lon: 11.6 }] },
  { type: 'way', id: 2, tags: { aerialway: 'drag_lift', name: 'Sleper B' }, geometry: [{ lat: 46.5, lon: 11.7 }, { lat: 46.505, lon: 11.7 }] },
  { type: 'node', id: 10, lat: 46.5, lon: 11.6, tags: { aerialway: 'station', ele: '1000' } },
  { type: 'node', id: 11, lat: 46.52, lon: 11.6001, tags: { aerialway: 'station', ele: '1900', name: 'Berg' } },
] });
ok(area.liftInfoV === 1, 'area marked');
const a = area.lifts.find((l) => l.name === 'Gondel A')!;
ok(a.info?.cap === 1800 && a.info.since === '1993', 'lift info kept');
ok(area.lifts.find((l) => l.name === 'Sleper B')!.info === undefined, 'plain lift has no info');

// facts: length ≈ 2.2 km, vertical 900 m, bottom first
const f = liftFacts(a, area.stations ?? []);
ok(Math.abs(f.lengthM - 2224) < 30, `length ${f.lengthM}`);
ok(f.vertical === 900 && f.bottom.ele === 1000 && f.top.ele === 1900 && f.top.name === 'Berg', 'vertical from stations');
ok(f.slopePct != null && f.slopePct > 35 && f.slopePct < 50, `slope ${f.slopePct}`);
// no stations → no vertical, no crash
const g = liftFacts(a, []);
ok(g.vertical === null && g.lengthM > 2000, 'works without stations');
// ride time + length → speed
const h = liftFacts({ ...a, info: { dur: 6 } }, []);
ok(h.speedMs != null && Math.abs(h.speedMs - 6.2) < 0.2, `speed ${h.speedMs}`);
// reversed drawing direction: bottom is still the lower one
const rev = liftFacts({ ...a, lines: [[...a.lines[0]].reverse()] }, area.stations ?? []);
ok(rev.bottom.ele === 1000 && rev.top.ele === 1900, 'direction independent');

// history
const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).getTime();
const rows = [
  { session_id: 1, start_t: at(9, 8, 45), duration: 420, vertical: 800, wait: 30 },
  { session_id: 1, start_t: at(9, 10, 5), duration: 430, vertical: 800, wait: 240 },
  { session_id: 1, start_t: at(9, 10, 40), duration: 410, vertical: 800, wait: 300 },
  { session_id: 2, start_t: at(10, 16, 20), duration: 400, vertical: 800, wait: null },
];
const hs = liftHistory(rows);
ok(hs.rides === 4 && hs.days === 2, 'rides/days');
ok(hs.avgWait === 190 && hs.maxWait === 300, `wait ${hs.avgWait}`);
ok(hs.earliest === 8 * 60 + 45 && hs.latest === 16 * 60 + 20, 'time of day range');
ok(hs.vertical === 3200 && hs.first === at(9, 8, 45), 'vertical/first');
ok(hs.avgRide != null && Math.round(hs.avgRide) === 415, 'avg ride');
ok(liftHistory([]).rides === 0 && liftHistory([]).avgWait === null && liftHistory([]).earliest === null, 'empty history');
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
