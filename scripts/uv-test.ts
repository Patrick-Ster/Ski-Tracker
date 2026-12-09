// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// UV reminder: parsing the Open-Meteo answer and the plan. Run: npx tsx scripts/uv-test.ts
import { parseUv, uvPlan, uvWord } from '../src/uv';
let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
const hours = Array.from({ length: 24 }, (_, h) => `2026-12-10T${String(h).padStart(2, '0')}:00`);
const uvs = hours.map((_, h) => Math.max(0, 7.4 * Math.sin(((h - 7) / 10) * Math.PI)));
const uv = parseUv({ daily: { uv_index_max: [7.4] }, hourly: { time: hours, uv_index: uvs } });
check('parse', uv?.max === 7.4 && uv.peakHour === 12, `max ${uv?.max}, peak ${uv?.peakHour}:00`);
check('missing → null', parseUv({}) === null && parseUv({ daily: { uv_index_max: [null] } }) === null, 'null');
const morning = uvPlan(uv!, new Date(2026, 11, 10, 9, 15));
check('morning: warn + 12:30', !!morning.now && morning.now.title.includes('7 (hoog)') && morning.later?.getHours() === 12 && morning.later.getMinutes() === 30, morning.now?.title ?? '');
const noon = uvPlan(uv!, new Date(2026, 11, 10, 12, 20));
check('after 12:10: no second reminder', !!noon.now && noon.later === null, 'only now');
const low = uvPlan({ max: 4.2, peakHour: 12 }, new Date(2026, 11, 10, 9, 0));
check('UV 4: nothing', low.now === null && low.later === null, uvWord(4.2));
check('words', uvWord(2) === 'laag' && uvWord(5) === 'matig' && uvWord(9) === 'zeer hoog' && uvWord(11) === 'extreem', 'laag/matig/zeer hoog/extreem');
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
