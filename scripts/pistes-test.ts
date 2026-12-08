// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks piste/lift matching: synthetic day + synthetic OSM data along the true paths, with decoy
// pistes 80 m to the side that must not match. Run: npx tsx scripts/pistes-test.ts
import { analyse, Point } from '../src/analysis';
import { matchDay, parseOverpass, skiBbox, pisteLabel } from '../src/pistes';
import { buildMapHtml } from '../src/mapHtml';
import { THEMES } from '../src/theme';

let seed = Number(process.env.SEED ?? 7);
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
const M = 111320;
const pts: Point[] = [];
let t = Date.UTC(2026, 11, 8, 9, 0, 0);
let lat = 47.13, lon = 10.27, alt = 1400;
let path: { lat: number; lon: number }[] | null = null;
const kx = () => M * Math.cos((lat * Math.PI) / 180);
function move(secs: number, h: number, v: number, heading: number) {
  for (let s = 0; s < secs; s += 2) {
    lat += (h * 2 * Math.cos(heading)) / M;
    lon += (h * 2 * Math.sin(heading)) / kx();
    alt += v * 2;
    t += 2000;
    path?.push({ lat, lon });
    pts.push({ t, lat: lat + (gauss() * 4) / M, lon: lon + (gauss() * 4) / kx(), alt: alt + gauss() * 5, acc: 8, spd: Math.max(0, h + gauss() * 0.3) });
  }
}
const stand = (s: number) => move(s, 0, 0, 0);
const elements: any[] = [];
let id = 1;
const expected: string[] = [];
function way(tags: Record<string, string>, g: { lat: number; lon: number }[]) {
  elements.push({ type: 'way', id: id++, tags, geometry: g });
}
function offset(g: { lat: number; lon: number }[], m: number) {
  return g.map((p) => ({ lat: p.lat + m / M, lon: p.lon + m / (M * Math.cos((p.lat * Math.PI) / 180)) }));
}
function lift(name: string, gain: number) {
  stand(200);
  path = [{ lat, lon }];
  move(gain / 1.5, 4, 1.5, 0);
  way({ aerialway: 'chair_lift', name }, path);
  path = null;
  expected.push(`lift:${name}`);
  stand(60);
}
function run(name: string, diff: string, drop: number, heading: number, split = false, decoy = true) {
  path = [{ lat, lon }];
  move(drop / (12 * 0.25), 12, -12 * 0.25, heading);
  if (split) {
    // OSM splits this piste in two ways with the same name: must merge into one piste
    const h = Math.floor(path.length / 2);
    way({ 'piste:type': 'downhill', 'piste:difficulty': diff, name }, path.slice(0, h + 1));
    way({ 'piste:type': 'downhill', 'piste:difficulty': diff, name }, path.slice(h));
  } else way({ 'piste:type': 'downhill', 'piste:difficulty': diff, name }, path);
  if (decoy) way({ 'piste:type': 'downhill', 'piste:difficulty': 'advanced', name: `${name} Decoy` }, offset(path, 80));
  path = null;
  expected.push(`run:${name}`);
}
stand(300);
lift('Alpe', 500);
run('Hahnenkamm', 'intermediate', 400, Math.PI, true);
move(60, 2, 0, Math.PI / 2); // traverse back to the lift
lift('Alpe', 400); // same lift again, from (nearly) the same base: path drifts, still 40 m tolerance
run('Blaue', 'easy', 300, Math.PI + 0.6);
lift('Steinbock', 300);
run('Hahnenkamm', 'intermediate', 300, Math.PI - 0.3, false, false); // same name elsewhere → same piste key
stand(300);
// piste relation whose member ways must not show up twice
elements.push({ type: 'relation', id: id++, tags: { 'piste:type': 'downhill', name: 'Rel', 'piste:difficulty': 'novice' }, members: [{ type: 'way', ref: 999, role: '', geometry: [{ lat: 0, lon: 0 }, { lat: 0.001, lon: 0.001 }] }] });
way({ 'piste:type': 'downhill', name: 'Rel', 'piste:difficulty': 'novice' }, [{ lat: 0, lon: 0 }, { lat: 0.001, lon: 0.001 }]);
elements[elements.length - 1].id = 999;

const a = analyse(pts);
const area = parseOverpass({ elements });
const m = matchDay(a, area);
const got = a.segments.map((s) => `${s.kind}:${m.get(s.startTime)?.primary?.name ?? '-'}`);
const want = expected.map((e) => e.replace(/^(run|lift):/, (x) => x));
let ok = got.length === want.length && got.every((g, i) => g === want[i]);
console.log('want', want.join(', '));
console.log('got ', got.join(', '));
a.segments.forEach((s) => {
  const x = m.get(s.startTime)!;
  console.log(`  ${s.kind} cov ${(x.coverage * 100).toFixed(0)}% parts ${x.parts.map((p) => `${pisteLabel(p)} ${(p.share * 100).toFixed(0)}%`).join(' > ')}`);
});
const hk = area.pistes.filter((p) => p.name === 'Hahnenkamm');
if (hk.length !== 1 || hk[0].lines.length !== 3) { console.log('FAIL merge Hahnenkamm', hk.length, hk[0]?.lines.length); ok = false; }
if (area.pistes.filter((p) => p.name === 'Rel').length !== 1 || area.pistes.find((p) => p.name === 'Rel')!.lines.length !== 1) { console.log('FAIL relation dedupe'); ok = false; }
const runs = a.segments.filter((s) => s.kind === 'run').map((s) => m.get(s.startTime)!.primary!.key);
if (runs[0] !== runs[2]) { console.log('FAIL same piste key'); ok = false; }
if (!skiBbox(a)) ok = false;
const html = buildMapHtml(a, THEMES.pistebord, area);
if (process.env.MAP_OUT) require('node:fs').writeFileSync(process.env.MAP_OUT, buildMapHtml(a, THEMES.pistebord, area, { replay: true }));
if (!html.includes('Hahnenkamm') || html.includes('unpkg.com')) { console.log('FAIL map html'); ok = false; }
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
