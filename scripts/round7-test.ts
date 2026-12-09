// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks huts from Overpass, breaks/lunch, nearby to-do pistes, queue per lift and hour,
// tomorrow's forecast summary and placing photos on the track.
// Run: npx tsx scripts/round7-test.ts
import { findBreaks, parseOverpass, OsmHut } from '../src/pistes';
import { buildRegions, liftWaits, nearbyTodo } from '../src/collect';
import { summarizeTomorrow, OpenMeteoPoint } from '../src/weather';
import { placePhotos } from '../src/photos';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// --- huts from an Overpass answer (Val Gardena-like) --------------------------------------
const line = (a: [number, number], b: [number, number], n = 10) =>
  Array.from({ length: n + 1 }, (_, i) => ({ lat: a[0] + ((b[0] - a[0]) * i) / n, lon: a[1] + ((b[1] - a[1]) * i) / n }));
const ciampinoiLift = line([46.553, 11.758], [46.538, 11.742]); // bottom → top
const saslong = line([46.538, 11.742], [46.555, 11.765]);
const dantercepies = line([46.56, 11.78], [46.57, 11.80]);
const json = {
  elements: [
    { type: 'way' as const, id: 1, tags: { 'piste:type': 'downhill', name: 'Saslong', 'piste:difficulty': 'advanced' }, geometry: saslong },
    { type: 'way' as const, id: 2, tags: { 'piste:type': 'downhill', name: 'Dantercepies', 'piste:difficulty': 'intermediate' }, geometry: dantercepies },
    { type: 'way' as const, id: 3, tags: { aerialway: 'gondola', name: 'Ciampinoi' }, geometry: ciampinoiLift },
    { type: 'node' as const, id: 10, lat: 46.5465, lon: 11.7535, tags: { amenity: 'restaurant', name: 'Baita Sole' } }, // next to the Saslong
    { type: 'node' as const, id: 11, lat: 46.5800, lon: 11.7000, tags: { amenity: 'restaurant', name: 'Pizzeria Dorf' } }, // in the village, far from pistes
    { type: 'way' as const, id: 12, tags: { tourism: 'alpine_hut', name: 'Rifugio Firenze' }, geometry: [{ lat: 46.6, lon: 11.8 }, { lat: 46.6002, lon: 11.8002 }, { lat: 46.6, lon: 11.8 }] },
    { type: 'node' as const, id: 13, lat: 46.5466, lon: 11.7536, tags: { amenity: 'cafe' } }, // no name
  ],
};
const area = parseOverpass(json as unknown as Parameters<typeof parseOverpass>[0]);
const names = (area.huts ?? []).map((h) => h.name).sort();
check('huts kept', names.join(',') === 'Baita Sole,Rifugio Firenze', names.join(', '));

// --- breaks and lunch ---------------------------------------------------------------------
const t0 = Date.parse('2026-12-10T09:00:00');
const pts: { t: number; lat: number; lon: number }[] = [];
for (let i = 0; i <= 420; i++) pts.push({ t: t0 + i * 60000, lat: 46.546 + (i % 7) * 1e-5, lon: 11.7535 }); // one point per minute
const seg = (from: number, to: number) => ({ start: from, end: to, startTime: pts[from].t, endTime: pts[to].t });
// segments: 9:00–10:00, 10:20–12:30 (20 min pause), 13:25–14:00 (55 min lunch at Baita Sole), 14:10–16:00
const segs = [seg(0, 60), seg(80, 210), seg(265, 300), seg(310, 420)];
for (let i = 211; i < 265; i++) pts[i] = { ...pts[i], lat: 46.5466, lon: 11.7534 }; // at the hut
const br = findBreaks({ points: pts, segments: segs }, area.huts as OsmHut[]);
check('breaks found', br.length === 2, br.map((b) => `${new Date(b.start).toTimeString().slice(0, 5)}–${new Date(b.end).toTimeString().slice(0, 5)}`).join(', '));
const lunch = br.find((b) => b.lunch);
check('lunch with hut', !!lunch && lunch.hut?.name === 'Baita Sole' && Math.round((lunch.end - lunch.start) / 60000) === 55, lunch ? `${lunch.hut?.name ?? '-'}, ${Math.round((lunch.end - lunch.start) / 60000)} min` : 'none');
check('short break not lunch', br.filter((b) => b.lunch).length === 1, `${br.filter((b) => b.lunch).length} lunch`);

// --- nearby to-do -------------------------------------------------------------------------
const [region] = buildRegions([{ id: 1, name: 'Val Gardena', lat: 46.55, lon: 11.76, area }]);
const near = nearbyTodo(region, new Map([['dantercepies|intermediate', 1]]), { lat: 46.552, lon: 11.757 });
check('nearby skips done pistes', near.length === 1 && near[0].piste.name === 'Saslong', near.map((x) => x.piste.name).join(', '));
check('nearby lift', near[0]?.lift?.name === 'Ciampinoi' && near[0].lift.dist < 300, near[0]?.lift ? `${near[0].lift.name}, ${Math.round(near[0].lift.dist)} m` : 'none');

// --- queue per lift and hour ------------------------------------------------------------------
const at = (h: number, m = 0) => Date.parse(`2026-12-10T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`);
const waits = liftWaits([
  { key: 'w3', name: 'Ciampinoi', t: at(9, 5), wait: 60 },
  { key: 'w3', name: 'Ciampinoi', t: at(9, 40), wait: 120 },
  { key: 'w3', name: 'Ciampinoi', t: at(11, 10), wait: 480 },
  { key: 'w4', name: 'Dantercepies', t: at(10), wait: 30 },
]);
check('lifts with 2+ rides', waits.length === 1 && waits[0].n === 3, waits.map((w) => `${w.name} ${w.n}×`).join(', '));
check('per hour', waits[0].byHour.map((h) => `${h.hour}:${h.avg}`).join(' ') === '9:90 11:480', waits[0].byHour.map((h) => `${h.hour}h ${h.avg}s`).join(', '));

// --- tomorrow ------------------------------------------------------------------------------
const now = Date.parse('2026-12-10T18:00:00Z');
const hours: string[] = [];
for (let d = 9; d <= 12; d++) for (let h = 0; h < 24; h++) hours.push(`2026-12-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00`);
const mk = (base: number, snowOn11: number): OpenMeteoPoint & { hourly: Record<string, unknown> } => ({
  utc_offset_seconds: 3600,
  hourly: {
    time: hours,
    temperature_2m: hours.map((h) => base + (h.startsWith('2026-12-11') ? 2 : 0)),
    wind_speed_10m: hours.map(() => 15),
    wind_gusts_10m: hours.map(() => 30),
    snowfall: hours.map((h) => (h.startsWith('2026-12-10T2') ? snowOn11 : 0)),
    weather_code: hours.map(() => 0),
    freezing_level_height: hours.map(() => 1800),
    cloud_cover: hours.map(() => 10),
    visibility: hours.map(() => 24000),
  },
});
const tm = summarizeTomorrow(mk(-10, 2), mk(-3, 0), 2500, 1240, now);
check('tomorrow date', tm?.date === '2026-12-11', tm?.date ?? 'none');
check('tomorrow numbers', !!tm && tm.w.tempTop.avg === -8 && tm.w.freshSnow48h === 8 && tm.visibilityKm === 24 && tm.w.sky === 'Zonnig',
  tm ? `${tm.w.tempTop.avg}°, ${tm.w.freshSnow48h} cm vers, zicht ${tm.visibilityKm} km, ${tm.w.sky}` : 'none');

// --- photos on the track ----------------------------------------------------------------------
const placed = placePhotos(
  [
    { id: 'a', uri: 'x', t: pts[100].t + 20000, width: 4000, height: 3000 },
    { id: 'b', uri: 'y', t: pts[0].t - 3600000, width: 1, height: 1 }, // before the day
    { id: 'c', uri: 'z', t: pts[420].t + 60000, width: 1, height: 1 },
  ],
  pts,
);
check('photos placed by time', placed.length === 2 && placed[0].pointIndex === 100 && placed[1].pointIndex === 420, placed.map((p) => `${p.id}@${p.pointIndex}`).join(', '));

console.log(ok ? 'PASS' : 'FAILED');
if (!ok) process.exit(1);
