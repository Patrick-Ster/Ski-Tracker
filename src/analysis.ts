// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Pure analysis functions: no React Native imports, so they can be tested in Node.
import { LOCALE, lang } from './i18n';
import { geoidHeight } from './geoid';

export type Point = {
  t: number; // ms since epoch
  lat: number;
  lon: number;
  alt: number | null; // metres (GPS)
  acc: number | null; // horizontal accuracy in metres
  spd: number | null; // GPS (Doppler) speed in m/s, null/negative if unknown
  prs?: number | null; // air pressure in hPa (barometer), when the phone has one
};

export type SegmentKind = 'run' | 'lift';

export type Segment = {
  kind: SegmentKind;
  start: number; // index into cleaned points
  end: number; // inclusive
  startTime: number;
  endTime: number;
  duration: number; // s
  distance: number; // m (horizontal)
  vertical: number; // m, positive (drop for runs, gain for lifts)
  maxSpeed: number; // m/s
  avgSpeed: number; // m/s; runs: while moving (>= 5 km/u), like Ski Tracks' "ski avg"
  movingTime?: number; // s, runs: time moving (stops inside the run left out)
  avgSlope: number; // degrees, runs only
  topAlt: number;
  bottomAlt: number;
  wait?: number; // lifts: seconds between the end of the previous run and boarding (queue)
};

export type DayStats = {
  runs: number;
  lifts: number;
  descent: number; // m, sum of run drops
  ascentByLift: number; // m
  liftDistance: number; // m, horizontal distance on lifts
  skiDistance: number; // m, on runs
  totalDistance: number; // m, everything
  maxSpeed: number; // m/s, on runs
  avgRunSpeed: number; // m/s
  runTime: number; // s
  liftTime: number; // s
  totalTime: number; // s
  maxAlt: number | null;
  minAlt: number | null;
  longestRun: number; // m distance
  biggestDrop: number; // m
  liftWait: number; // s, total queue time
  avgLiftWait: number; // s, per lift with a known wait
  maxLiftWait: number; // s
  metHours: number; // energy use in MET-hours; kcal ≈ metHours × body weight (kg)
  terrain?: boolean; // heights corrected with the terrain model (DEM)
};

export type Analysis = {
  points: Point[]; // cleaned
  alt: number[]; // smoothed altitude per cleaned point
  speed: number[]; // best speed estimate per cleaned point (m/s)
  segments: Segment[];
  stats: DayStats;
};

// --- tunables -------------------------------------------------------------
const MAX_ACCURACY = 35; // m: drop worse fixes
const MAX_PLAUSIBLE_SPEED = 45; // m/s (162 km/h): anything faster is a GPS jump
const ZIGZAG_THRESHOLD = 20; // m: altitude reversal needed to call a new run/lift
const MOVING_SPEED = 1.5; // m/s: below this you are standing / queueing
const STOP_SPLIT_SECONDS = 180; // a stop this long inside a run splits it
const MIN_RUN_DROP = 20; // m
const MIN_RUN_SECONDS = 20;
const MIN_LIFT_GAIN = 20; // m
const MIN_LIFT_SECONDS = 45;
const MIN_LIFT_VSPEED = 0.25; // m/s average climb: slower is walking, not a lift

const R = 6371000;
export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Drop inaccurate fixes, duplicates and teleport jumps. */
export function cleanPoints(raw: Point[]): Point[] {
  const sorted = [...raw].sort((a, b) => a.t - b.t);
  const out: Point[] = [];
  for (const p of sorted) {
    if (p.acc != null && p.acc > MAX_ACCURACY) continue;
    if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) continue;
    const prev = out[out.length - 1];
    if (prev) {
      const dt = (p.t - prev.t) / 1000;
      if (dt <= 0) continue;
      if (haversine(prev, p) / dt > MAX_PLAUSIBLE_SPEED) continue;
    }
    out.push(p);
  }
  return out;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median filter (kills spikes) followed by a time-window moving average. */
export function smoothAltitude(points: Point[], windowSec = 20): number[] {
  const n = points.length;
  // fill missing altitudes from neighbours
  const raw: number[] = new Array(n);
  let last: number | null = null;
  for (let i = 0; i < n; i++) {
    if (points[i].alt != null) last = points[i].alt as number;
    raw[i] = last ?? NaN;
  }
  const firstKnown = raw.find((v) => !Number.isNaN(v)) ?? 0;
  for (let i = 0; i < n && Number.isNaN(raw[i]); i++) raw[i] = firstKnown;

  const med = raw.map((_, i) => median(raw.slice(Math.max(0, i - 2), Math.min(n, i + 3))));

  const half = (windowSec * 1000) / 2;
  const out: number[] = new Array(n);
  let lo = 0;
  let hi = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    while (hi < n && points[hi].t <= points[i].t + half) sum += med[hi++];
    while (points[lo].t < points[i].t - half) sum -= med[lo++];
    out[i] = sum / (hi - lo);
  }
  return out;
}

/** Per-point speed: GPS Doppler speed when present, otherwise derived from positions. */
export function estimateSpeed(points: Point[]): number[] {
  const n = points.length;
  const derived: number[] = new Array(n).fill(0);
  // Without Doppler speed (imported GPX/KML), position noise of a few metres per fix would read as
  // walking speed while standing still. Use neighbours at least ~4 s away on each side.
  const HALF = 4000;
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    while (lo < i && points[i].t - points[lo + 1].t >= HALF) lo++;
    if (hi < i) hi = i;
    while (hi < n - 1 && points[hi].t - points[i].t < HALF) hi++;
    const a = points[Math.min(lo, Math.max(0, i - 1))];
    const b = points[Math.max(hi, Math.min(n - 1, i + 1))];
    const dt = (b.t - a.t) / 1000;
    derived[i] = dt > 0 ? haversine(a, b) / dt : 0;
  }
  return points.map((p, i) =>
    p.spd != null && p.spd >= 0 && p.spd <= MAX_PLAUSIBLE_SPEED ? p.spd : derived[i],
  );
}

/** Indices of alternating altitude extremes that differ by at least `threshold`. */
export function zigzag(alt: number[], threshold = ZIGZAG_THRESHOLD): number[] {
  const n = alt.length;
  if (n < 2) return [];
  const ext: number[] = [];
  let dir = 0;
  let lo = 0;
  let hi = 0;
  let cand = 0;
  for (let i = 1; i < n; i++) {
    if (dir === 0) {
      if (alt[i] < alt[lo]) lo = i;
      if (alt[i] > alt[hi]) hi = i;
      if (alt[i] - alt[lo] >= threshold) {
        ext.push(lo);
        dir = 1;
        cand = i;
      } else if (alt[hi] - alt[i] >= threshold) {
        ext.push(hi);
        dir = -1;
        cand = i;
      }
    } else if (dir === 1) {
      if (alt[i] >= alt[cand]) cand = i;
      else if (alt[cand] - alt[i] >= threshold) {
        ext.push(cand);
        dir = -1;
        cand = i;
      }
    } else {
      if (alt[i] <= alt[cand]) cand = i;
      else if (alt[i] - alt[cand] >= threshold) {
        ext.push(cand);
        dir = 1;
        cand = i;
      }
    }
  }
  if (dir !== 0) ext.push(cand);
  return ext;
}

function pathDistance(points: Point[], from: number, to: number): number {
  let d = 0;
  for (let i = from + 1; i <= to; i++) d += haversine(points[i - 1], points[i]);
  return d;
}

/** Split [from,to] wherever the skier stood still for a long time (lunch, waiting for friends). */
function splitOnStops(points: Point[], speed: number[], from: number, to: number, minStop = STOP_SPLIT_SECONDS): [number, number][] {
  const parts: [number, number][] = [];
  let partStart = from;
  let i = from;
  while (i <= to) {
    if (speed[i] < MOVING_SPEED) {
      let j = i;
      while (j + 1 <= to && speed[j + 1] < MOVING_SPEED) j++;
      if ((points[j].t - points[i].t) / 1000 >= minStop) {
        if (i - 1 > partStart) parts.push([partStart, i - 1]);
        partStart = j + 1;
      }
      i = j + 1;
    } else i++;
  }
  if (to > partStart) parts.push([partStart, to]);
  return parts;
}

/** Lifts: keep only the part where you are actually climbing (drops queue, walking, getting off). */
function trimClimb(
  points: Point[],
  alt: number[],
  speed: number[],
  from: number,
  to: number,
  halfWindowSec = 15,
): [number, number] {
  const climbing = (i: number) => {
    let lo = i;
    let hi = i;
    while (lo > from && points[i].t - points[lo - 1].t <= halfWindowSec * 1000) lo--;
    while (hi < to && points[hi + 1].t - points[i].t <= halfWindowSec * 1000) hi++;
    const dt = (points[hi].t - points[lo].t) / 1000;
    return speed[i] >= MOVING_SPEED && dt > 0 && (alt[hi] - alt[lo]) / dt >= 0.2;
  };
  let a = from;
  let b = to;
  while (a < b && !climbing(a)) a++;
  while (b > a && !climbing(b)) b--;
  return [a, b];
}

/** Remove standing-still points at both ends of a segment (queue, waiting at the top). */
function trim(speed: number[], from: number, to: number): [number, number] {
  let a = from;
  let b = to;
  while (a < b && speed[a] < MOVING_SPEED) a++;
  while (b > a && speed[b] < MOVING_SPEED) b--;
  return [a, b];
}

function buildSegment(
  kind: SegmentKind,
  points: Point[],
  alt: number[],
  speed: number[],
  from: number,
  to: number,
): Segment {
  const duration = (points[to].t - points[from].t) / 1000;
  const distance = pathDistance(points, from, to);
  let top = -Infinity;
  let bottom = Infinity;
  let maxSpeed = 0;
  for (let i = from; i <= to; i++) {
    top = Math.max(top, alt[i]);
    bottom = Math.min(bottom, alt[i]);
  }
  // Max speed: require the neighbours to agree, so a single bad Doppler reading does not count.
  for (let i = from + 1; i < to; i++) {
    const s = Math.min(speed[i], Math.max(speed[i - 1], speed[i + 1]) * 1.25);
    maxSpeed = Math.max(maxSpeed, s);
  }
  const vertical = kind === 'run' ? alt[from] - alt[to] : alt[to] - alt[from];
  // moving average: only the intervals where you move, so a stop to wait for friends doesn't pull it down
  let movingTime = 0;
  let movingDist = 0;
  for (let i = from + 1; i <= to; i++) {
    const dt = (points[i].t - points[i - 1].t) / 1000;
    if (dt <= 0 || dt > 30 || speed[i] < MOVING_SPEED) continue;
    movingTime += dt;
    movingDist += haversine(points[i - 1], points[i]);
  }
  return {
    kind,
    start: from,
    end: to,
    startTime: points[from].t,
    endTime: points[to].t,
    duration,
    distance,
    vertical: Math.max(0, vertical),
    maxSpeed,
    avgSpeed: kind === 'run' && movingTime > 0 ? movingDist / movingTime : duration > 0 ? distance / duration : 0,
    movingTime: kind === 'run' ? movingTime : undefined,
    avgSlope: kind === 'run' && distance > 0 ? (Math.atan(Math.max(0, vertical) / distance) * 180) / Math.PI : 0,
    topAlt: top,
    bottomAlt: bottom,
  };
}

/**
 * Riding a gondola or chair DOWN looks like a run (height drops). It is told apart by being dead
 * straight over a long distance at an even speed; skiing curves and changes speed all the time.
 */
export function isRideDown(points: Point[], speed: number[], from: number, to: number, s: Segment): boolean {
  if (s.distance < 400 || s.duration < 60) return false;
  // straightness on fixes ~20 s apart, so GPS jitter between single fixes does not count as curving
  let path = 0;
  let prev = from;
  for (let i = from + 1; i <= to; i++)
    if (i === to || points[i].t - points[prev].t >= 20000) {
      path += haversine(points[prev], points[i]);
      prev = i;
    }
  if (path <= 0 || haversine(points[from], points[to]) / path < 0.95) return false;
  const v: number[] = [];
  for (let i = from; i <= to; i++) if (speed[i] >= MOVING_SPEED) v.push(speed[i]);
  if (v.length < 10) return false;
  const mean = v.reduce((n, x) => n + x, 0) / v.length;
  const sd = Math.sqrt(v.reduce((n, x) => n + (x - mean) ** 2, 0) / v.length);
  return mean >= 2 && mean <= 9 && sd / mean < 0.2;
}

export function segment(points: Point[], alt: number[], speed: number[]): Segment[] {
  const ext = zigzag(alt);
  const segs: Segment[] = [];
  for (let k = 0; k + 1 < ext.length; k++) {
    const a = ext[k];
    const b = ext[k + 1];
    const kind: SegmentKind = alt[b] < alt[a] ? 'run' : 'lift';
    let parts = kind === 'run' ? splitOnStops(points, speed, a, b) : [[a, b] as [number, number]];
    if (kind === 'run') {
      // a ride down by gondola sits between short stops (boarding, getting off): take it out
      const out: [number, number][] = [];
      for (const [pa, pb] of parts) {
        const subs = splitOnStops(points, speed, pa, pb, 30);
        const down = subs.map(([x, y]) => {
          const [ta, tb] = trim(speed, x, y);
          return tb > ta && isRideDown(points, speed, ta, tb, buildSegment('run', points, alt, speed, ta, tb));
        });
        if (down.some(Boolean)) subs.forEach((sp, k) => !down[k] && out.push(sp));
        else out.push([pa, pb]);
      }
      parts = out;
    }
    for (const [pa, pb] of parts) {
      const [ta, tb] = kind === 'run' ? trim(speed, pa, pb) : trimClimb(points, alt, speed, pa, pb);
      if (tb <= ta) continue;
      const s = buildSegment(kind, points, alt, speed, ta, tb);
      if (kind === 'run' && (s.vertical < MIN_RUN_DROP || s.duration < MIN_RUN_SECONDS)) continue;
      if (
        kind === 'lift' &&
        (s.vertical < MIN_LIFT_GAIN || s.duration < MIN_LIFT_SECONDS || s.vertical / s.duration < MIN_LIFT_VSPEED)
      )
        continue;
      segs.push(s);
    }
  }
  return segs;
}

function computeStats(points: Point[], alt: number[], segments: Segment[]): DayStats {
  const runs = segments.filter((s) => s.kind === 'run');
  const lifts = segments.filter((s) => s.kind === 'lift');
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const max = (xs: number[]) => xs.reduce((a, b) => (b > a ? b : a), 0);
  const runTime = sum(runs.map((r) => r.duration));
  const skiDistance = sum(runs.map((r) => r.distance));
  const waits = lifts.filter((l) => l.wait != null).map((l) => l.wait as number);
  let maxAlt: number | null = null;
  let minAlt: number | null = null;
  for (const v of alt) {
    if (maxAlt == null || v > maxAlt) maxAlt = v;
    if (minAlt == null || v < minAlt) minAlt = v;
  }
  return {
    runs: runs.length,
    lifts: lifts.length,
    descent: sum(runs.map((r) => r.vertical)),
    ascentByLift: sum(lifts.map((l) => l.vertical)),
    liftDistance: sum(lifts.map((l) => l.distance)),
    skiDistance,
    totalDistance: points.length > 1 ? pathDistance(points, 0, points.length - 1) : 0,
    maxSpeed: max(runs.map((r) => r.maxSpeed)),
    avgRunSpeed: (() => {
      const mt = sum(runs.map((r) => r.movingTime ?? r.duration));
      return mt > 0 ? sum(runs.map((r) => r.avgSpeed * (r.movingTime ?? r.duration))) / mt : 0;
    })(),
    runTime,
    liftTime: sum(lifts.map((l) => l.duration)),
    totalTime: points.length > 1 ? (points[points.length - 1].t - points[0].t) / 1000 : 0,
    maxAlt,
    minAlt,
    longestRun: max(runs.map((r) => r.distance)),
    biggestDrop: max(runs.map((r) => r.vertical)),
    liftWait: sum(waits),
    avgLiftWait: waits.length ? sum(waits) / waits.length : 0,
    maxLiftWait: max(waits),
    metHours: metHours(runs, lifts, sum(waits), points.length > 1 ? (points[points.length - 1].t - points[0].t) / 1000 : 0),
  };
}

/** MET values from the Compendium of Physical Activities (2011): downhill skiing light 4.3,
 *  moderate 5.3, vigorous 8.0 (we use 6.8 for fast free skiing, 8.0 is racing). Lift riding and
 *  standing in ski boots ~1.8-2.0. Gross energy, resting metabolism included. */
function metHours(runs: Segment[], lifts: Segment[], waitSec: number, totalSec: number): number {
  let mh = 0;
  let used = 0;
  for (const r of runs) {
    const kmh = r.avgSpeed * 3.6;
    mh += (kmh < 25 ? 4.3 : kmh < 40 ? 5.3 : 6.8) * (r.duration / 3600);
    used += r.duration;
  }
  for (const l of lifts) {
    mh += 1.8 * (l.duration / 3600);
    used += l.duration;
  }
  mh += 2.0 * (waitSec / 3600);
  used += waitSec;
  mh += 1.8 * (Math.max(0, totalSec - used) / 3600); // walking, standing, breaks
  return mh;
}

/** Calorie estimate for a day (kcal). */
export const kcal = (s: DayStats, weightKg: number) => Math.round((s.metHours ?? 0) * weightKg);

const MAX_QUEUE_SECONDS = 25 * 60; // longer than this is a break, not a queue

/** Queue time per lift: from the end of the run before it to boarding. */
function annotateWaits(segments: Segment[]): Segment[] {
  return segments.map((s, i) => {
    if (s.kind !== 'lift' || i === 0 || segments[i - 1].kind !== 'run') return s;
    const gap = (s.startTime - segments[i - 1].endTime) / 1000;
    return gap >= 0 && gap <= MAX_QUEUE_SECONDS ? { ...s, wait: gap } : s;
  });
}

/** Air pressure (hPa) to altitude in the standard atmosphere (m). Only the shape matters: scale and
 *  offset are calibrated against GPS, because temperature and weather change both. */
const baroAltitude = (hPa: number) => 44330 * (1 - Math.pow(hPa / 1013.25, 0.190295));

/** Barometer altitude calibrated on GPS: scale over the whole day (temperature), offset per ±15 min
 *  (weather). Smooth and precise for differences; absolute level comes from GPS. */
export function fuseBarometer(pts: Point[]): Point[] {
  const b = pts.map((p) => (p.prs != null && p.prs > 300 && p.prs < 1100 ? baroAltitude(p.prs) : null));
  const pairs: { t: number; b: number; g: number }[] = [];
  pts.forEach((p, i) => {
    if (b[i] != null && p.alt != null && (p.acc == null || p.acc <= 20)) pairs.push({ t: p.t, b: b[i]!, g: p.alt });
  });
  if (pairs.length < 30) return pts;
  // scale and level: least squares of GPS on baro, one pass of outlier removal
  const fit = (ps: typeof pairs) => {
    const mb = ps.reduce((n, x) => n + x.b, 0) / ps.length;
    const mg = ps.reduce((n, x) => n + x.g, 0) / ps.length;
    let cov = 0;
    let vb = 0;
    for (const x of ps) {
      cov += (x.b - mb) * (x.g - mg);
      vb += (x.b - mb) ** 2;
    }
    const a = vb / ps.length < 50 * 50 ? 1 : Math.min(1.2, Math.max(0.85, cov / vb));
    return { a, c: mg - a * mb };
  };
  let { a, c } = fit(pairs);
  const res = pairs.map((x) => Math.abs(x.g - a * x.b - c));
  const mad = median(res) || 1;
  const kept = pairs.filter((_, i) => res[i] <= 3 * 1.4826 * mad);
  if (kept.length >= 30) ({ a, c } = fit(kept));
  // offset per minute (median), then median over ±15 minutes
  const t0 = pairs[0].t;
  const minute = (t: number) => Math.floor((t - t0) / 60000);
  const buckets = new Map<number, number[]>();
  for (const x of kept.length >= 30 ? kept : pairs) {
    const k = minute(x.t);
    const arr = buckets.get(k) ?? [];
    arr.push(x.g - a * x.b);
    buckets.set(k, arr);
  }
  const keys = [...buckets.keys()].sort((p, q) => p - q);
  const perMin = keys.map((k) => median(buckets.get(k)!));
  const offsetAt = new Map<number, number>();
  keys.forEach((k, i) => {
    const win: number[] = [];
    for (let j = i; j >= 0 && keys[j] >= k - 15; j--) win.push(perMin[j]);
    for (let j = i + 1; j < keys.length && keys[j] <= k + 15; j++) win.push(perMin[j]);
    offsetAt.set(k, median(win));
  });
  const offset = (t: number) => {
    const k = minute(t);
    if (offsetAt.has(k)) return offsetAt.get(k)!;
    // nearest bucket (keys sorted)
    let best = keys[0];
    for (const kk of keys) if (Math.abs(kk - k) < Math.abs(best - k)) best = kk;
    return offsetAt.get(best) ?? c;
  };
  return pts.map((p, i) => (b[i] != null ? { ...p, alt: a * b[i]! + offset(p.t) } : p));
}

/** GPS altitude (WGS84 ellipsoid) to height above sea level, then barometer fusion when available. */
export function correctAltitude(raw: Point[]): Point[] {
  const ref = raw.find((p) => p.alt != null);
  if (!ref) return raw;
  const n = geoidHeight(ref.lat, ref.lon);
  const pts = raw.map((p) => (p.alt != null ? { ...p, alt: p.alt - n } : p));
  const withPressure = pts.filter((p) => p.prs != null).length;
  return withPressure >= 30 && withPressure >= pts.length * 0.6 ? fuseBarometer(pts) : pts;
}

/** Terrain height (m above sea level) at a point, or null when unknown. Set by dem.ts once tiles are cached. */
export type Terrain = (lat: number, lon: number) => number | null;
let terrain: Terrain | null = null;
export function setTerrain(t: Terrain | null): void {
  terrain = t;
}
/** Official height of a lift station near a point (OSM `ele`, within ~100 m), or null. Set by osm.ts. */
export type StationHeight = (lat: number, lon: number) => number | null;
let stationHeight: StationHeight | null = null;
export function setStationHeights(f: StationHeight | null): void {
  stationHeight = f;
}

/** Whether terrain heights are on the phone for this spot. */
export function hasTerrain(lat: number, lon: number): boolean {
  return terrain?.(lat, lon) != null;
}

/** Robust running offset: median per minute, then median over +-win minutes; nearest minute outside. */
function runningMedian(samples: { t: number; v: number }[], winMin: number): (t: number) => number {
  const t0 = samples[0].t;
  const minute = (t: number) => Math.floor((t - t0) / 60000);
  const buckets = new Map<number, number[]>();
  for (const x of samples) {
    const k = minute(x.t);
    const arr = buckets.get(k) ?? [];
    arr.push(x.v);
    buckets.set(k, arr);
  }
  const keys = [...buckets.keys()].sort((p, q) => p - q);
  const perMin = keys.map((k) => median(buckets.get(k)!));
  const at = keys.map((k, i) => {
    const win: number[] = [];
    for (let j = i; j >= 0 && keys[j] >= k - winMin; j--) win.push(perMin[j]);
    for (let j = i + 1; j < keys.length && keys[j] <= k + winMin; j++) win.push(perMin[j]);
    return median(win);
  });
  return (t: number) => {
    const k = minute(t);
    let lo = 0;
    let hi = keys.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (keys[mid] < k) lo = mid + 1;
      else hi = mid;
    }
    const i = lo > 0 && Math.abs(keys[lo - 1] - k) < Math.abs(keys[lo] - k) ? lo - 1 : lo;
    return at[i];
  };
}

/**
 * GPS height is often 20-70 m off (no barometer). With a terrain model:
 * - on the ground (runs, queues, huts) the height IS the terrain height under you;
 * - on lifts (cable above the ground) GPS keeps the shape, moved by the running GPS error measured on
 *   the ground, and ramped so the ride starts and ends exactly on the terrain at the stations;
 * - fixes without terrain data get GPS + running error.
 * Returns null when there is too little terrain data to trust.
 */
export function terrainAltitude(points: Point[], t: Terrain): number[] | null {
  const n = points.length;
  if (n < 3) return null;
  const dem = points.map((p) => t(p.lat, p.lon));
  const known = dem.filter((v) => v != null).length;
  if (known < n * 0.5) return null;
  const gps = smoothAltitude(points);
  // first pass on GPS only to find lift rides
  const lift = new Uint8Array(n);
  const rides = segment(points, gps, estimateSpeed(points)).filter((s) => s.kind === 'lift');
  for (const s of rides) for (let i = s.start; i <= s.end; i++) lift[i] = 1;
  const samples: { t: number; v: number }[] = [];
  points.forEach((p, i) => {
    if (!lift[i] && dem[i] != null && p.alt != null && (p.acc == null || p.acc <= 25)) samples.push({ t: p.t, v: dem[i]! - gps[i] });
  });
  const bias = samples.length >= 10 ? runningMedian(samples, 10) : () => 0;
  const out = points.map((p, i) => (!lift[i] && dem[i] != null ? dem[i]! : gps[i] + bias(p.t)));
  for (const s of rides) {
    const a = s.start;
    const b = s.end;
    // ride ends on the station: its official height when OSM has one, else the terrain there
    const ha = stationHeight?.(points[a].lat, points[a].lon) ?? dem[a];
    const hb = stationHeight?.(points[b].lat, points[b].lon) ?? dem[b];
    const da = ha != null ? ha - out[a] : 0;
    const db = hb != null ? hb - out[b] : 0;
    const span = points[b].t - points[a].t || 1;
    for (let i = a; i <= b; i++) {
      const f = (points[i].t - points[a].t) / span;
      out[i] += da * (1 - f) + db * f;
    }
  }
  return out;
}

export function analyse(raw: Point[]): Analysis {
  let points = cleanPoints(correctAltitude(raw));
  const ground = terrain ? terrainAltitude(points, terrain) : null;
  if (ground) points = points.map((p, i) => ({ ...p, alt: ground[i] }));
  const alt = smoothAltitude(points, ground ? 10 : 20);
  const speed = estimateSpeed(points);
  const segments = points.length > 2 ? annotateWaits(segment(points, alt, speed)) : [];
  return { points, alt, speed, segments, stats: { ...computeStats(points, alt, segments), terrain: !!ground } };
}

/** Stretches without any GPS fix (service stopped by the phone, tunnel, GPS lost), longest first. */
export function gpsGaps(points: { t: number }[], minSec = 90): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (let i = 1; i < points.length; i++) if (points[i].t - points[i - 1].t >= minSec * 1000) out.push({ from: points[i - 1].t, to: points[i].t });
  return out.sort((a, b) => b.to - b.from - (a.to - a.from));
}

/** Part of an analysis (point indices from..to inclusive), with segments re-indexed and stats recomputed. */
export function sliceAnalysis(a: Analysis, from: number, to: number): Analysis {
  const lo = Math.max(0, from);
  const hi = Math.min(a.points.length - 1, to);
  const points = a.points.slice(lo, hi + 1);
  const alt = a.alt.slice(lo, hi + 1);
  const speed = a.speed.slice(lo, hi + 1);
  const segments = a.segments
    .filter((s) => s.start >= lo && s.end <= hi)
    .map((s) => ({ ...s, start: s.start - lo, end: s.end - lo }));
  return { points, alt, speed, segments, stats: computeStats(points, alt, segments) };
}

export type DayPart = { name: string; from: number; to: number; startTime: number; endTime: number };

const PART_BREAK_SECONDS = 30 * 60;

function partName(startTime: number, endTime: number): string {
  const mid = new Date((startTime + endTime) / 2).getHours();
  return mid < 12 ? 'Ochtend' : mid < 17 ? 'Middag' : 'Avond';
}

/**
 * Split a day into parts at long breaks (lunch): a gap of 30+ minutes between two runs/lifts.
 * Without such a break the day is split at 12:00 when it has activity on both sides.
 * Returns [] when there is only one part.
 */
export function dayParts(a: Analysis): DayPart[] {
  const segs = a.segments;
  if (segs.length < 2) return [];
  const groups: { from: number; to: number }[] = [];
  let gFrom = 0;
  for (let i = 1; i < segs.length; i++) {
    if ((segs[i].startTime - segs[i - 1].endTime) / 1000 >= PART_BREAK_SECONDS) {
      groups.push({ from: gFrom, to: i - 1 });
      gFrom = i;
    }
  }
  groups.push({ from: gFrom, to: segs.length - 1 });

  let ranges: { s0: number; s1: number }[] = groups.map((g) => ({ s0: g.from, s1: g.to }));
  if (ranges.length === 1) {
    const noonOf = (t: number) => {
      const d = new Date(t);
      d.setHours(12, 0, 0, 0);
      return d.getTime();
    };
    const noon = noonOf(segs[0].startTime);
    const firstAfternoon = segs.findIndex((s) => s.startTime >= noon);
    if (firstAfternoon <= 0) return [];
    ranges = [
      { s0: 0, s1: firstAfternoon - 1 },
      { s0: firstAfternoon, s1: segs.length - 1 },
    ];
  }

  // Point ranges: a part runs from its first segment to the start of the next part, so nothing is lost.
  const parts: DayPart[] = ranges.map((r, i) => {
    const from = i === 0 ? 0 : segs[r.s0].start;
    const to = i === ranges.length - 1 ? a.points.length - 1 : segs[ranges[i + 1].s0].start - 1;
    const startTime = segs[r.s0].startTime;
    const endTime = segs[r.s1].endTime;
    return { name: partName(startTime, endTime), from, to, startTime, endTime };
  });
  // Make names unique (e.g. two morning blocks)
  const total: Record<string, number> = {};
  for (const p of parts) total[p.name] = (total[p.name] ?? 0) + 1;
  const seen: Record<string, number> = {};
  return parts.map((p) => {
    if (total[p.name] < 2) return p;
    seen[p.name] = (seen[p.name] ?? 0) + 1;
    return { ...p, name: `${p.name} ${seen[p.name]}` };
  });
}

/** Speed (km/h) over time for the whole day, one value per bucket (the bucket's supported peak). */
export function speedTimeline(a: Analysis, buckets: number): { t: number; v: number }[] {
  const n = a.points.length;
  if (n < 2 || buckets < 2) return [];
  const t0 = a.points[0].t;
  const span = Math.max(1, a.points[n - 1].t - t0);
  const out: { t: number; v: number }[] = [];
  let i = 0;
  for (let b = 0; b < buckets; b++) {
    const end = t0 + ((b + 1) / buckets) * span;
    let peak = 0;
    let any = false;
    while (i < n && a.points[i].t <= end) {
      const prev = a.speed[Math.max(0, i - 1)];
      const next = a.speed[Math.min(n - 1, i + 1)];
      peak = Math.max(peak, Math.min(a.speed[i], Math.max(prev, next) * 1.25));
      any = true;
      i++;
    }
    out.push({ t: t0 + ((b + 0.5) / buckets) * span, v: any ? peak * 3.6 : 0 });
  }
  return out;
}

/** Speed (km/h) against distance (m) along one segment, for charts. */
export function speedProfile(a: Analysis, seg: Segment): { d: number; v: number }[] {
  const out: { d: number; v: number }[] = [];
  let d = 0;
  for (let i = seg.start; i <= seg.end; i++) {
    if (i > seg.start) d += haversine(a.points[i - 1], a.points[i]);
    out.push({ d, v: a.speed[i] * 3.6 });
  }
  return out;
}

// --- formatting helpers ---------------------------------------------------
export const kmh = (ms: number) => `${(ms * 3.6).toFixed(1)} km/u`;
export const km = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`);
export const meters = (m: number) => `${Math.round(m).toLocaleString(LOCALE())} m`;
export function duration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0 ? `${h}${lang() === 'en' ? 'h' : 'u'} ${String(m).padStart(2, '0')}m` : `${m}m ${String(s).padStart(2, '0')}s`;
}
export const clock = (t: number) =>
  new Date(t).toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit' });
