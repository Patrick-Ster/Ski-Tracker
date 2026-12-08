// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Adaptive GPS rate: every 2 s while skiing, less often in a lift or when standing still.
// Pure decision logic (testable in Node); tracking.ts applies it.
import { haversine, Point } from './analysis';

export type GpsMode = 'active' | 'lift' | 'idle';
export const GPS_INTERVAL: Record<GpsMode, number> = { active: 2000, lift: 5000, idle: 10000 };
export const GPS_MODE_WORD: Record<GpsMode, string> = { active: 'elke 2 s', lift: 'elke 5 s (lift)', idle: 'elke 10 s (stilstand)' };

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0;
};

function climbRate(pts: Point[]): number {
  const a = pts.filter((p) => p.alt != null);
  if (a.length < 3) return 0;
  const dt = (a[a.length - 1].t - a[0].t) / 1000;
  return dt > 0 ? (a[a.length - 1].alt! - a[0].alt!) / dt : 0;
}

/** Wanted mode from the last ~4 minutes of points. Back to 'active' at once; to a slower mode at
 *  most once a minute. */
export function decideMode(points: Point[], now: number, current: GpsMode, lastChange: number): GpsMode {
  const pts = points.filter((p) => p.acc == null || p.acc <= 35);
  if (pts.length < 3) return current;
  const since = (sec: number) => pts.filter((p) => p.t >= now - sec * 1000);
  const w75 = since(75);
  const w20 = since(20);
  const w240 = since(240);
  const spd = (p: Point) => Math.max(0, p.spd ?? 0);

  let want: GpsMode = 'active';
  // lift: steady climb over 75 s and still climbing in the last 20 s, while moving
  if (w75.length >= 5 && climbRate(w75) >= 0.5 && climbRate(w20) >= 0.3 && median(w75.map(spd)) > 1.5) want = 'lift';
  // idle: 4 minutes without speed and (almost) without displacement
  else if (
    w240.length >= 5 &&
    (w240[w240.length - 1].t - w240[0].t) / 1000 >= 200 &&
    Math.max(...w240.map(spd)) < 1.2 &&
    haversine(w240[0], w240[w240.length - 1]) < 50
  )
    want = 'idle';

  if (want === current) return current;
  if (want === 'active') return 'active';
  return now - lastChange >= 60000 ? want : current;
}
