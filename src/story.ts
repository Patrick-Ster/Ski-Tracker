// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// "Dagverhaal": the day as a timeline (start, every lift and run, breaks/lunch, photos, end),
// with the day's highlights marked. Pure, tested in scripts/design2-test.ts.
import type { Analysis, Segment } from './analysis';
import type { Break } from './pistes';

export type StoryPiste = { name: string; diff: string | null } | null;
export type StoryItem =
  | { kind: 'start'; t: number; alt: number | null }
  | { kind: 'lift'; t: number; seg: Segment; index: number; n: number; piste: StoryPiste; wait: number | null }
  | { kind: 'run'; t: number; seg: Segment; index: number; n: number; piste: StoryPiste; badges: string[] }
  | { kind: 'break'; t: number; b: Break }
  | { kind: 'photo'; t: number; photo: number }
  | { kind: 'end'; t: number; runs: number; descent: number };

export function buildStory(
  a: Analysis,
  pisteFor: (s: Segment) => StoryPiste,
  breaks: Break[],
  photoTimes: number[],
): StoryItem[] {
  if (a.points.length < 2) return [];
  const runs = a.segments.filter((s) => s.kind === 'run');
  const best = (f: (s: Segment) => number) => runs.reduce<Segment | null>((x, s) => (!x || f(s) > f(x) ? s : x), null);
  const fastest = best((s) => s.maxSpeed);
  const longest = best((s) => s.distance);
  const biggest = best((s) => s.vertical);
  const items: StoryItem[] = [{ kind: 'start', t: a.points[0].t, alt: a.points[0].alt ?? null }];
  let r = 0;
  let l = 0;
  a.segments.forEach((s, index) => {
    if (s.kind === 'run') {
      const badges: string[] = [];
      if (s === fastest) badges.push('snelste');
      if (s === longest) badges.push('langste');
      if (s === biggest && s !== longest) badges.push('meeste hoogtemeters');
      items.push({ kind: 'run', t: s.startTime, seg: s, index, n: ++r, piste: pisteFor(s), badges });
    } else items.push({ kind: 'lift', t: s.startTime, seg: s, index, n: ++l, piste: pisteFor(s), wait: s.wait ?? null });
  });
  for (const b of breaks) items.push({ kind: 'break', t: b.start, b });
  photoTimes.forEach((t, photo) => items.push({ kind: 'photo', t, photo }));
  const last = a.points[a.points.length - 1];
  items.push({ kind: 'end', t: last.t, runs: a.stats.runs, descent: a.stats.descent });
  const order = { start: 0, lift: 2, run: 2, break: 1, photo: 3, end: 4 } as const;
  return items.sort((x, y) => x.t - y.t || order[x.kind] - order[y.kind]);
}
