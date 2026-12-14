// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Cells of the pre-built piste data. Run: npx tsx scripts/areacells-test.ts
import { cellBbox, cellId, cellIndexOf, cellsFor, mergeCells } from '../src/areaCells';
import { blocks, indexQuery, occupiedCells } from './areas-build';
import type { OsmArea } from '../src/pistes';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

const [i, j] = cellIndexOf(46.54, 11.64);
check('cell of Seiser Alm', cellId(i, j) === 'c_93_23', cellId(i, j));
check('cell bbox', cellBbox('c_93_23').join(',') === '46.5,11.5,47,12', cellBbox('c_93_23').join(','));
check('negative coordinates', cellId(...cellIndexOf(-3.2, -0.2)) === 'c_-7_-1' && cellBbox('c_-7_-1').join(',') === '-3.5,-0.5,-3,0', cellId(...cellIndexOf(-3.2, -0.2)));
check('box inside one cell', cellsFor([46.52, 11.52, 46.6, 11.7]).join() === 'c_93_23', cellsFor([46.52, 11.52, 46.6, 11.7]).join());
check('box over a corner = 4 cells', cellsFor([46.9, 11.9, 47.1, 12.1]).sort().join() === 'c_93_23,c_93_24,c_94_23,c_94_24', cellsFor([46.9, 11.9, 47.1, 12.1]).join());
check('box ending on an edge stays in its cell', cellsFor([46.6, 11.6, 47, 12]).join() === 'c_93_23', cellsFor([46.6, 11.6, 47, 12]).join());
check('12 km box around a point', cellsFor([46.43, 11.5, 46.65, 11.9]).length === 2, cellsFor([46.43, 11.5, 46.65, 11.9]).join());

const line = (a: number) => [[46.6, 11.9 + a], [46.61, 11.95 + a]] as [number, number][];
const p = (key: string, lines: [number, number][][]) => ({ key, name: key, diff: 'easy' as const, lines, areas: [], bbox: [0, 0, 0, 0] as [number, number, number, number] });
const A: OsmArea = { pistes: [p('Rode', [line(0)])], lifts: [{ key: 'w1', name: 'Lift', type: 'gondola', lines: [line(0)], bbox: [0, 0, 0, 0] }], huts: [], stations: [{ name: 'S', lat: 46.6, lon: 11.9, ele: 1800 }] };
const B: OsmArea = { pistes: [p('Rode', [line(0), line(0.2)])], lifts: [A.lifts[0]], huts: [], stations: [A.stations![0]] };
const m = mergeCells([A, B]);
check('merge removes the edge duplicates', m.pistes.length === 1 && m.pistes[0].lines.length === 2 && m.lifts.length === 1 && m.stations?.length === 1, `${m.pistes[0].lines.length} lines, ${m.lifts.length} lift, ${m.stations?.length} station`);

const occ = occupiedCells([{ center: { lat: 46.54, lon: 11.64 } }, { center: { lat: 46.9, lon: 11.9 } }, { lat: 47.2, lon: 12.1 }, {}]);
check('occupied cells', occ.join() === 'c_93_23,c_94_24', occ.join());
const q = indexQuery(34.5, -25, 55, 10);
check('index query', q.includes('piste:type') && q.includes('chair_lift') && q.includes('out center') && q.includes('34.5,-25,55,10'), q.slice(0, 80));
const bl = blocks();
check('index tiles cover Europe', bl.length === 56 && bl[0].join() === '34,-25,39,-15' && Math.max(...bl.map((x) => x[2])) === 72 && Math.max(...bl.map((x) => x[3])) === 45, `${bl.length} tiles`);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
