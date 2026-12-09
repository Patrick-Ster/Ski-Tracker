// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Round 8: piste challenges, day notes summary, day report text, ghost run sampling.
// Run: npx tsx scripts/round8-test.ts
import { challengesFor, newlyComplete } from '../src/challenges';
import { summarizeNotes, EMPTY_NOTE } from '../src/notesCore';
import { dayReport } from '../src/report';
import { ghostRun, buildGhostHtml } from '../src/ghostHtml';
import { analyse, Point } from '../src/analysis';
import { THEMES } from '../src/theme';
import { LEAFLET_JS } from '../src/leafletAsset';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// challenges
const stats = {
  total: 10, done: 7, pct: 70, lifts: 5, liftsDone: 5,
  byDiff: [
    { diff: 'easy' as const, total: 4, done: 4 },
    { diff: 'intermediate' as const, total: 4, done: 3 },
    { diff: 'advanced' as const, total: 1, done: 0 },
    { diff: 'expert' as const, total: 1, done: 0 },
  ],
};
const ch = challengesFor('r1', 'Seiser Alm', stats);
const titles = ch.map((c) => `${c.title} ${c.done}/${c.total}${c.complete ? ' ✓' : ''}`);
check('challenges', ch.length === 5 && ch.find((c) => c.id === 'r1:blauwe')!.complete && !ch.find((c) => c.id === 'r1:rode')!.complete && ch.find((c) => c.id === 'r1:zwarte')!.total === 2 && ch.find((c) => c.id === 'r1:lifts')!.complete, titles.join(' | '));
check('new completions', newlyComplete(ch, new Set(['r1:lifts'])).map((c) => c.id).join() === 'r1:blauwe', 'blue only (lifts seen before)');

// notes
const ns = summarizeNotes([
  { id: 1, note: { stars: 5, snow: ['Poeder'], who: 'sanne, Tom', text: '' } },
  { id: 2, note: { stars: 3, snow: ['Poeder', 'Hard'], who: 'Sanne en Tom', text: '' } },
  { id: 3, note: { ...EMPTY_NOTE } },
]);
check('notes', ns.rated === 2 && ns.avg === 4 && ns.best?.id === 1 && ns.snow[0][0] === 'Poeder' && ns.snow[0][1] === 2 && ns.buddies[0][1] === 2 && ns.buddies.length === 2, `avg ${ns.avg}, snow ${JSON.stringify(ns.snow)}, mee ${JSON.stringify(ns.buddies)}`);

// day report on a small synthetic day
const pts: Point[] = [];
let t = 0, alt = 1500, lat = 46.5;
const push = (s: number) => { pts.push({ t, lat, lon: 11.6, alt: alt + 48, acc: 5, spd: s }); t += 2000; };
for (let c = 0; c < 2; c++) {
  for (let i = 0; i < 60; i++) push(0);
  for (let i = 0; i < 150; i++) { alt += 2; lat += 0.00003; push(4); }
  for (let i = 0; i < 30; i++) push(0);
  for (let i = 0; i < 100; i++) { alt -= 3; lat -= 0.000045; push(12 + (i % 7)); }
}
const rep = dayReport(analyse(pts));
check('day report', !!rep && rep.title.startsWith('Skidag klaar: 2 afdalingen') && rep.body.includes('km/u top'), `${rep?.title} — ${rep?.body}`);
check('no runs → no report', dayReport(analyse(pts.slice(0, 50))) === null, 'null');

// ghost
const g = ghostRun('x', Array.from({ length: 1000 }, (_, i) => ({ t: i * 1000, lat: 46.5 + i * 1e-5, lon: 11.6 })));
check('ghost sampling', g.pts.length <= 402 && g.pts[0][2] === 0 && g.pts[g.pts.length - 1][2] === 999, `${g.pts.length} points, last at ${g.pts[g.pts.length - 1][2]} s`);
const html = buildGhostHtml(g, ghostRun('y', Array.from({ length: 800 }, (_, i) => ({ t: i * 1300, lat: 46.5 + i * 1.25e-5, lon: 11.6 }))), THEMES.gletsjer);
check('ghost page', html.includes('L.map(') && html.length < 400000 && !html.replace(LEAFLET_JS, '').includes('undefined'), `${Math.round(html.length / 1024)} kB`);
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
