// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Generates a synthetic ski day with known runs/lifts and checks the analysis against it.
// Run: npx tsx scripts/simulate.ts
import { analyse, dayParts, sliceAnalysis, kmh, km, meters, duration } from '../src/analysis';
import { synthDay } from './synthDay';

const { pts, exp } = synthDay(Number(process.env.SEED ?? 42));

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
