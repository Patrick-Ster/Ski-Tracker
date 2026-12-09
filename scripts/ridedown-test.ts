// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Riding a gondola DOWN must not count as a run; a straight schuss must. Run: npx tsx scripts/ridedown-test.ts
import { analyse, Point } from '../src/analysis';
import { geoidHeight } from '../src/geoid';
let seed = 3;
let ok = true;
function day(withDown: boolean, sd: number) {
  seed = sd;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const g = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
  const N = geoidHeight(46.5, 11.6);
  const pts: Point[] = []; let t = 0, lat = 46.5, lon = 11.6, alt = 1000;
  const push = (spd: number) => { pts.push({ t, lat: lat + g() * 0.00003, lon: lon + g() * 0.00004, alt: alt + N + g() * 8, acc: 6, spd: Math.max(0, spd + g() * 0.3) }); t += 2000; };
  for (let i = 0; i < 60; i++) push(0);
  for (let i = 0; i < 300; i++) { alt += 3; lat += 0.00005; push(5); }
  for (let i = 0; i < 60; i++) push(0);
  for (let k = 0; k < 2; k++) {
    for (let i = 0; i < 200; i++) { alt -= 2.25; lat -= 0.000075; lon += Math.sin(i / 8) * 0.00012; push(10 + 5 * Math.sin(i / 5)); }
    for (let i = 0; i < 60; i++) push(0);
    for (let i = 0; i < 150; i++) { alt += 3; lat += 0.0001; push(5); }
    for (let i = 0; i < 60; i++) push(0);
  }
  if (withDown) for (let i = 0; i < 300; i++) { alt -= 3; lat -= 0.00005; push(6); }
  for (let i = 0; i < 60; i++) push(0);
  // straight fast schuss (should stay a run): 600 m straight, accelerating
  for (let i = 0; i < 40; i++) { alt -= 4; lat -= 0.00012; push(4 + i * 0.5); }
  for (let i = 0; i < 30; i++) push(0);
  
  return analyse(pts).stats;
}
for (const sd of [3, 4, 5, 6, 7]) {
  const a = day(false, sd);
  const b = day(true, sd);
  const good = a.runs === 3 && b.runs === 3 && Math.abs(a.descent - b.descent) < 30;
  console.log(`${good ? 'ok  ' : 'FAIL'} seed ${sd}: without gondola down ${a.runs} runs ${Math.round(a.descent)} m, with ${b.runs} runs ${Math.round(b.descent)} m`);
  if (!good) ok = false;
}
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
