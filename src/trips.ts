// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Holidays ("trips"): ski days close together in time, with summed numbers and one merged track.
// Pure functions, tested in scripts/round6-test.ts.
import { LOCALE } from './i18n';
import type { Analysis, DayStats } from './analysis';

export type TripDay = { id: number; start: number; end: number | null; name: string | null; stats: DayStats };
export type Trip = { key: string; days: TripDay[]; start: number; end: number; stats: DayStats };

/** Days between two moments, by calendar date (local time). */
const dayGap = (a: number, b: number) => {
  const d = (t: number) => {
    const x = new Date(t);
    return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
  };
  return Math.round((d(b) - d(a)) / 86400000);
};

/** Totals over several days. Maxima stay maxima; averages are recomputed from the sums. */
export function sumStats(list: DayStats[]): DayStats {
  const sum = (f: (s: DayStats) => number) => list.reduce((a, s) => a + (f(s) || 0), 0);
  const max = (f: (s: DayStats) => number | null) => list.reduce<number | null>((a, s) => (f(s) == null ? a : a == null ? f(s) : Math.max(a, f(s)!)), null);
  const min = (f: (s: DayStats) => number | null) => list.reduce<number | null>((a, s) => (f(s) == null ? a : a == null ? f(s) : Math.min(a, f(s)!)), null);
  const runTime = sum((s) => s.runTime);
  const skiDistance = sum((s) => s.skiDistance);
  const waitedLifts = list.reduce((a, s) => a + (s.avgLiftWait > 0 ? s.liftWait / s.avgLiftWait : 0), 0);
  const liftWait = sum((s) => s.liftWait);
  return {
    runs: sum((s) => s.runs),
    lifts: sum((s) => s.lifts),
    descent: sum((s) => s.descent),
    ascentByLift: sum((s) => s.ascentByLift),
    liftDistance: sum((s) => s.liftDistance),
    skiDistance,
    totalDistance: sum((s) => s.totalDistance),
    maxSpeed: max((s) => s.maxSpeed) ?? 0,
    avgRunSpeed: runTime > 0 ? skiDistance / runTime : 0,
    runTime,
    liftTime: sum((s) => s.liftTime),
    totalTime: sum((s) => s.totalTime),
    maxAlt: max((s) => s.maxAlt),
    minAlt: min((s) => s.minAlt),
    longestRun: max((s) => s.longestRun) ?? 0,
    biggestDrop: max((s) => s.biggestDrop) ?? 0,
    liftWait,
    avgLiftWait: waitedLifts > 0 ? liftWait / waitedLifts : 0,
    maxLiftWait: max((s) => s.maxLiftWait) ?? 0,
    metHours: sum((s) => s.metHours ?? 0),
  };
}

/**
 * Groups finished days into trips: a new trip starts when more than `maxRestDays` calendar days
 * without skiing lie between two ski days. Newest trip first.
 */
export function groupTrips(days: TripDay[], maxRestDays = 2): Trip[] {
  const sorted = [...days].sort((a, b) => a.start - b.start);
  const groups: TripDay[][] = [];
  for (const d of sorted) {
    const g = groups[groups.length - 1];
    if (g && dayGap(g[g.length - 1].start, d.start) <= maxRestDays + 1) g.push(d);
    else groups.push([d]);
  }
  return groups
    .map((g) => ({
      key: `trip:${g[0].id}`,
      days: g,
      start: g[0].start,
      end: g[g.length - 1].end ?? g[g.length - 1].start,
      stats: sumStats(g.map((x) => x.stats)),
    }))
    .reverse();
}

/** One analysis for several days (for the map and the share image): tracks one after another. */
export function mergeAnalyses(list: Analysis[]): Analysis {
  const out: Analysis = { points: [], alt: [], speed: [], segments: [], stats: sumStats(list.map((a) => a.stats)) };
  for (const a of list) {
    const off = out.points.length;
    out.points.push(...a.points);
    out.alt.push(...a.alt);
    out.speed.push(...a.speed);
    for (const s of a.segments) out.segments.push({ ...s, start: s.start + off, end: s.end + off });
  }
  return out;
}

/** "6–12 dec" or "29 dec – 3 jan". */
export function tripRange(start: number, end: number): string {
  const a = new Date(start);
  const b = new Date(end);
  const m = (d: Date) => d.toLocaleDateString(LOCALE(), { month: 'short' }).replace('.', '');
  if (a.toDateString() === b.toDateString()) return `${a.getDate()} ${m(a)}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()} ${m(b)}`;
  return `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
}
