// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks the altitude correction: ellipsoid → sea level (EGM96), and barometer fusion with a
// cold atmosphere (scale error) and weather drift. Run: npx tsx scripts/altitude-test.ts
import { analyse, correctAltitude, Point } from '../src/analysis';
import { geoidHeight } from '../src/geoid';

let seed = Number(process.env.SEED ?? 11);
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
const LAT = 47.13, LON = 10.27;
const N = geoidHeight(LAT, LON);
let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
check('geoid St. Anton', Math.abs(N - 48.9) < 1, `${N.toFixed(1)} m (EGM96 exact 48.9)`);

// true profile: 3 cycles of lift 1400→2400 and run back down, 2 s fixes
const truth: number[] = [];
const pts = (baro: boolean): Point[] => {
  seed = 11;
  const out: Point[] = [];
  truth.length = 0;
  let t = 0, alt = 1400, lat = LAT;
  const T = 263; // -10 °C: real atmosphere is ~9 % "shorter" than the standard one
  const push = (spd: number) => {
    truth.push(alt);
    const drift = (t / 3.6e6) * 1.5; // pressure falls 1.5 hPa per hour (weather)
    // pressure from the true altitude in a cold isothermal-ish atmosphere
    const p = 1013.25 * Math.exp((-alt * 9.80665 * 0.0289644) / (8.31446 * T)) - drift + gauss() * 0.02;
    out.push({ t, lat, lon: LON, alt: alt + N + gauss() * 8, acc: 8, spd, prs: baro ? p : null });
    t += 2000;
  };
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < 120; i++) push(0); // queue
    for (let i = 0; i < 400; i++) { alt += 2.5; lat += 0.00003; push(4); }
    for (let i = 0; i < 60; i++) push(0);
    for (let i = 0; i < 300; i++) { alt -= 1000 / 300; lat -= 0.00004; push(13); }
  }
  for (let i = 0; i < 100; i++) push(0);
  return out;
};
const rms = (a: number[]) => Math.sqrt(a.reduce((n, x) => n + x * x, 0) / a.length);

const gps = correctAltitude(pts(false));
const gErr = gps.map((p, i) => p.alt! - truth[i]);
check('GPS → sea level', Math.abs(gErr.reduce((n, x) => n + x, 0) / gErr.length) < 2, `mean error ${(gErr.reduce((n, x) => n + x, 0) / gErr.length).toFixed(1)} m (was +${N.toFixed(0)} m)`);

const fused = correctAltitude(pts(true));
const fErr = fused.map((p, i) => p.alt! - truth[i]);
check('Barometer fusion', rms(fErr) < 3, `RMS ${rms(fErr).toFixed(1)} m vs GPS-only ${rms(gErr).toFixed(1)} m`);

const aG = analyse(pts(false)).stats;
const aB = analyse(pts(true)).stats;
check('Descent GPS', Math.abs(aG.descent - 3000) / 3000 < 0.05, `${aG.descent.toFixed(0)} m of 3000`);
check('Descent baro', Math.abs(aB.descent - 3000) / 3000 < 0.02, `${aB.descent.toFixed(0)} m of 3000`);
check('Max alt baro', Math.abs((aB.maxAlt ?? 0) - 2400) < 10, `${aB.maxAlt?.toFixed(0)} m (true 2400)`);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
