// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Generates a synthetic ski day with known runs/lifts and checks the analysis against it.
// Run: npx tsx scripts/simulate.ts
import { analyse, dayParts, sliceAnalysis, Point, kmh, km, meters, duration } from '../src/analysis';

let seed = Number(process.env.SEED ?? 42);
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

const pts: Point[] = [];
let t = Date.UTC(2026, 11, 8, 9, 0, 0);
let lat = 47.13;
let lon = 10.27;
let alt = 1400;
const DT = 2; // s between fixes
const M_PER_DEG_LAT = 111320;

function emit(spd: number) {
  pts.push({
    t,
    lat: lat + (gauss() * 3) / M_PER_DEG_LAT,
    lon: lon + (gauss() * 3) / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180)),
    alt: alt + gauss() * 6 + (rand() < 0.01 ? 60 : 0), // noise + occasional spike
    acc: 5 + rand() * 10,
    spd: Math.max(0, spd + gauss() * 0.3),
  });
}
function move(seconds: number, hSpeed: number, vSpeed: number, heading: number) {
  for (let s = 0; s < seconds; s += DT) {
    const d = hSpeed * DT;
    lat += (d * Math.cos(heading)) / M_PER_DEG_LAT;
    lon += (d * Math.sin(heading)) / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
    alt += vSpeed * DT;
    t += DT * 1000;
    emit(hSpeed);
  }
}
const stand = (seconds: number) => move(seconds, 0, 0, 0);

type Expected = { runs: number; lifts: number; descent: number; maxSpeed: number };
const exp: Expected = { runs: 0, lifts: 0, descent: 0, maxSpeed: 0 };

function liftRide(gain: number, vSpeed = 1.5) {
  stand(240); // queue
  move(gain / vSpeed, 4, vSpeed, 0);
  stand(60); // getting off, buckling
  exp.lifts++;
}
function skiRun(drop: number, speeds: number[], stopMid = 0) {
  const segDrop = drop / speeds.length;
  speeds.forEach((v, i) => {
    const slope = 0.25; // vertical/horizontal
    const secs = segDrop / (v * slope);
    move(secs, v, -v * slope, Math.PI + i);
    if (stopMid && i === Math.floor(speeds.length / 2)) stand(stopMid);
    exp.maxSpeed = Math.max(exp.maxSpeed, v);
  });
  exp.runs++;
  exp.descent += drop;
}

stand(300); // parking, boots
move(120, 1.2, 0.05, 1); // walk to lift (slight climb, must not count)
liftRide(600, 2.5); // gondola
skiRun(300, [10, 14, 12]);
liftRide(300);
skiRun(300, [8, 16, 11], 60); // with a 1-minute stop
liftRide(300);
skiRun(150, [12, 18]);
stand(45 * 60); // lunch at mid station
skiRun(150, [9, 13]);
liftRide(250, 1.0); // slow T-bar
skiRun(250, [10, 20, 15]);
liftRide(250);
skiRun(850, [12, 15, 17, 14, 11]); // long run back to the valley
stand(600);

const a = analyse(pts);
const s = a.stats;
console.log(`points: ${pts.length} raw, ${a.points.length} clean`);
for (const g of a.segments)
  console.log(
    `${g.kind.padEnd(4)} ${duration(g.duration).padStart(8)} ${km(g.distance).padStart(9)} ` +
      `${meters(g.vertical).padStart(7)} max ${kmh(g.maxSpeed)}`,
  );
console.log('---');
console.log(`runs   ${s.runs} (expected ${exp.runs})`);
console.log(`lifts  ${s.lifts} (expected ${exp.lifts})`);
console.log(`descent ${meters(s.descent)} (expected ${meters(exp.descent)})`);
console.log(`max speed ${kmh(s.maxSpeed)} (expected ~${kmh(exp.maxSpeed)})`);
console.log(`lift wait total ${duration(s.liftWait)}, avg ${duration(s.avgLiftWait)} (queue is 4m00s, plus standing at the end of a run)`);
console.log(`ski distance ${km(s.skiDistance)}, run time ${duration(s.runTime)}, lift time ${duration(s.liftTime)}`);

const parts = dayParts(a);
for (const p of parts) {
  const ps = sliceAnalysis(a, p.from, p.to).stats;
  console.log(`part ${p.name}: ${ps.runs} runs, ${ps.lifts} lifts, ${meters(ps.descent)}`);
}
const partRuns = parts.reduce((n, p) => n + sliceAnalysis(a, p.from, p.to).stats.runs, 0);
console.log(`day parts: ${parts.length} (expected 2, split at lunch), runs over parts ${partRuns}/${s.runs}`);

const ok =
  s.avgLiftWait >= 200 && s.avgLiftWait <= 330 &&
  parts.length === 2 &&
  partRuns === s.runs &&
  s.runs === exp.runs &&
  s.lifts === exp.lifts &&
  Math.abs(s.descent - exp.descent) / exp.descent < 0.1 &&
  Math.abs(s.maxSpeed - exp.maxSpeed) / exp.maxSpeed < 0.1;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
