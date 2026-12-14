// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// UV reminder: parsing the Open-Meteo answer and the plan. Run: npx tsx scripts/uv-test.ts
import { uvFromHours, uvPlan, uvWord } from '../src/uv';
import type { Hour } from '../src/weather';
let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
const noonLocal = new Date(2026, 11, 10, 0, 0).getTime();
const hrs: Hour[] = Array.from({ length: 24 }, (_, h) => ({
  t: noonLocal + h * 3600000, t0: 0, wind: 0, precip: 0, sym: 'clearsky_day', cloud: 0, fog: 0, uv: Math.max(0, 7.4 * Math.sin(((h - 7) / 10) * Math.PI)),
}));
// tomorrow's hours must not count
hrs.push({ ...hrs[12], t: noonLocal + 36 * 3600000, uv: 9 });
const uv = uvFromHours(hrs, new Date(2026, 11, 10, 9, 15));
check('parse', !!uv && Math.abs(uv.max - 7.4) < 1e-9 && uv.peakHour === 12, `max ${uv?.max}, peak ${uv?.peakHour}:00`);
check('no hours / no uv → null', uvFromHours([], new Date()) === null && uvFromHours([{ ...hrs[0], uv: null }], new Date(2026, 11, 10, 9)) === null, 'null');
const morning = uvPlan(uv!, new Date(2026, 11, 10, 9, 15));
check('morning: warn + 12:30', !!morning.now && morning.now.title.includes('7 (hoog)') && morning.later?.getHours() === 12 && morning.later.getMinutes() === 30, morning.now?.title ?? '');
const noon = uvPlan(uv!, new Date(2026, 11, 10, 12, 20));
check('after 12:10: no second reminder', !!noon.now && noon.later === null, 'only now');
const low = uvPlan({ max: 4.2, peakHour: 12 }, new Date(2026, 11, 10, 9, 0));
check('UV 4: nothing', low.now === null && low.later === null, uvWord(4.2));
check('words', uvWord(2) === 'laag' && uvWord(5) === 'matig' && uvWord(9) === 'zeer hoog' && uvWord(11) === 'extreem', 'laag/matig/zeer hoog/extreem');
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
