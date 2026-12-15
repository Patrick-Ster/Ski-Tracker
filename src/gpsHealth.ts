// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// How well the GPS recording is going: some phones (Samsung, Xiaomi, ...) throttle or stop an app in the background,
// which shows up as few points or long gaps. Pure; tested in scripts/gpshealth-test.ts.

export type GpsLevel = 'ok' | 'sparse' | 'stale';
export type GpsHealth = {
  n: number;
  medianSec: number; // typical time between points over the whole day
  longestGapSec: number;
  gapCount: number; // gaps of 90 s or more
  gapSec: number; // total time in those gaps
  recentMedianSec: number | null; // last 15 minutes, null with too few points
  ageSec: number | null; // seconds since the last point
  level: GpsLevel;
};

const median = (v: number[]) => {
  if (!v.length) return 0;
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** `recording`: a session is running now. stale = no point for 90 s, sparse = the last 15 minutes had a point only every 20 s or slower. */
export function gpsHealth(points: { t: number }[], now: number, recording: boolean): GpsHealth {
  const d: number[] = [];
  let longest = 0, gapCount = 0, gapSec = 0;
  for (let i = 1; i < points.length; i++) {
    const s = (points[i].t - points[i - 1].t) / 1000;
    d.push(s);
    if (s > longest) longest = s;
    if (s >= 90) {
      gapCount++;
      gapSec += s;
    }
  }
  const recent = points.filter((p) => p.t >= now - 15 * 60000);
  const rd: number[] = [];
  for (let i = 1; i < recent.length; i++) rd.push((recent[i].t - recent[i - 1].t) / 1000);
  const recentMedianSec = rd.length >= 4 ? median(rd) : null;
  const ageSec = points.length ? (now - points[points.length - 1].t) / 1000 : null;
  let level: GpsLevel = 'ok';
  if (recording) {
    if (ageSec != null && ageSec > 90) level = 'stale';
    else if (recentMedianSec != null && recentMedianSec > 20) level = 'sparse';
  }
  return { n: points.length, medianSec: median(d), longestGapSec: longest, gapCount, gapSec, recentMedianSec, ageSec, level };
}

const hav = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export type GapKind = 'indoors' | 'moved';
/**
 * Splits the gaps (>= minSec without a point) by where you were before and after: within `nearM` metres of the same spot
 * means you most likely stood inside (hut, restaurant, gondola cabin) with no GPS reception; further apart means you moved
 * without being recorded (long tunnel, or the phone stopped the app).
 */
export function classifyGaps(points: { t: number; lat: number; lon: number }[], minSec = 90, nearM = 150): { from: number; to: number; distM: number; kind: GapKind }[] {
  const out: { from: number; to: number; distM: number; kind: GapKind }[] = [];
  for (let i = 1; i < points.length; i++) {
    if (points[i].t - points[i - 1].t < minSec * 1000) continue;
    const distM = hav(points[i - 1], points[i]);
    out.push({ from: points[i - 1].t, to: points[i].t, distM, kind: distM <= nearM ? 'indoors' : 'moved' });
  }
  return out.sort((a, b) => b.to - b.from - (a.to - a.from));
}
