// Copyright (c) 2026 Patrick-Ster. All rights reserved. See LICENSE.
// Facts about one lift (what the sign at the station shows): length, height difference, capacity,
// ride time, year, opening hours, plus your own history on it. Pure; tested in scripts/liftinfo-test.ts.
import type { LiftInfo, OsmLift, OsmStation } from './pistes';

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;
const dist = (a: [number, number], b: [number, number]) => {
  const dLat = rad(b[0] - a[0]);
  const dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export type LiftFacts = {
  lengthM: number;
  /** end points (first and last point of the line), lower one first when heights are known */
  bottom: { lat: number; lon: number; ele: number | null; name: string | null };
  top: { lat: number; lon: number; ele: number | null; name: string | null };
  vertical: number | null; // m
  slopePct: number | null; // average gradient along the line
  speedMs: number | null; // from OSM ride time and length
  info: LiftInfo;
};

/** Nearest station with a height within maxM of a point. */
function stationAt(p: [number, number], stations: OsmStation[], maxM = 120): OsmStation | null {
  let best: OsmStation | null = null;
  let bd = maxM;
  for (const s of stations) {
    const d = dist(p, [s.lat, s.lon]);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

export function liftFacts(lift: OsmLift, stations: OsmStation[] = []): LiftFacts {
  // the lift can be drawn in several ways; use the longest line for the end points
  let line = lift.lines[0] ?? [];
  let lengthM = 0;
  for (const l of lift.lines) {
    let len = 0;
    for (let i = 1; i < l.length; i++) len += dist(l[i - 1], l[i]);
    lengthM += len;
    if (len >= lineLen(line)) line = l;
  }
  const a = line[0] ?? [0, 0];
  const b = line[line.length - 1] ?? a;
  const sa = stationAt(a, stations);
  const sb = stationAt(b, stations);
  let lo = { lat: a[0], lon: a[1], ele: sa?.ele ?? null, name: sa?.name ?? null };
  let hi = { lat: b[0], lon: b[1], ele: sb?.ele ?? null, name: sb?.name ?? null };
  if (lo.ele != null && hi.ele != null && lo.ele > hi.ele) [lo, hi] = [hi, lo];
  const vertical = lo.ele != null && hi.ele != null && sa !== sb ? Math.round(hi.ele - lo.ele) : null;
  const slopePct = vertical != null && lengthM > 50 ? Math.round((vertical / Math.sqrt(Math.max(1, lengthM ** 2 - vertical ** 2))) * 100) : null;
  const info = lift.info ?? {};
  const speedMs = info.dur ? Math.round((lengthM / (info.dur * 60)) * 10) / 10 : null;
  return { lengthM: Math.round(lengthM), bottom: lo, top: hi, vertical, slopePct, speedMs, info };
}
const lineLen = (l: [number, number][]) => {
  let s = 0;
  for (let i = 1; i < l.length; i++) s += dist(l[i - 1], l[i]);
  return s;
};

// --- your own history on a lift ---------------------------------------------------------------
export type LiftRideRow = { session_id: number; start_t: number; duration: number | null; vertical: number | null; wait: number | null };
export type LiftHistory = {
  rides: number;
  days: number;
  avgWait: number | null; // s
  maxWait: number | null;
  avgRide: number | null; // s
  vertical: number; // m total
  first: number | null; // ms of first ever ride
  last: number | null;
  /** earliest and latest boarding time of day over all your rides, in minutes since midnight */
  earliest: number | null;
  latest: number | null;
  /** hour of day with the shortest / longest average queue (needs ≥2 rides in that hour) */
  bestHour: number | null;
  worstHour: number | null;
};

export function liftHistory(rows: LiftRideRow[]): LiftHistory {
  const mins = (t: number) => new Date(t).getHours() * 60 + new Date(t).getMinutes();
  const waits = rows.filter((r) => r.wait != null).map((r) => r.wait as number);
  const rides = rows.filter((r) => r.duration != null && r.duration > 0).map((r) => r.duration as number);
  const byHour = new Map<number, number[]>();
  for (const r of rows) if (r.wait != null) byHour.set(new Date(r.start_t).getHours(), [...(byHour.get(new Date(r.start_t).getHours()) ?? []), r.wait]);
  const hours = [...byHour.entries()].filter(([, w]) => w.length >= 2).map(([h, w]) => [h, w.reduce((a, b) => a + b, 0) / w.length] as const);
  const sorted = [...hours].sort((a, b) => a[1] - b[1]);
  const avg = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null);
  const ts = rows.map((r) => r.start_t);
  return {
    rides: rows.length,
    days: new Set(rows.map((r) => r.session_id)).size,
    avgWait: avg(waits),
    maxWait: waits.length ? Math.max(...waits) : null,
    avgRide: avg(rides),
    vertical: Math.round(rows.reduce((a, r) => a + (r.vertical ?? 0), 0)),
    first: ts.length ? Math.min(...ts) : null,
    last: ts.length ? Math.max(...ts) : null,
    earliest: ts.length ? Math.min(...ts.map(mins)) : null,
    latest: ts.length ? Math.max(...ts.map(mins)) : null,
    bestHour: sorted.length >= 2 ? sorted[0][0] : null,
    worstHour: sorted.length >= 2 && sorted[sorted.length - 1][0] !== sorted[0][0] ? sorted[sorted.length - 1][0] : null,
  };
}
