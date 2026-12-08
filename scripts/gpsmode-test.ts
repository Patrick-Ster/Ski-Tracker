// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks the adaptive GPS rate: replays a synthetic day, keeps only the fixes the phone would
// deliver in each mode, and compares the analysis with the full-rate one.
// Run: npx tsx scripts/gpsmode-test.ts
import { analyse, Point } from '../src/analysis';
import { decideMode, GPS_INTERVAL, GpsMode } from '../src/gpsMode';
import { synthDay } from './synthDay';

const { pts } = synthDay(Number(process.env.SEED ?? 42));
const delivered: Point[] = [];
const modeAt: { t: number; mode: GpsMode }[] = [];
let mode: GpsMode = 'active';
let lastChange = pts[0].t;
let lastT = -Infinity;
const time: Record<GpsMode, number> = { active: 0, lift: 0, idle: 0 };
for (let i = 0; i < pts.length; i++) {
  const p = pts[i];
  if (i) time[mode] += p.t - pts[i - 1].t;
  if (p.t - lastT < GPS_INTERVAL[mode] - 1) continue;
  delivered.push(p);
  lastT = p.t;
  let k = delivered.length - 1;
  while (k > 0 && delivered[k - 1].t >= p.t - 240000) k--;
  const next = decideMode(delivered.slice(k), p.t, mode, lastChange);
  if (next !== mode) {
    mode = next;
    lastChange = p.t;
    // the switch itself takes a moment on the phone
    lastT = p.t;
  }
  modeAt.push({ t: p.t, mode });
}
const full = analyse(pts).stats;
const thin = analyse(delivered).stats;
const fullA = analyse(pts);
const modeOf = (t: number) => {
  let m: GpsMode = 'active';
  for (const x of modeAt) {
    if (x.t > t) break;
    m = x.mode;
  }
  return m;
};
const lateRuns = fullA.segments.filter((s) => s.kind === 'run' && modeOf(s.startTime + 15000) !== 'active');
const total = time.active + time.lift + time.idle;
const pct = (x: number) => `${((x / total) * 100).toFixed(0)}%`;
console.log(`time: active ${pct(time.active)}, lift ${pct(time.lift)}, idle ${pct(time.idle)}`);
console.log(`fixes: ${delivered.length} of ${pts.length} (${((delivered.length / pts.length) * 100).toFixed(0)}%)`);
console.log(`runs ${thin.runs}/${full.runs}, lifts ${thin.lifts}/${full.lifts}, descent ${thin.descent.toFixed(0)}/${full.descent.toFixed(0)} m, max ${(thin.maxSpeed * 3.6).toFixed(1)}/${(full.maxSpeed * 3.6).toFixed(1)} km/u, wait ${thin.avgLiftWait.toFixed(0)}/${full.avgLiftWait.toFixed(0)} s`);
console.log(`runs not at full rate 15 s after their start: ${lateRuns.length}`);
const ok =
  thin.runs === full.runs &&
  thin.lifts === full.lifts &&
  Math.abs(thin.descent - full.descent) / full.descent < 0.03 &&
  Math.abs(thin.maxSpeed - full.maxSpeed) / full.maxSpeed < 0.05 &&
  Math.abs(thin.avgLiftWait - full.avgLiftWait) < 30 &&
  lateRuns.length === 0 &&
  delivered.length < pts.length * 0.8;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
