// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks GPX/KML import, calories, the weather summary and the avalanche bulletin lookup.
// Run: npx tsx scripts/round4-test.ts
import { analyse, kcal, Point } from '../src/analysis';
import { parseTrackFile } from '../src/importTrack';
import { geoidHeight } from '../src/geoid';
import { summarize, OpenMeteoPoint } from '../src/weather';
import { bulletinsFor } from '../src/avalanche';
import { synthDay } from './synthDay';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// --- GPX import: a recorded day exported as GPX (sea-level elevation, as gpx.ts writes it) ----------
const { pts } = synthDay(42);
const N = geoidHeight(pts[0].lat, pts[0].lon);
const gpx =
  `<?xml version="1.0"?><gpx version="1.1" creator="Ski Tracks" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Lech &amp; Zürs</name><trkseg>` +
  pts.map((p) => `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}"><ele>${(p.alt! - N).toFixed(1)}</ele><time>${new Date(p.t).toISOString()}</time></trkpt>`).join('\n') +
  `</trkseg></trk></gpx>`;
const g = parseTrackFile(gpx);
const orig = analyse(pts).stats;
const imp = analyse(g.days[0].points).stats;
check('GPX days', g.days.length === 1 && g.days[0].name === 'Lech & Zürs', `${g.days.length} day, name "${g.days[0].name}"`);
check('GPX altitude back to raw GPS', Math.abs(g.days[0].points[10].alt! - pts[10].alt!) < 0.2, `${g.days[0].points[10].alt!.toFixed(1)} vs ${pts[10].alt!.toFixed(1)}`);
check(
  'GPX analysis matches',
  imp.runs === orig.runs && imp.lifts === orig.lifts && Math.abs(imp.descent - orig.descent) / orig.descent < 0.05 && Math.abs(imp.maxSpeed - orig.maxSpeed) / orig.maxSpeed < 0.15,
  `runs ${imp.runs}/${orig.runs}, descent ${imp.descent.toFixed(0)}/${orig.descent.toFixed(0)}, top ${(imp.maxSpeed * 3.6).toFixed(1)}/${(orig.maxSpeed * 3.6).toFixed(1)} km/u (no Doppler speed in GPX)`,
);

// two days in one file → split
const shifted = pts.map((p) => ({ ...p, t: p.t + 86400000 }));
const two = parseTrackFile(
  `<gpx><trk><trkseg>${[...pts, ...shifted].map((p: Point) => `<trkpt lat="${p.lat}" lon="${p.lon}"><time>${new Date(p.t).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`,
);
check('GPX split per day', two.days.length === 2, `${two.days.length} days`);

// --- KML: gx:Track with times -------------------------------------------------------------------------
const kml =
  `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2"><Document><name>Dag 1</name><Placemark><gx:Track>` +
  pts.map((p) => `<when>${new Date(p.t).toISOString()}</when>`).join('') +
  pts.map((p) => `<gx:coord>${p.lon} ${p.lat} ${(p.alt! - N).toFixed(1)}</gx:coord>`).join('') +
  `</gx:Track></Placemark></Document></kml>`;
const k = parseTrackFile(kml);
const ks = analyse(k.days[0].points).stats;
check('KML gx:Track', k.days.length === 1 && ks.runs === orig.runs && !k.warning, `${ks.runs} runs, name "${k.days[0].name}"`);

// KML LineString + TimeSpan (times interpolated)
const kml2 = `<kml><Document><Placemark><TimeSpan><begin>2026-12-08T09:00:00Z</begin><end>2026-12-08T09:10:00Z</end></TimeSpan><LineString><coordinates>${Array.from({ length: 50 }, (_, i) => `${10.27 + i * 0.0003},${47.13 - i * 0.0003},${2000 - i * 8}`).join(' ')}</coordinates></LineString></Placemark></Document></kml>`;
const k2 = parseTrackFile(kml2);
check('KML LineString+TimeSpan', k2.days[0].points.length === 50 && !!k2.warning && k2.days[0].points[49].t - k2.days[0].points[0].t === 600000, `${k2.days[0].points.length} points, warning: ${!!k2.warning}`);

let threw = '';
try {
  parseTrackFile('<kml><Document><Placemark><LineString><coordinates>10,47,0 10.1,47.1,0</coordinates></LineString></Placemark></Document></kml>');
} catch (e) {
  threw = String(e);
}
check('KML without times rejected', threw.includes('geen tijden'), threw.slice(0, 70));

// --- calories ----------------------------------------------------------------------------------------
const kc = kcal(orig, 75);
const hours = orig.totalTime / 3600;
// by hand: runs 4.3-6.8 MET, everything else 1.8-2.0 MET
const lo = 75 * ((orig.runTime / 3600) * 4.3 + ((orig.totalTime - orig.runTime) / 3600) * 1.8);
const hi = 75 * ((orig.runTime / 3600) * 6.8 + ((orig.totalTime - orig.runTime) / 3600) * 2.0);
check('Calories (MET)', kc >= lo - 1 && kc <= hi + 1, `${kc} kcal for ${hours.toFixed(1)} h (${(orig.runTime / 60).toFixed(0)} min skiing) at 75 kg; range ${lo.toFixed(0)}-${hi.toFixed(0)}`);
const hourRun = kcal({ ...orig, metHours: 5.3 }, 75);
check('Calories one hour moderate skiing', hourRun === 398, `${hourRun} kcal (5.3 MET × 75 kg)`);

// --- weather summary (Open-Meteo format: local times + utc_offset_seconds, one object per location) --
const mk = (base: number): OpenMeteoPoint => {
  const time: string[] = [];
  const temp: number[] = [];
  const snow: number[] = [];
  const code: number[] = [];
  for (let d = 5; d <= 7; d++)
    for (let h = 0; h < 24; h++) {
      time.push(`2026-12-0${d}T${String(h).padStart(2, '0')}:00`);
      temp.push(base + (h >= 10 && h <= 14 ? 3 : 0));
      snow.push(d === 6 && h < 12 ? 1.0 : 0); // 12 cm the day before
      code.push(d === 7 ? 0 : 73);
    }
  return { utc_offset_seconds: 3600, hourly: { time, temperature_2m: temp, snowfall: snow, weather_code: code, wind_speed_10m: time.map(() => 20), wind_gusts_10m: time.map(() => 45), freezing_level_height: time.map(() => 1500) } };
};
const start = Date.parse('2026-12-07T08:30:00Z'); // 09:30 local
const end = Date.parse('2026-12-07T15:00:00Z'); // 16:00 local
const w = summarize(mk(-9), mk(-2), start, end, 2400, 1300, true)!;
check('Weather temps', w.tempTop.min === -9 && w.tempTop.max === -6 && w.tempBottom.max === 1, `top ${w.tempTop.min}..${w.tempTop.max} °C, dal ${w.tempBottom.min}..${w.tempBottom.max} °C`);
check('Weather fresh snow / sky', Math.abs(w.freshSnow48h - 12) < 0.01 && w.sky === 'Zonnig' && w.gustTop === 45, `${w.freshSnow48h} cm vers, ${w.sky}, windstoten ${w.gustTop} km/u`);

// --- avalanche bulletins ---------------------------------------------------------------------------
const stAnton = bulletinsFor(47.13, 10.27).map((b) => b.name);
const zermatt = bulletinsFor(46.02, 7.75).map((b) => b.name);
check('Bulletin St. Anton', stAnton[0].startsWith('Euregio') && stAnton.some((n) => n.startsWith('Europese')), stAnton.join(' | '));
check('Bulletin Zermatt', zermatt[0].startsWith('SLF'), zermatt.join(' | '));

console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
