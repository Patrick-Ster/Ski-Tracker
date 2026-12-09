// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Piste records and their line in the day report.
// Run: npx tsx scripts/records-test.ts
import { findRecords, RunRow } from '../src/pisteRecords';
import { dayReport } from '../src/report';
import { analyse, Point } from '../src/analysis';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};
const run = (session_id: number, start_t: number, avg_kmh: number, distance = 1500): RunRow => ({ session_id, start_t, distance, avg_speed: avg_kmh / 3.6 });
const hist: Record<string, RunRow[]> = {
  saslong: [run(1, 1, 30), run(1, 2, 32), run(2, 3, 35), run(2, 4, 28)],
  sanon: [run(2, 5, 25), run(2, 6, 27)],
  nieuw: [run(2, 7, 40)],
  kort: [run(1, 8, 20, 100), run(2, 9, 60, 100)],
};
const mine = (key: string, name: string) => hist[key].filter((r) => r.session_id === 2).map((r) => ({ key, name, run: r }));
const rec = findRecords(2, [...mine('saslong', 'Saslong'), ...mine('sanon', 'Sanon'), ...mine('nieuw', 'Nieuw'), ...mine('kort', 'Kort')], (k) => hist[k]);
check('record on Saslong (35 > 32)', rec.some((r) => r.key === 'saslong' && Math.abs(r.avg * 3.6 - 35) < 1e-9 && Math.abs(r.prev * 3.6 - 32) < 1e-9), JSON.stringify(rec.map((r) => r.name)));
check('first time on a piste is no record', !rec.some((r) => r.key === 'sanon' || r.key === 'nieuw'), 'Sanon, Nieuw absent');
check('fragments never count', !rec.some((r) => r.key === 'kort'), 'Kort absent');
check('only the best run of the day', rec.filter((r) => r.key === 'saslong').length === 1, '1');
check('slower than before: none', findRecords(2, [{ key: 'x', name: 'X', run: run(2, 1, 20) }], () => [run(1, 1, 30), run(2, 1, 20)]).length === 0, 'none');

// day report line
const pts: Point[] = [];
let t = 0, alt = 1500, lat = 46.5;
const push = (s: number) => { pts.push({ t, lat, lon: 11.6, alt: alt + 48, acc: 5, spd: s }); t += 2000; };
for (let i = 0; i < 60; i++) push(0);
for (let i = 0; i < 150; i++) { alt += 2; lat += 0.00003; push(4); }
for (let i = 0; i < 30; i++) push(0);
for (let i = 0; i < 100; i++) { alt -= 3; lat -= 0.000045; push(12 + (i % 7)); }
const a = analyse(pts);
const plain = dayReport(a)!;
const withRec = dayReport(a, rec)!;
check('no records: no trophy', !plain.title.includes('🏆') && !plain.body.includes('Record'), plain.body);
check('record in the report', withRec.title.endsWith('🏆 1') && withRec.body.startsWith('🏆 Record op Saslong (35,0 km/u, +3,0)'), `${withRec.title} — ${withRec.body}`);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
