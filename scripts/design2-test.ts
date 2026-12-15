// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Checks design round 2 logic: day story timeline, medals, sun elevation / auto dark,
// sun-mode contrast and the season recap helpers (collage pick, favourite hut, season over).
// Run: npx tsx scripts/design2-test.ts
import { analyse } from '../src/analysis';
import { buildStory } from '../src/story';
import { computeMedals, MedalDay, newMedals, regionTier } from '../src/medals';
import { isNight, sunElevation } from '../src/sun';
import { sunMode, THEMES } from '../src/theme';
import { favouriteHut, pickCollage, seasonOver, seasonRange } from '../src/recap';
import { synthDay } from './synthDay';

let ok = true;
const check = (name: string, cond: boolean, info: string) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}: ${info}`);
  if (!cond) ok = false;
};

// --- story -------------------------------------------------------------------------------
const { pts } = synthDay(7);
const a = analyse(pts);
const brk = { start: a.points[Math.floor(a.points.length / 2)].t, end: a.points[Math.floor(a.points.length / 2)].t + 30 * 60000, lat: 0, lon: 0, hut: null, lunch: true };
const story = buildStory(a, () => ({ name: 'Saslong', diff: 'advanced' }), [brk], [a.points[10].t]);
const runs = story.filter((x) => x.kind === 'run');
const lifts = story.filter((x) => x.kind === 'lift');
check('story start/end', story[0].kind === 'start' && story[story.length - 1].kind === 'end', `${story[0].kind} … ${story[story.length - 1].kind}`);
check('story runs = stats', runs.length === a.stats.runs, `${runs.length} vs ${a.stats.runs}`);
check('story lifts', lifts.length === a.segments.filter((s) => s.kind === 'lift').length, `${lifts.length}`);
check('story sorted', story.every((x, i) => !i || story[i - 1].t <= x.t), 'by time');
const fastest = runs.filter((x) => x.kind === 'run' && x.badges.includes('snelste'));
check('one fastest badge', fastest.length === 1, `${fastest.length}`);
check('break and photo included', story.some((x) => x.kind === 'break') && story.some((x) => x.kind === 'photo'), 'yes');
check('empty story', buildStory(analyse([]), () => null, [], []).length === 0, 'no points → []');

// --- ski area medals (bronze / silver / gold) -------------------------------------------------
check('tier none below 25%', regionTier(9, 40).tier === 0 && regionTier(9, 40).toNext?.pistes === 1 && regionTier(9, 40).toNext?.name === 'Brons', JSON.stringify(regionTier(9, 40)));
check('tier bronze at 25%', regionTier(10, 40).tier === 1 && regionTier(10, 40).emoji === '🥉' && regionTier(10, 40).toNext?.pistes === 10, JSON.stringify(regionTier(10, 40)));
check('tier silver / gold', regionTier(20, 40).tier === 2 && regionTier(30, 40).tier === 3 && regionTier(30, 40).toNext === null && regionTier(40, 40).emoji === '🥇', `${regionTier(20, 40).name}, ${regionTier(30, 40).name}`);
check('tiny areas get no medal', regionTier(5, 7).tier === 0 && regionTier(5, 7).toNext === null, JSON.stringify(regionTier(5, 7)));
check('tier rounding', regionTier(2, 8).tier === 1 && regionTier(1, 8).tier === 0 && regionTier(1, 8).toNext?.pistes === 1, `${regionTier(2, 8).tier} ${regionTier(1, 8).tier}`);

// --- medals ------------------------------------------------------------------------------
const day = (id: number, iso: string, hours: number, st: Partial<MedalDay['stats']>): MedalDay => {
  const start = Date.parse(iso);
  return { id, start, end: start + hours * 3600000, stats: { ...a.stats, runs: 10, descent: 3000, maxSpeed: 15, skiDistance: 20000, ...st } };
};
const days: MedalDay[] = [
  day(1, '2026-12-05T09:30:00', 6, {}),
  day(2, '2026-12-06T08:30:00', 6, { descent: 6000 }),
  day(3, '2026-12-07T09:30:00', 7.5, { maxSpeed: 23 }), // 82.8 km/u, ends 17:00
  day(4, '2026-12-08T09:30:00', 6, { runs: 31 }),
  day(5, '2026-12-09T09:30:00', 6, {}),
];
const pistes = [
  { key: 'Saslong|advanced', dayId: 3, dayStart: days[2].start },
  ...Array.from({ length: 30 }, (_, i) => ({ key: `P${i}|easy`, dayId: 1 + (i % 5), dayStart: days[i % 5].start })),
];
const m = computeMedals(days, pistes, 42);
const get = (k: string) => m.find((x) => x.key === k)!;
check('first day', get('first').earned?.dayId === 1, `${get('first').earned?.dayId}`);
check('5k on day 2', get('hm5k').earned?.dayId === 2, `${get('hm5k').earned?.dayId}`);
check('no 10k', get('hm10k').earned === null, 'locked');
check('80 km/u on day 3', get('speed80').earned?.dayId === 3, `${get('speed80').earned?.dayId}`);
check('30 runs on day 4', get('runs30').earned?.dayId === 4, `${get('runs30').earned?.dayId}`);
check('early bird day 2', get('early').earned?.dayId === 2, `${get('early').earned?.dayId}`);
check('last lift day 3', get('late').earned?.dayId === 3, `${get('late').earned?.dayId}`);
check('black piste day 3', get('black').earned?.dayId === 3, `${get('black').earned?.dayId}`);
check('25 pistes', get('pistes25').earned !== null && get('pistes50').progress === '31 van 50', `${get('pistes50').progress}`);
check('5 in a row', get('streak5').earned?.dayId === 5, `${get('streak5').earned?.dayId}`);
check('half area locked', get('half').earned === null && get('half').progress === '42%', `${get('half').progress}`);
const nw = newMedals(m, ['first', 'hm5k']);
check('new medals exclude seen', !nw.some((x) => x.key === 'first') && nw.some((x) => x.key === 'speed80') && nw.every((x) => x.earned), nw.map((x) => x.key).join(','));
const am = computeMedals(days, pistes, 42, [
  { key: 'a', name: 'Val Gardena', done: 22, total: 40 },
  { key: 'b', name: 'Klein', done: 3, total: 5 },
  { key: 'c', name: 'Nieuw gebied', done: 2, total: 30 },
  { key: 'd', name: 'Niet gestart', done: 0, total: 30 },
]);
const areaM = am.filter((x) => x.key.startsWith('area:'));
check('area medals: only started areas of real size', areaM.length === 2 && areaM[0].key === 'area:a:2' && areaM[1].key === 'area:c:0', areaM.map((x) => x.key).join(','));
check('area medal silver earned, bronze next-not', areaM[0].earned !== null && areaM[0].title === 'Zilver · Val Gardena' && areaM[0].progress?.includes('tot goud') === true && areaM[1].earned === null && areaM[1].emoji === '⚪', `${areaM[0].title} | ${areaM[0].progress} | ${areaM[1].progress}`);
const before = computeMedals(days, pistes, 42, [{ key: 'a', name: 'Val Gardena', done: 9, total: 40 }]).filter((x) => x.earned).map((x) => x.key);
const after = newMedals(computeMedals(days, pistes, 42, [{ key: 'a', name: 'Val Gardena', done: 10, total: 40 }]), before);
check('new tier is celebrated again', after.some((x) => x.key === 'area:a:1'), after.map((x) => x.key).join(','));
const gap = computeMedals([days[0], days[1], days[3], days[4]], [], 0);
check('streak broken by gap', gap.find((x) => x.key === 'streak5')!.earned === null, 'locked');

// --- sun ---------------------------------------------------------------------------------
const ort = [46.575, 11.67] as const; // Ortisei
const noon = sunElevation(Date.parse('2026-12-10T12:00:00+01:00'), ...ort);
check('noon elevation Dec', noon > 18 && noon < 23, `${noon.toFixed(1)}°`);
check('day at 15:30', !isNight(Date.parse('2026-12-10T15:30:00+01:00'), ...ort), 'light');
check('night at 17:15', isNight(Date.parse('2026-12-10T17:15:00+01:00'), ...ort), 'dark');
check('night at 06:30', isNight(Date.parse('2026-12-10T06:30:00+01:00'), ...ort), 'dark');
const summer = sunElevation(Date.parse('2026-06-21T13:30:00+02:00'), ...ort);
check('summer noon higher', summer > 60, `${summer.toFixed(1)}°`);

// --- sun mode ----------------------------------------------------------------------------
for (const th of Object.values(THEMES)) {
  const s = sunMode(th);
  check(`sun mode ${th.id}`, s.scale === 1.15 && s.c.text === (th.dark ? '#FFFFFF' : '#000000') && s.borderWidth >= 2 && s.c.accent === th.c.accent, 'bigger, max contrast');
}

// --- recap -------------------------------------------------------------------------------
const [rs, re] = seasonRange('2026/27');
check('season range', new Date(rs).getMonth() === 6 && new Date(rs).getFullYear() === 2026 && new Date(re).getFullYear() === 2027, `${new Date(rs).toDateString()} – ${new Date(re).toDateString()}`);
check('season not over mid-holiday', !seasonOver(Date.parse('2026-12-09T16:00:00'), Date.parse('2026-12-10T10:00:00')), 'false');
check('season over after 3 weeks', seasonOver(Date.parse('2027-02-01T16:00:00'), Date.parse('2027-02-25T10:00:00')), 'true');
check('season over in May', seasonOver(Date.parse('2027-04-28T16:00:00'), Date.parse('2027-05-02T10:00:00')), 'true');
const perDay = [0, 1, 2].map((d) => Array.from({ length: d === 1 ? 1 : 20 }, (_, i) => ({ t: d * 86400000 + i * 60000, d })));
const pick = pickCollage(perDay, 12);
check('collage 12', pick.length === 12, `${pick.length}`);
check('collage uses every day', [0, 1, 2].every((d) => pick.some((p) => p.d === d)), pick.map((p) => p.d).join(''));
check('collage sorted', pick.every((p, i) => !i || pick[i - 1].t <= p.t), 'by time');
check('collage few photos', pickCollage([[{ t: 1 }], [], [{ t: 2 }]], 12).length === 2, 'all of them');
check('collage no dup', new Set(pick.map((p) => p.t)).size === pick.length, 'unique');
const hut = favouriteHut([
  { start: 0, end: 40 * 60000, hut: { name: 'Baita Sole' } },
  { start: 0, end: 30 * 60000, hut: { name: 'Rifugio Firenze' } },
  { start: 0, end: 30 * 60000, hut: { name: 'Rifugio Firenze' } },
  { start: 0, end: 90 * 60000, hut: null },
]);
check('favourite hut by time', hut?.name === 'Rifugio Firenze' && hut.visits === 2 && Math.round(hut.minutes) === 60, JSON.stringify(hut));
check('no hut', favouriteHut([]) === null, 'null');

console.log(ok ? '\nALL PASS' : '\nSOME FAILED');
process.exit(ok ? 0 : 1);
