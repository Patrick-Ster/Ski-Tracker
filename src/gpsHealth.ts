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
